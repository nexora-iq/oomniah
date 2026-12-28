BEGIN;
SET LOCAL lock_timeout='3s';

DO $guard$
BEGIN
 IF current_setting('oomniah.post_launch_07_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'POST_LAUNCH_07_APPROVAL_REQUIRED';
 END IF;
END
$guard$;

CREATE FUNCTION public.oomniah_fill_music_v1(p_id uuid,p_hash text,p_action text,p_track uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $music$
DECLARE r oomniah_issuance.fill_requests;
 a oomniah_accounting.accounts;
 result jsonb;
BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' OR coalesce(p_hash,'')!~'^[a-f0-9]{64}$'
  OR oomniah_crm.original_fill_hash(p_id,p_hash) IS NULL THEN RETURN NULL;END IF;
 SELECT * INTO r FROM oomniah_issuance.fill_requests WHERE id=p_id;
 SELECT * INTO a FROM oomniah_accounting.accounts WHERE id=r.account_id;
 IF r.consumed_at IS NOT NULL OR r.cancelled_at IS NOT NULL OR r.customer_submitted_at IS NOT NULL
  OR oomniah_issuance.fill_state(r)<>'ready' OR NOT oomniah_issuance.fill_ready(r)
  OR NOT oomniah_issuance.fill_current_authority(r,a)
  OR oomniah_website.maintenance_blocked('gifts')
  OR EXISTS(SELECT FROM oomniah_crm.fill_controls WHERE fill_id=p_id AND disabled) THEN RETURN NULL;END IF;
 WITH available AS (
  SELECT m.track_id id,m.starts_at FROM oomniah_music.fills m WHERE m.fill_id=p_id
  UNION ALL
  SELECT oomniah_audit.uuid_or_null(public.oomniah_theme_preview_content_v1(t.slug)->>'track'),0
  FROM public.themes t WHERE oomniah_theme_assets.preview_slug(t.slug)
 ), tracks AS (
  SELECT DISTINCT ON(t.id) t.id,t.name,t.artist,t.duration_ms,t.backend,t.digest,a.starts_at
  FROM available a JOIN oomniah_music.tracks t ON t.id=a.id
  WHERE NOT t.archived
  ORDER BY t.id,a.starts_at DESC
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

COMMIT;
