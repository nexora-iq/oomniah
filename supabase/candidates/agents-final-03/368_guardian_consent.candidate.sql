BEGIN;
SET LOCAL lock_timeout='5s';

DO $release$
BEGIN
 IF current_setting('oomniah.agents_final_03_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'AGENTS_FINAL_03_MIGRATION_APPROVAL_REQUIRED';
 END IF;
END $release$;

UPDATE storage.buckets SET allowed_mime_types=array_append(allowed_mime_types,'application/pdf')
 WHERE id='agent_identity_private_v1' AND NOT public AND NOT ('application/pdf'=ANY(allowed_mime_types));

-- An approved procedure is an immutable legal decision. Deployment installs no decision.
CREATE TABLE oomniah_agents.guardian_procedures (
 version text PRIMARY KEY,
 policy_version text NOT NULL REFERENCES oomniah_agents.policy(version),
 legal_reference text NOT NULL CHECK(length(btrim(legal_reference)) BETWEEN 6 AND 250),
 minimum_age smallint NOT NULL CHECK(minimum_age BETWEEN 0 AND 17),
 maximum_age smallint NOT NULL CHECK(maximum_age BETWEEN minimum_age AND 17),
 required_evidence text[] NOT NULL CHECK(required_evidence <@ ARRAY['relationship_proof','official_permission','formal_signature']::text[]
  AND array_position(required_evidence,NULL) IS NULL),
 approved_by uuid NOT NULL,
 approved_at timestamptz NOT NULL
);
ALTER TABLE oomniah_agents.guardian_procedures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON oomniah_agents.guardian_procedures FROM PUBLIC,anon,authenticated,service_role;

ALTER TABLE oomniah_agents.guardian_electronic_consents
 ALTER COLUMN evidence_id DROP NOT NULL,
 ALTER COLUMN evidence_version DROP NOT NULL,
 ADD COLUMN snapshot jsonb,
 ADD COLUMN required_evidence text[],
 ADD COLUMN mailed_at timestamptz,
 ADD COLUMN mail_failed_at timestamptz,
 ADD COLUMN code_hash text,
 ADD COLUMN code_expires_at timestamptz,
 ADD COLUMN code_attempts smallint NOT NULL DEFAULT 0,
 ADD COLUMN session_hash text UNIQUE,
 ADD COLUMN session_until timestamptz,
 ADD COLUMN case_state text NOT NULL DEFAULT 'open' CHECK(case_state IN ('open','correction_requested')),
 ADD COLUMN correction_kind text;

CREATE TABLE oomniah_agents.guardian_evidence (
 consent_id uuid NOT NULL REFERENCES oomniah_agents.guardian_electronic_consents(id),
 kind text NOT NULL CHECK(kind IN ('relationship_proof','official_permission','formal_signature')),
 id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
 object_path text NOT NULL,
 sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 size_bytes int NOT NULL CHECK(size_bytes BETWEEN 1 AND 5242880),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','replacement_requested')),
 reviewed_by uuid,
 reviewed_at timestamptz,
 PRIMARY KEY(consent_id,kind)
);
ALTER TABLE oomniah_agents.guardian_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON oomniah_agents.guardian_evidence FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION oomniah_agents.requirements(app oomniah_agents.applications)
RETURNS text[] LANGUAGE sql STABLE SET search_path='' AS $requirements$
 SELECT ARRAY['agent_identity_front','agent_identity_back']::text[]
 ||CASE WHEN app.plan='A' THEN ARRAY['agent_additional_proof'] ELSE ARRAY[]::text[] END
 ||CASE WHEN oomniah_agents.age_on(app.dob)<18 THEN ARRAY['guardian_identity_front','guardian_identity_back'] ELSE ARRAY[]::text[] END
$requirements$;

CREATE FUNCTION oomniah_agents.guardian_minor_terms()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $terms$
BEGIN
 IF oomniah_agents.age_on(NEW.dob)<18 THEN
  IF NEW.plan<>'B' THEN RAISE EXCEPTION 'MINOR_PLAN_B_REQUIRED';END IF;
  IF TG_OP='UPDATE' AND OLD.plan='B' AND NEW.agent_percent IS DISTINCT FROM OLD.agent_percent THEN
   RAISE EXCEPTION 'INVITE_TERMS_MISMATCH';
  END IF;
 END IF;
 RETURN NEW;
END $terms$;
CREATE TRIGGER guardian_minor_terms BEFORE INSERT OR UPDATE OF plan,agent_percent,dob
 ON oomniah_agents.applications FOR EACH ROW EXECUTE FUNCTION oomniah_agents.guardian_minor_terms();

CREATE OR REPLACE FUNCTION oomniah_agents.guardian_electronic_mechanism(app oomniah_agents.applications)
RETURNS text LANGUAGE sql STABLE SET search_path='' AS $mechanism$
 SELECT m.mechanism_version FROM oomniah_agents.manual_guardian_policy m
 JOIN oomniah_agents.guardian_call_policy p ON p.singleton AND p.procedure_version=m.mechanism_version
 JOIN oomniah_agents.guardian_procedures g ON g.version=m.mechanism_version AND g.policy_version=app.policy_version AND g.legal_reference=m.legal_reference
 JOIN oomniah_agents.policy agreement ON agreement.version=app.policy_version
 WHERE m.singleton AND m.legally_approved AND p.legal_consent_policy_approved
 AND agreement.approved AND agreement.guardian_legal_approved
 AND app.consent_snapshot->>'approved'='true'
 AND app.terms_version=agreement.terms_version AND app.privacy_version=agreement.privacy_version
 AND app.plan='B' AND oomniah_agents.age_on(app.dob) BETWEEN g.minimum_age AND g.maximum_age
$mechanism$;

CREATE OR REPLACE FUNCTION oomniah_agents.guardian_electronic_valid(app oomniah_agents.applications)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $valid$
 SELECT app.guardian_manual_identity_state='approved' AND oomniah_agents.review_documents_complete(app,true) AND EXISTS(
  SELECT FROM oomniah_agents.guardian_electronic_consents c
  JOIN oomniah_agents.documents d ON d.id=c.evidence_id AND d.application_id=app.id
   AND d.document_version=c.evidence_version AND d.is_current AND d.kind='guardian_consent_video'
   AND d.review_state='accepted' AND NOT d.replacement_required
  WHERE c.application_id=app.id AND c.superseded_at IS NULL AND c.case_state='open'
   AND c.snapshot IS NOT NULL AND c.decision='accepted' AND c.responded_at<=c.expires_at
   AND c.mechanism_version=oomniah_agents.guardian_electronic_mechanism(app)
   AND c.policy_version=app.policy_version AND c.plan='B' AND c.percent=app.agent_percent
   AND c.snapshot->>'terms_version'=app.terms_version AND c.snapshot->>'privacy_version'=app.privacy_version
   AND c.snapshot->>'guardian_name'=app.guardian_name AND c.snapshot->>'guardian_relationship'=app.guardian_relationship
   AND NOT EXISTS(SELECT FROM unnest(c.required_evidence) AS required(kind) WHERE NOT EXISTS(
    SELECT FROM oomniah_agents.guardian_evidence e WHERE e.consent_id=c.id AND e.kind=required.kind AND e.state='accepted'))
 )
$valid$;

CREATE FUNCTION oomniah_agents.guardian_case_details(app oomniah_agents.applications)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $details$
 SELECT (SELECT jsonb_build_object(
  'status',CASE WHEN c.case_state='correction_requested' THEN c.case_state WHEN c.decision IS NOT NULL THEN c.decision
   WHEN c.expires_at<=statement_timestamp() THEN 'expired' WHEN c.mail_failed_at IS NOT NULL THEN 'mail_failed'
   WHEN c.mailed_at IS NOT NULL THEN 'sent' ELSE 'prepared' END,
  'mail_at',c.mailed_at,'expires_at',c.expires_at,'responded_at',c.responded_at,
  'version',c.policy_version,'terms_version',c.snapshot->>'terms_version','privacy_version',c.snapshot->>'privacy_version',
  'mechanism',c.mechanism_version,'email',c.guardian_email,'reference',c.verification_reference,
  'guardian_name',c.snapshot->>'guardian_name','guardian_relationship',c.snapshot->>'guardian_relationship',
  'percent',c.percent,'video_id',c.evidence_id,'required',c.required_evidence,'correction_kind',c.correction_kind,
  'evidence',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'state',e.state) ORDER BY e.kind)
   FROM oomniah_agents.guardian_evidence e WHERE e.consent_id=c.id),'[]'))
  FROM oomniah_agents.guardian_electronic_consents c WHERE c.application_id=app.id AND c.superseded_at IS NULL AND c.snapshot IS NOT NULL)
