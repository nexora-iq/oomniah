BEGIN;
SET LOCAL lock_timeout='5s';

DO $release$
BEGIN
 IF current_setting('oomniah.agent_ux_01_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'AGENT_UX_01_MIGRATION_APPROVAL_REQUIRED';
 END IF;
END $release$;

ALTER TABLE oomniah_agents.invites ALTER COLUMN email DROP NOT NULL,
 ADD COLUMN one_link_request uuid UNIQUE,
 ADD COLUMN one_link_encrypted jsonb,
 ADD COLUMN original_link_encrypted jsonb,
 ADD CONSTRAINT one_link_invite_shape CHECK (
  (one_link_request IS NULL AND one_link_encrypted IS NULL AND email IS NOT NULL)
  OR (one_link_request IS NOT NULL AND one_link_encrypted IS NOT NULL AND agent_percent_a=agent_percent_b AND fixed_plan IS NULL)
 );

CREATE TABLE oomniah_agents.enrollment_drafts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 invite_id uuid NOT NULL REFERENCES oomniah_agents.invites(id),
 browser_digest text NOT NULL UNIQUE CHECK(browser_digest~'^[a-f0-9]{64}$'),
 email text NOT NULL,
 data jsonb,
 code_digest text,
 code_until timestamptz,
 failed_codes int NOT NULL DEFAULT 0,
 verified_at timestamptz,
 session_digest text UNIQUE,
 session_until timestamptz,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE oomniah_agents.enrollment_files (
 draft_id uuid NOT NULL REFERENCES oomniah_agents.enrollment_drafts(id) ON DELETE CASCADE,
 kind text NOT NULL,
 id uuid NOT NULL UNIQUE,
 path text NOT NULL UNIQUE,
 digest text NOT NULL CHECK(digest~'^[a-f0-9]{64}$'),
 size_bytes int NOT NULL CHECK(size_bytes BETWEEN 1 AND 5242880),
 PRIMARY KEY(draft_id,kind)
);
CREATE TABLE oomniah_agents.enrollment_reviews (
 application_id uuid PRIMARY KEY REFERENCES oomniah_agents.applications(id),
 state text NOT NULL CHECK(state IN('correction','approved','completed')),
 request_id uuid NOT NULL UNIQUE,
 actor_id uuid NOT NULL,
 actor_revision bigint NOT NULL,
 app_revision bigint NOT NULL,
 fields text[] NOT NULL DEFAULT '{}',
 reason text,
 evidence jsonb NOT NULL,
 approval_at timestamptz,
 auth_claim uuid,
 account_id uuid NOT NULL DEFAULT gen_random_uuid(),
 guardian_email text,
 guardian_father text
);

CREATE TABLE oomniah_agents.enrollment_guardian_channels (
 application_id uuid PRIMARY KEY REFERENCES oomniah_agents.applications(id),
 email text NOT NULL,
 father_name text NOT NULL
);
ALTER TABLE oomniah_agents.enrollment_guardian_channels ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON oomniah_agents.enrollment_guardian_channels FROM PUBLIC,anon,authenticated,service_role;

ALTER TABLE oomniah_agents.enrollment_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE oomniah_agents.enrollment_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE oomniah_agents.enrollment_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON oomniah_agents.enrollment_drafts,oomniah_agents.enrollment_files,oomniah_agents.enrollment_reviews
 FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION oomniah_agents.enrollment_eligible(dob date,policy text)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $eligible$
 SELECT CASE WHEN dob IS NULL OR NOT isfinite(dob) OR dob>(statement_timestamp() AT TIME ZONE 'Asia/Baghdad')::date THEN false
 WHEN oomniah_agents.age_on(dob)>=18 THEN true
 WHEN oomniah_agents.age_on(dob)<15 THEN false
 ELSE EXISTS(
  SELECT FROM oomniah_agents.guardian_procedures g
  JOIN oomniah_agents.manual_guardian_policy m ON m.singleton AND m.legally_approved AND m.mechanism_version=g.version AND m.legal_reference=g.legal_reference
  JOIN oomniah_agents.guardian_call_policy c ON c.singleton AND c.legal_consent_policy_approved AND c.procedure_version=g.version
  JOIN oomniah_agents.policy p ON p.version=g.policy_version AND p.approved AND p.guardian_legal_approved
  WHERE g.policy_version=policy AND oomniah_agents.age_on(dob) BETWEEN g.minimum_age AND g.maximum_age
 ) END
$eligible$;

CREATE FUNCTION public.oomniah_enrollment_invite_v1(p_revision bigint,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $invite$
DECLARE invitation oomniah_agents.invites; bid uuid; percent numeric; rid uuid;
 v jsonb:=oomniah_agents.current_onboarding_agreement();
BEGIN
 PERFORM oomniah_staff.context(p_revision,true);
 IF p_action IN('get','cancel') THEN
  SELECT * INTO invitation FROM oomniah_agents.invites WHERE id=(p_data->>'id')::uuid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVITE_UNAVAILABLE';END IF;
  PERFORM oomniah_agents.review_permission('agents.invite',invitation.review_branch_id);
  IF p_action='cancel' THEN
   IF invitation.one_link_request IS NULL OR invitation.state NOT IN('issued','opened','cancelled')
    OR EXISTS(SELECT FROM oomniah_agents.applications a WHERE a.invite_id=invitation.id) THEN RAISE EXCEPTION 'APPLICATION_LOCKED';END IF;
   IF invitation.state='cancelled' THEN RETURN '{"cancelled":true}';END IF;
   UPDATE oomniah_agents.invites SET state='cancelled' WHERE id=invitation.id;
   INSERT INTO oomniah_agents.audit(actor_id,action,entity_id) VALUES(auth.uid(),'one_link_invite_cancelled',invitation.id);
   RETURN '{"cancelled":true}';
  END IF;
  IF coalesce(invitation.one_link_encrypted,invitation.original_link_encrypted) IS NULL OR invitation.state='cancelled' THEN RAISE EXCEPTION 'ORIGINAL_INVITE_REQUIRED';END IF;
  IF invitation.expires_at<=statement_timestamp() AND invitation.state IN('issued','opened') THEN RAISE EXCEPTION 'INVITE_UNAVAILABLE';END IF;
  RETURN jsonb_build_object('id',invitation.id,'encrypted',coalesce(invitation.one_link_encrypted,invitation.original_link_encrypted),
   'request_id',invitation.one_link_request,'token_hash',invitation.token_hash,'expires_at',invitation.expires_at);
 END IF;
 IF p_action<>'create' OR v IS NULL OR coalesce(p_data->>'percent','')!~'^\d{1,3}(\.\d{1,2})?$'
  OR coalesce(p_data->>'hash','')!~'^[0-9a-f]{64}$' OR jsonb_typeof(p_data->'encrypted') IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION 'INVALID_INVITE';
 END IF;
 rid:=(p_data->>'request_id')::uuid;percent:=(p_data->>'percent')::numeric;
 IF rid IS NULL OR percent NOT BETWEEN 0 AND 100 THEN RAISE EXCEPTION 'INVALID_INVITE';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('one-link-invite:'||rid::text,0));
 SELECT * INTO invitation FROM oomniah_agents.invites WHERE one_link_request=rid;
 IF FOUND THEN
  PERFORM oomniah_agents.review_permission('agents.invite',invitation.review_branch_id);
  IF invitation.created_by IS DISTINCT FROM auth.uid() OR invitation.agent_percent_a<>percent OR invitation.state='cancelled' THEN
   RAISE EXCEPTION 'INVITE_REQUEST_CONFLICT';END IF;
 ELSE
  bid:=oomniah_agents.commercial_context_075(NULL,'agents.invite');
  INSERT INTO oomniah_agents.invites(email,token_hash,state,expires_at,created_by,policy_version,
    agent_percent_a,agent_percent_b,review_branch_id,one_link_request,one_link_encrypted)
   VALUES(NULL,p_data->>'hash','issued',statement_timestamp()+interval '7 days',auth.uid(),v->>'version',
    percent,percent,bid,rid,p_data->'encrypted') RETURNING * INTO invitation;
  INSERT INTO oomniah_agents.audit(actor_id,action,entity_id) VALUES(auth.uid(),'one_link_invite_created',invitation.id);
 END IF;
 RETURN jsonb_build_object('id',invitation.id,'encrypted',invitation.one_link_encrypted,'request_id',rid,'expires_at',invitation.expires_at);
END $invite$;

CREATE FUNCTION oomniah_agents.enrollment_status(app oomniah_agents.applications,draft oomniah_agents.enrollment_drafts)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $status$
 SELECT jsonb_build_object(
 'state',CASE
  WHEN app.id IS NULL THEN 'enrollment'
  WHEN app.state='active' AND r.state='completed' THEN 'complete'
  WHEN app.user_id IS NOT NULL THEN 'existing_account'
  WHEN app.state IN('rejected','suspended') THEN 'locked'
  WHEN r.state='correction' THEN 'correction'
  WHEN r.state='approved' THEN 'password'
  WHEN app.consent_snapshot->>'approved' IS DISTINCT FROM 'true'
    OR app.policy_version IS DISTINCT FROM oomniah_agents.current_onboarding_agreement()->>'version' THEN 'agreement'
  WHEN NOT oomniah_agents.enrollment_eligible(app.dob,app.policy_version) THEN 'legal'
  WHEN app.registered_as_minor AND NOT EXISTS(SELECT FROM oomniah_agents.guardian_electronic_consents c
   WHERE c.application_id=app.id AND c.superseded_at IS NULL AND c.decision='accepted' AND c.snapshot IS NOT NULL) THEN 'guardian'
  WHEN app.state='provisioning' THEN 'documents'
  ELSE 'review' END,
 'application_id',app.id,'name',app.full_name,'email',draft.email,'minor',coalesce(app.registered_as_minor,false),
 'required',CASE WHEN app.id IS NOT NULL THEN oomniah_agents.requirements(app) END,
 'saved',ARRAY(SELECT d.kind FROM oomniah_agents.documents d WHERE d.application_id=app.id AND d.is_current AND NOT d.replacement_required),
 'reason',CASE WHEN r.state='correction' THEN r.reason END,
 'fields',CASE WHEN r.state='correction' THEN r.fields END,
 'basic',CASE WHEN r.state='correction' THEN jsonb_build_object('full_name',app.full_name,'phone',app.phone) END,
 'agreement',oomniah_agents.current_onboarding_agreement()
 ) FROM (SELECT 1) x LEFT JOIN oomniah_agents.enrollment_reviews r ON r.application_id=app.id
$status$;


CREATE FUNCTION public.oomniah_enrollment_service_v1(p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $service$
<<enrollment_service>> DECLARE
 invitation oomniah_agents.invites; app oomniah_agents.applications; draft oomniah_agents.enrollment_drafts;
 approval oomniah_agents.enrollment_reviews; doc oomniah_agents.documents; file oomniah_agents.enrollment_files;
 edition jsonb:=oomniah_agents.current_onboarding_agreement(); guardian oomniah_agents.guardian_electronic_consents;
 target_email text:=lower(btrim(p_data->>'email')); input jsonb:=p_data->'form'; session_key text:=p_data->>'session';
 browser_key text:=p_data->>'browser'; hash text:=p_data->>'hash'; kind text:=p_data->>'kind';
 proof_id uuid; path text; chosen text; legal_dob date; needed text[]; before_email text; bind_hash text; claimed jsonb;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'GATEWAY_ONLY';END IF;
 PERFORM set_config('oomniah.enrollment_verified','approved',true);
 IF p_action='expired_staging' THEN
  -- Bound cleanup to abandoned draft media. The Storage API removes objects and their metadata.
  WITH expired AS (
   SELECT d.id FROM oomniah_agents.enrollment_drafts d WHERE d.updated_at<statement_timestamp()-interval '2 days'
   ORDER BY d.updated_at LIMIT 50 FOR UPDATE SKIP LOCKED
  )
  DELETE FROM oomniah_agents.enrollment_drafts d USING expired WHERE d.id=expired.id;
  RETURN jsonb_build_object('paths',ARRAY(
   SELECT o.name FROM storage.objects o WHERE o.bucket_id='agent_identity_private_v1'
    AND o.name~'^[0-9a-f-]{36}/enrollment/[0-9a-f-]{36}\.png$'
    AND o.created_at<statement_timestamp()-interval '2 days'
    AND NOT EXISTS(SELECT FROM oomniah_agents.enrollment_files f WHERE f.path=o.name)
    AND NOT EXISTS(SELECT FROM oomniah_agents.documents d WHERE d.object_path=o.name)
   ORDER BY o.created_at LIMIT 25
  ));
 END IF;
 IF p_action IN ('open','age','prepare','staged_prepare','staged_commit','challenge','verify','mail_failed','guardian_challenge') THEN
  IF coalesce(hash,'')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'INVITE_UNAVAILABLE';END IF;
  SELECT * INTO invitation FROM oomniah_agents.invites i WHERE i.token_hash=hash AND i.purpose='agent' FOR UPDATE;
  IF invitation.id IS NULL OR invitation.state='cancelled' THEN RAISE EXCEPTION 'INVITE_UNAVAILABLE';END IF;
  SELECT * INTO app FROM oomniah_agents.applications a WHERE a.invite_id=invitation.id FOR UPDATE;
  IF app.id IS NULL AND (invitation.expires_at<=statement_timestamp() OR invitation.state NOT IN('issued','opened')) THEN
   RAISE EXCEPTION 'INVITE_UNAVAILABLE';
  END IF;
  IF p_action='open' THEN
   SELECT * INTO draft FROM oomniah_agents.enrollment_drafts d
    WHERE d.invite_id=invitation.id AND d.browser_digest=browser_key AND d.verified_at IS NULL
     AND d.updated_at>statement_timestamp()-interval '2 days';
   RETURN jsonb_build_object('registered',app.id IS NOT NULL,'fixed_plan',invitation.fixed_plan,
    'percent_a',invitation.agent_percent_a,'percent_b',invitation.agent_percent_b,'agreement',edition,
    'challenge',CASE WHEN draft.code_until IS NOT NULL THEN jsonb_build_object(
      'hint',left(draft.email,2)||'…@'||split_part(draft.email,'@',2),
      'minor',coalesce(app.registered_as_minor,oomniah_agents.age_on((draft.data->>'dob')::date)<18,false),
      'resend_at',draft.code_until-interval '4 minutes') END,
    'draft',CASE WHEN draft.id IS NOT NULL THEN coalesce(draft.data,'{}'::jsonb)||jsonb_build_object('email',draft.email) END,
    'saved',ARRAY(SELECT f.kind FROM oomniah_agents.enrollment_files f WHERE f.draft_id=draft.id));
  END IF;
  IF p_action='guardian_challenge' THEN
   SELECT * INTO guardian FROM oomniah_agents.guardian_electronic_consents g
    WHERE g.application_id=app.id AND g.superseded_at IS NULL AND g.snapshot IS NOT NULL AND g.decision IS NULL
    AND g.expires_at>statement_timestamp() AND g.mailed_at IS NOT NULL;
   IF guardian.id IS NULL OR guardian.guardian_email IS DISTINCT FROM target_email
    OR guardian.mechanism_version IS DISTINCT FROM oomniah_agents.guardian_electronic_mechanism(app) THEN
    RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';END IF;
   RETURN jsonb_build_object('guardian_hash',guardian.token_hash);
  END IF;
  IF p_action='age' THEN
   legal_dob:=(p_data->>'dob')::date;
   RETURN jsonb_build_object('age',oomniah_agents.age_on(legal_dob),'eligible',oomniah_agents.enrollment_eligible(legal_dob,edition->>'version'));
  END IF;
  IF coalesce(browser_key,'')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'INVITE_UNAVAILABLE';END IF;
  SELECT * INTO draft FROM oomniah_agents.enrollment_drafts d WHERE d.invite_id=invitation.id AND d.browser_digest=browser_key FOR UPDATE;
  IF p_action='prepare' THEN
   IF coalesce(target_email,'')!~'^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(target_email)>254
    OR (invitation.email IS NOT NULL AND target_email IS DISTINCT FROM invitation.email)
    OR (draft.verified_at IS NOT NULL AND draft.email IS DISTINCT FROM target_email) THEN RAISE EXCEPTION 'INVITE_UNAVAILABLE';END IF;
   IF app.id IS NULL THEN
    IF edition IS NULL OR input->'consent' IS DISTINCT FROM 'true'::jsonb OR input->>'policy_version' IS DISTINCT FROM edition->>'version'
     OR input->>'terms_version' IS DISTINCT FROM edition->>'terms_version' OR input->>'privacy_version' IS DISTINCT FROM edition->>'privacy_version' THEN
     RAISE EXCEPTION 'AGENT_AGREEMENT_CHANGED';
    END IF;
    legal_dob:=(input->>'dob')::date;
    IF NOT oomniah_agents.enrollment_eligible(legal_dob,edition->>'version') THEN RAISE EXCEPTION 'ENROLLMENT_AGE_NOT_ELIGIBLE';END IF;
    IF coalesce(cardinality(regexp_split_to_array(btrim(input->>'full_name'),'\s+')),0)<3 OR length(input->>'full_name')>200
     OR coalesce(input->>'phone','')!~'^07[0-9]{9}$' THEN RAISE EXCEPTION 'INVALID_REGISTRATION';END IF;
    chosen:=input->>'plan';
    IF coalesce(chosen,'') NOT IN('A','B') OR invitation.fixed_plan IS NOT NULL AND chosen<>invitation.fixed_plan
     OR oomniah_agents.age_on(legal_dob)<18 AND chosen<>'B' THEN RAISE EXCEPTION 'INVITE_TERMS_MISMATCH';END IF;
    IF oomniah_agents.age_on(legal_dob)<18 AND (
     coalesce(cardinality(regexp_split_to_array(btrim(input->>'father_name'),'\s+')),0)<3
     OR coalesce(cardinality(regexp_split_to_array(btrim(input->>'guardian_name'),'\s+')),0)<3
     OR coalesce(input->>'guardian_email','') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     OR length(input->>'guardian_email')>254 OR lower(btrim(input->>'guardian_email'))=target_email
     OR nullif(btrim(input->>'guardian_relationship'),'') IS NULL OR nullif(btrim(input->>'guardian_phone'),'') IS NULL
    ) THEN RAISE EXCEPTION 'GUARDIAN_DETAILS_REQUIRED';END IF;
   ELSE
    input:=NULL;
   END IF;
   INSERT INTO oomniah_agents.enrollment_drafts(invite_id,browser_digest,email,data) VALUES(invitation.id,browser_key,target_email,input)
   ON CONFLICT(browser_digest) DO UPDATE SET email=excluded.email,data=excluded.data,
    code_digest=CASE WHEN enrollment_drafts.email=excluded.email THEN enrollment_drafts.code_digest END,
    code_until=CASE WHEN enrollment_drafts.email=excluded.email THEN enrollment_drafts.code_until END,updated_at=clock_timestamp()
    WHERE enrollment_drafts.invite_id=invitation.id RETURNING * INTO draft;
   IF draft.id IS NULL THEN RAISE EXCEPTION 'INVITE_UNAVAILABLE';END IF;
   RETURN jsonb_build_object('saved',ARRAY(SELECT f.kind FROM oomniah_agents.enrollment_files f WHERE f.draft_id=draft.id));
  END IF;
  IF draft.id IS NULL OR draft.updated_at<=statement_timestamp()-interval '2 days' THEN RAISE EXCEPTION 'ENROLLMENT_SESSION_REQUIRED';END IF;
  IF p_action IN ('staged_prepare','staged_commit') THEN
   needed:=ARRAY['agent_identity_front','agent_identity_back']
    ||CASE WHEN draft.data->>'plan'='A' THEN ARRAY['agent_additional_proof'] ELSE ARRAY[]::text[] END
    ||CASE WHEN oomniah_agents.age_on((draft.data->>'dob')::date)<18 THEN ARRAY['guardian_identity_front','guardian_identity_back'] ELSE ARRAY[]::text[] END;
   IF app.id IS NOT NULL OR draft.data IS NULL OR NOT oomniah_agents.enrollment_eligible((draft.data->>'dob')::date,draft.data->>'policy_version')
    OR kind IS NULL OR NOT(kind=ANY(needed)) THEN RAISE EXCEPTION 'INVALID_DOCUMENT';END IF;
   proof_id:=(p_data->>'id')::uuid;
   path:=invitation.id::text||'/enrollment/'||proof_id::text||'.png';
   IF p_action='staged_prepare' THEN RETURN jsonb_build_object('path',path);END IF;
   IF path IS DISTINCT FROM p_data->>'path' OR NOT EXISTS(SELECT FROM storage.objects WHERE bucket_id='agent_identity_private_v1'
    AND name=path AND metadata->>'mimetype'='image/png' AND (metadata->>'size')::bigint=(p_data->>'size')::bigint) THEN
    RAISE EXCEPTION 'INVALID_DOCUMENT';END IF;
   SELECT * INTO file FROM oomniah_agents.enrollment_files f WHERE f.draft_id=draft.id AND f.kind=enrollment_service.kind;
   INSERT INTO oomniah_agents.enrollment_files(draft_id,kind,id,path,digest,size_bytes)
    VALUES(draft.id,kind,proof_id,path,p_data->>'digest',(p_data->>'size')::int)
    ON CONFLICT ON CONSTRAINT enrollment_files_pkey DO UPDATE SET id=excluded.id,path=excluded.path,digest=excluded.digest,size_bytes=excluded.size_bytes;
   RETURN jsonb_build_object('saved',true,'old_path',file.path);
  END IF;
  IF p_action='challenge' THEN
   IF draft.code_until>statement_timestamp()+interval '4 minutes' THEN RAISE EXCEPTION 'ENROLLMENT_CODE_COOLDOWN';END IF;
   IF coalesce(p_data->>'code_digest','')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'ENROLLMENT_CODE_INVALID';END IF;
   IF app.id IS NULL AND (
    draft.data IS NULL OR EXISTS(SELECT FROM unnest(ARRAY['agent_identity_front','agent_identity_back']
      ||CASE WHEN draft.data->>'plan'='A' THEN ARRAY['agent_additional_proof'] ELSE ARRAY[]::text[] END
      ||CASE WHEN oomniah_agents.age_on((draft.data->>'dob')::date)<18 THEN ARRAY['guardian_identity_front','guardian_identity_back'] ELSE ARRAY[]::text[] END
     ) expected(k) WHERE NOT EXISTS(SELECT FROM oomniah_agents.enrollment_files f WHERE f.draft_id=draft.id AND f.kind=expected.k))
   ) THEN RAISE EXCEPTION 'DOCUMENTS_INCOMPLETE';END IF;
   UPDATE oomniah_agents.enrollment_drafts SET code_digest=p_data->>'code_digest',code_until=statement_timestamp()+interval '5 minutes',failed_codes=0
    WHERE id=draft.id;
   RETURN jsonb_build_object('email',draft.email);
  END IF;
  IF p_action='mail_failed' THEN
   UPDATE oomniah_agents.enrollment_drafts SET code_digest=NULL,code_until=NULL WHERE id=draft.id AND code_digest=p_data->>'code_digest';
   RETURN '{}';
  END IF;
  IF p_action<>'verify' THEN RAISE EXCEPTION 'UNKNOWN_AGENT_ACTION';END IF;
  IF draft.code_digest IS NULL OR draft.code_until<=statement_timestamp() OR draft.failed_codes>=5 THEN RETURN '{"verified":false}';END IF;
  IF draft.code_digest IS DISTINCT FROM p_data->>'code_digest' THEN
   UPDATE oomniah_agents.enrollment_drafts SET failed_codes=failed_codes+1 WHERE id=draft.id;
   RETURN '{"verified":false}';
  END IF;
  IF coalesce(session_key,'')!~'^[a-f0-9]{64}$' OR (invitation.email IS NOT NULL AND invitation.email<>draft.email) THEN
   RAISE EXCEPTION 'INVITE_UNAVAILABLE';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('enrollment-email:'||draft.email,0));
  IF EXISTS(SELECT FROM oomniah_agents.applications a JOIN oomniah_agents.invites i ON i.id=a.invite_id
   WHERE i.id<>invitation.id AND i.email=draft.email AND a.state<>'rejected')
   OR EXISTS(SELECT FROM auth.users u WHERE lower(u.email)=draft.email AND u.id IS DISTINCT FROM app.user_id
    AND NOT(app.id IS NOT NULL AND u.raw_app_meta_data->>'oomniah_registration_id'=app.id::text)) THEN
   RAISE EXCEPTION 'INVITE_APPLICATION_IN_PROGRESS';
  END IF;
  IF app.id IS NULL THEN
   input:=draft.data;
   IF input IS NULL OR NOT oomniah_agents.enrollment_eligible((input->>'dob')::date,input->>'policy_version')
    OR input->>'policy_version' IS DISTINCT FROM edition->>'version' THEN RAISE EXCEPTION 'AGENT_AGREEMENT_CHANGED';END IF;
   UPDATE oomniah_agents.invites SET email=draft.email WHERE id=invitation.id AND email IS NULL;
   claimed:=oomniah_agents.preaccount_service('pre_begin',input||jsonb_build_object(
    'email',draft.email,'hash',hash,'cap_hash',session_key,'request_id',draft.id));
   SELECT * INTO STRICT app FROM oomniah_agents.applications WHERE id=(claimed->>'id')::uuid FOR UPDATE;
   INSERT INTO oomniah_agents.documents(id,application_id,kind,object_path,sha256,size_bytes,document_version)
   SELECT f.id,app.id,f.kind,f.path,f.digest,f.size_bytes,1 FROM oomniah_agents.enrollment_files f
    WHERE f.draft_id=draft.id AND f.kind=ANY(oomniah_agents.requirements(app));
   INSERT INTO oomniah_agents.private_media(document_id,mime)
   SELECT f.id,'image/png' FROM oomniah_agents.enrollment_files f WHERE f.draft_id=draft.id AND f.kind=ANY(oomniah_agents.requirements(app));
   IF app.registered_as_minor THEN
    INSERT INTO oomniah_agents.enrollment_guardian_channels(application_id,email,father_name)
    VALUES(app.id,lower(btrim(input->>'guardian_email')),btrim(input->>'father_name'));
   END IF;
   IF NOT EXISTS(SELECT FROM unnest(oomniah_agents.requirements(app)) allowed(k)
    WHERE NOT EXISTS(SELECT FROM oomniah_agents.documents d WHERE d.application_id=app.id AND d.kind=allowed.k AND d.is_current)) THEN
    PERFORM oomniah_agents.preaccount_service('pre_submit',jsonb_build_object('hash',session_key));
   END IF;
  END IF;
  SELECT * INTO STRICT app FROM oomniah_agents.applications a WHERE a.invite_id=invitation.id;
  IF invitation.one_link_request IS NULL AND invitation.original_link_encrypted IS NULL
   AND jsonb_typeof(p_data->'original_link')='object' THEN
   UPDATE oomniah_agents.invites SET original_link_encrypted=p_data->'original_link' WHERE id=invitation.id;
  END IF;
  IF app.user_id IS NULL AND app.state NOT IN('rejected','suspended') THEN
   UPDATE oomniah_agents.applications SET email_verified_at=coalesce(email_verified_at,clock_timestamp()) WHERE id=app.id;
  END IF;
  UPDATE oomniah_agents.enrollment_drafts SET verified_at=clock_timestamp(),session_digest=session_key,
   session_until=clock_timestamp()+interval '2 hours',code_digest=NULL,code_until=NULL,data=NULL WHERE id=draft.id RETURNING * INTO draft;
  INSERT INTO oomniah_agents.preaccount_events(application_id,action) VALUES(app.id,'applicant_mailbox_verified');
  RETURN oomniah_agents.enrollment_status(app,draft)||'{"verified":true}'::jsonb;
 END IF;

 IF coalesce(session_key,'')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'ENROLLMENT_SESSION_REQUIRED';END IF;
 SELECT * INTO draft FROM oomniah_agents.enrollment_drafts d WHERE d.session_digest=session_key AND d.session_until>statement_timestamp();
 IF draft.id IS NULL THEN RAISE EXCEPTION 'ENROLLMENT_SESSION_REQUIRED';END IF;
 SELECT * INTO STRICT invitation FROM oomniah_agents.invites i WHERE i.id=draft.invite_id FOR UPDATE;
 IF invitation.email IS DISTINCT FROM draft.email OR invitation.state='cancelled' THEN RAISE EXCEPTION 'INVITE_UNAVAILABLE';END IF;
 SELECT * INTO STRICT app FROM oomniah_agents.applications a WHERE a.invite_id=invitation.id FOR UPDATE;
 SELECT * INTO approval FROM oomniah_agents.enrollment_reviews r WHERE r.application_id=app.id FOR UPDATE;
 IF p_action='status' THEN RETURN oomniah_agents.enrollment_status(app,draft);END IF;
 IF app.state IN ('rejected','suspended') THEN RAISE EXCEPTION 'APPLICATION_LOCKED';END IF;
 IF p_action IN ('password_claim','password_finish') THEN
  RETURN oomniah_agents.enrollment_finish(p_action,app,draft,approval);
 END IF;
 IF app.user_id IS NOT NULL OR coalesce(approval.state IN('approved','completed'),false) THEN RAISE EXCEPTION 'APPLICATION_LOCKED';END IF;
 IF p_action='agreement' THEN
  UPDATE oomniah_agents.preaccounts SET upload_hash=session_key,upload_until=draft.session_until WHERE application_id=app.id;
  PERFORM oomniah_agents.preaccount_service('pre_agreement_accept',p_data||jsonb_build_object('hash',session_key));
  SELECT * INTO STRICT app FROM oomniah_agents.applications a WHERE a.id=app.id;
  RETURN oomniah_agents.enrollment_status(app,draft);
 END IF;
 IF NOT oomniah_agents.enrollment_eligible(app.dob,app.policy_version) THEN RAISE EXCEPTION 'ENROLLMENT_AGE_NOT_ELIGIBLE';END IF;
 IF p_action IN('file_prepare','file_commit','submit') THEN
  IF p_action<>'submit' AND (
   kind IS NULL OR NOT(kind=ANY(oomniah_agents.requirements(app))) OR
   CASE WHEN approval.state='correction' THEN NOT(kind=ANY(approval.fields))
    ELSE app.state<>'provisioning' OR EXISTS(SELECT FROM oomniah_agents.documents d WHERE d.application_id=app.id AND d.kind=enrollment_service.kind AND d.is_current AND NOT d.replacement_required) END
  ) THEN RAISE EXCEPTION 'INVALID_DOCUMENT';END IF;
  UPDATE oomniah_agents.preaccounts SET upload_hash=session_key,upload_until=draft.session_until WHERE application_id=app.id;
  IF p_action='file_prepare' THEN RETURN oomniah_agents.preaccount_service('pre_document_prepare',p_data||jsonb_build_object('hash',session_key));END IF;
  IF p_action='file_commit' THEN
   PERFORM oomniah_agents.preaccount_service('pre_document_commit',p_data||jsonb_build_object('hash',session_key,'sha256',p_data->>'digest'));
   IF app.registered_as_minor AND kind IN ('agent_identity_front','agent_identity_back','agent_additional_proof') THEN
    UPDATE oomniah_agents.applications SET guardian_manual_identity_state=app.guardian_manual_identity_state,
     guardian_manual_consent_state=app.guardian_manual_consent_state WHERE id=app.id;
   ELSIF app.registered_as_minor AND kind IN ('guardian_identity_front','guardian_identity_back') THEN
    UPDATE oomniah_agents.applications SET manual_identity_state=app.manual_identity_state WHERE id=app.id;
   END IF;
   RETURN '{"saved":true}';
  END IF;
  IF approval.state='correction' THEN
   input:=p_data->'fields';
   IF 'full_name'=ANY(approval.fields) AND coalesce(cardinality(regexp_split_to_array(btrim(input->>'full_name'),'\s+')),0)<3
    OR 'phone'=ANY(approval.fields) AND coalesce(input->>'phone','') !~ '^07[0-9]{9}$' THEN RAISE EXCEPTION 'INVALID_REGISTRATION';END IF;
   UPDATE oomniah_agents.applications SET full_name=CASE WHEN 'full_name'=ANY(approval.fields) THEN btrim(input->>'full_name') ELSE full_name END,
    phone=CASE WHEN 'phone'=ANY(approval.fields) THEN input->>'phone' ELSE phone END WHERE id=app.id;
   IF app.registered_as_minor AND 'full_name'=ANY(approval.fields) AND btrim(input->>'full_name') IS DISTINCT FROM app.full_name THEN
    UPDATE oomniah_agents.guardian_electronic_consents SET superseded_at=clock_timestamp() WHERE application_id=app.id AND superseded_at IS NULL;
    UPDATE oomniah_agents.applications SET guardian_manual_consent_state='pending' WHERE id=app.id;
   END IF;
   DELETE FROM oomniah_agents.enrollment_reviews WHERE application_id=app.id AND state='correction';
  END IF;
  PERFORM oomniah_agents.preaccount_service('pre_submit',jsonb_build_object('hash',session_key));
  SELECT * INTO STRICT app FROM oomniah_agents.applications a WHERE a.id=app.id;
  RETURN oomniah_agents.enrollment_status(app,draft);
 END IF;
 RAISE EXCEPTION 'UNKNOWN_AGENT_ACTION';
END $service$;



CREATE FUNCTION public.oomniah_enrollment_review_v1(p_revision bigint,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $review$
DECLARE
 app oomniah_agents.applications; invitation oomniah_agents.invites; record oomniah_agents.enrollment_reviews;
 doc oomniah_agents.documents; proof oomniah_agents.guardian_evidence; previous_guardian oomniah_agents.guardian_electronic_consents;
 guardian_channel oomniah_agents.enrollment_guardian_channels;
 rid uuid:=(p_data->>'request_id')::uuid; selected text[]; required text[]; reason text:=btrim(p_data->>'reason'); evidence jsonb; current_revision bigint;
 ready boolean; previous_delivery boolean;
BEGIN
 PERFORM oomniah_staff.context(p_revision,true);
 IF NOT oomniah_authority.is_owner(auth.uid()) THEN RAISE EXCEPTION 'FOUNDER_ONLY';END IF;
 SELECT * INTO STRICT app FROM oomniah_agents.applications WHERE id=(p_data->>'application_id')::uuid FOR UPDATE;
 PERFORM oomniah_agents.review_permission('agents.review_identity',app.branch_id,app.user_id);
 SELECT * INTO STRICT invitation FROM oomniah_agents.invites WHERE id=app.invite_id;
 SELECT * INTO record FROM oomniah_agents.enrollment_reviews r WHERE r.application_id=app.id FOR UPDATE;
 SELECT * INTO guardian_channel FROM oomniah_agents.enrollment_guardian_channels WHERE application_id=app.id;
 SELECT * INTO previous_guardian FROM oomniah_agents.guardian_electronic_consents g
  WHERE g.application_id=app.id AND g.superseded_at IS NULL AND g.snapshot IS NOT NULL;
 required:=oomniah_agents.requirements(app);
 IF app.registered_as_minor AND previous_guardian.decision='accepted' THEN required:=required||'guardian_consent_video'::text;END IF;
 ready:=app.state='pending_admin_approval' AND app.user_id IS NULL AND app.email_verified_at IS NOT NULL
  AND app.consent_snapshot->>'approved'='true'
  AND oomniah_agents.enrollment_eligible(app.dob,app.policy_version)
  AND EXISTS(SELECT FROM oomniah_agents.preaccounts p WHERE p.application_id=app.id AND p.state='submitted')
  AND (NOT app.registered_as_minor OR previous_guardian.decision='accepted' AND previous_guardian.case_state='open'
   AND previous_guardian.mechanism_version=oomniah_agents.guardian_electronic_mechanism(app))
  AND NOT EXISTS(SELECT FROM unnest(required) needed(kind) WHERE NOT EXISTS(
   SELECT FROM oomniah_agents.documents d WHERE d.application_id=app.id AND d.kind=needed.kind AND d.is_current AND NOT d.replacement_required));
 IF p_action='status' THEN
  RETURN jsonb_build_object('state',coalesce(record.state,'review'),'email',invitation.email,'ready',coalesce(ready,false),
   'can_correct',app.user_id IS NULL AND app.state='pending_admin_approval' AND coalesce(record.state,'') NOT IN('approved','completed')
    AND oomniah_agents.enrollment_eligible(app.dob,app.policy_version),
   'has_link_copy',invitation.one_link_encrypted IS NOT NULL OR invitation.original_link_encrypted IS NOT NULL,'invitation_id',invitation.id,
   'guardian_email',coalesce(guardian_channel.email,previous_guardian.guardian_email),'guardian_father',guardian_channel.father_name,
   'guardian_state',CASE WHEN previous_guardian.case_state='correction_requested' OR EXISTS(
    SELECT FROM oomniah_agents.documents d WHERE d.id=previous_guardian.evidence_id AND d.replacement_required
   ) THEN 'correction' ELSE previous_guardian.decision END,
   'guardian_pending',previous_guardian.id IS NOT NULL AND previous_guardian.decision IS NULL,
   'eligible',oomniah_agents.enrollment_eligible(app.dob,app.policy_version),'reason',record.reason,
   'agreement_accepted',app.consent_snapshot->>'approved'='true','policy_version',app.policy_version);
 END IF;
 IF record.request_id=rid AND (p_action='approve' AND record.state IN('approved','completed') OR p_action='correct' AND record.state='correction') THEN
  RETURN jsonb_build_object('state',record.state);
 END IF;
 IF p_action='correct' AND EXISTS(SELECT FROM oomniah_agents.preaccount_events e WHERE e.application_id=app.id
  AND e.actor_id=auth.uid() AND e.action='guardian_enrollment_correction' AND e.details->>'id'=rid::text) THEN
  RETURN '{"state":"guardian_correction"}';
 END IF;
 IF rid IS NULL OR p_data->'confirmed' IS DISTINCT FROM 'true'::jsonb
  OR app.review_revision IS DISTINCT FROM (p_data->>'expected_revision')::bigint THEN RAISE EXCEPTION 'REVIEW_REVISION_CONFLICT';END IF;
 IF app.user_id IS NOT NULL OR app.state<>'pending_admin_approval' OR NOT oomniah_agents.enrollment_eligible(app.dob,app.policy_version)
  OR coalesce(record.state,'') IN('approved','completed') THEN RAISE EXCEPTION 'APPLICATION_LOCKED';END IF;

 IF p_action='correct' THEN
  PERFORM oomniah_agents.review_permission('agents.approve',app.branch_id,app.user_id);
  IF jsonb_typeof(p_data->'fields') IS DISTINCT FROM 'array' OR coalesce(length(reason),0) NOT BETWEEN 3 AND 500 THEN
   RAISE EXCEPTION 'REJECTION_REASON_REQUIRED';END IF;
  SELECT coalesce(array_agg(DISTINCT value),'{}') INTO selected FROM jsonb_array_elements_text(p_data->'fields');
  IF cardinality(selected)=1 AND app.registered_as_minor AND previous_guardian.decision='accepted'
   AND (selected[1]='guardian_consent_video' OR selected[1] LIKE 'guardian_evidence:%') THEN
   IF selected[1]='guardian_consent_video' THEN
    SELECT * INTO doc FROM oomniah_agents.documents d WHERE d.id=previous_guardian.evidence_id AND d.is_current;
    IF doc.id IS NULL THEN RAISE EXCEPTION 'ENROLLMENT_CORRECTION_SCOPE';END IF;
    PERFORM public.oomniah_admin_review_action_v2(p_revision,'document_review',jsonb_build_object(
     'application_id',app.id,'expected_revision',app.review_revision,'confirmed',true,'request_id',rid,
     'document_id',doc.id,'document_version',doc.document_version,'decision','reupload_requested','reason',reason));
   ELSE
    SELECT * INTO proof FROM oomniah_agents.guardian_evidence e WHERE e.consent_id=previous_guardian.id
     AND e.id::text=split_part(selected[1],':',2);
    IF proof.id IS NULL THEN RAISE EXCEPTION 'ENROLLMENT_CORRECTION_SCOPE';END IF;
    PERFORM public.oomniah_agent_guardian_admin_v2(p_revision,'evidence_review',jsonb_build_object(
     'application_id',app.id,'expected_revision',app.review_revision,'id',proof.id,'decision','replacement_requested'));
   END IF;
   INSERT INTO oomniah_agents.preaccount_events(application_id,actor_id,action,details)
   VALUES(app.id,auth.uid(),'guardian_enrollment_correction',jsonb_build_object('id',rid,'fields',selected,'reason',reason));
   RETURN '{"state":"guardian_correction"}';
  END IF;
  IF cardinality(selected)=0 OR NOT selected<@(oomniah_agents.requirements(app)||ARRAY['full_name','phone']) THEN
   RAISE EXCEPTION 'ENROLLMENT_CORRECTION_SCOPE';END IF;
  IF EXISTS(SELECT FROM unnest(selected) sel(k) WHERE sel.k NOT IN('full_name','phone') AND NOT EXISTS(
   SELECT FROM oomniah_agents.documents d WHERE d.application_id=app.id AND d.kind=sel.k AND d.is_current)) THEN
   RAISE EXCEPTION 'ENROLLMENT_CORRECTION_SCOPE';END IF;
  UPDATE oomniah_agents.documents SET replacement_required=true
   WHERE application_id=app.id AND is_current AND kind=ANY(selected);
  IF app.registered_as_minor AND selected&&ARRAY['guardian_identity_front','guardian_identity_back'] THEN
   UPDATE oomniah_agents.guardian_electronic_consents SET superseded_at=clock_timestamp() WHERE application_id=app.id AND superseded_at IS NULL;
  END IF;
  UPDATE oomniah_agents.applications SET state='reupload_requested',review_revision=review_revision+1,
   manual_identity_state=CASE WHEN selected&&ARRAY['full_name','agent_identity_front','agent_identity_back','agent_additional_proof'] THEN 'pending' ELSE manual_identity_state END,
   guardian_manual_identity_state=CASE WHEN selected&&ARRAY['guardian_identity_front','guardian_identity_back'] THEN 'pending' ELSE guardian_manual_identity_state END,
   guardian_manual_consent_state=CASE WHEN selected&&ARRAY['guardian_identity_front','guardian_identity_back'] THEN 'pending' ELSE guardian_manual_consent_state END
  WHERE id=app.id RETURNING review_revision INTO current_revision;
  INSERT INTO oomniah_agents.enrollment_reviews(application_id,state,request_id,actor_id,actor_revision,app_revision,fields,reason,evidence)
   VALUES(app.id,'correction',rid,auth.uid(),p_revision,current_revision,selected,reason,'[]')
   ON CONFLICT(application_id) DO UPDATE SET state=excluded.state,request_id=excluded.request_id,actor_id=excluded.actor_id,
    actor_revision=excluded.actor_revision,app_revision=excluded.app_revision,fields=excluded.fields,reason=excluded.reason,evidence=excluded.evidence;
  INSERT INTO oomniah_agents.preaccount_events(application_id,actor_id,action,details)
   VALUES(app.id,auth.uid(),'enrollment_correction_requested',jsonb_build_object('id',rid,'fields',selected,'reason',reason));
  RETURN '{"state":"correction"}';
 END IF;

 IF p_action='guardian_channel' THEN
  IF NOT app.registered_as_minor OR app.email_verified_at IS NULL OR oomniah_agents.guardian_electronic_mechanism(app) IS NULL
   OR coalesce(invitation.one_link_encrypted,invitation.original_link_encrypted) IS NULL THEN RAISE EXCEPTION 'GUARDIAN_PROCEDURE_UNAPPROVED';END IF;
  required:=ARRAY['guardian_identity_front','guardian_identity_back'];
  previous_delivery:=previous_guardian.token_hash IS NOT DISTINCT FROM p_data->>'guardian_hash';
 ELSIF p_action='approve' THEN
  PERFORM oomniah_agents.review_permission('agents.approve',app.branch_id,app.user_id);
  PERFORM public.oomniah_authority_require_v2('finance.adjustments',p_revision,app.branch_id,NULL);
  IF NOT coalesce(ready,false) THEN RAISE EXCEPTION 'ENROLLMENT_REVIEW_INCOMPLETE';END IF;
 ELSE RAISE EXCEPTION 'UNKNOWN_REVIEW_ACTION';
 END IF;

 -- The dialog requires each current, unaccepted document to be opened by this reviewer.
 FOREACH reason IN ARRAY required LOOP
  SELECT * INTO doc FROM oomniah_agents.documents d WHERE d.application_id=app.id AND d.kind=reason AND d.is_current;
  IF doc.id IS NULL OR doc.replacement_required THEN RAISE EXCEPTION 'DOCUMENTS_INCOMPLETE';END IF;
  IF doc.review_state='accepted' THEN CONTINUE;END IF;
  IF NOT EXISTS(SELECT FROM oomniah_agents.manual_review_events e WHERE e.document_id=doc.id AND e.document_version=doc.document_version
   AND e.actor_id=auth.uid() AND e.kind='document_view' AND e.created_at>statement_timestamp()-interval '24 hours') THEN
   RAISE EXCEPTION 'ENROLLMENT_EVIDENCE_NOT_VIEWED';
  END IF;
  SELECT review_revision INTO current_revision FROM oomniah_agents.applications WHERE id=app.id;
  PERFORM public.oomniah_admin_review_action_v2(p_revision,'document_review',jsonb_build_object(
    'application_id',app.id,'expected_revision',current_revision,'confirmed',true,'request_id',gen_random_uuid(),
    'document_id',doc.id,'document_version',doc.document_version,'decision','accepted'));
 END LOOP;

 IF p_action='approve' THEN
  SELECT review_revision INTO current_revision FROM oomniah_agents.applications WHERE id=app.id;
  PERFORM public.oomniah_admin_review_action_v2(p_revision,'identity_review',jsonb_build_object(
   'application_id',app.id,'expected_revision',current_revision,'confirmed',true,'request_id',gen_random_uuid(),'decision','approved'));
 END IF;
 IF app.registered_as_minor AND NOT(previous_delivery IS TRUE AND app.guardian_manual_identity_state='approved') THEN
  SELECT review_revision INTO current_revision FROM oomniah_agents.applications WHERE id=app.id;
  PERFORM public.oomniah_admin_review_action_v2(p_revision,'guardian_identity_review',jsonb_build_object(
   'application_id',app.id,'expected_revision',current_revision,'confirmed',true,'request_id',gen_random_uuid(),'decision','approved'));
 END IF;
 IF p_action='guardian_channel' THEN
  SELECT review_revision INTO current_revision FROM oomniah_agents.applications WHERE id=app.id;
  PERFORM set_config('oomniah.enrollment_verified','approved',true);
  RETURN public.oomniah_agent_guardian_admin_v2(p_revision,'issue',jsonb_build_object(
   'application_id',app.id,'expected_revision',current_revision,'email',coalesce(guardian_channel.email,p_data->>'email'),
   'verification_reference',p_data->>'reference','verified',p_data->'verified','hash',p_data->>'guardian_hash',
   'evidence',coalesce(p_data->'evidence','[]'::jsonb)))||jsonb_build_object(
    'encrypted',coalesce(invitation.one_link_encrypted,invitation.original_link_encrypted),
    'request_id',invitation.one_link_request,'token_hash',invitation.token_hash);
 END IF;
 IF app.registered_as_minor THEN
  FOR proof IN SELECT * FROM oomniah_agents.guardian_evidence e WHERE e.consent_id=previous_guardian.id AND e.kind=ANY(previous_guardian.required_evidence) LOOP
   IF proof.state='accepted' THEN CONTINUE;END IF;
   IF proof.state='replacement_requested' OR NOT EXISTS(SELECT FROM oomniah_agents.preaccount_events e
    WHERE e.application_id=app.id AND e.actor_id=auth.uid() AND e.action='guardian_evidence_viewed'
    AND e.details->>'evidence_id'=proof.id::text AND e.created_at>statement_timestamp()-interval '24 hours') THEN
    RAISE EXCEPTION 'ENROLLMENT_EVIDENCE_NOT_VIEWED';END IF;
   SELECT review_revision INTO current_revision FROM oomniah_agents.applications WHERE id=app.id;
   PERFORM public.oomniah_agent_guardian_admin_v2(p_revision,'evidence_review',jsonb_build_object(
    'application_id',app.id,'expected_revision',current_revision,'id',proof.id,'decision','accepted'));
  END LOOP;
  SELECT review_revision INTO current_revision FROM oomniah_agents.applications WHERE id=app.id;
  PERFORM public.oomniah_admin_review_action_v2(p_revision,'guardian_consent_review',jsonb_build_object(
   'application_id',app.id,'expected_revision',current_revision,'confirmed',true,'request_id',gen_random_uuid(),'decision','approved'));
 END IF;
 SELECT * INTO STRICT app FROM oomniah_agents.applications a WHERE a.id=app.id;
 IF cardinality(array_remove(array_remove(oomniah_agents.manual_blockers(app),'EMAIL_UNCONFIRMED'),'ACCOUNT_BLOCKED'))<>0
  OR app.consent_snapshot->>'financial_contract_version' IS DISTINCT FROM 'manual-accounting-v2'
  OR NOT EXISTS(SELECT FROM public.pages p WHERE p.id=app.branch_id AND p.status='active') THEN
  RAISE EXCEPTION 'ACTIVATION_REQUIREMENTS_NOT_MET';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',d.id,'kind',d.kind,'version',d.document_version,'sha256',d.sha256) ORDER BY d.id),'[]')
 INTO evidence FROM oomniah_agents.documents d WHERE d.application_id=app.id AND d.is_current;
 INSERT INTO oomniah_agents.enrollment_reviews(application_id,state,request_id,actor_id,actor_revision,app_revision,evidence,approval_at)
 VALUES(app.id,'approved',rid,auth.uid(),p_revision,app.review_revision,evidence,clock_timestamp());
 UPDATE oomniah_agents.preaccounts SET accepted_at=clock_timestamp(),accepted_by=auth.uid(),email=invitation.email WHERE application_id=app.id;
 INSERT INTO oomniah_agents.preaccount_events(application_id,actor_id,action,details)
 VALUES(app.id,auth.uid(),'enrollment_approved_for_account',jsonb_build_object('id',rid,'evidence',evidence,'policy',app.policy_version));
 RETURN '{"state":"approved"}';
END $review$;

-- The same scoped grant initialization serves founder binding and completion of a founder-approved enrollment.
DO $basics$
DECLARE source text:=pg_get_functiondef('oomniah_authority.initialize_agent_basics(uuid)'::regprocedure);
 name_at constant text:='oomniah_authority.initialize_agent_basics(app_id uuid)';
 old_guard constant text:=$old$PERFORM oomniah_access.require_session('admin');IF NOT oomniah_authority.is_owner(auth.uid()) THEN RAISE EXCEPTION 'FOUNDER_ONLY' USING ERRCODE='42501';END IF;$old$;
BEGIN
 IF strpos(source,name_at)=0 OR strpos(source,old_guard)=0 THEN RAISE EXCEPTION 'ENROLLMENT_ACTIVATION_CONTRACT';END IF;
 EXECUTE replace(replace(replace(source,name_at,'oomniah_authority.initialize_approved_agent_basics(app_id uuid,approver uuid)'),
  old_guard,''),'auth.uid()','approver');
END $basics$;
REVOKE ALL ON FUNCTION oomniah_authority.initialize_approved_agent_basics(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION oomniah_authority.initialize_agent_basics(app_id uuid)
RETURNS integer LANGUAGE plpgsql SET search_path='' AS $shared$
BEGIN
 PERFORM oomniah_access.require_session('admin');
 IF NOT oomniah_authority.is_owner(auth.uid()) THEN RAISE EXCEPTION 'FOUNDER_ONLY' USING ERRCODE='42501';END IF;
 RETURN oomniah_authority.initialize_approved_agent_basics(app_id,auth.uid());
END $shared$;

CREATE FUNCTION oomniah_agents.enrollment_finish(action text,app oomniah_agents.applications,draft oomniah_agents.enrollment_drafts,
 approval oomniah_agents.enrollment_reviews)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $finish$
DECLARE
 agent_user uuid; request uuid; bind_hash text; authority_revision bigint; evidence jsonb; actor uuid:=approval.actor_id;
BEGIN
 IF approval.state='completed' AND app.state='active' THEN RETURN '{"state":"complete"}';END IF;
 IF approval.state IS DISTINCT FROM 'approved' OR app.user_id IS NOT NULL OR app.state<>'pending_admin_approval'
  OR app.review_revision<>approval.app_revision OR app.email_verified_at IS NULL
  OR NOT oomniah_agents.enrollment_eligible(app.dob,app.policy_version)
  OR app.policy_version IS DISTINCT FROM oomniah_agents.current_onboarding_agreement()->>'version'
  OR NOT oomniah_authority.is_owner(actor) OR NOT EXISTS(SELECT FROM oomniah_authority.subjects s
   WHERE s.user_id=actor AND s.kind='owner' AND s.status='active' AND s.revision=approval.actor_revision FOR SHARE)
  OR NOT EXISTS(SELECT FROM public.pages p WHERE p.id=app.branch_id AND p.status='active')
  OR cardinality(array_remove(array_remove(oomniah_agents.manual_blockers(app),'EMAIL_UNCONFIRMED'),'ACCOUNT_BLOCKED'))<>0
 THEN RAISE EXCEPTION 'ACTIVATION_REQUIREMENTS_NOT_MET';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',d.id,'kind',d.kind,'version',d.document_version,'sha256',d.sha256) ORDER BY d.id),'[]')
 INTO evidence FROM oomniah_agents.documents d WHERE d.application_id=app.id AND d.is_current;
 IF evidence IS DISTINCT FROM approval.evidence THEN RAISE EXCEPTION 'REVIEW_REVISION_CONFLICT';END IF;
 IF oomniah_website.maintenance_blocked('all') OR oomniah_website.maintenance_blocked('agents') THEN RAISE EXCEPTION 'PLATFORM_MAINTENANCE_ACTIVE';END IF;
 bind_hash:=encode(sha256(convert_to('enrollment-binding:'||draft.session_digest,'UTF8')),'hex');
 IF action='password_claim' THEN
  request:=coalesce(approval.auth_claim,gen_random_uuid());
  UPDATE oomniah_agents.enrollment_reviews SET auth_claim=request WHERE application_id=app.id;
  UPDATE oomniah_agents.preaccounts SET state='accepted',setup_hash=bind_hash,setup_until=draft.session_until,setup_claim=request WHERE application_id=app.id;
  RETURN oomniah_agents.preaccount_service('pre_setup_claim',jsonb_build_object('hash',bind_hash,'request',request));
 END IF;
 IF approval.auth_claim IS NULL THEN RAISE EXCEPTION 'SETUP_LINK_UNAVAILABLE';END IF;
 SELECT u.id INTO agent_user FROM auth.users u WHERE lower(u.email)=draft.email AND u.email_confirmed_at IS NOT NULL
  AND u.raw_app_meta_data->>'oomniah_registration_id'=app.id::text;
 IF agent_user IS NULL THEN RAISE EXCEPTION 'AUTH_BINDING_MISMATCH';END IF;
 PERFORM oomniah_agents.preaccount_service('pre_setup_bind',jsonb_build_object('hash',bind_hash,'request_id',approval.auth_claim,'user_id',agent_user));
 SELECT * INTO STRICT app FROM oomniah_agents.applications a WHERE a.id=app.id FOR UPDATE;
 IF NOT oomniah_agents.ready(app) THEN RAISE EXCEPTION 'ACTIVATION_REQUIREMENTS_NOT_MET';END IF;
 UPDATE oomniah_agents.applications SET state='active',reviewed_by=actor,reviewed_at=approval.approval_at,
  review_revision=review_revision+1 WHERE applications.id=app.id RETURNING * INTO app;
 UPDATE oomniah_authority.subjects SET status='active',revision=revision+1 WHERE user_id=agent_user AND kind='agent' AND status='pending';
 IF NOT FOUND THEN RAISE EXCEPTION 'AGENT_AUTHORITY_BINDING_REQUIRED';END IF;
 INSERT INTO oomniah_authority.audit(actor_id,target_id,request_id,action,after_state)
  VALUES(actor,agent_user,approval.request_id,'agent_identity_approved',jsonb_build_object('status','active','application_id',app.id,'source','enrollment_decision'));
 INSERT INTO oomniah_agents.manual_review_events(application_id,actor_id,authority_revision,kind,decision,snapshot,request_id,review_revision,policy_version)
  VALUES(app.id,actor,approval.actor_revision,'application','approved',evidence,approval.request_id,app.review_revision,app.policy_version);
 PERFORM oomniah_authority.initialize_approved_agent_basics(app.id,actor);
 SELECT revision INTO STRICT authority_revision FROM oomniah_authority.subjects WHERE user_id=agent_user AND kind='agent' AND status='active';
 IF EXISTS(SELECT FROM oomniah_accounting.accounts a WHERE a.user_id=agent_user) THEN RAISE EXCEPTION 'AC_BINDING_CONFLICT';END IF;
 PERFORM public.oomniah_accounting_sync_agent_v1(approval.request_id,approval.account_id,agent_user,app.branch_id,'active',true,
  CASE app.plan WHEN 'A' THEN 'agent_collects' ELSE 'platform_collects' END,(app.agent_percent*100)::integer,authority_revision,
  (SELECT due_isodow FROM oomniah_agent_ops.policy WHERE singleton),18);
 INSERT INTO oomniah_accounting.manual_bindings(account_id,application_id,contract_version)
  VALUES(approval.account_id,app.id,'manual-accounting-v2');
 INSERT INTO oomniah_accounting.financial_audit_events(account_id,actor_id,request_id,event,details)
  VALUES(approval.account_id,actor,gen_random_uuid(),'enrollment_binding',jsonb_build_object('application_id',app.id,'review_id',approval.request_id));
 PERFORM oomniah_people.ensure_agent_certificate(agent_user,false);
 IF NOT EXISTS(SELECT FROM oomniah_people.certificates c WHERE c.user_id=agent_user AND c.revoked_at IS NULL) THEN
  RAISE EXCEPTION 'ENROLLMENT_CERTIFICATE_INCOMPLETE';END IF;
 UPDATE oomniah_agents.enrollment_reviews SET state='completed' WHERE application_id=app.id;
 RETURN '{"state":"complete"}';
END $finish$;

-- Guard older endpoints which must continue to serve historical setup and guardian tokens.
DO $gateway$
DECLARE definition text; needle text; gate text;
BEGIN
 definition:=pg_get_functiondef('public.oomniah_agent_service_18a_internal(text,uuid,jsonb)'::regprocedure);
 needle:='   SELECT * INTO pol FROM oomniah_agents.policy WHERE version=inv.policy_version;';
 IF strpos(definition,needle)=0 THEN RAISE EXCEPTION 'ENROLLMENT_LEGACY_RESERVATION_CHANGED';END IF;
 definition:=replace(definition,needle,$gate$
   IF inv.one_link_request IS NOT NULL AND (
    current_setting('oomniah.enrollment_verified',true) IS DISTINCT FROM 'approved' OR inv.email IS NULL
   ) THEN RAISE EXCEPTION 'ENROLLMENT_SESSION_REQUIRED';END IF;
$gate$||needle);
 EXECUTE definition;

 definition:=pg_get_functiondef('oomniah_agents.preaccount_service(text,jsonb)'::regprocedure);
 needle:='SELECT * INTO STRICT i FROM oomniah_agents.invites WHERE id=a.invite_id;';
 IF (length(definition)-length(replace(definition,needle,'')))/length(needle)<>2 THEN
  RAISE EXCEPTION 'ENROLLMENT_LEGACY_SETUP_CHANGED';
 END IF;
 gate:=$gate$
 IF (i.one_link_request IS NOT NULL OR i.original_link_encrypted IS NOT NULL)
  AND current_setting('oomniah.enrollment_verified',true) IS DISTINCT FROM 'approved'
 THEN RAISE EXCEPTION 'ENROLLMENT_SESSION_REQUIRED';END IF;
$gate$;
 EXECUTE replace(definition,needle,needle||gate);

 definition:=pg_get_functiondef('public.oomniah_agent_preaccount_review_v1(bigint,text,jsonb)'::regprocedure);
 needle:=' IF p_action=''resume'' THEN';
 IF strpos(definition,needle)=0 THEN RAISE EXCEPTION 'ENROLLMENT_LEGACY_REVIEW_CHANGED';END IF;
 EXECUTE replace(definition,needle,$gate$
 IF p_action IN('resume','accept','setup_mail') AND EXISTS(SELECT FROM oomniah_agents.invites i
  WHERE i.id=a.invite_id AND (i.one_link_request IS NOT NULL OR i.original_link_encrypted IS NOT NULL))
 THEN RAISE EXCEPTION 'ENROLLMENT_SESSION_REQUIRED';END IF;
$gate$||needle);

 definition:=pg_get_functiondef('public.oomniah_agent_guardian_admin_v2(bigint,text,jsonb)'::regprocedure);
 needle:=' IF p_action=''delivery'' THEN';
 IF strpos(definition,needle)=0 THEN RAISE EXCEPTION 'ENROLLMENT_LEGACY_GUARDIAN_CHANGED';END IF;
 EXECUTE replace(definition,needle,$gate$
 IF p_action IN('issue','replace') AND current_setting('oomniah.enrollment_verified',true) IS DISTINCT FROM 'approved'
 AND EXISTS(SELECT FROM oomniah_agents.invites i WHERE i.id=app.invite_id
  AND (i.one_link_request IS NOT NULL OR i.original_link_encrypted IS NOT NULL))
 THEN RAISE EXCEPTION 'ENROLLMENT_SESSION_REQUIRED';END IF;
$gate$||needle);
END $gateway$;

REVOKE ALL ON FUNCTION oomniah_agents.enrollment_eligible(date,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION oomniah_agents.enrollment_status(oomniah_agents.applications,oomniah_agents.enrollment_drafts) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION oomniah_agents.enrollment_finish(text,oomniah_agents.applications,oomniah_agents.enrollment_drafts,oomniah_agents.enrollment_reviews) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.oomniah_enrollment_service_v1(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_enrollment_service_v1(text,jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.oomniah_enrollment_invite_v1(bigint,text,jsonb),public.oomniah_enrollment_review_v1(bigint,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_enrollment_invite_v1(bigint,text,jsonb),public.oomniah_enrollment_review_v1(bigint,text,jsonb) TO authenticated;
COMMIT;
