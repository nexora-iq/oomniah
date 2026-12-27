BEGIN;
SET LOCAL lock_timeout='3s';

-- Origin selects a representation of already-authorized data. The existing
-- access and lifecycle checks remain authoritative for both representations.
CREATE FUNCTION oomniah_theme_assets.cloudflare_client() RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'origin' IN
  ('https://oomniah.com','https://admin.oomniah.com','https://agent.oomniah.com'),false)
$$;
REVOKE ALL ON FUNCTION oomniah_theme_assets.cloudflare_client() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION oomniah_theme_assets.compatibility_release(release text) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN oomniah_theme_assets.cloudflare_client() THEN release ELSE
  CASE release WHEN 'v2-post05' THEN 'v2-polish' WHEN 'v3-post05' THEN 'v3-polish'
   WHEN 'v5-post05' THEN 'v5-polish' ELSE release END END
$$;
REVOKE ALL ON FUNCTION oomniah_theme_assets.compatibility_release(text) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.oomniah_theme_runtime_preview_v1(p_slug text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN v.renderer_release IS NULL THEN oomniah_theme_assets.runtime_manifest(v,true)
  ELSE jsonb_set(oomniah_theme_assets.runtime_manifest(v,true),'{release}',
   to_jsonb(oomniah_theme_assets.compatibility_release(v.renderer_release))) END
 FROM public.themes t JOIN oomniah_theme_assets.runtime_settings s ON s.theme_id=t.id
 JOIN oomniah_theme_assets.versions v ON v.id=s.published
 WHERE t.slug=p_slug AND (t.status='active' OR t.editorial_published IS TRUE) AND NOT t.catalog_hidden
$$;

CREATE OR REPLACE FUNCTION public.oomniah_read_gift_v2(p_short_id text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE original_token text; result jsonb; release text; delivery_slug text; delivery_release text;
BEGIN
 IF p_short_id ~ '^[A-Za-z0-9]{12}$' THEN
  SELECT g.short_id INTO original_token FROM oomniah_gift_identity.short_aliases a
  JOIN public.gift_links g ON g.id=a.gift_id WHERE a.code=p_short_id;
 END IF;
 result:=public.oomniah_read_gift_before_short_alias(coalesce(original_token,p_short_id));
 IF result->>'outcome' IS DISTINCT FROM 'ok' THEN RETURN result; END IF;
 IF original_token IS NOT NULL THEN result:=result||jsonb_build_object('link_alias',p_short_id); END IF;
 IF oomniah_theme_assets.cloudflare_client() THEN RETURN result; END IF;

 release:=result#>>'{gift,theme_runtime,release}';
 delivery_slug:=result#>>'{gift,delivery_slug}';
 IF delivery_slug IS NOT NULL AND delivery_slug IS DISTINCT FROM result#>>'{gift,theme_slug}' THEN
  -- The frozen Viewer checks the URL against theme_slug before rendering.
  -- Use the delivery theme's supported release on that host only.
  SELECT v.renderer_release INTO delivery_release FROM public.themes t
  JOIN oomniah_theme_assets.runtime_settings s ON s.theme_id=t.id
  JOIN oomniah_theme_assets.versions v ON v.id=s.published WHERE t.slug=delivery_slug;
  result:=jsonb_set(result,'{gift,theme_slug}',to_jsonb(delivery_slug));
  IF delivery_release IS NOT NULL AND jsonb_typeof(result#>'{gift,theme_runtime}')='object' THEN
   result:=jsonb_set(result,'{gift,theme_runtime,release}',to_jsonb(oomniah_theme_assets.compatibility_release(delivery_release)));
  END IF;
 ELSIF release IS NOT NULL THEN
  result:=jsonb_set(result,'{gift,theme_runtime,release}',to_jsonb(oomniah_theme_assets.compatibility_release(release)));
 END IF;
 RETURN result;
END $$;

-- 353 installs validation in existing issuance functions. The new RPC names
-- opt into the stricter contract. Both paths use the original authorization,
-- transaction and idempotency checks in the existing issuance functions.
DO $source$
DECLARE definition text:=pg_get_functiondef('oomniah_crm.require_order_source(jsonb)'::regprocedure);
 marker text:=E'BEGIN\n IF source IS NULL';
BEGIN
 IF strpos(definition,marker)=0 THEN RAISE EXCEPTION 'ORDER_SOURCE_COMPAT_SOURCE_CHANGED'; END IF;
 definition:=replace(definition,'IMMUTABLE','STABLE');
 EXECUTE replace(definition,marker,E'BEGIN\n IF coalesce(nullif(current_setting(''request.headers'',true),'''')::jsonb->>''origin'','''') = ''https://oomniah.netlify.app'' THEN RETURN; END IF;\n IF source IS NULL');
END $source$;

CREATE FUNCTION public.oomniah_sales_issue_cloudflare_v1(p_revision bigint,p_request uuid,p_kind text,p_input jsonb,p_receipt jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF p_kind='paid' AND coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'origin','')='https://oomniah.netlify.app' THEN
  RAISE EXCEPTION 'ORDER_SOURCE_CONTRACT_ORIGIN' USING ERRCODE='22023';
 END IF;
 RETURN public.oomniah_sales_issue_v1(p_revision,p_request,p_kind,p_input,p_receipt);
END
$$;
CREATE FUNCTION public.oomniah_issue_order_cloudflare_v1(p_request uuid,p_account uuid,p_revision bigint,p_input jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'origin','')='https://oomniah.netlify.app' THEN
  RAISE EXCEPTION 'ORDER_SOURCE_CONTRACT_ORIGIN' USING ERRCODE='22023';
 END IF;
 RETURN public.oomniah_issue_order_v1(p_request,p_account,p_revision,p_input);
END
$$;
REVOKE ALL ON FUNCTION public.oomniah_sales_issue_cloudflare_v1(bigint,uuid,text,jsonb,jsonb),
 public.oomniah_issue_order_cloudflare_v1(uuid,uuid,bigint,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_sales_issue_cloudflare_v1(bigint,uuid,text,jsonb,jsonb),
 public.oomniah_issue_order_cloudflare_v1(uuid,uuid,bigint,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
