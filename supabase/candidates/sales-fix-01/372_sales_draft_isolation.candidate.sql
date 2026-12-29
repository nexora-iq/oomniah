BEGIN;
SET LOCAL lock_timeout='5s';

ALTER TABLE oomniah_issuance.working_drafts ADD COLUMN issued_request_id uuid;

CREATE TABLE oomniah_issuance.sales_draft_versions (
 draft_id uuid NOT NULL REFERENCES oomniah_issuance.working_drafts(id) ON DELETE CASCADE,
 version integer NOT NULL,
 name text NOT NULL,
 content jsonb NOT NULL,
 photo_ids uuid[] NOT NULL,
 saved_at timestamptz NOT NULL,
 PRIMARY KEY (draft_id,version)
);
CREATE TABLE oomniah_issuance.sales_draft_archived_photos (
 draft_id uuid NOT NULL REFERENCES oomniah_issuance.working_drafts(id) ON DELETE CASCADE,
 id uuid NOT NULL,
 bytes bytea NOT NULL,
 PRIMARY KEY (draft_id,id)
);
ALTER TABLE oomniah_issuance.sales_draft_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE oomniah_issuance.sales_draft_archived_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON oomniah_issuance.sales_draft_versions,oomniah_issuance.sales_draft_archived_photos FROM PUBLIC,anon,authenticated;

CREATE FUNCTION oomniah_issuance.retain_sales_draft_version() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $history$
BEGIN
 INSERT INTO oomniah_issuance.sales_draft_versions(draft_id,version,name,content,photo_ids,saved_at)
 VALUES(OLD.id,OLD.version,OLD.name,OLD.content,OLD.photo_ids,OLD.updated_at);
 RETURN NEW;
END $history$;
CREATE TRIGGER retain_sales_draft_version BEFORE UPDATE ON oomniah_issuance.working_drafts
FOR EACH ROW WHEN(OLD.account_id IS NULL AND OLD.version>0 AND OLD.version<>NEW.version)
EXECUTE FUNCTION oomniah_issuance.retain_sales_draft_version();

CREATE FUNCTION oomniah_issuance.retain_sales_draft_photo() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $history$
BEGIN
 IF EXISTS(SELECT FROM oomniah_issuance.working_drafts d WHERE d.id=OLD.draft_id AND d.account_id IS NULL) THEN
  INSERT INTO oomniah_issuance.sales_draft_archived_photos(draft_id,id,bytes)
  VALUES(OLD.draft_id,OLD.id,OLD.bytes) ON CONFLICT DO NOTHING;
 END IF;
 RETURN OLD;
END $history$;
CREATE TRIGGER retain_sales_draft_photo BEFORE DELETE ON oomniah_issuance.working_draft_photos
FOR EACH ROW EXECUTE FUNCTION oomniah_issuance.retain_sales_draft_photo();
REVOKE ALL ON FUNCTION oomniah_issuance.retain_sales_draft_version(),oomniah_issuance.retain_sales_draft_photo() FROM PUBLIC,anon,authenticated;

-- Version lookup and copying use the same session and founder guards as the original draft API.
CREATE FUNCTION public.oomniah_sales_draft_history_v1(p_revision bigint,p_id uuid,p_copy uuid DEFAULT NULL,p_version integer DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $history$
DECLARE
 actor uuid:=auth.uid();
 draft oomniah_issuance.working_drafts;
 saved oomniah_issuance.sales_draft_versions;
 copied integer;
BEGIN
 PERFORM oomniah_access.require_session('sales');
 PERFORM oomniah_treasury.founder_context(p_revision);
 IF p_copy IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('working-gift-drafts:'||actor,0));
 END IF;
 SELECT * INTO draft FROM oomniah_issuance.working_drafts d WHERE d.id=p_id AND d.owner_id=actor AND d.account_id IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'DRAFT_NOT_FOUND' USING ERRCODE='P0002'; END IF;
 IF p_copy IS NULL THEN
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('version',v.version,'saved_at',v.saved_at) ORDER BY v.version DESC),'[]')
   FROM oomniah_issuance.sales_draft_versions v WHERE v.draft_id=p_id);
 END IF;
 SELECT * INTO saved FROM oomniah_issuance.sales_draft_versions v WHERE v.draft_id=p_id AND v.version=p_version;
 IF NOT FOUND THEN RAISE EXCEPTION 'DRAFT_NOT_FOUND' USING ERRCODE='P0002'; END IF;
 IF EXISTS(SELECT FROM oomniah_issuance.working_drafts d WHERE d.id=p_copy AND d.owner_id=actor AND d.account_id IS NULL
  AND d.version=1 AND d.issued_request_id IS NULL AND d.content=saved.content AND d.photo_ids=saved.photo_ids
  AND d.name=left('نسخة مستعادة · '||saved.name,120)) THEN
  RETURN jsonb_build_object('id',p_copy);
 END IF;
 IF (SELECT count(*) FROM oomniah_issuance.working_drafts d WHERE d.owner_id=actor AND d.account_id IS NULL
  AND d.issued_request_id IS NULL)>=50 THEN RAISE EXCEPTION 'DRAFT_LIMIT' USING ERRCODE='22023'; END IF;
 INSERT INTO oomniah_issuance.working_drafts(id,owner_id,account_id,name,content,photo_ids,version)
 VALUES(p_copy,actor,NULL,left('نسخة مستعادة · '||saved.name,120),saved.content,saved.photo_ids,1);
 INSERT INTO oomniah_issuance.working_draft_photos(draft_id,id,bytes)
 SELECT p_copy,photo.id,coalesce(live.bytes,archive.bytes)
 FROM unnest(saved.photo_ids) photo(id)
 LEFT JOIN oomniah_issuance.working_draft_photos live ON live.draft_id=p_id AND live.id=photo.id
 LEFT JOIN oomniah_issuance.sales_draft_archived_photos archive ON archive.draft_id=p_id AND archive.id=photo.id
 WHERE live.bytes IS NOT NULL OR archive.bytes IS NOT NULL;
 GET DIAGNOSTICS copied=ROW_COUNT;
 IF copied<>cardinality(saved.photo_ids) THEN RAISE EXCEPTION 'DRAFT_MEDIA_UNAVAILABLE' USING ERRCODE='P0002'; END IF;
 RETURN jsonb_build_object('id',p_copy);
