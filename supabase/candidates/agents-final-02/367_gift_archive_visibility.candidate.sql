BEGIN;
SET LOCAL lock_timeout='5s';

DO $release$
BEGIN
 IF current_setting('oomniah.agents_final_02_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'AGENTS_FINAL_02_MIGRATION_APPROVAL_REQUIRED';
 END IF;
END
$release$;

CREATE TABLE oomniah_crm.gift_archives (
 gift_id uuid PRIMARY KEY REFERENCES public.gift_links(id),
 archived_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 evidence text NOT NULL CHECK (length(evidence) BETWEEN 8 AND 250)
);
ALTER TABLE oomniah_crm.gift_archives ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON oomniah_crm.gift_archives FROM PUBLIC,anon,authenticated,service_role;

DO $list$
DECLARE
 definition text:=pg_get_functiondef('public.oomniah_admin_links_read_v1(bigint,text,jsonb)'::regprocedure);
 marker constant text:=$old$SELECT x FROM oomniah_crm.gift_rows(c) x WHERE p_section='gifts'$old$;
 page_marker constant text:=$old$matched AS MATERIALIZED(SELECT x FROM period WHERE(window_seconds=0$old$;
BEGIN
 IF strpos(definition,marker)=0 OR strpos(definition,page_marker)=0 THEN
  RAISE EXCEPTION 'AGENTS_FINAL_02_ARCHIVE_CONTRACT';
 END IF;
 EXECUTE replace(replace(definition,marker,$new$
  SELECT x||jsonb_build_object('archived',coalesce(x->>'state'='disabled',false) AND EXISTS(
   SELECT FROM oomniah_crm.gift_archives a WHERE a.gift_id::text=x->>'id'))
  FROM oomniah_crm.gift_rows(c) x WHERE p_section='gifts'
$new$),page_marker,$new$
 matched AS MATERIALIZED(SELECT x FROM period WHERE
  (p_section<>'gifts'
   OR coalesce(x->>'archived'='true',false)=(p_query->>'archive' IS NOT DISTINCT FROM 'only')
   OR p_query->>'archive' IS DISTINCT FROM 'only' AND (x->>'id'=p_query->>'id' OR x->>'id'=needle OR x->>'short_id'=needle))
  AND(window_seconds=0
$new$);
END
$list$;

COMMIT;
