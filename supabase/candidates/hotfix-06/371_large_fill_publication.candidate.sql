BEGIN;
SET LOCAL lock_timeout='5s';

DO $release$
BEGIN
 IF current_setting('oomniah.hotfix_06_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'HOTFIX_06_APPROVAL_REQUIRED';
 END IF;
END $release$;

-- A large fill copies the validated media in the same transaction as the sale.
-- Limit the longer REST statement budget to this service-only entry point.
CREATE FUNCTION public.oomniah_fill_publish_large_v1(p_id uuid,p_hash text,p_input jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path=''
SET statement_timeout='60s'
SET lock_timeout='3s'
AS $publish$
DECLARE r oomniah_issuance.fill_requests;
BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role'
  OR coalesce(p_hash,'')!~'^[a-f0-9]{64}$'
  OR p_input->'_auto_delivery' IS DISTINCT FROM 'true'::jsonb
  OR oomniah_crm.original_fill_hash(p_id,p_hash) IS NULL THEN
  RETURN '{"state":"missing"}';
 END IF;

 SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id;
 IF r.consumed_at IS NOT NULL THEN
  RETURN public.oomniah_fill_customer_v1(p_id,p_hash,'delivery','{}',NULL);
 END IF;

 IF NOT pg_try_advisory_xact_lock(7614306,hashtext(p_id::text)) THEN
  RETURN '{"state":"processing"}';
 END IF;
 BEGIN
  RETURN public.oomniah_fill_customer_v1(p_id,p_hash,'publish',p_input,NULL);
 EXCEPTION WHEN lock_not_available THEN
  RETURN '{"state":"publication_busy"}';
 END;
END $publish$;

REVOKE ALL ON FUNCTION public.oomniah_fill_publish_large_v1(uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_fill_publish_large_v1(uuid,text,jsonb) TO service_role;

-- During publication, status must not queue behind the same accounting row
-- lock. A valid fill capability may see progress and no draft or receipt data.
DO $status$
DECLARE definition text:=pg_get_functiondef('public.oomniah_fill_customer_v1(uuid,text,text,jsonb,text)'::regprocedure);
 marker constant text:=' IF p_action=''publish'' AND p_input->''_auto_delivery''=''true''::jsonb THEN';
BEGIN
 IF (length(definition)-length(replace(definition,marker,'')))/length(marker)<>1 THEN
  RAISE EXCEPTION 'HOTFIX_06_BASELINE_MISMATCH';
 END IF;
 EXECUTE replace(definition,marker,$guard$
 IF p_action IN('status','delivery') AND EXISTS(
  SELECT FROM pg_catalog.pg_locks WHERE locktype='advisory'
   AND database=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database())
   AND classid=7614306::oid AND objid=(hashtext(p_id::text)::bigint & 4294967295)::oid AND objsubid=2
   AND granted AND pid<>pg_backend_pid()
 ) AND oomniah_crm.original_fill_hash(p_id,p_hash) IS NOT NULL THEN
  SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id;
  IF r.consumed_at IS NULL AND r.cancelled_at IS NULL AND r.fill_token_issued
   AND NOT oomniah_website.maintenance_blocked('operations')
   AND NOT oomniah_website.maintenance_blocked('gifts')
   AND NOT EXISTS(SELECT FROM oomniah_crm.fill_controls c WHERE c.fill_id=p_id AND c.disabled)
  THEN RETURN '{"state":"processing"}';END IF;
 END IF;
$guard$||marker);
END $status$;

NOTIFY pgrst,'reload schema';
COMMIT;