END $history$;

-- Draft binding and the existing sale, collection and receipt commit in one transaction.
CREATE FUNCTION public.oomniah_sales_issue_draft_v1(p_revision bigint,p_draft uuid,p_version integer,p_request uuid,p_kind text,p_input jsonb,p_receipt jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $issue$
DECLARE
 actor uuid:=auth.uid();
 draft oomniah_issuance.working_drafts;
 result jsonb;
BEGIN
 PERFORM oomniah_access.require_session('sales');
 PERFORM oomniah_treasury.founder_context(p_revision);
 PERFORM oomniah_sales.actor(p_revision,p_kind);
 SELECT * INTO draft FROM oomniah_issuance.working_drafts d WHERE d.id=p_draft AND d.owner_id=actor AND d.account_id IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'DRAFT_NOT_FOUND' USING ERRCODE='P0002'; END IF;
 IF draft.issued_request_id IS NOT NULL THEN
  SELECT c.result INTO STRICT result FROM oomniah_sales.commands c
   WHERE c.actor_id=actor AND c.request_id=draft.issued_request_id;
  PERFORM oomniah_sales.actor(p_revision,result->>'kind');
  RETURN result;
 END IF;
 IF draft.version IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'DRAFT_CONFLICT' USING ERRCODE='40001'; END IF;
 IF p_request IS NULL OR draft.content->>'kind' IS DISTINCT FROM p_kind OR EXISTS(
  SELECT FROM oomniah_issuance.working_drafts d WHERE d.owner_id=actor AND d.issued_request_id=p_request
 ) THEN RAISE EXCEPTION 'DRAFT_INVALID' USING ERRCODE='22023'; END IF;
 result:=public.oomniah_sales_issue_cloudflare_v1(p_revision,p_request,p_kind,p_input,p_receipt);
 IF result->>'outcome' IS DISTINCT FROM 'issued' OR
  (p_kind='paid' AND result->'platform_receipt_confirmed' IS DISTINCT FROM 'true'::jsonb) THEN
  RAISE EXCEPTION 'SALES_ISSUANCE_FAILED' USING ERRCODE='22023';
 END IF;
 UPDATE oomniah_issuance.working_drafts SET issued_request_id=p_request WHERE id=p_draft;
 RETURN result;
END $issue$;
REVOKE ALL ON FUNCTION public.oomniah_sales_draft_history_v1(bigint,uuid,uuid,integer),
 public.oomniah_sales_issue_draft_v1(bigint,uuid,integer,uuid,text,jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_sales_draft_history_v1(bigint,uuid,uuid,integer),
 public.oomniah_sales_issue_draft_v1(bigint,uuid,integer,uuid,text,jsonb,jsonb) TO authenticated;

DO $draft_api$
DECLARE
 definition text:=pg_get_functiondef('public.oomniah_gift_working_drafts_v1(bigint,uuid,text,jsonb)'::regprocedure);
 list_marker constant text:='SELECT d.id,d.name,d.version,d.created_at,d.updated_at,d.content';
 delete_marker constant text:=' IF p_action=''delete'' THEN';
 rename_marker constant text:=' IF p_action=''rename'' THEN';
 limit_marker constant text:='WHERE d.owner_id=actor)>=50';
 select_marker constant text:=' END IF;'||chr(10)||' SELECT * INTO draft';
 marker text;
BEGIN
 FOREACH marker IN ARRAY ARRAY[list_marker,delete_marker,rename_marker,limit_marker,select_marker] LOOP
  IF (length(definition)-length(replace(definition,marker,'')))/length(marker)<>1 THEN
   RAISE EXCEPTION 'SALES_FIX_01_DRAFT_API_BASELINE_MISMATCH';
  END IF;
 END LOOP;
 definition:=replace(definition,list_marker,'SELECT d.id,d.name,d.version,d.created_at,d.updated_at,d.issued_request_id,d.content');
 definition:=replace(definition,select_marker,$patch$
  IF p_account IS NULL THEN
   PERFORM FROM oomniah_issuance.working_drafts d WHERE d.id=id_in AND d.owner_id=actor AND d.account_id IS NULL FOR UPDATE;
  END IF;
 END IF;
 SELECT * INTO draft$patch$);
 definition:=replace(definition,delete_marker,$patch$
 IF p_action='delete' AND p_account IS NULL THEN RAISE EXCEPTION 'DRAFT_SALES_RETAINED' USING ERRCODE='22023'; END IF;
 IF p_action='delete' THEN$patch$);
 definition:=replace(definition,rename_marker,$patch$
 IF p_action='save' AND draft.issued_request_id IS NOT NULL THEN RAISE EXCEPTION 'DRAFT_ALREADY_ISSUED' USING ERRCODE='22023'; END IF;
 IF p_action='rename' THEN$patch$);
 definition:=replace(definition,limit_marker,'WHERE d.owner_id=actor AND (p_account IS NOT NULL OR (d.account_id IS NULL AND d.issued_request_id IS NULL)))>=50');
 EXECUTE definition;
END $draft_api$;
NOTIFY pgrst,'reload schema';
COMMIT;
