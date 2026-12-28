BEGIN;
SET LOCAL lock_timeout='3s';

DO $register$
DECLARE
 approval text:=current_setting('oomniah.first_wish_approval',true);
 theme_slug constant text:='them-11-first-wish';
 theme_key constant uuid:='6acd11e3-c997-428e-adda-851f8b5a2027';
 design_fingerprint constant text:='f2831cb19c608dde5d73914ff6222097949f0a90e5900f2fcb6d9ce4026fefa9';
 owner_id uuid;
 edition uuid;
 validation text;
 edit_definition text;
 catalog_definition text;
 photo_marker constant text:='''them-10-arrow-letter'',''voice-gift1'')';
BEGIN
 IF approval='local-review' THEN
  IF to_regclass('oomniah_production_migrations.installed') IS NOT NULL THEN
   RAISE EXCEPTION 'FIRST_WISH_LOCAL_REVIEW_ONLY';
  END IF;
 ELSIF approval='approved' THEN
  IF to_regclass('oomniah_production_migrations.installed') IS NULL OR NOT EXISTS(
   SELECT FROM oomniah_production_migrations.installed
    WHERE regexp_replace(path,'.*/','') LIKE '356\_%' AND checksum='553212d6b5d5ce4c637495de340efb5d77152a9f65fe24cf5edb407626d1ee18'
  ) THEN RAISE EXCEPTION 'FIRST_WISH_PRODUCTION_DEPENDENCIES'; END IF;
  IF has_schema_privilege('anon','oomniah_production_migrations','USAGE')
   OR has_schema_privilege('authenticated','oomniah_production_migrations','USAGE')
   OR has_schema_privilege('service_role','oomniah_production_migrations','USAGE') THEN
   RAISE EXCEPTION 'FIRST_WISH_PRIVATE_LEDGER_REQUIRED';
  END IF;
 ELSE
  RAISE EXCEPTION 'FIRST_WISH_PUBLICATION_APPROVAL_REQUIRED';
 END IF;

 IF EXISTS(SELECT FROM public.themes t WHERE t.slug=theme_slug AND t.id<>theme_key) THEN
  RAISE EXCEPTION 'FIRST_WISH_SLUG_CONFLICT';
 END IF;
 SELECT user_id INTO STRICT owner_id FROM oomniah_authority.owners o
 WHERE oomniah_authority.is_owner(o.user_id);

 INSERT INTO oomniah_issuance.theme_sources(slug,name,renderer,supported,source_revision)
 VALUES(theme_slug,'أول أمنية','prepared',true,design_fingerprint)
 ON CONFLICT (slug) DO NOTHING;
 IF NOT EXISTS(SELECT FROM oomniah_issuance.theme_sources s
  WHERE s.slug=theme_slug AND s.supported AND s.renderer='prepared' AND s.source_revision=design_fingerprint) THEN
  RAISE EXCEPTION 'FIRST_WISH_RENDERER_CONFLICT';
 END IF;

 INSERT INTO public.themes(id,slug,name,description,img_url,status,price,extra_price,is_vip,is_multiplayer,
  categories,display_order,catalog_hidden,editorial_published,agent_visible,preparation_approved,website_visible)
 VALUES(theme_key,theme_slug,'أول أمنية','هدية رأس السنة الإلكترونية، في كوخ شتوي من أمنية.',
  '/official/first-wish/v1/catalog.webp','active',0,0,false,false,ARRAY['هدايا','رأس السنة'],
  (SELECT least(9999,coalesce(max(display_order),0)+1) FROM public.themes WHERE status='active'),
  false,true,true,true,true)
 ON CONFLICT (id) DO NOTHING;
 IF NOT EXISTS(SELECT FROM public.themes t WHERE t.id=theme_key AND t.slug=theme_slug) THEN
  RAISE EXCEPTION 'FIRST_WISH_THEME_ID_CONFLICT';
 END IF;

 INSERT INTO oomniah_issuance.theme_products(theme_id,fee_sku,enabled) VALUES(theme_key,NULL,true)
 ON CONFLICT (theme_id) DO NOTHING;
 IF EXISTS(SELECT FROM oomniah_issuance.theme_products p WHERE p.theme_id=theme_key AND p.fee_sku IS NOT NULL) THEN
  RAISE EXCEPTION 'FIRST_WISH_UNEXPECTED_SURCHARGE';
 END IF;
 INSERT INTO oomniah_theme_assets.runtime_settings(theme_id) VALUES(theme_key)
 ON CONFLICT (theme_id) DO NOTHING;
 SELECT published INTO edition FROM oomniah_theme_assets.runtime_settings WHERE theme_id=theme_key FOR UPDATE;
 IF edition IS NULL THEN
  INSERT INTO oomniah_theme_assets.versions(theme_id,slots,created_by,renderer_release)
  VALUES(theme_key,'{}',owner_id,'v1') RETURNING id INTO edition;
  UPDATE oomniah_theme_assets.runtime_settings SET published=edition,revision=revision+1 WHERE theme_id=theme_key;
 END IF;

 IF to_regprocedure('oomniah_issuance.edit_addon_quote(uuid,uuid,uuid,integer,boolean)') IS NOT NULL THEN
  SELECT pg_get_functiondef('oomniah_issuance.edit_addon_quote(uuid,uuid,uuid,integer,boolean)'::regprocedure)
   INTO edit_definition;
  IF position(theme_slug IN edit_definition)=0 THEN
   IF position(photo_marker IN edit_definition)=0 THEN RAISE EXCEPTION 'FIRST_WISH_EDIT_PHOTO_CONTRACT'; END IF;
   EXECUTE replace(edit_definition,photo_marker,'''them-10-arrow-letter'',''voice-gift1'',''them-11-first-wish'')');
  END IF;
 ELSIF approval='approved' THEN RAISE EXCEPTION 'FIRST_WISH_EDIT_QUOTE_REQUIRED';
 END IF;

 -- The frozen Netlify client has no renderer for this theme. Its existing catalog rules stay in force.
 IF approval='approved' THEN
  SELECT pg_get_functiondef('oomniah_issuance.catalog_theme_supported(text)'::regprocedure) INTO catalog_definition;
  IF position(theme_slug IN catalog_definition)=0 THEN
   IF position('s.slug=$1 AND s.supported' IN catalog_definition)=0 THEN
    RAISE EXCEPTION 'FIRST_WISH_CATALOG_CONTRACT';
   END IF;
   EXECUTE replace(catalog_definition,'s.slug=$1 AND s.supported',$filter$
    s.slug=$1 AND s.supported AND ($1<>'them-11-first-wish' OR
     coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'origin','')<>'https://oomniah.netlify.app')
   $filter$);
  END IF;
 END IF;

 -- The review editor can associate a testimonial with this launch theme.
 IF to_regprocedure('oomniah_website.validate(jsonb)') IS NOT NULL
  AND to_regprocedure('oomniah_website.validate_before_reviews(jsonb)') IS NOT NULL THEN
  SELECT pg_get_functiondef('oomniah_website.validate(jsonb)'::regprocedure) INTO validation;
  IF position('them-11-first-wish' IN validation)=0 THEN
   IF position('''them-10-arrow-letter'')' IN validation)=0 THEN RAISE EXCEPTION 'FIRST_WISH_REVIEW_CONTRACT'; END IF;
   EXECUTE replace(validation,'''them-10-arrow-letter'')','''them-10-arrow-letter'',''them-11-first-wish'')');
  END IF;
 END IF;
END;
$register$;

COMMIT;
