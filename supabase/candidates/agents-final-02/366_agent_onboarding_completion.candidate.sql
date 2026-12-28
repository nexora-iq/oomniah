BEGIN;
SET LOCAL lock_timeout='5s';

DO $release$
BEGIN
 IF current_setting('oomniah.agents_final_02_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'AGENTS_FINAL_02_MIGRATION_APPROVAL_REQUIRED';
 END IF;
END
$release$;

ALTER TABLE oomniah_agents.invites ADD COLUMN fixed_plan text CHECK (fixed_plan IN ('A','B'));

CREATE FUNCTION oomniah_agents.require_invited_terms()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $terms$
DECLARE invitation oomniah_agents.invites;
BEGIN
 SELECT * INTO invitation FROM oomniah_agents.invites WHERE id=NEW.invite_id;
 IF invitation.fixed_plan IS NOT NULL AND (
  NEW.plan IS DISTINCT FROM invitation.fixed_plan
  OR NEW.agent_percent IS DISTINCT FROM
   CASE invitation.fixed_plan WHEN 'A' THEN invitation.agent_percent_a ELSE invitation.agent_percent_b END
 ) THEN RAISE EXCEPTION 'INVITE_TERMS_MISMATCH'; END IF;
 RETURN NEW;
END
$terms$;
REVOKE ALL ON FUNCTION oomniah_agents.require_invited_terms() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER final02_invitation_terms BEFORE INSERT OR UPDATE OF plan,agent_percent
 ON oomniah_agents.applications FOR EACH ROW EXECUTE FUNCTION oomniah_agents.require_invited_terms();

CREATE FUNCTION oomniah_agents.current_onboarding_agreement()
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $edition$
 SELECT jsonb_build_object('version',p.version,'terms_version',p.terms_version,'privacy_version',p.privacy_version,
  'text',p.draft_text,'website_edition',v.id,'financial_contract_version',p.financial_contract_version,
  'effective_date',greatest(v.content#>>'{editorial,agentTerms,date}',v.content#>>'{editorial,agentPrivacy,date}'))
 FROM oomniah_website.editor e JOIN oomniah_website.versions v ON v.id=e.published
 JOIN oomniah_agents.policy p ON p.terms_version=v.content#>>'{editorial,agentTerms,version}'
  AND p.privacy_version=v.content#>>'{editorial,agentPrivacy,version}'
 WHERE e.singleton AND p.approved AND p.website_legal_required
  AND p.financial_contract_version='manual-accounting-v2'
  AND v.content#>>'{editorial,agentTerms,approved}'='true'
  AND v.content#>>'{editorial,agentPrivacy,approved}'='true'
 ORDER BY p.version LIMIT 1
$edition$;
REVOKE ALL ON FUNCTION oomniah_agents.current_onboarding_agreement() FROM PUBLIC,anon,authenticated,service_role;

DO $invite$
DECLARE
 definition text:=pg_get_functiondef('public.oomniah_agent_review_v2(text,jsonb)'::regprocedure);
 old_tail constant text:=$old$RETURN public.oomniah_agent_review_before_release02('invite_create',p_data||jsonb_build_object('branch_id',branch));$old$;
BEGIN
 IF strpos(definition,old_tail)=0 OR strpos(definition,'normalized_email text; branch uuid;')=0
  OR strpos(definition,$old$OR invite.review_branch_id IS DISTINCT FROM branch$old$)=0 THEN
  RAISE EXCEPTION 'AGENTS_FINAL_02_INVITE_CONTRACT';
 END IF;
 EXECUTE replace(replace(replace(definition,'normalized_email text; branch uuid;',
  'normalized_email text; branch uuid; result jsonb;'),
  $old$OR invite.review_branch_id IS DISTINCT FROM branch$old$,
  $new$OR invite.review_branch_id IS DISTINCT FROM branch OR invite.fixed_plan IS DISTINCT FROM p_data->>'fixed_plan'$new$),
  old_tail,$new$
  IF p_data?'fixed_plan' AND coalesce(p_data->>'fixed_plan','') NOT IN ('A','B') THEN RAISE EXCEPTION 'INVALID_INVITE';END IF;
  result:=public.oomniah_agent_review_before_release02('invite_create',(p_data-'fixed_plan')||jsonb_build_object('branch_id',branch));
  IF p_data?'fixed_plan' THEN
   UPDATE oomniah_agents.invites SET fixed_plan=p_data->>'fixed_plan' WHERE id=(result->>'id')::uuid;
  END IF;
  RETURN result;
$new$);
END
$invite$;

-- Applicant acceptance is bound to the revalidated continuation capability.
DO $resume$
DECLARE
 definition text:=pg_get_functiondef('oomniah_agents.preaccount_service(text,jsonb)'::regprocedure);
 old_resume constant text:=$old$IF action='pre_resume' THEN RETURN jsonb_build_object($old$;
BEGIN
 IF strpos(definition,old_resume)=0 OR strpos(definition,'kind text;mime text;ext text;BEGIN')=0 THEN
  RAISE EXCEPTION 'AGENTS_FINAL_02_CONTINUATION_CONTRACT';
 END IF;
 EXECUTE replace(replace(definition,'kind text;mime text;ext text;BEGIN',
   'kind text;mime text;ext text;edition jsonb;accepted_at timestamptz;next_snapshot jsonb;BEGIN'),
   old_resume,$new$
 IF action IN ('pre_resume','pre_agreement_accept') THEN edition:=oomniah_agents.current_onboarding_agreement();END IF;
 IF action='pre_agreement_accept' THEN
  IF edition IS NULL OR data->>'version' IS DISTINCT FROM edition->>'version'
   OR data->'accepted' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'AGENT_AGREEMENT_CHANGED';END IF;
  IF a.policy_version=edition->>'version' AND a.consent_snapshot->>'approved'='true'
   AND a.terms_version=edition->>'terms_version' AND a.privacy_version=edition->>'privacy_version' THEN
   RETURN jsonb_build_object('accepted',true,'version',a.policy_version);
  END IF;
  accepted_at:=clock_timestamp();
  next_snapshot:=a.consent_snapshot||jsonb_build_object('approved',true,'website_legal_required',true,
   'version',edition->>'version','policy_version',edition->>'version','draft_text',edition->>'text',
   'terms_version',edition->>'terms_version','privacy_version',edition->>'privacy_version',
   'financial_contract_version',edition->>'financial_contract_version',
   'website_terms_edition',edition->'website_edition','website_privacy_edition',edition->'website_edition');
  INSERT INTO oomniah_agents.preaccount_events(application_id,action,details)
  VALUES(a.id,'agreement_reaccepted',jsonb_build_object(
   'previous',jsonb_build_object('policy_version',a.policy_version,'terms_version',a.terms_version,
    'privacy_version',a.privacy_version,'consented_at',a.consented_at,'snapshot',a.consent_snapshot),
   'current',next_snapshot,'accepted_at',accepted_at));
  UPDATE oomniah_agents.applications SET policy_version=edition->>'version',terms_version=edition->>'terms_version',
   privacy_version=edition->>'privacy_version',consent_snapshot=next_snapshot,consented_at=accepted_at,
   guardian_manual_consent_state='pending',review_revision=review_revision+1 WHERE id=a.id;
  RETURN jsonb_build_object('accepted',true,'version',edition->>'version');
 END IF;
 IF action='pre_resume' THEN RETURN jsonb_build_object(
  'agreement',CASE WHEN edition IS NOT NULL AND (a.policy_version IS DISTINCT FROM edition->>'version'
   OR a.consent_snapshot->>'approved' IS DISTINCT FROM 'true') THEN edition END,
  'agreement_ready',edition IS NOT NULL AND a.policy_version=edition->>'version'
   AND a.consent_snapshot->>'approved'='true',
$new$);
END
$resume$;

-- Recovery after account creation uses the same short-lived, bound setup capability.
DO $setup$
DECLARE
 service text:=pg_get_functiondef('oomniah_agents.preaccount_service(text,jsonb)'::regprocedure);
 review text:=pg_get_functiondef('public.oomniah_agent_preaccount_review_v1(bigint,text,jsonb)'::regprocedure);
 bound constant text:=$old$IF p.state='bound' THEN RETURN jsonb_build_object('completed',true);END IF;$old$;
 status constant text:=$old$IF p_action='status' THEN RETURN jsonb_build_object('state',p.state,'email',p.email,'accepted_at',p.accepted_at,'setup_until',p.setup_until);END IF;$old$;
 accept constant text:=$old$email:=lower(btrim(p_data->>'email'));plan:=p_data->>'plan';percent:=(p_data->>'percent')::numeric;$old$;
BEGIN
 IF strpos(service,bound)=0 OR strpos(review,status)=0 OR strpos(review,accept)=0 THEN
  RAISE EXCEPTION 'AGENTS_FINAL_02_SETUP_CONTRACT';
 END IF;
 EXECUTE replace(replace(service,$old$IF action IN('pre_setup_claim','pre_setup_bind') THEN$old$,$new$IF action IN('pre_setup_claim','pre_setup_bind','pre_setup_mail_address') THEN$new$),bound,$new$
  IF p.state='bound' THEN
   IF action='pre_setup_mail_address' AND i.state='completed' AND EXISTS(
    SELECT FROM auth.users u WHERE u.id=a.user_id AND lower(u.email)=p.email
      AND u.raw_app_meta_data->>'oomniah_registration_id'=a.id::text
   ) THEN RETURN jsonb_build_object('completed',true,'email',p.email);END IF;
   RETURN jsonb_build_object('completed',true);
  END IF;
  IF action='pre_setup_mail_address' THEN RAISE EXCEPTION 'SETUP_LINK_UNAVAILABLE';END IF;
$new$);
 EXECUTE replace(replace(review,status,$new$
 IF p_action IN ('status','setup_mail') THEN
  SELECT * INTO STRICT i FROM oomniah_agents.invites WHERE id=a.invite_id;
  IF p_action='status' THEN RETURN jsonb_build_object('state',p.state,'email',coalesce(p.email,i.email),
   'accepted_at',p.accepted_at,'setup_until',p.setup_until);END IF;
  IF a.user_id IS NOT NULL OR a.state<>'pending_admin_approval' OR p.state<>'accepted'
   OR p.setup_until<=statement_timestamp() OR p.setup_encrypted IS NULL OR i.state<>'reserved'
   OR lower(p.email) IS DISTINCT FROM lower(i.email) THEN RAISE EXCEPTION 'SETUP_LINK_UNAVAILABLE';END IF;
  RETURN jsonb_build_object('email',p.email,'encrypted',p.setup_encrypted);
 END IF;
$new$),accept,accept||$new$
 IF i.fixed_plan IS NOT NULL AND ctx.email IS DISTINCT FROM lower(i.email) THEN
  RAISE EXCEPTION 'INVITE_TERMS_MISMATCH';
 END IF;
$new$);
END
$setup$;

CREATE TABLE oomniah_agents.guardian_electronic_consents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 application_id uuid NOT NULL REFERENCES oomniah_agents.applications(id),
 policy_version text NOT NULL REFERENCES oomniah_agents.policy(version),
 mechanism_version text NOT NULL,
 plan text NOT NULL CHECK(plan IN ('A','B')),
 percent numeric NOT NULL CHECK(percent BETWEEN 0 AND 100),
 evidence_id uuid NOT NULL REFERENCES oomniah_agents.documents(id),
 evidence_version integer NOT NULL,
 guardian_email text NOT NULL,
 verification_reference text NOT NULL,
 actor_id uuid NOT NULL,
 token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[a-f0-9]{64}$'),
 issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz NOT NULL,
 responded_at timestamptz,
 decision text CHECK(decision IN ('accepted','declined')),
 superseded_at timestamptz,
 CHECK ((responded_at IS NULL)=(decision IS NULL))
);
ALTER TABLE oomniah_agents.guardian_electronic_consents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON oomniah_agents.guardian_electronic_consents FROM PUBLIC,anon,authenticated,service_role;
CREATE UNIQUE INDEX guardian_electronic_current ON oomniah_agents.guardian_electronic_consents(application_id)
 WHERE superseded_at IS NULL;

CREATE FUNCTION oomniah_agents.guardian_electronic_mechanism(app oomniah_agents.applications)
RETURNS text LANGUAGE sql STABLE SET search_path='' AS $mechanism$
 SELECT m.mechanism_version FROM oomniah_agents.manual_guardian_policy m
 JOIN oomniah_agents.guardian_call_policy p ON p.singleton AND p.procedure_version=m.mechanism_version
 JOIN oomniah_agents.policy agreement ON agreement.version=app.policy_version
 WHERE m.singleton AND m.legally_approved AND p.legal_consent_policy_approved
  AND nullif(btrim(m.legal_reference),'') IS NOT NULL
  AND agreement.approved AND agreement.guardian_legal_approved
  AND app.consent_snapshot->>'approved'='true'
  AND oomniah_agents.age_on(app.dob)<18
$mechanism$;
REVOKE ALL ON FUNCTION oomniah_agents.guardian_electronic_mechanism(oomniah_agents.applications) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION oomniah_agents.guardian_electronic_valid(app oomniah_agents.applications)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $valid$
 SELECT EXISTS(
  SELECT FROM oomniah_agents.guardian_electronic_consents consent
  JOIN oomniah_agents.documents evidence ON evidence.id=consent.evidence_id AND evidence.application_id=app.id
   AND evidence.document_version=consent.evidence_version AND evidence.is_current
   AND evidence.kind='guardian_consent_video' AND evidence.review_state='accepted' AND NOT evidence.replacement_required
  WHERE consent.application_id=app.id AND consent.superseded_at IS NULL AND consent.decision='accepted'
   AND consent.responded_at<=consent.expires_at AND consent.mechanism_version=oomniah_agents.guardian_electronic_mechanism(app)
   AND consent.policy_version=app.policy_version AND consent.plan=app.plan AND consent.percent=app.agent_percent
 ) AND app.guardian_manual_identity_state='approved'
$valid$;
REVOKE ALL ON FUNCTION oomniah_agents.guardian_electronic_valid(oomniah_agents.applications) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.oomniah_agent_guardian_issue_v1(p_revision bigint,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $issue$
DECLARE
 app oomniah_agents.applications; evidence oomniah_agents.documents;
 recipient_email text:=lower(btrim(p_data->>'email'));
 reference text:=btrim(p_data->>'verification_reference');
 mechanism text;
 existing oomniah_agents.guardian_electronic_consents;
BEGIN
 PERFORM oomniah_staff.context(p_revision,true);
 SELECT * INTO STRICT app FROM oomniah_agents.applications WHERE id=(p_data->>'application_id')::uuid FOR UPDATE;
 PERFORM oomniah_agents.review_permission('agents.review_identity',app.branch_id,app.user_id);
 IF app.review_revision IS DISTINCT FROM (p_data->>'expected_revision')::bigint THEN RAISE EXCEPTION 'REVIEW_REVISION_CONFLICT'; END IF;
 mechanism:=oomniah_agents.guardian_electronic_mechanism(app);
 IF mechanism IS NULL THEN RAISE EXCEPTION 'GUARDIAN_PROCEDURE_UNAPPROVED'; END IF;
 IF app.state<>'pending_admin_approval' OR app.guardian_manual_identity_state<>'approved' THEN
  RAISE EXCEPTION 'GUARDIAN_IDENTITY_INCOMPLETE';
 END IF;
 IF p_data->'verified' IS DISTINCT FROM 'true'::jsonb OR coalesce(recipient_email,'') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  OR length(recipient_email)>254 OR coalesce(length(reference),0) NOT BETWEEN 6 AND 160
  OR coalesce(p_data->>'hash','') !~ '^[a-f0-9]{64}$' OR EXISTS(
   SELECT FROM oomniah_agents.invites WHERE id=app.invite_id AND lower(invites.email)=recipient_email
  ) OR EXISTS(SELECT FROM oomniah_agents.preaccounts p WHERE p.application_id=app.id AND lower(p.email)=recipient_email) THEN
  RAISE EXCEPTION 'GUARDIAN_CHANNEL_REQUIRED';
 END IF;
 SELECT * INTO evidence FROM oomniah_agents.documents
 WHERE application_id=app.id AND kind='guardian_consent_video' AND is_current AND review_state='accepted' AND NOT replacement_required;
 IF evidence.id IS NULL THEN RAISE EXCEPTION 'GUARDIAN_EVIDENCE_REQUIRED';END IF;
 SELECT * INTO existing FROM oomniah_agents.guardian_electronic_consents
 WHERE application_id=app.id AND superseded_at IS NULL FOR UPDATE;
 IF oomniah_agents.guardian_electronic_valid(app) THEN RAISE EXCEPTION 'GUARDIAN_CONSENT_ALREADY_RECORDED';END IF;
 IF existing.token_hash=p_data->>'hash' THEN
  IF existing.guardian_email<>recipient_email OR existing.verification_reference<>reference OR existing.responded_at IS NOT NULL
   OR existing.expires_at<=statement_timestamp() OR existing.mechanism_version<>mechanism
   OR existing.policy_version<>app.policy_version OR existing.plan<>app.plan
   OR existing.percent<>app.agent_percent OR existing.evidence_id<>evidence.id
  THEN RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE'; END IF;
  RETURN jsonb_build_object('email',existing.guardian_email);
 END IF;
 UPDATE oomniah_agents.guardian_electronic_consents SET superseded_at=statement_timestamp()
 WHERE application_id=app.id AND superseded_at IS NULL;
 INSERT INTO oomniah_agents.guardian_electronic_consents(application_id,policy_version,mechanism_version,plan,percent,
  evidence_id,evidence_version,guardian_email,verification_reference,actor_id,token_hash,expires_at)
 VALUES(app.id,app.policy_version,mechanism,app.plan,app.agent_percent,evidence.id,evidence.document_version,
  recipient_email,reference,auth.uid(),p_data->>'hash',statement_timestamp()+interval '24 hours');
 UPDATE oomniah_agents.applications SET guardian_manual_consent_state='pending'
 WHERE id=app.id AND guardian_manual_consent_state<>'pending';
 INSERT INTO oomniah_agents.preaccount_events(application_id,actor_id,action,details)
 VALUES(app.id,auth.uid(),'guardian_electronic_issued',jsonb_build_object('mechanism_version',mechanism,'policy_version',app.policy_version));
 RETURN jsonb_build_object('email',recipient_email);
END
$issue$;
REVOKE ALL ON FUNCTION public.oomniah_agent_guardian_issue_v1(bigint,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_agent_guardian_issue_v1(bigint,jsonb) TO authenticated;

CREATE FUNCTION oomniah_agents.guardian_electronic_response(action text,data jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $response$
DECLARE consent oomniah_agents.guardian_electronic_consents; app oomniah_agents.applications;
 policy oomniah_agents.policy; choice text;
BEGIN
 SELECT application_id INTO app.id FROM oomniah_agents.guardian_electronic_consents WHERE token_hash=data->>'hash';
 IF app.id IS NULL THEN RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';END IF;
 SELECT * INTO STRICT app FROM oomniah_agents.applications WHERE id=app.id FOR UPDATE;
 SELECT * INTO STRICT consent FROM oomniah_agents.guardian_electronic_consents WHERE token_hash=data->>'hash' FOR UPDATE;
 IF consent.superseded_at IS NOT NULL OR consent.expires_at<=statement_timestamp()
  OR consent.policy_version<>app.policy_version OR consent.plan<>app.plan OR consent.percent<>app.agent_percent
  OR app.state<>'pending_admin_approval' OR app.guardian_manual_identity_state<>'approved'
  OR consent.mechanism_version IS DISTINCT FROM oomniah_agents.guardian_electronic_mechanism(app)
  OR NOT EXISTS(SELECT FROM oomniah_agents.documents WHERE id=consent.evidence_id AND is_current
    AND document_version=consent.evidence_version AND review_state='accepted' AND NOT replacement_required)
 THEN RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';END IF;
 IF action='guardian_preview' THEN
  SELECT * INTO STRICT policy FROM oomniah_agents.policy WHERE version=consent.policy_version;
  RETURN jsonb_build_object('version',policy.version,'text',policy.draft_text,'terms_version',policy.terms_version,
   'privacy_version',policy.privacy_version,'plan',consent.plan,'percent',consent.percent,'decision',consent.decision);
 END IF;
 choice:=data->>'decision';
 IF coalesce(choice,'') NOT IN ('accepted','declined') OR data->>'version' IS DISTINCT FROM consent.policy_version THEN
  RAISE EXCEPTION 'AGENT_AGREEMENT_CHANGED';
 END IF;
 IF consent.responded_at IS NOT NULL THEN
  IF consent.decision<>choice THEN RAISE EXCEPTION 'GUARDIAN_LINK_UNAVAILABLE';END IF;
  RETURN jsonb_build_object('decision',choice);
 END IF;
 UPDATE oomniah_agents.guardian_electronic_consents SET decision=choice,responded_at=clock_timestamp() WHERE id=consent.id;
 UPDATE oomniah_agents.applications SET review_revision=review_revision+1 WHERE id=app.id;
 INSERT INTO oomniah_agents.preaccount_events(application_id,action,document_id,document_version,details)
 VALUES(app.id,'guardian_electronic_response',consent.evidence_id,consent.evidence_version,
  jsonb_build_object('decision',choice,'policy_version',consent.policy_version,'mechanism_version',consent.mechanism_version));
 RETURN jsonb_build_object('decision',choice);
END
$response$;
REVOKE ALL ON FUNCTION oomniah_agents.guardian_electronic_response(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;

DO $entry$
DECLARE
 definition text:=pg_get_functiondef('public.oomniah_agent_service_v1(text,uuid,jsonb)'::regprocedure);
 review text:=pg_get_functiondef('public.oomniah_agent_review_v2(text,jsonb)'::regprocedure);
 blockers text:=pg_get_functiondef('oomniah_agents.manual_blockers(oomniah_agents.applications)'::regprocedure);
 marker constant text:=$old$RETURN public.oomniah_agent_service_before_admin10_final(p_action,p_actor,p_data);$old$;
BEGIN
 IF strpos(definition,marker)=0 OR strpos(review,$old$DECLARE invite oomniah_agents.invites;$old$)=0
  OR strpos(blockers,'RETURN reasons;')=0 THEN RAISE EXCEPTION 'AGENTS_FINAL_02_GUARDIAN_CONTRACT';END IF;
 EXECUTE replace(definition,marker,$new$
  IF p_action IN ('guardian_preview','guardian_respond') THEN
   RETURN oomniah_agents.guardian_electronic_response(p_action,p_data);
  END IF;
  IF p_action IN ('pre_resume','pre_agreement_accept','pre_setup_mail_address') THEN
   RETURN oomniah_agents.preaccount_service(p_action,p_data);
  END IF;
  IF p_action='invite_open' THEN
   RETURN public.oomniah_agent_service_before_admin10_final(p_action,p_actor,p_data)||jsonb_build_object(
    'fixed_plan',(SELECT fixed_plan FROM oomniah_agents.invites WHERE token_hash=p_data->>'hash'));
  END IF;
  RETURN public.oomniah_agent_service_before_admin10_final(p_action,p_actor,p_data);
$new$);
 EXECUTE replace(replace(review,$old$DECLARE invite oomniah_agents.invites;$old$,
  'DECLARE application oomniah_agents.applications; detail jsonb; invite oomniah_agents.invites;'),
  $old$BEGIN
 IF p_action IS NULL OR p_action NOT IN$old$,$new$BEGIN
 IF p_action='details' THEN
  detail:=public.oomniah_agent_review_before_release02(p_action,p_data);
  IF detail->>'can_review'='true' THEN
   SELECT * INTO STRICT application FROM oomniah_agents.applications WHERE id=(detail->>'id')::uuid;
   detail:=detail||jsonb_build_object(
    'guardian_electronic_available',oomniah_agents.guardian_electronic_mechanism(application) IS NOT NULL,
    'guardian_electronic_accepted',oomniah_agents.guardian_electronic_valid(application),
    'fixed_plan',(SELECT fixed_plan FROM oomniah_agents.invites WHERE id=application.invite_id));
  END IF;
  RETURN detail;
 END IF;
 IF p_action='guardian_consent_review' AND p_data->>'decision'='approved' THEN
  PERFORM oomniah_agents.authority_session();
  SELECT * INTO STRICT application FROM oomniah_agents.applications WHERE id=(p_data->>'application_id')::uuid;
  PERFORM oomniah_agents.review_permission('agents.review_identity',application.branch_id,application.user_id);
  IF oomniah_agents.guardian_electronic_valid(application) IS DISTINCT FROM true THEN
   RAISE EXCEPTION 'GUARDIAN_ELECTRONIC_CONSENT_REQUIRED';
  END IF;
 END IF;
 IF p_action IS NULL OR p_action NOT IN$new$);
 EXECUTE replace(blockers,'RETURN reasons;',$new$
 IF oomniah_agents.age_on(app.dob)<18 AND NOT oomniah_agents.guardian_electronic_valid(app) THEN
  reasons:=array_append(reasons,'GUARDIAN_ELECTRONIC_CONSENT_REQUIRED');
 END IF;
 RETURN reasons;
$new$);
END
$entry$;

COMMIT;