$details$;

CREATE FUNCTION public.oomniah_agent_guardian_admin_v2(p_revision bigint,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $admin$
DECLARE
 app oomniah_agents.applications;
 existing oomniah_agents.guardian_electronic_consents;
 evidence oomniah_agents.guardian_evidence;
 procedure oomniah_agents.guardian_procedures;
 agreement oomniah_agents.policy;
 recipient text:=lower(btrim(p_data->>'email'));
 proof_reference text:=btrim(p_data->>'verification_reference');
 hash text:=p_data->>'hash';
 required text[];
 case_id uuid;
 choice text:=p_data->>'decision';
BEGIN
 PERFORM oomniah_staff.context(p_revision,true);
 SELECT * INTO STRICT app FROM oomniah_agents.applications WHERE id=(p_data->>'application_id')::uuid FOR UPDATE;
 PERFORM oomniah_agents.review_permission('agents.review_identity',app.branch_id,app.user_id);
 SELECT * INTO existing FROM oomniah_agents.guardian_electronic_consents
  WHERE application_id=app.id AND superseded_at IS NULL FOR UPDATE;

 IF p_action='delivery' THEN
  IF existing.token_hash IS DISTINCT FROM hash OR existing.snapshot IS NULL THEN RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';END IF;
  UPDATE oomniah_agents.guardian_electronic_consents SET
   mailed_at=CASE WHEN p_data->>'sent'='true' THEN clock_timestamp() ELSE mailed_at END,
   mail_failed_at=CASE WHEN p_data->>'sent'='true' THEN NULL ELSE clock_timestamp() END WHERE id=existing.id;
  RETURN '{}'::jsonb;
 END IF;
 IF p_action='evidence_view' THEN
  SELECT * INTO evidence FROM oomniah_agents.guardian_evidence e WHERE e.consent_id=existing.id AND e.id=(p_data->>'id')::uuid;
  IF evidence.id IS NULL THEN RAISE EXCEPTION 'GUARDIAN_EVIDENCE_REQUIRED';END IF;
  INSERT INTO oomniah_agents.preaccount_events(application_id,actor_id,action,details)
   VALUES(app.id,auth.uid(),'guardian_evidence_viewed',jsonb_build_object('evidence_id',evidence.id,'kind',evidence.kind));
  RETURN jsonb_build_object('path',evidence.object_path);
 END IF;
 IF app.review_revision IS DISTINCT FROM (p_data->>'expected_revision')::bigint THEN RAISE EXCEPTION 'REVIEW_REVISION_CONFLICT'; END IF;
 SELECT * INTO procedure FROM oomniah_agents.guardian_procedures WHERE version=oomniah_agents.guardian_electronic_mechanism(app);
 IF procedure.version IS NULL THEN RAISE EXCEPTION 'GUARDIAN_PROCEDURE_UNAPPROVED'; END IF;
 IF app.state NOT IN ('pending_admin_approval','reupload_requested') OR app.guardian_manual_identity_state<>'approved'
  OR NOT oomniah_agents.review_documents_complete(app,true) THEN RAISE EXCEPTION 'GUARDIAN_IDENTITY_INCOMPLETE'; END IF;
 IF p_action='evidence_review' THEN
  SELECT * INTO evidence FROM oomniah_agents.guardian_evidence e WHERE e.consent_id=existing.id AND e.id=(p_data->>'id')::uuid FOR UPDATE;
  IF evidence.id IS NULL OR existing.decision IS DISTINCT FROM 'accepted' OR choice NOT IN ('accepted','replacement_requested') OR choice IS NULL
   OR app.guardian_manual_consent_state='approved' THEN RAISE EXCEPTION 'GUARDIAN_EVIDENCE_REQUIRED'; END IF;
  IF evidence.state=choice THEN RETURN '{}'::jsonb;END IF;
  UPDATE oomniah_agents.guardian_evidence SET state=choice,reviewed_by=auth.uid(),reviewed_at=clock_timestamp() WHERE id=evidence.id;
  IF choice='replacement_requested' THEN
   UPDATE oomniah_agents.guardian_electronic_consents SET case_state='correction_requested',correction_kind=evidence.kind WHERE id=existing.id;
  END IF;
  UPDATE oomniah_agents.applications SET review_revision=review_revision+1 WHERE id=app.id;
  INSERT INTO oomniah_agents.preaccount_events(application_id,actor_id,action,details)
   VALUES(app.id,auth.uid(),'guardian_evidence_reviewed',jsonb_build_object('evidence_id',evidence.id,'kind',evidence.kind,'decision',choice));
  RETURN '{}'::jsonb;
 END IF;
 IF p_action<>'issue' THEN RAISE EXCEPTION 'UNKNOWN_REVIEW_ACTION';END IF;

 IF p_data->'verified' IS DISTINCT FROM 'true'::jsonb OR coalesce(recipient,'') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  OR length(recipient)>254 OR coalesce(length(proof_reference),0) NOT BETWEEN 6 AND 160
  OR coalesce(hash,'') !~ '^[a-f0-9]{64}$'
  OR nullif(btrim(app.guardian_name),'') IS NULL OR nullif(btrim(app.guardian_relationship),'') IS NULL
  OR EXISTS(SELECT FROM oomniah_agents.invites i WHERE i.id=app.invite_id AND lower(i.email)=recipient)
  OR EXISTS(SELECT FROM oomniah_agents.preaccounts p WHERE p.application_id=app.id AND lower(p.email)=recipient)
  OR EXISTS(SELECT FROM auth.users u WHERE u.id=app.user_id AND lower(u.email)=recipient) THEN
  RAISE EXCEPTION 'GUARDIAN_CHANNEL_REQUIRED';
 END IF;
 IF jsonb_typeof(p_data->'evidence') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'GUARDIAN_EVIDENCE_REQUIRED';END IF;
 SELECT coalesce(array_agg(DISTINCT kind ORDER BY kind),'{}') INTO required
 FROM unnest(procedure.required_evidence||ARRAY(SELECT jsonb_array_elements_text(p_data->'evidence'))) kind;
 IF NOT(required<@ARRAY['relationship_proof','official_permission','formal_signature']::text[]) THEN RAISE EXCEPTION 'GUARDIAN_EVIDENCE_REQUIRED';END IF;
 IF existing.decision='declined' AND existing.policy_version=app.policy_version THEN RAISE EXCEPTION 'GUARDIAN_CONSENT_DECLINED';END IF;
 IF existing.decision='accepted' AND existing.policy_version=app.policy_version AND existing.mechanism_version=procedure.version
  AND existing.case_state='open' AND NOT EXISTS(SELECT FROM oomniah_agents.documents d
   WHERE d.id=existing.evidence_id AND (d.replacement_required OR NOT d.is_current)) THEN
  RAISE EXCEPTION 'GUARDIAN_CONSENT_ALREADY_RECORDED';
 END IF;
 IF existing.token_hash=hash THEN
  IF existing.guardian_email IS DISTINCT FROM recipient OR existing.verification_reference IS DISTINCT FROM proof_reference
   OR existing.required_evidence IS DISTINCT FROM required OR existing.expires_at<=statement_timestamp() OR existing.decision IS NOT NULL
   OR existing.mechanism_version IS DISTINCT FROM procedure.version OR existing.policy_version IS DISTINCT FROM app.policy_version
  THEN RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';END IF;
  RETURN jsonb_build_object('email',recipient,'already_sent',existing.mailed_at IS NOT NULL);
 END IF;
 IF EXISTS(SELECT FROM oomniah_agents.guardian_electronic_consents WHERE token_hash=hash) THEN RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';END IF;
 SELECT * INTO STRICT agreement FROM oomniah_agents.policy WHERE version=app.policy_version;
 UPDATE oomniah_agents.guardian_electronic_consents SET superseded_at=statement_timestamp() WHERE id=existing.id;
 INSERT INTO oomniah_agents.guardian_electronic_consents(application_id,policy_version,mechanism_version,plan,percent,
  guardian_email,verification_reference,actor_id,token_hash,expires_at,snapshot,required_evidence)
 VALUES(app.id,app.policy_version,procedure.version,'B',app.agent_percent,recipient,proof_reference,auth.uid(),hash,statement_timestamp()+interval '24 hours',
  jsonb_build_object('application_id',app.id,'applicant_name',app.full_name,'guardian_name',app.guardian_name,
   'guardian_relationship',app.guardian_relationship,'version',app.policy_version,'text',agreement.draft_text,
   'terms_version',app.terms_version,'privacy_version',app.privacy_version,'financial_contract',agreement.financial_contract_version,
   'mechanism_version',procedure.version,'plan','B','percent',app.agent_percent),required) RETURNING id INTO case_id;
 IF existing.guardian_email=recipient AND existing.verification_reference=proof_reference
  AND existing.snapshot->>'guardian_name'=app.guardian_name AND existing.snapshot->>'guardian_relationship'=app.guardian_relationship
  AND existing.mechanism_version=procedure.version AND existing.policy_version=app.policy_version AND existing.percent=app.agent_percent THEN
  INSERT INTO oomniah_agents.guardian_evidence(consent_id,kind,object_path,sha256,size_bytes,state,reviewed_by,reviewed_at)
   SELECT case_id,e.kind,e.object_path,e.sha256,e.size_bytes,e.state,e.reviewed_by,e.reviewed_at FROM oomniah_agents.guardian_evidence e
   WHERE e.consent_id=existing.id AND e.kind=ANY(required) AND e.state<>'replacement_requested';
  UPDATE oomniah_agents.guardian_electronic_consents SET evidence_id=existing.evidence_id,evidence_version=existing.evidence_version
   WHERE id=case_id AND EXISTS(SELECT FROM oomniah_agents.documents d WHERE d.id=existing.evidence_id AND d.is_current AND NOT d.replacement_required);
 END IF;
 UPDATE oomniah_agents.applications SET guardian_manual_consent_state='pending' WHERE id=app.id;
 INSERT INTO oomniah_agents.preaccount_events(application_id,actor_id,action,details)
  VALUES(app.id,auth.uid(),'guardian_electronic_issued',jsonb_build_object('consent_id',case_id,'mechanism_version',procedure.version,'policy_version',app.policy_version));
 RETURN jsonb_build_object('email',recipient,'already_sent',false);
END $admin$;
REVOKE ALL ON FUNCTION public.oomniah_agent_guardian_admin_v2(bigint,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_agent_guardian_admin_v2(bigint,text,jsonb) TO authenticated;


CREATE FUNCTION public.oomniah_agent_guardian_service_v2(p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $service$
DECLARE
 app oomniah_agents.applications;
 entry oomniah_agents.guardian_electronic_consents;
 application uuid;
 link_hash text:=p_data->>'hash';
 session_digest text:=p_data->>'session';
 upload_kind text:=p_data->>'kind';
 upload_mime text:=p_data->>'mime';
 upload_id uuid;
 upload_path text;
 version_num int;
 choice text:=p_data->>'decision';
 result jsonb;
 now_at timestamptz:=statement_timestamp();
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'GATEWAY_ONLY';END IF;
 IF coalesce(link_hash,session_digest,'') !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';END IF;
 SELECT c.application_id INTO application FROM oomniah_agents.guardian_electronic_consents c
 WHERE (link_hash IS NOT NULL AND c.token_hash=link_hash) OR (link_hash IS NULL AND c.session_hash=session_digest);
 IF application IS NULL THEN RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';END IF;
 SELECT * INTO STRICT app FROM oomniah_agents.applications WHERE id=application FOR UPDATE;
 SELECT * INTO STRICT entry FROM oomniah_agents.guardian_electronic_consents c
 WHERE (link_hash IS NOT NULL AND c.token_hash=link_hash) OR (link_hash IS NULL AND c.session_hash=session_digest) FOR UPDATE;
 IF entry.superseded_at IS NOT NULL OR entry.snapshot IS NULL THEN RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';END IF;
 IF entry.decision IS NOT NULL THEN
  IF p_action='respond' AND link_hash IS NULL AND entry.session_until>now_at AND entry.decision=choice THEN
   RETURN jsonb_build_object('decision',entry.decision,'receipt',entry.snapshot);
  END IF;
  RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';
 END IF;
 IF entry.expires_at<=now_at OR entry.mailed_at IS NULL OR entry.case_state<>'open'
  OR entry.policy_version<>app.policy_version OR entry.percent<>app.agent_percent
  OR entry.snapshot->>'guardian_name' IS DISTINCT FROM app.guardian_name
  OR entry.snapshot->>'guardian_relationship' IS DISTINCT FROM app.guardian_relationship
  OR app.state NOT IN ('pending_admin_approval','reupload_requested') OR app.guardian_manual_identity_state<>'approved'
  OR NOT oomniah_agents.review_documents_complete(app,true)
  OR entry.mechanism_version IS DISTINCT FROM oomniah_agents.guardian_electronic_mechanism(app) THEN
  RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';
 END IF;
 IF p_action='challenge' AND link_hash IS NOT NULL THEN
  IF entry.code_expires_at>now_at+interval '9 minutes' THEN RAISE EXCEPTION 'GUARDIAN_CODE_COOLDOWN'; END IF;
  IF coalesce(p_data->>'code_hash','') !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'GUARDIAN_CODE_INVALID';END IF;
  UPDATE oomniah_agents.guardian_electronic_consents SET code_hash=p_data->>'code_hash',
   code_expires_at=now_at+interval '10 minutes',code_attempts=0 WHERE id=entry.id;
  RETURN jsonb_build_object('email',entry.guardian_email);
 END IF;
 IF p_action='invalidate_challenge' AND link_hash IS NOT NULL THEN
  UPDATE oomniah_agents.guardian_electronic_consents SET code_hash=NULL,code_expires_at=NULL
   WHERE id=entry.id AND code_hash=p_data->>'code_hash';
  RETURN '{}'::jsonb;
 END IF;
 IF p_action='verify' AND link_hash IS NOT NULL THEN
  IF coalesce(p_data->>'session','') !~ '^[a-f0-9]{64}$' OR entry.code_hash IS NULL
   OR entry.code_expires_at<=now_at OR entry.code_attempts>=5 THEN RETURN '{"verified":false}'; END IF;
  IF entry.code_hash IS DISTINCT FROM p_data->>'code_hash' THEN
   UPDATE oomniah_agents.guardian_electronic_consents SET code_attempts=code_attempts+1 WHERE id=entry.id;
   RETURN '{"verified":false}';
  END IF;
  UPDATE oomniah_agents.guardian_electronic_consents SET session_hash=p_data->>'session',
   session_until=least(entry.expires_at,now_at+interval '45 minutes'),code_hash=NULL,code_expires_at=NULL
   WHERE id=entry.id;
  RETURN '{"verified":true}';
 END IF;
 IF link_hash IS NOT NULL THEN RAISE EXCEPTION 'GUARDIAN_VERIFICATION_REQUIRED';END IF;
 IF entry.session_until IS NULL OR entry.session_until<=now_at THEN RAISE EXCEPTION 'GUARDIAN_VERIFICATION_REQUIRED';END IF;
 IF p_action='open' THEN
  RETURN entry.snapshot||jsonb_build_object('required',entry.required_evidence,
   'video_present',EXISTS(SELECT FROM oomniah_agents.documents d WHERE d.id=entry.evidence_id AND d.is_current AND NOT d.replacement_required),
   'uploaded',ARRAY(SELECT e.kind FROM oomniah_agents.guardian_evidence e WHERE e.consent_id=entry.id));
 END IF;
 IF p_action IN ('prepare','commit') THEN
  IF upload_kind='guardian_consent_video' THEN
   IF upload_mime IS NULL OR upload_mime NOT IN ('video/mp4','video/webm') THEN RAISE EXCEPTION 'INVALID_DOCUMENT';END IF;
   IF EXISTS(SELECT FROM oomniah_agents.documents d WHERE d.id=entry.evidence_id AND d.is_current AND NOT d.replacement_required) THEN
    RAISE EXCEPTION 'GUARDIAN_EVIDENCE_PRESENT';
   END IF;
  ELSIF upload_kind IS NULL OR NOT(upload_kind=ANY(entry.required_evidence)) OR coalesce(upload_mime,'') NOT IN ('image/png','application/pdf') THEN
   RAISE EXCEPTION 'INVALID_DOCUMENT';
  ELSIF EXISTS(SELECT FROM oomniah_agents.guardian_evidence e WHERE e.consent_id=entry.id AND e.kind=upload_kind) THEN
   RAISE EXCEPTION 'GUARDIAN_EVIDENCE_PRESENT';
  END IF;
  upload_id:=(p_data->>'id')::uuid;
  IF upload_id IS NULL THEN RAISE EXCEPTION 'INVALID_DOCUMENT';END IF;
  upload_path:=app.id::text||'/guardian/'||upload_id::text||CASE upload_mime WHEN 'video/mp4' THEN '.mp4' WHEN 'video/webm' THEN '.webm' WHEN 'application/pdf' THEN '.pdf' ELSE '.png' END;
  IF p_action='prepare' THEN RETURN jsonb_build_object('path',upload_path);END IF;
  IF p_data->>'path' IS DISTINCT FROM upload_path OR coalesce(p_data->>'sha256','')!~'^[a-f0-9]{64}$'
   OR NOT EXISTS(SELECT FROM storage.objects WHERE bucket_id='agent_identity_private_v1' AND name=upload_path
    AND metadata->>'mimetype'=upload_mime AND (metadata->>'size')::bigint=(p_data->>'size')::bigint) THEN
   RAISE EXCEPTION 'INVALID_DOCUMENT';
  END IF;
  IF upload_kind='guardian_consent_video' THEN
   IF (p_data->>'size')::int NOT BETWEEN 1 AND 20971520 THEN RAISE EXCEPTION 'INVALID_DOCUMENT';END IF;
   SELECT coalesce(max(document_version),0)+1 INTO version_num FROM oomniah_agents.documents
    WHERE application_id=app.id AND kind='guardian_consent_video';
   UPDATE oomniah_agents.documents SET is_current=false WHERE application_id=app.id AND kind='guardian_consent_video' AND is_current;
   INSERT INTO oomniah_agents.documents(id,application_id,owner_id,kind,object_path,sha256,size_bytes,document_version)
    VALUES(upload_id,app.id,app.user_id,upload_kind,upload_path,p_data->>'sha256',(p_data->>'size')::int,version_num);
   INSERT INTO oomniah_agents.private_media(document_id,mime) VALUES(upload_id,upload_mime);
   UPDATE oomniah_agents.guardian_electronic_consents SET evidence_id=upload_id,evidence_version=version_num WHERE id=entry.id;
  ELSE
   INSERT INTO oomniah_agents.guardian_evidence(consent_id,kind,id,object_path,sha256,size_bytes)
    VALUES(entry.id,upload_kind,upload_id,upload_path,p_data->>'sha256',(p_data->>'size')::int);
  END IF;
  UPDATE oomniah_agents.applications SET review_revision=review_revision+1 WHERE id=app.id;
  INSERT INTO oomniah_agents.preaccount_events(application_id,action,details)
   VALUES(app.id,'guardian_evidence_uploaded',jsonb_build_object('consent_id',entry.id,'evidence_id',upload_id,'kind',upload_kind));
  RETURN '{"uploaded":true}';
 END IF;
 IF p_action<>'respond' OR coalesce(choice,'') NOT IN ('accepted','declined') OR p_data->>'version' IS DISTINCT FROM entry.policy_version
  OR p_data->'confirmed' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'GUARDIAN_DECISION_REQUIRED';END IF;
 IF choice='accepted' AND (
  NOT EXISTS(SELECT FROM oomniah_agents.documents d WHERE d.id=entry.evidence_id AND d.document_version=entry.evidence_version
   AND d.is_current AND NOT d.replacement_required)
  OR EXISTS(SELECT FROM unnest(entry.required_evidence) AS required(kind) WHERE NOT EXISTS(
   SELECT FROM oomniah_agents.guardian_evidence e WHERE e.consent_id=entry.id AND e.kind=required.kind AND e.state<>'replacement_requested'))
 ) THEN RAISE EXCEPTION 'GUARDIAN_EVIDENCE_REQUIRED';END IF;
 result:=entry.snapshot||jsonb_build_object('consent_id',entry.id,'date',clock_timestamp(),'decision',choice,
  'video', (SELECT jsonb_build_object('id',d.id,'version',d.document_version,'sha256',d.sha256) FROM oomniah_agents.documents d WHERE d.id=entry.evidence_id),
  'evidence',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'sha256',e.sha256) ORDER BY e.kind)
   FROM oomniah_agents.guardian_evidence e WHERE e.consent_id=entry.id),'[]'));
 UPDATE oomniah_agents.guardian_electronic_consents SET decision=choice,responded_at=(result->>'date')::timestamptz,
  snapshot=result,code_hash=NULL,code_expires_at=NULL WHERE id=entry.id;
 UPDATE oomniah_agents.applications SET review_revision=review_revision+1 WHERE id=app.id;
 INSERT INTO oomniah_agents.preaccount_events(application_id,action,document_id,document_version,details)
  VALUES(app.id,'guardian_electronic_response',entry.evidence_id,entry.evidence_version,
   jsonb_build_object('consent_id',entry.id,'decision',choice,'policy_version',entry.policy_version,'mechanism_version',entry.mechanism_version));
 RETURN jsonb_build_object('decision',choice,'receipt',result);
