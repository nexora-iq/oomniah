BEGIN;
SET LOCAL lock_timeout='5s';

DO $migration$
DECLARE
 invitation_definition text:=pg_get_functiondef('public.oomniah_enrollment_invite_v1(bigint,text,jsonb)'::regprocedure);
 review_definition text:=pg_get_functiondef('public.oomniah_enrollment_review_v1(bigint,text,jsonb)'::regprocedure);
 service_definition text:=pg_get_functiondef('public.oomniah_enrollment_service_v1(text,jsonb)'::regprocedure);
 invitation_marker constant text:=' IF p_action IN(''get'',''cancel'') THEN';
 review_marker constant text:='''invitation_id'',invitation.id,';
 agreement_marker constant text:='AND app.consent_snapshot->>''approved''=''true''';
 challenge_marker constant text:='RETURN jsonb_build_object(''email'',draft.email);';
BEGIN
 IF strpos(invitation_definition,invitation_marker)=0 OR strpos(review_definition,review_marker)=0
  OR strpos(review_definition,agreement_marker)=0 OR strpos(service_definition,challenge_marker)=0 THEN
  RAISE EXCEPTION 'ENROLLMENT_RESUME_BASELINE';
 END IF;
 EXECUTE replace(invitation_definition,invitation_marker,$resume$
 IF p_action='resume' THEN
  IF NOT oomniah_authority.is_owner(auth.uid()) THEN RAISE EXCEPTION 'FOUNDER_ONLY'; END IF;
  rid:=(p_data->>'request_id')::uuid;
  IF rid IS NULL OR coalesce(p_data->>'hash','')!~'^[0-9a-f]{64}$' OR jsonb_typeof(p_data->'encrypted') IS DISTINCT FROM 'object'
   OR p_data->'confirmed' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'INVALID_INVITE'; END IF;
  SELECT i.* INTO invitation FROM oomniah_agents.invites i JOIN oomniah_agents.applications a ON a.invite_id=i.id
   WHERE a.id=(p_data->>'application_id')::uuid FOR UPDATE OF i;
  IF invitation.id IS NULL OR invitation.purpose<>'agent' OR invitation.state NOT IN('reserved','opened') THEN
   RAISE EXCEPTION 'INVITE_UNAVAILABLE';
  END IF;
  PERFORM oomniah_agents.review_permission('agents.invite',invitation.review_branch_id);
  PERFORM FROM oomniah_agents.applications a JOIN oomniah_agents.preaccounts p ON p.application_id=a.id
   WHERE a.id=(p_data->>'application_id')::uuid AND a.invite_id=invitation.id AND a.user_id IS NULL
    AND a.state IN('pending_admin_approval','reupload_requested','provisioning') AND p.state IN('submitted','draft')
    AND NOT EXISTS(SELECT FROM oomniah_agents.enrollment_reviews r WHERE r.application_id=a.id AND r.auth_claim IS NOT NULL)
    AND NOT EXISTS(SELECT FROM auth.users u WHERE lower(u.email)=lower(invitation.email)) FOR UPDATE OF a;
  IF NOT FOUND OR invitation.email IS NULL THEN RAISE EXCEPTION 'APPLICATION_LOCKED'; END IF;
  IF coalesce(invitation.one_link_encrypted,invitation.original_link_encrypted) IS NULL THEN
   UPDATE oomniah_agents.invites SET token_hash=p_data->>'hash',one_link_request=rid,one_link_encrypted=p_data->'encrypted',
    expires_at=greatest(expires_at,statement_timestamp()+interval '7 days') WHERE id=invitation.id RETURNING * INTO invitation;
   UPDATE oomniah_agents.enrollment_drafts SET code_digest=NULL,code_until=NULL,session_digest=NULL,session_until=NULL
    WHERE invite_id=invitation.id;
   INSERT INTO oomniah_agents.audit(actor_id,action,entity_id) VALUES(auth.uid(),'one_link_invite_resumed',invitation.id);
  END IF;
  RETURN jsonb_build_object('id',invitation.id,'encrypted',coalesce(invitation.one_link_encrypted,invitation.original_link_encrypted),
   'request_id',invitation.one_link_request,'token_hash',invitation.token_hash,'expires_at',invitation.expires_at);
 END IF;
 IF p_action IN('get','cancel') THEN$resume$);
 review_definition:=replace(review_definition,agreement_marker,agreement_marker||
  ' AND app.policy_version=oomniah_agents.current_onboarding_agreement()->>''version''');
 EXECUTE replace(review_definition,review_marker,$review$'invitation_id',invitation.id,
   'can_resume_link',coalesce(invitation.one_link_encrypted,invitation.original_link_encrypted) IS NULL
    AND invitation.purpose='agent' AND invitation.state IN('reserved','opened') AND invitation.email IS NOT NULL
    AND app.user_id IS NULL AND app.state IN('pending_admin_approval','reupload_requested','provisioning')
    AND record.auth_claim IS NULL AND EXISTS(SELECT FROM oomniah_agents.preaccounts p WHERE p.application_id=app.id AND p.state IN('submitted','draft'))
    AND NOT EXISTS(SELECT FROM auth.users u WHERE lower(u.email)=lower(invitation.email)),
   'required_documents',required,'registered_as_minor',app.registered_as_minor,
   'current_policy_version',oomniah_agents.current_onboarding_agreement()->>'version',$review$);
 EXECUTE replace(service_definition,challenge_marker,
  'RETURN jsonb_build_object(''email'',draft.email,''resend_at'',statement_timestamp()+interval ''1 minute'');');
END $migration$;
NOTIFY pgrst,'reload schema';
COMMIT;
