BEGIN;

ALTER FUNCTION oomniah_website.validate(jsonb) RENAME TO validate_before_reviews;
ALTER FUNCTION oomniah_website.scoped_changes(jsonb,jsonb,jsonb) RENAME TO scoped_changes_before_reviews;
ALTER FUNCTION oomniah_website.images(jsonb) RENAME TO images_before_reviews;
ALTER FUNCTION public.oomniah_website_public_v2() RENAME TO oomniah_website_public_before_reviews;

CREATE FUNCTION oomniah_website.review_projection(c jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
  'name',coalesce(review->>'name',''),'quote',review->>'quote','theme_slug',review->>'theme_slug',
  'image',review->>'image','featured',coalesce(review->'featured','false'),'visible',true
 )) ORDER BY position),'[]')
 FROM jsonb_array_elements(c#>'{editorial,testimonials}') WITH ORDINALITY AS item(review,position)
 WHERE review->'visible'='true' AND review->'approved_real'='true'
   AND review->'archived' IS DISTINCT FROM 'true'
$$;

CREATE FUNCTION oomniah_website.validate(c jsonb) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE reviews jsonb:=c#>'{editorial,testimonials}'; review jsonb; image_id uuid;
BEGIN
 PERFORM oomniah_website.validate_before_reviews(c #- '{editorial,testimonials}');
 IF reviews IS NULL THEN RETURN; END IF;
 IF jsonb_typeof(reviews) IS DISTINCT FROM 'array' OR jsonb_array_length(reviews)>50 THEN
  RAISE EXCEPTION 'WEBSITE_INVALID';
 END IF;
 FOR review IN SELECT value FROM jsonb_array_elements(reviews) LOOP
  IF jsonb_typeof(review) IS DISTINCT FROM 'object'
   OR EXISTS(SELECT FROM jsonb_object_keys(review) k WHERE k NOT IN
    ('id','name','quote','visible','approved_real','created_at','updated_at','source','archived','stars','theme_slug','featured','image'))
   OR NOT oomniah_website.valid_text(review->'name',100)
   OR NOT oomniah_website.valid_text(review->'quote',1500,true)
   OR jsonb_typeof(review->'visible') IS DISTINCT FROM 'boolean'
   OR jsonb_typeof(review->'approved_real') IS DISTINCT FROM 'boolean'
   OR review->'visible'='true' AND (review->'approved_real'='false' OR review->'archived'='true')
   OR review?'archived' AND jsonb_typeof(review->'archived') IS DISTINCT FROM 'boolean'
   OR review?'featured' AND jsonb_typeof(review->'featured') IS DISTINCT FROM 'boolean'
   OR review?'id' AND oomniah_audit.uuid_or_null(review->>'id') IS NULL
   OR review?'source' AND review->>'source' IS DISTINCT FROM 'manual'
   OR review?'stars' AND review->'stars'<>'null' AND (review->>'stars')!~'^[1-5]$'
   OR review?'theme_slug' AND coalesce(review->>'theme_slug','') NOT IN
    ('them-1-hello-kitty','them-2-kitty-box','them-3-mekasa','them-4-kromi','them-5-stars',
     'them-6-happy-birthday','them-8-love-me1','them-9-wenter-wendow-final','them-10-arrow-letter')
  THEN RAISE EXCEPTION 'WEBSITE_REAL_REVIEW_REQUIRED'; END IF;
  IF review?'image' THEN
   image_id:=oomniah_audit.uuid_or_null(review->>'image');
   IF image_id IS NULL OR NOT EXISTS(SELECT FROM oomniah_website.assets a WHERE a.id=image_id AND a.mime='image/png')
    OR EXISTS(SELECT FROM oomniah_website.images_before_reviews(c) id WHERE id=image_id)
   THEN RAISE EXCEPTION 'WEBSITE_INVALID'; END IF;
  END IF;
 END LOOP;
END
$$;

CREATE FUNCTION oomniah_website.scoped_changes(ctx jsonb,before_content jsonb,after_content jsonb) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 PERFORM oomniah_website.scoped_changes_before_reviews(ctx,before_content,after_content);
 IF before_content#>'{editorial,testimonials}' IS DISTINCT FROM after_content#>'{editorial,testimonials}'
  AND NOT coalesce(oomniah_authority.is_owner(auth.uid()),false) AND EXISTS(
   SELECT value-'featured' FROM jsonb_array_elements(oomniah_website.review_projection(after_content))
   EXCEPT
   SELECT value-'featured' FROM jsonb_array_elements(oomniah_website.review_projection(before_content))
  ) THEN RAISE EXCEPTION 'WEBSITE_REVIEW_OWNER_REQUIRED' USING ERRCODE='42501'; END IF;
END
$$;

CREATE FUNCTION oomniah_website.images(c jsonb) RETURNS SETOF uuid
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT * FROM oomniah_website.images_before_reviews(c)
 UNION
 SELECT id FROM jsonb_array_elements(c#>'{editorial,testimonials}') item
 CROSS JOIN LATERAL oomniah_audit.uuid_or_null(item->>'image') id WHERE id IS NOT NULL
$$;

CREATE FUNCTION public.oomniah_website_public_v2() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE site jsonb:=public.oomniah_website_public_before_reviews(); reviews jsonb;
BEGIN
 SELECT oomniah_website.review_projection(content) INTO reviews FROM oomniah_website.versions
 WHERE id=oomniah_audit.uuid_or_null(site->>'version');
 IF reviews IS NULL OR jsonb_typeof(site#>'{content,editorial}') IS DISTINCT FROM 'object' THEN RETURN site; END IF;
 RETURN jsonb_set(site,'{content,editorial,testimonials}',reviews);
END
$$;

ALTER FUNCTION public.oomniah_website_media_v1(uuid,text) RENAME TO oomniah_website_media_before_reviews;
CREATE FUNCTION public.oomniah_website_media_v1(p_asset uuid,p_mime text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(public.oomniah_website_media_before_reviews(p_asset,p_mime),(
  SELECT encode(a.content,'base64')
  FROM oomniah_website.assets a
  JOIN oomniah_website.asset_refs r ON r.asset=a.id
  JOIN oomniah_website.editor e ON e.published=r.version
  WHERE a.id=p_asset AND a.mime='image/png' AND p_mime='image/png'
   AND EXISTS(SELECT FROM jsonb_array_elements(public.oomniah_website_public_v2()#>'{content,editorial,testimonials}') review
    WHERE review->>'image'=a.id::text)
 ))
$$;

REVOKE ALL ON FUNCTION oomniah_website.validate_before_reviews(jsonb),oomniah_website.validate(jsonb),
 oomniah_website.scoped_changes_before_reviews(jsonb,jsonb,jsonb),oomniah_website.scoped_changes(jsonb,jsonb,jsonb),
 oomniah_website.images_before_reviews(jsonb),oomniah_website.images(jsonb),oomniah_website.review_projection(jsonb),
 public.oomniah_website_public_before_reviews(),public.oomniah_website_public_v2(),
 public.oomniah_website_media_before_reviews(uuid,text),public.oomniah_website_media_v1(uuid,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_website_public_v2() TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_website_media_v1(uuid,text) TO service_role;

COMMIT;
