BEGIN;
SET LOCAL lock_timeout='5s';

CREATE TABLE oomniah_issuance.customer_edit_policy (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 effective_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
INSERT INTO oomniah_issuance.customer_edit_policy DEFAULT VALUES;

CREATE TABLE oomniah_issuance.customer_edit_grants (
 gift_id uuid PRIMARY KEY REFERENCES public.gift_links(id),
 authorized_by uuid NOT NULL,
 token_hash bytea UNIQUE,
 token_created timestamptz,
 baseline smallint NOT NULL CHECK(baseline BETWEEN 0 AND 3)
);
CREATE TABLE oomniah_issuance.customer_edit_events (
 gift_id uuid NOT NULL REFERENCES oomniah_issuance.customer_edit_grants(gift_id),
 request_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN('baseline','rotate','confirm','save')),
 amount_iqd integer NOT NULL DEFAULT 0,
 actor_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 version integer,
 free boolean NOT NULL DEFAULT false,
 payment_id uuid,
 fingerprint bytea,
 PRIMARY KEY(gift_id,request_id),
 UNIQUE(gift_id,payment_id)
);
CREATE TABLE oomniah_issuance.customer_edit_uploads (
 id uuid PRIMARY KEY,
 gift_id uuid NOT NULL REFERENCES oomniah_issuance.customer_edit_grants(gift_id),
 token_hash bytea NOT NULL,
 kind text NOT NULL CHECK(kind IN('photo','song')),
 bytes bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(octet_length(bytes) BETWEEN 1 AND 5242880)
);
CREATE INDEX customer_edit_uploads_gift ON oomniah_issuance.customer_edit_uploads(gift_id,created_at);

ALTER TABLE oomniah_issuance.customer_edit_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE oomniah_issuance.customer_edit_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE oomniah_issuance.customer_edit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE oomniah_issuance.customer_edit_uploads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON oomniah_issuance.customer_edit_policy,oomniah_issuance.customer_edit_grants,oomniah_issuance.customer_edit_events,oomniah_issuance.customer_edit_uploads FROM PUBLIC,anon,authenticated;

CREATE FUNCTION oomniah_issuance.customer_edit_state(g public.gift_links,l oomniah_issuance.lifecycle)
RETURNS text LANGUAGE sql STABLE SET search_path=''
AS $state$
 SELECT CASE
  WHEN g.id IS NULL OR g.duration_type IS DISTINCT FROM 'permanent' THEN 'ineligible'
  WHEN oomniah_website.maintenance_blocked('gifts') THEN 'maintenance'
  WHEN g.lifecycle_policy='legacy' AND g.status='active' AND (g.expires_at IS NULL OR g.expires_at>statement_timestamp()) THEN 'ok'
  WHEN g.lifecycle_policy='first_open_v1' AND l.unlimited AND oomniah_issuance.access_state(g,l,statement_timestamp())='ok' THEN 'ok'
  ELSE 'closed'
 END;
$state$;

CREATE FUNCTION oomniah_issuance.customer_edit_balance(gift uuid,baseline integer)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=''
AS $balance$
 SELECT jsonb_build_object(
  'used',baseline+count(*) FILTER(WHERE e.kind='save' AND e.free),
  'remaining',3-baseline-count(*) FILTER(WHERE e.kind='save' AND e.free),
  'paid_used',count(*) FILTER(WHERE e.kind='save' AND e.payment_id IS NOT NULL),
  'paid_ready',EXISTS(SELECT FROM oomniah_issuance.customer_edit_events p
   WHERE p.gift_id=gift AND p.kind='confirm' AND NOT EXISTS(SELECT FROM oomniah_issuance.customer_edit_events s WHERE s.gift_id=gift AND s.payment_id=p.request_id))
 ) FROM oomniah_issuance.customer_edit_events e WHERE e.gift_id=gift;
$balance$;

