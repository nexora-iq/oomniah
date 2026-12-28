BEGIN;
SET LOCAL lock_timeout='3s';

DO $guard$
BEGIN
 IF current_setting('oomniah.post_launch_07_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'POST_LAUNCH_07_APPROVAL_REQUIRED';
 END IF;
END
$guard$;

CREATE OR REPLACE FUNCTION oomniah_agents.manual_blockers(app oomniah_agents.applications)
RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $blockers$
DECLARE reasons text[];
BEGIN
 reasons:=oomniah_agents.manual_blockers_integration1(app);
 IF oomniah_agents.age_on(app.dob)<18 THEN
  IF NOT EXISTS(SELECT FROM oomniah_agents.guardian_call_policy WHERE singleton AND legal_consent_policy_approved) THEN
   reasons:=array_append(reasons,'LEGAL_CONSENT_POLICY_NOT_APPROVED');
  END IF;
 END IF;
 RETURN reasons;
END
$blockers$;

DO $consent$
DECLARE definition text;
 marker constant text:=$old$IF p_action='guardian_consent_review' AND p_data->>'decision'='approved' THEN RAISE EXCEPTION 'GUARDIAN_CALL_REQUIRED'; END IF;$old$;
BEGIN
 SELECT pg_get_functiondef('oomniah_access.oomniah_agent_review_v2(text,jsonb)'::regprocedure) INTO definition;
 IF position(marker IN definition)=0 THEN RAISE EXCEPTION 'POST_LAUNCH_07_GUARDIAN_REVIEW_CONTRACT';END IF;
 EXECUTE replace(definition,marker,$new$
 IF p_action='guardian_consent_review' AND p_data->>'decision'='approved' THEN
  DECLARE evidence oomniah_agents.documents;
  BEGIN
   PERFORM oomniah_agents.authority_session();
   SELECT * INTO STRICT app FROM oomniah_agents.applications
    WHERE id=oomniah_audit.uuid_or_null(p_data->>'application_id');
   PERFORM oomniah_agents.review_permission('agents.review_identity',app.branch_id,app.user_id);
   SELECT * INTO evidence FROM oomniah_agents.documents d
    WHERE d.application_id=app.id
      AND d.kind='guardian_consent_video' AND d.is_current AND d.review_state='accepted' AND NOT d.replacement_required
    FOR SHARE;
   IF evidence.id IS NULL OR NOT EXISTS(
     SELECT FROM oomniah_agents.guardian_call_policy WHERE singleton AND legal_consent_policy_approved
   ) THEN RAISE EXCEPTION 'MINOR_INDEPENDENT_CONSENT_REQUIRED';END IF;
   p_data:=p_data||jsonb_build_object('evidence_ref',evidence.id::text,'occurred_at',evidence.uploaded_at,
    'mechanism_version',(SELECT mechanism_version FROM oomniah_agents.manual_guardian_policy WHERE singleton));
  END;
 END IF;
$new$);
END
$consent$;

COMMIT;
