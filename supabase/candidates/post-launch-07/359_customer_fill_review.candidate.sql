BEGIN;
SET LOCAL lock_timeout='3s';

DO $guard$
BEGIN
 IF current_setting('oomniah.post_launch_07_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'POST_LAUNCH_07_APPROVAL_REQUIRED';
 END IF;
END
$guard$;

ALTER TABLE oomniah_issuance.fill_requests
 ADD COLUMN review_required boolean NOT NULL DEFAULT false,
 ADD COLUMN customer_submitted_at timestamptz;

ALTER FUNCTION public.oomniah_fill_customer_v1(uuid,text,text,jsonb,text)
 RENAME TO oomniah_fill_customer_before_review;
REVOKE ALL ON FUNCTION public.oomniah_fill_customer_before_review(uuid,text,text,jsonb,text)
 FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.oomniah_fill_customer_v1(
 p_id uuid,p_hash text,p_action text,p_input jsonb DEFAULT '{}',p_base64 text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $customer$
DECLARE r oomniah_issuance.fill_requests;
 a oomniah_accounting.accounts;
 state jsonb;
 fields jsonb;
 photos jsonb;
 track jsonb;
 music_id uuid;
BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' OR coalesce(p_hash,'')!~'^[a-f0-9]{64}$' THEN
  RETURN '{"state":"missing"}';
 END IF;
 IF p_action IN('recover','delivery') THEN
  RETURN public.oomniah_fill_customer_before_review(p_id,p_hash,p_action,p_input,p_base64);
 END IF;
 PERFORM pg_advisory_xact_lock_shared(27807001);
 IF oomniah_crm.original_fill_hash(p_id,p_hash) IS NULL THEN RETURN '{"state":"missing"}';END IF;
 SELECT account_id INTO r.account_id FROM oomniah_issuance.fill_requests WHERE id=p_id;
 SELECT * INTO STRICT a FROM oomniah_accounting.accounts WHERE id=r.account_id FOR UPDATE;
 SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id FOR UPDATE;
 IF oomniah_crm.original_fill_hash(p_id,p_hash) IS NULL THEN RETURN '{"state":"missing"}';END IF;
 IF r.consumed_at IS NOT NULL OR (NOT r.review_required AND r.customer_submitted_at IS NULL
     AND NOT(p_action='publish' AND p_input->'_submit_for_review' IS NOT DISTINCT FROM 'true'::jsonb)) THEN
  RETURN public.oomniah_fill_customer_before_review(p_id,p_hash,p_action,p_input,p_base64);
 END IF;

 IF r.customer_submitted_at IS NOT NULL OR p_action='publish' THEN
  state:=public.oomniah_fill_customer_before_review(p_id,p_hash,'status','{}',NULL);
  IF state->>'state'<>'ready' THEN RETURN state;END IF;
  IF r.customer_submitted_at IS NOT NULL THEN
   RETURN '{"state":"saved","submitted":true}';
  END IF;
  fields:=p_input-ARRAY['photo_ids','song_id','_delivery_receipt','_submit_for_review','music_track_id'];
  photos:=p_input->'photo_ids';
  IF jsonb_typeof(p_input) IS DISTINCT FROM 'object' OR length(btrim(coalesce(fields->>'recipient_name',''))) NOT BETWEEN 1 AND 200
   OR jsonb_typeof(photos) IS DISTINCT FROM 'array'
   OR jsonb_array_length(photos)>(r.quote->>'photo_limit')::integer
   OR jsonb_array_length(photos)<>(SELECT count(DISTINCT value) FROM jsonb_array_elements_text(photos))
   OR EXISTS(SELECT FROM jsonb_array_elements_text(photos) p
     WHERE NOT EXISTS(SELECT FROM oomniah_issuance.fill_drafts d WHERE d.fill_id=r.id AND d.id::text=p.value AND d.kind='photo'))
   OR (p_input->>'song_id' IS NOT NULL AND NOT EXISTS(
     SELECT FROM oomniah_issuance.fill_drafts d WHERE d.fill_id=r.id AND d.id::text=p_input->>'song_id' AND d.kind='song')) THEN
   RETURN '{"state":"invalid"}';
  END IF;
  state:=public.oomniah_fill_customer_before_review(p_id,p_hash,'save',jsonb_build_object('fields',fields,'version',r.draft_revision),NULL);
  IF state->>'state'<>'saved' THEN RETURN state;END IF;
  IF p_input->>'music_track_id' IS NOT NULL THEN
   music_id:=oomniah_audit.uuid_or_null(p_input->>'music_track_id');
   track:=public.oomniah_fill_music_v1(p_id,p_hash,'play',music_id);
   IF track IS NULL OR coalesce((fields->>'song_start_seconds')::bigint,0)*1000>=(track->>'duration_ms')::bigint
    OR p_input->>'song_id' IS NOT NULL OR coalesce(fields->>'song_url','')<>'' THEN
    RETURN '{"state":"invalid"}';
   END IF;
  END IF;
  UPDATE oomniah_issuance.fill_requests SET review_required=true,customer_submitted_at=clock_timestamp(),
   customer_draft=fields||jsonb_build_object('photo_ids',photos,'song_id',p_input->'song_id')||
    CASE WHEN p_input?'music_track_id' THEN jsonb_build_object('music_track_id',music_id) ELSE '{}'::jsonb END WHERE id=r.id;
  RETURN '{"state":"saved","submitted":true}';
 END IF;
 RETURN public.oomniah_fill_customer_before_review(p_id,p_hash,p_action,p_input,p_base64);
END
$customer$;
REVOKE ALL ON FUNCTION public.oomniah_fill_customer_v1(uuid,text,text,jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_fill_customer_v1(uuid,text,text,jsonb,text) TO service_role;

DO $delivery$
DECLARE definition text;
 marker constant text:='DECLARE c jsonb:=oomniah_crm.admin_context(p_revision);';
BEGIN
 SELECT pg_get_functiondef('public.oomniah_admin_fill_delivery_v1(bigint,uuid)'::regprocedure) INTO definition;
 IF position(marker IN definition)=0 THEN RAISE EXCEPTION 'POST_LAUNCH_07_FILL_DELIVERY_CONTRACT';END IF;
 EXECUTE replace(replace(definition,'FUNCTION public.oomniah_admin_fill_delivery_v1(',
  'FUNCTION oomniah_crm.fill_delivery_for_manager('),marker,'DECLARE ');
END
$delivery$;
REVOKE ALL ON FUNCTION oomniah_crm.fill_delivery_for_manager(bigint,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.oomniah_admin_fill_delivery_v1(p_revision bigint,p_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $admin_delivery$
BEGIN
 PERFORM oomniah_crm.admin_context(p_revision);
 RETURN oomniah_crm.fill_delivery_for_manager(p_revision,p_id);
END
$admin_delivery$;

ALTER FUNCTION public.oomniah_fill_manage_v1(uuid,bigint,text,uuid,text,jsonb)
 RENAME TO oomniah_fill_manage_before_review;
REVOKE ALL ON FUNCTION public.oomniah_fill_manage_before_review(uuid,bigint,text,uuid,text,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.oomniah_fill_manage_v1(
 p_account uuid,p_revision bigint,p_action text,p_id uuid DEFAULT NULL,p_hash text DEFAULT NULL,p_input jsonb DEFAULT '{}'
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $manager$
DECLARE answer jsonb;
 a oomniah_accounting.accounts;
 r oomniah_issuance.fill_requests;
 f oomniah_music.fills;
 fields jsonb;
 selected_track uuid;
BEGIN
 PERFORM oomniah_access.require_session('shared');
 IF p_action IS NULL OR p_action NOT IN('review','issue','delivery') THEN
  answer:=public.oomniah_fill_manage_before_review(p_account,p_revision,p_action,p_id,p_hash,p_input-'review_required');
  IF p_action='approve' AND p_input->'review_required'='true'::jsonb THEN
   UPDATE oomniah_issuance.fill_requests SET review_required=true WHERE id=p_id AND account_id=p_account AND actor_id=auth.uid();
  ELSIF p_action='list' THEN
   SELECT jsonb_set(answer,'{requests}',coalesce(jsonb_agg(item||jsonb_build_object(
    'submitted_at',request.customer_submitted_at,
    'state',CASE WHEN request.customer_submitted_at IS NOT NULL AND item->>'state'='ready' THEN 'submitted' ELSE item->>'state' END
   ) ORDER BY ord),'[]')) INTO answer
   FROM jsonb_array_elements(answer->'requests') WITH ORDINALITY AS rows(item,ord)
   JOIN oomniah_issuance.fill_requests request ON request.id=(item->>'id')::uuid AND request.account_id=p_account;
  END IF;
  RETURN answer;
 END IF;

 PERFORM pg_advisory_xact_lock_shared(27807001);
 SELECT * INTO a FROM oomniah_accounting.accounts WHERE id=p_account;
 IF a.id IS NULL OR (a.user_id<>auth.uid() AND EXISTS(
  SELECT FROM oomniah_authority.subjects WHERE user_id=auth.uid() AND kind='agent')) THEN
  RAISE EXCEPTION 'FILL_FORBIDDEN' USING ERRCODE='42501';
 END IF;
 PERFORM oomniah_issuance.fill_manager(a,p_revision);
 SELECT * INTO r FROM oomniah_issuance.fill_requests WHERE id=p_id AND account_id=a.id;
 IF r.id IS NULL THEN RAISE EXCEPTION 'FILL_FORBIDDEN' USING ERRCODE='42501';END IF;
 IF p_action='delivery' THEN
  IF r.customer_submitted_at IS NOT NULL OR EXISTS(SELECT FROM oomniah_crm.fill_controls WHERE fill_id=r.id AND disabled) THEN
   RAISE EXCEPTION 'ADMIN_FILL_NOT_SHAREABLE';
  END IF;
  RETURN oomniah_crm.fill_delivery_for_manager(p_revision,p_id);
 END IF;
 IF p_action='review' THEN
  RETURN jsonb_build_object('id',r.id,'created_at',r.created_at,'submitted_at',r.customer_submitted_at,
   'fields',CASE WHEN r.customer_submitted_at IS NOT NULL THEN r.customer_draft-ARRAY['photo_ids','song_id','music_track_id'] END,
   'photo_count',coalesce(jsonb_array_length(r.customer_draft->'photo_ids'),0),
   'music_name',(SELECT name FROM oomniah_music.tracks WHERE id=oomniah_audit.uuid_or_null(r.customer_draft->>'music_track_id')),
   'result',r.result);
 END IF;

 IF a.user_id<>auth.uid() THEN
  PERFORM public.oomniah_authority_require_v2('links.issue',p_revision,a.branch_id,a.user_id);
 END IF;
 IF oomniah_website.maintenance_blocked('gifts') OR oomniah_website.maintenance_blocked('operations') THEN
  RAISE EXCEPTION 'PLATFORM_MAINTENANCE_ACTIVE';
 END IF;
 PERFORM 1 FROM oomniah_authority.subjects WHERE user_id IN(r.actor_id,a.user_id) ORDER BY user_id FOR SHARE;
 SELECT * INTO STRICT a FROM oomniah_accounting.accounts WHERE id=p_account FOR UPDATE;
 SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id AND account_id=a.id FOR UPDATE;
 IF r.consumed_at IS NOT NULL THEN RETURN r.result;END IF;
 IF r.customer_submitted_at IS NULL OR r.cancelled_at IS NOT NULL
  OR EXISTS(SELECT FROM oomniah_crm.fill_controls WHERE fill_id=r.id AND disabled)
  OR NOT oomniah_issuance.can_issue(a.id) OR NOT oomniah_issuance.fill_current_authority(r,a) THEN
  RAISE EXCEPTION 'FILL_NOT_READY_TO_ISSUE';
 END IF;
 fields:=r.customer_draft-'music_track_id';
 IF r.customer_draft?'music_track_id' THEN
  selected_track:=oomniah_audit.uuid_or_null(r.customer_draft->>'music_track_id');
 ELSE
  SELECT * INTO f FROM oomniah_music.fills WHERE fill_id=r.id;
  selected_track:=f.track_id;
  IF selected_track IS NOT NULL THEN fields:=jsonb_set(fields,'{song_start_seconds}',to_jsonb(f.starts_at));END IF;
 END IF;
 IF selected_track IS NOT NULL THEN
  PERFORM 1 FROM oomniah_music.tracks WHERE id=selected_track AND NOT archived
   AND coalesce((fields->>'song_start_seconds')::integer,0)::bigint*1000<duration_ms FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'THEME_PREVIEW_INVALID_TRACK';END IF;
  INSERT INTO oomniah_music.issue_context VALUES(txid_current(),selected_track);
 END IF;
 answer:=oomniah_issuance.fill_publish(r,a,fields);
 DELETE FROM oomniah_music.issue_context WHERE tx=txid_current();
 IF answer->>'state'='issued' THEN
  SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=r.id;
  INSERT INTO oomniah_crm.fill_result_readers(fill_id,token_hash,gift_id)
   SELECT r.id,r.token_hash,r.gift_id
   UNION SELECT r.id,d.token_hash,r.gift_id FROM oomniah_crm.fill_delivery d WHERE d.fill_id=r.id
   ON CONFLICT DO NOTHING;
 END IF;
 RETURN answer;
END
$manager$;
REVOKE ALL ON FUNCTION public.oomniah_fill_manage_v1(uuid,bigint,text,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_fill_manage_v1(uuid,bigint,text,uuid,text,jsonb) TO authenticated;

COMMIT;