CREATE FUNCTION public.oomniah_customer_edit_admin_v1(p_revision bigint,p_gift uuid,p_action text,p_request uuid DEFAULT NULL,p_input jsonb DEFAULT '{}')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $admin$
DECLARE
 g public.gift_links;
 l oomniah_issuance.lifecycle;
 policy oomniah_issuance.customer_edit_grants;
 existing oomniah_issuance.customer_edit_events;
 answer jsonb;
 state text;
 used integer;
 historical boolean;
 token_hash bytea;
BEGIN
 PERFORM oomniah_treasury.founder_context(p_revision);
 IF p_action IS NULL OR p_action NOT IN('status','baseline','rotate','confirm') THEN RAISE EXCEPTION 'EDIT_INVALID'; END IF;
 IF p_action='status' THEN
  SELECT * INTO l FROM oomniah_issuance.lifecycle WHERE gift_id=p_gift;
  SELECT * INTO g FROM public.gift_links WHERE id=p_gift;
 ELSE
  IF NOT pg_try_advisory_xact_lock_shared(27807001) THEN RETURN '{"state":"busy"}'; END IF;
  IF p_request IS NULL THEN RAISE EXCEPTION 'EDIT_INVALID'; END IF;
  SELECT * INTO l FROM oomniah_issuance.lifecycle WHERE gift_id=p_gift FOR UPDATE;
  SELECT * INTO g FROM public.gift_links WHERE id=p_gift FOR UPDATE;
 END IF;
 state:=oomniah_issuance.customer_edit_state(g,l);
 IF state<>'ok' THEN RETURN jsonb_build_object('state',state); END IF;
 SELECT * INTO policy FROM oomniah_issuance.customer_edit_grants WHERE gift_id=p_gift;
 historical:=g.created_at<(SELECT effective_at FROM oomniah_issuance.customer_edit_policy WHERE singleton);
 answer:=oomniah_issuance.customer_edit_balance(p_gift,coalesce(policy.baseline,0));
 IF p_action='status' THEN
  RETURN answer||jsonb_build_object('state','ok','needs_review',historical AND policy.gift_id IS NULL,'issued',policy.token_hash IS NOT NULL);
 END IF;

 SELECT * INTO existing FROM oomniah_issuance.customer_edit_events WHERE gift_id=p_gift AND request_id=p_request;
 IF FOUND THEN
  IF existing.kind<>p_action OR existing.fingerprint IS DISTINCT FROM sha256(convert_to(p_input::text,'UTF8')) THEN RAISE EXCEPTION 'EDIT_CONFLICT'; END IF;
  IF p_action='rotate' AND policy.token_hash IS DISTINCT FROM decode(p_input->>'hash','hex') THEN RAISE EXCEPTION 'EDIT_CONFLICT'; END IF;
  RETURN answer||jsonb_build_object('state','ok','issued',policy.token_hash IS NOT NULL);
 END IF;

 IF p_action='baseline' THEN
  IF NOT historical OR policy.gift_id IS NOT NULL OR coalesce(p_input->>'used','')!~'^[0-3]$' THEN RAISE EXCEPTION 'EDIT_BASELINE_LOCKED'; END IF;
  used:=(p_input->>'used')::integer;
  INSERT INTO oomniah_issuance.customer_edit_grants(gift_id,authorized_by,baseline) VALUES(p_gift,auth.uid(),used);
 ELSIF p_action='rotate' THEN
  IF historical AND policy.gift_id IS NULL THEN RETURN '{"state":"review"}'; END IF;
  IF coalesce(p_input->>'hash','')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'EDIT_INVALID'; END IF;
  token_hash:=decode(p_input->>'hash','hex');
  INSERT INTO oomniah_issuance.customer_edit_grants(gift_id,authorized_by,baseline,token_hash,token_created)
  VALUES(p_gift,auth.uid(),0,token_hash,clock_timestamp())
  ON CONFLICT(gift_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,token_created=EXCLUDED.token_created,authorized_by=EXCLUDED.authorized_by;
 ELSE
  IF policy.token_hash IS NULL OR (answer->>'remaining')::int<>0 OR (answer->>'paid_ready')::boolean THEN
   RETURN answer||jsonb_build_object('state','not_payable','issued',policy.token_hash IS NOT NULL);
  END IF;
 END IF;
 INSERT INTO oomniah_issuance.customer_edit_events(gift_id,request_id,kind,actor_id,amount_iqd,fingerprint)
 VALUES(p_gift,p_request,p_action,auth.uid(),CASE WHEN p_action='confirm' THEN 5000 ELSE 0 END,sha256(convert_to(p_input::text,'UTF8')));
 SELECT * INTO STRICT policy FROM oomniah_issuance.customer_edit_grants WHERE gift_id=p_gift;
 RETURN oomniah_issuance.customer_edit_balance(p_gift,policy.baseline)||
  jsonb_build_object('state','ok','issued',policy.token_hash IS NOT NULL);
END $admin$;

CREATE FUNCTION public.oomniah_customer_edit_v1(p_hash text,p_action text,p_input jsonb DEFAULT '{}')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
SET statement_timeout='55s' SET lock_timeout='4s'
AS $customer$
DECLARE
 g public.gift_links;
 l oomniah_issuance.lifecycle;
 policy oomniah_issuance.customer_edit_grants;
 prior oomniah_issuance.customer_edit_events;
 balance jsonb;
 state text;
 content jsonb;
 proposed jsonb;
 patch jsonb;
 slug text;
 original_slug text;
 content_version integer;
 photo_limit integer;
 photos_supported boolean;
 song_supported boolean;
 direct_supported boolean;
 library_song text;
 active_track boolean;
 clear_track boolean;
 requested_media uuid;
 media_kind text;
 requested uuid;
 confirmed uuid;
 media_bytes bytea;
 media jsonb;
 changed boolean;
BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' OR coalesce(p_hash,'')!~'^[a-f0-9]{64}$' THEN RETURN '{"state":"missing"}'; END IF;
 IF p_action IS NULL OR p_action NOT IN('open','save','media','upload') OR jsonb_typeof(p_input) IS DISTINCT FROM 'object'
  OR octet_length(p_input::text)>(CASE WHEN p_action='upload' THEN 7100000 ELSE 250000 END) THEN RETURN '{"state":"invalid"}'; END IF;
 SELECT * INTO policy FROM oomniah_issuance.customer_edit_grants WHERE token_hash=decode(p_hash,'hex');
 IF NOT FOUND THEN RETURN '{"state":"missing"}'; END IF;

 IF p_action IN('save','upload') THEN
  IF NOT pg_try_advisory_xact_lock_shared(27807001) THEN RETURN '{"state":"busy"}'; END IF;
  SELECT * INTO l FROM oomniah_issuance.lifecycle WHERE gift_id=policy.gift_id FOR UPDATE;
  SELECT * INTO g FROM public.gift_links WHERE id=policy.gift_id FOR UPDATE;
  SELECT * INTO policy FROM oomniah_issuance.customer_edit_grants WHERE gift_id=g.id AND token_hash=decode(p_hash,'hex');
  IF NOT FOUND THEN RETURN '{"state":"missing"}'; END IF;
 ELSE
  SELECT * INTO l FROM oomniah_issuance.lifecycle WHERE gift_id=policy.gift_id;
  SELECT * INTO g FROM public.gift_links WHERE id=policy.gift_id;
 END IF;
 state:=oomniah_issuance.customer_edit_state(g,l);
 IF state<>'ok' THEN RETURN jsonb_build_object('state',state); END IF;

 SELECT t.slug,coalesce(i.delivery_slug,t.slug) INTO slug,original_slug
 FROM public.themes t LEFT JOIN oomniah_gift_identity.identities i ON i.gift_id=g.id WHERE t.id::text=g.theme_id;
 photos_supported:=coalesce(slug IN('them-1-hello-kitty','them-2-kitty-box','them-3-mekasa','them-4-kromi','them-5-stars','them-6-happy-birthday',
  'them-8-love-me1','them-9-wenter-wendow-final','them-10-arrow-letter','them-11-first-wish','voice-gift1'),false);
 direct_supported:=photos_supported OR coalesce(slug='them-7-love-u',false);
 song_supported:=direct_supported OR coalesce(slug='one-soul',false);
 IF NOT song_supported THEN RETURN '{"state":"ineligible"}'; END IF;
 SELECT coalesce(max(v.version),0) INTO content_version FROM oomniah_issuance.link_versions v WHERE gift_id=g.id;
 content:=oomniah_issuance.editable_content(g);
 SELECT t.name INTO library_song FROM oomniah_music.gifts m JOIN oomniah_music.tracks t ON t.id=m.track_id WHERE m.gift_id=g.id;
 active_track:=FOUND;
 photo_limit:=least(20,greatest(
  coalesce((SELECT max(jsonb_array_length(v.content->'photo_ids')) FROM oomniah_issuance.link_versions v WHERE v.gift_id=g.id AND jsonb_typeof(v.content->'photo_ids')='array'),0),
  coalesce((SELECT sum(i.quantity) FROM oomniah_issuance.pos_sales s JOIN oomniah_accounting.order_items i ON i.order_id=s.order_id AND i.sku='customer-fill-photo' WHERE s.gift_id=g.id),0),
  coalesce((SELECT max(e.photo_capacity) FROM oomniah_issuance.edit_addons e WHERE e.gift_id=g.id),0)
 ));
 balance:=oomniah_issuance.customer_edit_balance(g.id,policy.baseline);

 IF p_action='open' THEN
  RETURN balance||jsonb_build_object('state','ok','version',content_version,'slug',slug,'content',content,'photo_limit',photo_limit,
   'library_song',library_song,'short_id',g.short_id,'delivery_slug',original_slug);
 END IF;
 IF p_action IN('media','upload') THEN
  IF coalesce(p_input->>'id','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN RETURN '{"state":"invalid"}'; END IF;
  requested_media:=(p_input->>'id')::uuid;
  IF p_action='media' THEN
   IF ((content->'photo_ids') ? requested_media::text OR content->>'song_id'=requested_media::text) IS NOT TRUE THEN RETURN '{"state":"missing"}'; END IF;
   SELECT jsonb_build_object('state','ok','kind',m.kind,'base64',encode(m.bytes,'base64'),
    'digest',p.digest,'size',p.bytes) INTO media FROM oomniah_issuance.link_media m
    LEFT JOIN oomniah_music.r2_photos p ON p.media_id=m.id WHERE m.id=requested_media AND m.gift_id=g.id;
   RETURN coalesce(media,'{"state":"missing"}');
  END IF;
  IF (balance->>'remaining')::int=0 AND NOT (balance->>'paid_ready')::boolean THEN RETURN balance||'{"state":"payment_required"}'; END IF;
  media_kind:=p_input->>'kind';
  IF media_kind IS NULL OR media_kind NOT IN('photo','song') OR (media_kind='photo' AND (NOT photos_supported OR photo_limit=0)) THEN RETURN '{"state":"invalid"}'; END IF;
  media_bytes:=decode(p_input->>'base64','base64');
  IF media_bytes IS NULL OR octet_length(media_bytes)>(CASE WHEN media_kind='photo' THEN 5242880 ELSE 3145728 END) THEN RETURN '{"state":"invalid"}'; END IF;
  DELETE FROM oomniah_issuance.customer_edit_uploads WHERE gift_id=g.id AND created_at<clock_timestamp()-interval '1 day';
  IF EXISTS(SELECT FROM oomniah_issuance.customer_edit_uploads u WHERE u.id=requested_media AND u.gift_id=g.id AND u.token_hash=policy.token_hash AND u.kind=media_kind AND u.bytes=media_bytes)
   THEN RETURN '{"state":"ok"}'; END IF;
  IF (SELECT count(*) FROM oomniah_issuance.customer_edit_uploads WHERE gift_id=g.id)>=24 OR EXISTS(SELECT FROM oomniah_issuance.link_media WHERE id=requested_media)
   THEN RETURN '{"state":"upload_limit"}'; END IF;
  INSERT INTO oomniah_issuance.customer_edit_uploads(id,gift_id,token_hash,kind,bytes)
  VALUES(requested_media,g.id,policy.token_hash,media_kind,media_bytes) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN '{"state":"invalid"}'; END IF;
  RETURN '{"state":"ok"}';
 END IF;

 IF coalesce(p_input->>'request','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN RETURN '{"state":"invalid"}'; END IF;
 requested:=(p_input->>'request')::uuid;
 SELECT * INTO prior FROM oomniah_issuance.customer_edit_events WHERE gift_id=g.id AND request_id=requested;
 IF FOUND THEN
  IF prior.kind='save' AND prior.fingerprint=sha256(convert_to(p_input::text,'UTF8')) THEN
   RETURN balance||jsonb_build_object('state','saved','version',prior.version);
  END IF;
  RETURN '{"state":"conflict"}';
 END IF;
 IF content_version::text IS DISTINCT FROM p_input->>'version' THEN RETURN '{"state":"stale"}'; END IF;
 patch:=p_input->'content';
 IF jsonb_typeof(patch) IS DISTINCT FROM 'object' OR EXISTS(SELECT FROM jsonb_object_keys(patch) AS k
  WHERE k NOT IN('sender_name','recipient_name','recipient_gender','message','song_url','song_start_seconds','song_id','photo_ids')) THEN RETURN '{"state":"invalid"}'; END IF;
 IF EXISTS(SELECT FROM jsonb_each(patch) a WHERE a.key IN('sender_name','recipient_name','recipient_gender','message','song_url') AND jsonb_typeof(a.value)<>'string')
  OR (patch?'song_start_seconds' AND coalesce(patch->>'song_start_seconds','')!~'^[0-9]{1,5}$') THEN RETURN '{"state":"invalid"}'; END IF;
 proposed:=content||patch;
 IF coalesce(length(btrim(proposed->>'recipient_name')),0) NOT BETWEEN 1 AND 200 OR length(proposed->>'sender_name')>200
  OR length(proposed->>'message')>50000 OR proposed->>'recipient_gender' NOT IN('female','male')
  OR (proposed->>'song_start_seconds')::integer>86400 THEN RETURN '{"state":"invalid"}'; END IF;
 proposed:=proposed||jsonb_build_object('recipient_name',btrim(proposed->>'recipient_name'),'sender_name',btrim(proposed->>'sender_name'),'song_start_seconds',(proposed->>'song_start_seconds')::integer);
 IF proposed->>'song_url' IS DISTINCT FROM content->>'song_url' AND proposed->>'song_url'<>''
  AND (NOT direct_supported OR length(proposed->>'song_url')>2048 OR proposed->>'song_url'!~'^https://(www\.)?(youtube\.com/(watch\?|shorts/|embed/)|youtu\.be/)') THEN RETURN '{"state":"invalid_song"}'; END IF;
 IF proposed->>'song_id' IS NOT NULL AND (proposed->>'song_url'<>'' OR proposed->>'song_id'!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$') THEN RETURN '{"state":"invalid_song"}'; END IF;
 IF jsonb_typeof(proposed->'photo_ids') IS DISTINCT FROM 'array' THEN RETURN '{"state":"invalid"}'; END IF;
 IF proposed->'photo_ids' IS DISTINCT FROM content->'photo_ids' AND
  (NOT photos_supported OR jsonb_array_length(proposed->'photo_ids')>photo_limit OR
   jsonb_array_length(proposed->'photo_ids')<>(SELECT count(DISTINCT value) FROM jsonb_array_elements_text(proposed->'photo_ids')) OR
   EXISTS(SELECT FROM jsonb_array_elements_text(proposed->'photo_ids') f WHERE f.value!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$')) THEN
  RETURN '{"state":"invalid_photo"}';
 END IF;
 clear_track:=active_track AND (patch?'song_id' OR patch?'song_url');
 changed:=proposed IS DISTINCT FROM content OR clear_track;
 IF NOT changed THEN RETURN balance||'{"state":"no_change"}'; END IF;
 IF (balance->>'remaining')::int=0 THEN
  SELECT e.request_id INTO confirmed FROM oomniah_issuance.customer_edit_events e WHERE e.gift_id=g.id AND e.kind='confirm'
   AND NOT EXISTS(SELECT FROM oomniah_issuance.customer_edit_events s WHERE s.gift_id=g.id AND s.payment_id=e.request_id);
  IF NOT FOUND THEN RETURN balance||'{"state":"payment_required"}'; END IF;
 END IF;

 IF EXISTS(SELECT FROM jsonb_array_elements_text(proposed->'photo_ids') f
  WHERE NOT (content->'photo_ids' ? f.value) AND NOT EXISTS(SELECT FROM oomniah_issuance.customer_edit_uploads u
   WHERE u.id::text=f.value AND u.gift_id=g.id AND u.token_hash=policy.token_hash AND u.kind='photo' AND u.created_at>=clock_timestamp()-interval '1 day'))
  OR (proposed->>'song_id' IS NOT NULL AND proposed->>'song_id' IS DISTINCT FROM content->>'song_id' AND
   NOT EXISTS(SELECT FROM oomniah_issuance.customer_edit_uploads u WHERE u.id::text=proposed->>'song_id'
    AND u.gift_id=g.id AND u.token_hash=policy.token_hash AND u.kind='song' AND u.created_at>=clock_timestamp()-interval '1 day')) THEN
  RETURN '{"state":"media_missing"}';
 END IF;

 INSERT INTO oomniah_issuance.link_media(id,gift_id,uploader,kind,bytes)
 SELECT id,g.id,policy.authorized_by,kind,bytes FROM oomniah_issuance.customer_edit_uploads u
 WHERE u.gift_id=g.id AND u.token_hash=policy.token_hash AND
  ((u.kind='photo' AND proposed->'photo_ids' ? u.id::text AND NOT (content->'photo_ids' ? u.id::text))
   OR (u.kind='song' AND u.id::text=proposed->>'song_id' AND proposed->>'song_id' IS DISTINCT FROM content->>'song_id'));
 INSERT INTO oomniah_issuance.link_versions(gift_id,version,content,actor_id,request_id)
 VALUES(g.id,0,content,policy.authorized_by,requested) ON CONFLICT DO NOTHING;
 INSERT INTO oomniah_issuance.link_versions(gift_id,version,content,actor_id,request_id)
 VALUES(g.id,content_version+1,proposed,policy.authorized_by,requested);
 IF clear_track THEN
  PERFORM oomniah_music.edit_finalize(g.id,jsonb_build_object('track',NULL,'start',proposed->'song_start_seconds'),content_version+1);
 END IF;
 INSERT INTO oomniah_issuance.write_context VALUES(txid_current(),g.id);
 UPDATE public.gift_links SET sender_name=proposed->>'sender_name',recipient_name=proposed->>'recipient_name',message=proposed->>'message',
  recipient_gender=proposed->>'recipient_gender',song_url=proposed->>'song_url',song_start_seconds=(proposed->>'song_start_seconds')::integer WHERE id=g.id;
 DELETE FROM oomniah_issuance.write_context WHERE tx=txid_current() AND gift_id=g.id;
 INSERT INTO oomniah_issuance.customer_edit_events(gift_id,request_id,kind,actor_id,version,free,payment_id,fingerprint)
 VALUES(g.id,requested,'save',policy.authorized_by,content_version+1,confirmed IS NULL,confirmed,sha256(convert_to(p_input::text,'UTF8')));
 DELETE FROM oomniah_issuance.customer_edit_uploads u WHERE u.gift_id=g.id AND EXISTS(SELECT FROM oomniah_issuance.link_media m WHERE m.id=u.id AND m.gift_id=g.id);
 RETURN oomniah_issuance.customer_edit_balance(g.id,policy.baseline)||jsonb_build_object('state','saved','version',content_version+1);
END $customer$;

REVOKE ALL ON FUNCTION oomniah_issuance.customer_edit_state(public.gift_links,oomniah_issuance.lifecycle),
 oomniah_issuance.customer_edit_balance(uuid,integer),public.oomniah_customer_edit_v1(text,text,jsonb),
 public.oomniah_customer_edit_admin_v1(bigint,uuid,text,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_customer_edit_v1(text,text,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_customer_edit_admin_v1(bigint,uuid,text,uuid,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
