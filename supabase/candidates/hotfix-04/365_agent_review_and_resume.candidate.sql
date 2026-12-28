BEGIN;
SET LOCAL lock_timeout='5s';

DO $approval$
BEGIN
 IF current_setting('oomniah.hotfix_04_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'HOTFIX_04_APPROVAL_REQUIRED';
 END IF;
END
$approval$;

-- Keep the existing scoped reviewer, revision check, current version check and audit.
DO $review$
DECLARE
 definition text:=pg_get_functiondef('public.oomniah_agent_review_19b2_internal(text,jsonb)'::regprocedure);
 old_gate constant text:=$old$IF app.state NOT IN ('pending_admin_approval','reupload_requested') AND NOT(app.state='active' AND p_action IN('document_review','identity_review','guardian_identity_review','guardian_consent_review')) THEN RAISE EXCEPTION 'APPLICATION_LOCKED'; END IF;$old$;
BEGIN
 IF strpos(definition,old_gate)=0 THEN RAISE EXCEPTION 'HOTFIX_04_DOCUMENT_REVIEW_CONTRACT';END IF;
 EXECUTE replace(definition,old_gate,$new$
  IF app.state NOT IN ('pending_admin_approval','reupload_requested')
   AND NOT(app.state='active' AND p_action IN('document_review','identity_review','guardian_identity_review','guardian_consent_review'))
   AND NOT(p_action='document_view' AND app.state IN ('active','suspended','rejected'))
   AND NOT(app.state='provisioning' AND app.user_id IS NULL AND p_action IN('document_view','document_review')
    AND EXISTS(SELECT FROM oomniah_agents.preaccounts pre JOIN oomniah_agents.invites invitation ON invitation.id=app.invite_id
     WHERE pre.application_id=app.id AND pre.state='draft' AND invitation.state='reserved')) THEN
   RAISE EXCEPTION 'APPLICATION_LOCKED';
  END IF;
$new$);
END
$review$;

-- Reissue the upload capability on the existing draft instead of opening a new application.
DO $resume$
DECLARE
 definition text:=pg_get_functiondef('public.oomniah_agent_preaccount_review_v1(bigint,text,jsonb)'::regprocedure);
 old_lock constant text:=$old$SELECT * INTO STRICT a FROM oomniah_agents.applications WHERE id=(p_data->>'application_id')::uuid FOR UPDATE;PERFORM oomniah_agents.review_permission(CASE WHEN p_action='resume' THEN 'agents.review_identity' ELSE 'agents.approve' END,a.branch_id,a.user_id);
 SELECT * INTO STRICT p FROM oomniah_agents.preaccounts WHERE application_id=a.id FOR UPDATE;$old$;
 old_gate constant text:=$old$IF a.user_id IS NOT NULL OR a.state<>'reupload_requested' OR coalesce(p_data->>'hash','')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'APPLICATION_LOCKED';END IF;$old$;
 old_minor_gate constant text:=$old$IF a.registered_as_minor OR oomniah_agents.age_on(a.dob)<18 THEN RAISE EXCEPTION 'MINOR_LEGAL_MECHANISM_NOT_APPROVED';END IF;$old$;
BEGIN
 IF strpos(definition,old_lock)=0 OR strpos(definition,old_gate)=0 OR strpos(definition,old_minor_gate)=0
  OR strpos(definition,$old$SET state='submitted',upload_hash=$old$)=0 THEN
  RAISE EXCEPTION 'HOTFIX_04_RESUME_CONTRACT';
 END IF;
 EXECUTE replace(replace(replace(replace(definition,old_lock,$new$
 SELECT * INTO STRICT p FROM oomniah_agents.preaccounts WHERE application_id=(p_data->>'application_id')::uuid FOR UPDATE;
 SELECT * INTO STRICT a FROM oomniah_agents.applications WHERE id=p.application_id FOR UPDATE;
 PERFORM oomniah_agents.review_permission(CASE WHEN p_action='resume' THEN 'agents.review_identity' ELSE 'agents.approve' END,a.branch_id,a.user_id);
$new$),old_gate,$new$
 IF a.user_id IS NOT NULL OR NOT (
   a.state='provisioning' AND p.state='draft'
   OR a.state='reupload_requested' AND p.state IN ('draft','submitted','accepted')
 ) OR coalesce(p_data->>'hash','')!~'^[a-f0-9]{64}$'
 OR NOT EXISTS(SELECT FROM oomniah_agents.invites invitation WHERE invitation.id=a.invite_id AND invitation.state='reserved') THEN
  RAISE EXCEPTION 'APPLICATION_LOCKED';
 END IF;
$new$),$old$SET state='submitted',upload_hash=$old$,
 $new$SET state=CASE WHEN a.state='provisioning' THEN 'draft' ELSE 'submitted' END,upload_hash=$new$),old_minor_gate,$new$
  IF (a.registered_as_minor OR oomniah_agents.age_on(a.dob)<18)
   AND cardinality(array_remove(array_remove(oomniah_agents.manual_blockers(a),'EMAIL_UNCONFIRMED'),'ACCOUNT_BLOCKED'))>0 THEN
   RAISE EXCEPTION 'MINOR_INDEPENDENT_CONSENT_REQUIRED';
  END IF;
$new$);
END
$resume$;

DO $submit$
DECLARE
 definition text:=pg_get_functiondef('oomniah_agents.preaccount_service(text,jsonb)'::regprocedure);
 marker constant text:=$old$UPDATE oomniah_agents.applications SET state='pending_admin_approval' WHERE id=a.id;UPDATE oomniah_agents.preaccounts SET state='submitted',submitted_at=coalesce(submitted_at,clock_timestamp()) WHERE application_id=a.id;$old$;
BEGIN
 IF strpos(definition,marker)=0 THEN RAISE EXCEPTION 'HOTFIX_04_SUBMIT_CONTRACT';END IF;
 EXECUTE replace(definition,marker,$new$
  IF a.state='pending_admin_approval' AND p.state='submitted' THEN
   RETURN '{"state":"pending_admin_approval","account_created":false}';
  END IF;
  UPDATE oomniah_agents.applications SET state='pending_admin_approval',review_revision=review_revision+1 WHERE id=a.id;
  UPDATE oomniah_agents.preaccounts SET state='submitted',submitted_at=coalesce(submitted_at,clock_timestamp()) WHERE application_id=a.id;
$new$);
END
$submit$;

-- All review surfaces use the existing independent approval against the current evidence.
CREATE OR REPLACE FUNCTION public.oomniah_admin_review_action_v2(p_revision bigint,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $review$
DECLARE message text:=coalesce(nullif(btrim(p_data->>'message'),''),'');
BEGIN
 PERFORM oomniah_staff.context(p_revision,true);
 IF p_action IS NULL OR p_action NOT IN ('document_review','identity_review','guardian_identity_review',
    'guardian_consent_review','approve','application_reject','application_resubmit')
  OR p_data->'confirmed' IS DISTINCT FROM 'true'::jsonb OR length(message)>500
  OR p_data ?| ARRAY['evidence_ref','occurred_at','mechanism_version'] THEN
  RAISE EXCEPTION 'PEOPLE_INPUT';
 END IF;
 RETURN public.oomniah_agent_review_v2(p_action,(p_data-ARRAY['confirmed','message'])||
  jsonb_build_object('reason',CASE WHEN message='' THEN 'قرار المراجع محفوظ دون تعليل إضافي' ELSE message END,'note',message));
END
$review$;

-- A saved draft with files has a review target even before final submission.
CREATE OR REPLACE FUNCTION oomniah_people.work_items(c jsonb)
RETURNS TABLE(kind text,id uuid,account_id uuid,branch_id uuid,title text,state text,pending boolean,
 created_at timestamptz,handled_by uuid,handled_at timestamptz,result text,amount_iqd text,parent_id uuid)
LANGUAGE sql STABLE SET search_path='' AS $work$
 WITH existing AS MATERIALIZED (
  SELECT item.* FROM oomniah_people.work_items_before_admin09(c) item WHERE item.kind<>'salaries'
 ), drafts AS (
  SELECT a.id,a.branch_id,a.full_name,a.created_at,
   oomniah_agents.authority_review_adapter_v2(auth.uid(),'agents.review_identity',a.branch_id,NULL) IS NOT NULL AS can_review
  FROM oomniah_agents.applications a
  JOIN oomniah_agents.preaccounts p ON p.application_id=a.id AND p.state='draft'
  JOIN oomniah_agents.invites i ON i.id=a.invite_id AND i.state='reserved'
  WHERE a.state='provisioning' AND a.user_id IS NULL
   AND EXISTS(SELECT FROM oomniah_agents.documents d WHERE d.application_id=a.id AND d.is_current)
 )
 SELECT w.kind,w.id,w.account_id,w.branch_id,coalesce(draft.full_name,w.title),w.state,
  CASE WHEN document.id IS NOT NULL THEN document.review_state='pending_review' AND NOT document.replacement_required
       WHEN w.kind='applications' AND draft.id IS NOT NULL THEN true ELSE w.pending END,
  w.created_at,w.handled_by,w.handled_at,w.result,w.amount_iqd,w.parent_id
 FROM existing w
 LEFT JOIN drafts draft ON (w.kind='documents' AND draft.id=w.parent_id OR w.kind='applications' AND draft.id=w.id)
 LEFT JOIN oomniah_agents.documents document ON draft.id=document.application_id AND document.id=w.id
 UNION ALL
 SELECT 'applications',a.id,NULL::uuid,a.branch_id,a.full_name,'provisioning',true,a.created_at,
  NULL::uuid,NULL::timestamptz,NULL::text,NULL::text,a.id
 FROM drafts a
 WHERE (a.can_review OR oomniah_agents.authority_review_adapter_v2(auth.uid(),'agents.approve',a.branch_id,NULL) IS NOT NULL)
 AND NOT EXISTS(SELECT FROM existing w WHERE w.kind='applications' AND w.id=a.id)
 UNION ALL
 SELECT 'documents',d.id,NULL::uuid,a.branch_id,a.full_name,d.review_state,
  d.review_state='pending_review' AND NOT d.replacement_required,d.uploaded_at,d.reviewer_id,d.reviewed_at,
  CASE WHEN d.replacement_required THEN 'reupload_requested' ELSE d.review_state END,NULL::text,a.id
 FROM drafts a JOIN oomniah_agents.documents d ON d.application_id=a.id AND d.is_current
 WHERE a.can_review AND NOT EXISTS(SELECT FROM existing w WHERE w.kind='documents' AND w.id=d.id)
$work$;

COMMIT;
