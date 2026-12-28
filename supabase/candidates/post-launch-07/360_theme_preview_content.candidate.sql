BEGIN;
SET LOCAL lock_timeout='3s';

DO $guard$
BEGIN
 IF current_setting('oomniah.post_launch_07_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'POST_LAUNCH_07_APPROVAL_REQUIRED';
 END IF;
END
$guard$;

CREATE TABLE oomniah_theme_assets.preview_settings (
 theme_id uuid PRIMARY KEY REFERENCES public.themes(id),
 revision bigint NOT NULL DEFAULT 0,
 draft jsonb NOT NULL DEFAULT '{"track":null,"start":0,"photos":[],"music_authorized":false}',
 published jsonb,
 uploads jsonb NOT NULL DEFAULT '{}',
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE oomniah_theme_assets.preview_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON oomniah_theme_assets.preview_settings FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION oomniah_theme_assets.preview_slug(p_slug text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path=''
AS $$
 SELECT coalesce(p_slug IN('them-9-wenter-wendow-final','them-3-mekasa','them-5-stars','them-10-arrow-letter','them-6-happy-birthday','them-11-first-wish'),false)
$$;
REVOKE ALL ON FUNCTION oomniah_theme_assets.preview_slug(text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.oomniah_theme_preview_admin_v1(
 p_theme uuid,p_revision bigint,p_action text,p_version bigint DEFAULT NULL,p_config jsonb DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $admin$
DECLARE t public.themes;
 settings oomniah_theme_assets.preview_settings;
 track oomniah_music.tracks;
 start_second integer;
 config jsonb;
BEGIN
 PERFORM oomniah_access.require_session('admin');
 IF NOT oomniah_authority.is_owner(auth.uid()) THEN RAISE EXCEPTION 'THEME_PREVIEW_FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM public.oomniah_authority_require_v2('gifts.search',p_revision,NULL,NULL);
 SELECT * INTO t FROM public.themes WHERE id=p_theme AND oomniah_theme_assets.preview_slug(slug);
 IF t.id IS NULL THEN RAISE EXCEPTION 'THEME_PREVIEW_UNKNOWN';END IF;
 IF p_action='authorize' THEN RETURN jsonb_build_object('slug',t.slug);END IF;
 INSERT INTO oomniah_theme_assets.preview_settings(theme_id) VALUES(t.id) ON CONFLICT DO NOTHING;
 SELECT * INTO STRICT settings FROM oomniah_theme_assets.preview_settings WHERE theme_id=t.id FOR UPDATE;
 IF p_action IN('save','publish') THEN
  IF p_version IS DISTINCT FROM settings.revision THEN RAISE EXCEPTION 'THEME_PREVIEW_STALE' USING ERRCODE='40001';END IF;
  IF jsonb_typeof(p_config) IS DISTINCT FROM 'object'
   OR EXISTS(SELECT FROM jsonb_object_keys(p_config) name WHERE name NOT IN('track','start','photos','music_authorized'))
   OR jsonb_typeof(p_config->'photos') IS DISTINCT FROM 'array'
   OR coalesce(p_config->>'start','')!~'^[0-9]{1,5}$'
   OR jsonb_typeof(p_config->'music_authorized') IS DISTINCT FROM 'boolean' THEN
   RAISE EXCEPTION 'THEME_PREVIEW_INVALID';
  END IF;
  start_second:=(p_config->>'start')::integer;
  IF p_config->>'track' IS NOT NULL THEN
   SELECT * INTO track FROM oomniah_music.tracks WHERE id=oomniah_audit.uuid_or_null(p_config->>'track') AND NOT archived;
   IF track.id IS NULL OR start_second::bigint*1000>=track.duration_ms THEN
    RAISE EXCEPTION 'THEME_PREVIEW_INVALID_TRACK';
   END IF;
  ELSIF start_second<>0 THEN RAISE EXCEPTION 'THEME_PREVIEW_INVALID_TRACK';END IF;
  IF jsonb_array_length(p_config->'photos')>5 OR (p_action='publish' AND jsonb_array_length(p_config->'photos')<>5)
   OR (p_action='publish' AND track.id IS NOT NULL AND p_config->'music_authorized' IS DISTINCT FROM 'true'::jsonb)
   OR jsonb_array_length(p_config->'photos')<>(SELECT count(DISTINCT value) FROM jsonb_array_elements_text(p_config->'photos'))
   OR EXISTS(SELECT FROM jsonb_array_elements_text(p_config->'photos') p
      WHERE p.value IS NULL OR p.value!~'^[a-f0-9]{64}$' OR NOT(settings.uploads?p.value)) THEN
   RAISE EXCEPTION 'THEME_PREVIEW_INVALID_PHOTOS_OR_RIGHTS';
  END IF;
  config:=jsonb_build_object('track',track.id,'start',start_second,'photos',p_config->'photos',
   'music_authorized',p_config->'music_authorized');
  UPDATE oomniah_theme_assets.preview_settings SET draft=config,
   published=CASE WHEN p_action='publish' THEN config ELSE published END,
   revision=revision+1,updated_at=clock_timestamp() WHERE theme_id=t.id RETURNING * INTO settings;
 ELSIF p_action IS DISTINCT FROM 'read' THEN RAISE EXCEPTION 'THEME_PREVIEW_INVALID';END IF;
 SELECT * INTO track FROM oomniah_music.tracks WHERE id=oomniah_audit.uuid_or_null(settings.draft->>'track');
 RETURN jsonb_build_object('revision',settings.revision::text,'draft',settings.draft,'published',settings.published,
  'track',CASE WHEN track.id IS NOT NULL THEN to_jsonb(track)-ARRAY['digest','backend','created_by'] END);
END
$admin$;
REVOKE ALL ON FUNCTION public.oomniah_theme_preview_admin_v1(uuid,bigint,text,bigint,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_theme_preview_admin_v1(uuid,bigint,text,bigint,jsonb) TO authenticated;

CREATE FUNCTION public.oomniah_theme_preview_content_v1(p_slug text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $public$
 SELECT jsonb_build_object('photos',settings.published->'photos','track',track.id,
  'start',CASE WHEN track.id IS NOT NULL THEN (settings.published->>'start')::integer ELSE 0 END)
 FROM oomniah_theme_assets.preview_settings settings
 JOIN public.themes theme ON theme.id=settings.theme_id
 LEFT JOIN oomniah_music.tracks track ON track.id=oomniah_audit.uuid_or_null(settings.published->>'track')
  AND NOT track.archived AND settings.published->'music_authorized'='true'::jsonb
 WHERE theme.slug=p_slug AND oomniah_theme_assets.preview_slug(theme.slug)
  AND theme.status='active' AND theme.website_visible AND NOT theme.catalog_hidden AND settings.published IS NOT NULL
$public$;
REVOKE ALL ON FUNCTION public.oomniah_theme_preview_content_v1(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_theme_preview_content_v1(text) TO anon,authenticated,service_role;

CREATE FUNCTION public.oomniah_theme_preview_asset_v1(
 p_action text,p_slug text,p_ref text,p_bytes integer DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $asset$
DECLARE t public.themes;
 settings oomniah_theme_assets.preview_settings;
 public_content jsonb;
BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' OR NOT oomniah_theme_assets.preview_slug(p_slug) THEN
  RAISE EXCEPTION 'THEME_PREVIEW_FORBIDDEN' USING ERRCODE='42501';
 END IF;
 SELECT * INTO t FROM public.themes WHERE slug=p_slug;
 IF t.id IS NULL THEN RETURN NULL;END IF;
 IF p_action='register_photo' AND p_ref~'^[a-f0-9]{64}$' AND p_bytes BETWEEN 1 AND 5242880 THEN
  INSERT INTO oomniah_theme_assets.preview_settings(theme_id,uploads) VALUES(t.id,jsonb_build_object(p_ref,p_bytes))
   ON CONFLICT(theme_id) DO UPDATE SET uploads=oomniah_theme_assets.preview_settings.uploads||excluded.uploads;
  RETURN jsonb_build_object('ref',p_ref);
 END IF;
 IF p_action IN('public_photo','draft_photo') AND p_ref~'^[a-f0-9]{64}$' THEN
  SELECT * INTO settings FROM oomniah_theme_assets.preview_settings WHERE theme_id=t.id;
  IF settings.uploads?p_ref AND (p_action='draft_photo' OR (public.oomniah_theme_preview_content_v1(p_slug)->'photos')?p_ref) THEN
   RETURN jsonb_build_object('bytes',settings.uploads->p_ref);
  END IF;
 ELSIF p_action='music' THEN
  public_content:=public.oomniah_theme_preview_content_v1(p_slug);
  IF public_content->>'track'=p_ref THEN
   RETURN (SELECT jsonb_build_object('backend',track.backend,'digest',track.digest)
    FROM oomniah_music.tracks track WHERE track.id::text=p_ref);
  END IF;
 END IF;
 RETURN NULL;
END
$asset$;
REVOKE ALL ON FUNCTION public.oomniah_theme_preview_asset_v1(text,text,text,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_theme_preview_asset_v1(text,text,text,integer) TO service_role;

COMMIT;
