BEGIN;
SET LOCAL lock_timeout='3s';

DO $guard$
BEGIN
 IF current_setting('oomniah.hotfix_02_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'HOTFIX_02_APPROVAL_REQUIRED';
 END IF;
END
$guard$;

CREATE OR REPLACE FUNCTION public.oomniah_fill_music_v1(p_id uuid,p_hash text,p_action text,p_track uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $music$
DECLARE r oomniah_issuance.fill_requests;
 account_row oomniah_accounting.accounts;
 result jsonb;
BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' OR coalesce(p_hash,'')!~'^[a-f0-9]{64}$'
  OR oomniah_crm.original_fill_hash(p_id,p_hash) IS NULL THEN RETURN NULL;END IF;
 SELECT * INTO r FROM oomniah_issuance.fill_requests WHERE id=p_id;
 SELECT * INTO account_row FROM oomniah_accounting.accounts WHERE id=r.account_id;
 IF r.consumed_at IS NOT NULL OR r.cancelled_at IS NOT NULL OR r.customer_submitted_at IS NOT NULL
  OR oomniah_issuance.fill_state(r)<>'ready' OR NOT oomniah_issuance.fill_ready(r)
  OR NOT oomniah_issuance.fill_current_authority(r,account_row)
  OR oomniah_website.maintenance_blocked('gifts')
  OR EXISTS(SELECT FROM oomniah_crm.fill_controls WHERE fill_id=p_id AND disabled) THEN RETURN NULL;END IF;
 WITH available AS (
  SELECT m.track_id id,m.starts_at FROM oomniah_music.fills m WHERE m.fill_id=p_id
  UNION ALL
  SELECT oomniah_audit.uuid_or_null(public.oomniah_theme_preview_content_v1(t.slug)->>'track'),0
  FROM public.themes t WHERE oomniah_theme_assets.preview_slug(t.slug)
 ), tracks AS (
  SELECT DISTINCT ON(t.id) t.id,t.name,t.artist,t.duration_ms,t.backend,t.digest,eligible.starts_at
  FROM available eligible JOIN oomniah_music.tracks t ON t.id=eligible.id
  WHERE NOT t.archived
  ORDER BY t.id,eligible.starts_at DESC
 )
 SELECT CASE WHEN p_action='choices' THEN (
  SELECT jsonb_build_object('tracks',coalesce(jsonb_agg(jsonb_build_object(
   'id',id,'name',name,'artist',artist,'duration_ms',duration_ms,'start',starts_at
  ) ORDER BY name,id),'[]')) FROM tracks
 ) WHEN p_action='play' THEN (
  SELECT jsonb_build_object('backend',backend,'digest',digest,'duration_ms',duration_ms) FROM tracks WHERE id=p_track
 ) END INTO result;
 RETURN result;
END
$music$;
REVOKE ALL ON FUNCTION public.oomniah_fill_music_v1(uuid,text,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_fill_music_v1(uuid,text,text,uuid) TO service_role;

-- Keep the existing status, validation, version check, and submit/issue contracts.
ALTER FUNCTION public.oomniah_fill_customer_v1(uuid,text,text,jsonb,text)
 RENAME TO oomniah_fill_customer_before_music_draft;
REVOKE ALL ON FUNCTION public.oomniah_fill_customer_before_music_draft(uuid,text,text,jsonb,text)
 FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.oomniah_fill_customer_v1(
 p_id uuid,p_hash text,p_action text,p_input jsonb DEFAULT '{}'::jsonb,p_base64 text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $draft$
DECLARE
 account_id_in uuid;
 r oomniah_issuance.fill_requests;
 previous_media jsonb:='{}';
 ordered_photos jsonb;
 selected_track uuid;
 selected_asset jsonb;
 start_second text;
 music_saved boolean:=true;
 result jsonb;
BEGIN
 IF p_action NOT IN('save','publish') OR auth.jwt()->>'role' IS DISTINCT FROM 'service_role'
  OR oomniah_crm.original_fill_hash(p_id,p_hash) IS NULL THEN
  RETURN public.oomniah_fill_customer_before_music_draft(p_id,p_hash,p_action,p_input,p_base64);
 END IF;

 -- Use the same lock order and lifecycle gates as the current customer endpoint.
 PERFORM pg_advisory_xact_lock_shared(27807001);
 SELECT account_id INTO account_id_in FROM oomniah_issuance.fill_requests WHERE id=p_id;
 PERFORM 1 FROM oomniah_accounting.accounts WHERE id=account_id_in FOR UPDATE;
 SELECT * INTO r FROM oomniah_issuance.fill_requests WHERE id=p_id FOR UPDATE;
 IF r.id IS NULL OR r.consumed_at IS NOT NULL OR r.customer_submitted_at IS NOT NULL
  OR oomniah_crm.original_fill_hash(p_id,p_hash) IS NULL THEN
  RETURN public.oomniah_fill_customer_before_music_draft(p_id,p_hash,p_action,p_input,p_base64);
 END IF;

 IF p_action='publish' THEN
  IF p_input->'_submit_for_review'='true'::jsonb AND NOT(p_input?'music_track_id') AND r.customer_draft?'music_track_id' THEN
   p_input:=p_input||jsonb_build_object('music_track_id',r.customer_draft->'music_track_id',
    'song_start_seconds',coalesce(r.customer_draft->'song_start_seconds','0'::jsonb));
  END IF;
  RETURN public.oomniah_fill_customer_before_music_draft(p_id,p_hash,p_action,p_input,p_base64);
 END IF;

 IF r.customer_draft?'music_track_id' THEN
  previous_media:=jsonb_build_object('music_track_id',r.customer_draft->'music_track_id');
  IF NOT(p_input?'music_track_id') AND r.customer_draft->>'music_track_id' IS NOT NULL AND jsonb_typeof(p_input->'fields')='object' THEN
   p_input:=jsonb_set(p_input,'{fields,song_start_seconds}',coalesce(r.customer_draft->'song_start_seconds','0'::jsonb));
  END IF;
 END IF;
 IF r.customer_draft?'photo_ids' THEN
  previous_media:=previous_media||jsonb_build_object('photo_ids',r.customer_draft->'photo_ids');
 END IF;

 IF p_input?'photo_ids' THEN
  ordered_photos:=p_input->'photo_ids';
  IF jsonb_typeof(ordered_photos) IS DISTINCT FROM 'array' THEN RETURN '{"state":"invalid"}';END IF;
  IF jsonb_array_length(ordered_photos)>(r.quote->>'photo_limit')::integer
   OR jsonb_array_length(ordered_photos)<>(SELECT count(DISTINCT value) FROM jsonb_array_elements_text(ordered_photos))
   OR EXISTS(SELECT FROM jsonb_array_elements_text(ordered_photos) p WHERE NOT EXISTS(
    SELECT FROM oomniah_issuance.fill_drafts d WHERE d.fill_id=p_id AND d.id::text=p.value AND d.kind='photo'
   )) THEN RETURN '{"state":"invalid"}';END IF;
  previous_media:=previous_media||jsonb_build_object('photo_ids',ordered_photos);
 END IF;

 IF p_input?'music_track_id' THEN
  start_second:=coalesce(p_input#>>'{fields,song_start_seconds}','0');
  IF p_input->>'music_track_id' IS NOT NULL THEN
   selected_track:=oomniah_audit.uuid_or_null(p_input->>'music_track_id');
   selected_asset:=public.oomniah_fill_music_v1(p_id,p_hash,'play',selected_track);
   IF selected_asset IS NULL OR start_second!~'^[0-9]{1,5}$'
    OR coalesce(p_input#>>'{fields,song_url}','')<>'' THEN
    music_saved:=false;
   ELSE
    music_saved:=start_second::bigint*1000<(selected_asset->>'duration_ms')::bigint;
   END IF;
  ELSE
   -- Removing a selection is also scoped to a currently usable fill.
   music_saved:=public.oomniah_fill_music_v1(p_id,p_hash,'choices',NULL) IS NOT NULL;
  END IF;
  IF music_saved THEN
   previous_media:=previous_media||jsonb_build_object('music_track_id',selected_track);
  ELSIF jsonb_typeof(p_input->'fields')='object' THEN
   p_input:=jsonb_set(p_input,'{fields,song_start_seconds}',coalesce(r.customer_draft->'song_start_seconds','0'::jsonb));
  END IF;
 END IF;

 result:=public.oomniah_fill_customer_before_music_draft(p_id,p_hash,'save',p_input-ARRAY['music_track_id','photo_ids'],NULL);
 IF result->>'state'='saved' AND NOT coalesce((result->>'submitted')::boolean,false) THEN
  UPDATE oomniah_issuance.fill_requests SET customer_draft=customer_draft||previous_media WHERE id=p_id;
  result:=result||jsonb_build_object('music_saved',music_saved);
 END IF;
 RETURN result;
END
$draft$;
REVOKE ALL ON FUNCTION public.oomniah_fill_customer_v1(uuid,text,text,jsonb,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_fill_customer_v1(uuid,text,text,jsonb,text) TO service_role;

COMMIT;
