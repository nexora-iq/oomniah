BEGIN;
SET LOCAL lock_timeout='5s';

CREATE TABLE oomniah_issuance.archived_sales_drafts (
 draft_id uuid PRIMARY KEY REFERENCES oomniah_issuance.working_drafts(id),
 archived_by uuid NOT NULL REFERENCES auth.users(id),
 archived_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE oomniah_issuance.archived_sales_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON oomniah_issuance.archived_sales_drafts FROM PUBLIC,anon,authenticated;

DO $migration$
DECLARE
 definition text:=pg_get_functiondef('public.oomniah_gift_working_drafts_v1(bigint,uuid,text,jsonb)'::regprocedure);
 scope_marker constant text:='d.owner_id=actor AND d.account_id IS NOT DISTINCT FROM p_account';
 eligibility constant text:='(p_account IS NOT NULL OR NOT EXISTS(SELECT FROM oomniah_issuance.archived_sales_drafts archive WHERE archive.draft_id=d.id))';
 display_marker constant text:='d.content#>>''{form,theme_id}'' theme_id';
 delete_marker constant text:=' IF p_action=''delete'' AND p_account IS NULL THEN RAISE EXCEPTION ''DRAFT_SALES_RETAINED'' USING ERRCODE=''22023''; END IF;';
 cap_marker constant text:='(d.account_id IS NULL AND d.issued_request_id IS NULL)';
 issue_definition text:=pg_get_functiondef('public.oomniah_sales_issue_draft_v1(bigint,uuid,integer,uuid,text,jsonb,jsonb)'::regprocedure);
 issue_marker constant text:='IF NOT FOUND THEN RAISE EXCEPTION ''DRAFT_NOT_FOUND'' USING ERRCODE=''P0002''; END IF;';
 marker text;
BEGIN
 FOREACH marker IN ARRAY ARRAY[scope_marker,display_marker,delete_marker,cap_marker] LOOP
  IF strpos(definition,marker)=0 THEN RAISE EXCEPTION 'DRAFT_MIGRATION_BASELINE'; END IF;
 END LOOP;
 IF strpos(issue_definition,issue_marker)=0 THEN RAISE EXCEPTION 'DRAFT_ISSUE_BASELINE'; END IF;
 definition:=replace(definition,scope_marker,scope_marker||' AND '||eligibility);
 definition:=replace(definition,display_marker,display_marker||$display$,
  CASE WHEN p_account IS NULL THEN (SELECT t.slug FROM public.themes t WHERE t.id::text=d.content#>>'{form,theme_id}') END theme_name,
  CASE WHEN p_account IS NULL THEN coalesce(nullif(d.content#>>'{customer,name}',''),nullif(d.content#>>'{customer,contact}','')) END customer,
  CASE WHEN p_account IS NULL AND jsonb_typeof(d.content->'quoted_total_iqd')='number' THEN d.content->'quoted_total_iqd' END quoted_total_iqd,
  CASE WHEN p_account IS NULL THEN d.content->>'kind' END kind,
  CASE WHEN p_account IS NULL THEN d.content->>'kind'='paid' AND nullif(d.content->>'wallet','') IS NOT NULL
   AND nullif(d.content#>>'{form,theme_id}','') IS NOT NULL AND nullif(d.content#>>'{form,duration_type}','') IS NOT NULL
   AND nullif(btrim(d.content#>>'{form,recipient_name}'),'') IS NOT NULL AND nullif(btrim(d.content#>>'{customer,contact}'),'') IS NOT NULL
   AND nullif(d.content#>>'{channels,source}','') IS NOT NULL END can_confirm_payment$display$);
 definition:=replace(definition,delete_marker,$archive$
 IF p_action='delete' AND p_account IS NULL THEN
  IF draft.issued_request_id IS NOT NULL OR draft.name='مسودة بيع تلقائية' OR EXISTS(
   SELECT FROM oomniah_issuance.sales_draft_versions v WHERE v.draft_id=draft.id AND v.name='مسودة بيع تلقائية'
  ) THEN RAISE EXCEPTION 'DRAFT_ARCHIVE_PROTECTED' USING ERRCODE='22023'; END IF;
  INSERT INTO oomniah_issuance.archived_sales_drafts(draft_id,archived_by) VALUES(draft.id,actor);
  RETURN '{}'::jsonb;
 END IF;$archive$);
 definition:=replace(definition,cap_marker,'(d.account_id IS NULL AND d.issued_request_id IS NULL AND '||eligibility||')');
 EXECUTE definition;
 EXECUTE replace(issue_definition,issue_marker,$issue$
 IF NOT FOUND OR EXISTS(SELECT FROM oomniah_issuance.archived_sales_drafts archive WHERE archive.draft_id=draft.id) THEN
  RAISE EXCEPTION 'DRAFT_NOT_FOUND' USING ERRCODE='P0002';
 END IF;$issue$);
END $migration$;
NOTIFY pgrst,'reload schema';
COMMIT;