END $service$;
REVOKE ALL ON FUNCTION public.oomniah_agent_guardian_service_v2(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_agent_guardian_service_v2(text,jsonb) TO service_role;

-- Retire the earlier link-only write and call paths without removing their history.
REVOKE EXECUTE ON FUNCTION public.oomniah_agent_guardian_issue_v1(bigint,jsonb) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.oomniah_guardian_call_v2(jsonb) FROM authenticated;
CREATE OR REPLACE FUNCTION oomniah_agents.guardian_electronic_response(action text,data jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $legacy$
BEGIN
 RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';
END $legacy$;

DO $adapt$
DECLARE
 review text:=pg_get_functiondef('public.oomniah_agent_review_v2(text,jsonb)'::regprocedure);
 documents text:=pg_get_functiondef('public.oomniah_agent_review_19b2_internal(text,jsonb)'::regprocedure);
 setup text:=pg_get_functiondef('public.oomniah_agent_preaccount_review_v1(bigint,text,jsonb)'::regprocedure);
 applicant text:=pg_get_functiondef('oomniah_agents.preaccount_service(text,jsonb)'::regprocedure);
 review_at constant text:=$old$'guardian_electronic_accepted',oomniah_agents.guardian_electronic_valid(application),$old$;
 accept_at constant text:=$old$IF i.fixed_plan IS NOT NULL AND ctx.email IS DISTINCT FROM lower(i.email) THEN$old$;
 setup_at constant text:=$old$IF action='pre_setup_claim' THEN UPDATE$old$;
 document_at constant text:=$old$ AND NOT(kind='guardian_consent_video' AND oomniah_agents.age_on(a.dob)<18)$old$;
 reset_identity constant text:=$old$UPDATE oomniah_agents.applications SET manual_identity_state='pending',guardian_manual_identity_state='pending',guardian_manual_consent_state='pending' WHERE id=app.id;$old$;
 before_submit constant text:=$old$OR d.kind='guardian_consent_video'$old$;
BEGIN
 IF strpos(review,review_at)=0 OR strpos(setup,accept_at)=0 OR strpos(applicant,setup_at)=0
  OR strpos(documents,reset_identity)=0 OR strpos(applicant,document_at)=0 OR strpos(applicant,before_submit)=0 THEN
  RAISE EXCEPTION 'AGENTS_FINAL_03_PREACCOUNT_CONTRACT';
 END IF;
 EXECUTE replace(documents,reset_identity,$new$
     IF doc.kind='guardian_consent_video' AND EXISTS(SELECT FROM oomniah_agents.guardian_electronic_consents c
      WHERE c.application_id=app.id AND c.evidence_id=doc.id AND c.superseded_at IS NULL AND c.snapshot IS NOT NULL) THEN
      UPDATE oomniah_agents.applications SET guardian_manual_consent_state='pending' WHERE id=app.id;
     ELSE
      UPDATE oomniah_agents.applications SET manual_identity_state='pending',guardian_manual_identity_state='pending',
       guardian_manual_consent_state='pending' WHERE id=app.id;
     END IF;
 $new$);
 EXECUTE replace(review,review_at,review_at||$new$
    'guardian_case',CASE WHEN oomniah_agents.age_on(application.dob)<18 THEN oomniah_agents.guardian_case_details(application) END,
$new$);
 EXECUTE replace(setup,accept_at,$new$
 IF oomniah_agents.age_on(a.dob)<18 AND (
  NOT oomniah_agents.guardian_electronic_valid(a) OR a.guardian_manual_consent_state<>'approved'
  OR ctx.plan IS DISTINCT FROM 'B' OR percent IS DISTINCT FROM a.agent_percent OR ctx.email IS DISTINCT FROM lower(i.email)
  OR a.manual_identity_state<>'approved' OR NOT oomniah_agents.review_documents_complete(a,false)) THEN
  RAISE EXCEPTION 'GUARDIAN_APPROVAL_REQUIRED';
 END IF;
 $new$||accept_at);
 EXECUTE replace(replace(replace(applicant,document_at,''),before_submit,''),setup_at,$new$
  IF oomniah_agents.age_on(a.dob)<18 AND (NOT oomniah_agents.guardian_electronic_valid(a)
   OR a.guardian_manual_consent_state<>'approved') THEN RAISE EXCEPTION 'GUARDIAN_APPROVAL_REQUIRED';END IF;
  IF action='pre_setup_claim' THEN UPDATE$new$);
END $adapt$;

REVOKE ALL ON FUNCTION oomniah_agents.guardian_case_details(oomniah_agents.applications) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION oomniah_agents.guardian_minor_terms() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;

