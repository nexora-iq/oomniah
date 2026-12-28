BEGIN;
SET LOCAL lock_timeout='3s';

DO $guard$
BEGIN
 IF current_setting('oomniah.post_launch_07_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'POST_LAUNCH_07_APPROVAL_REQUIRED';
 END IF;
 IF NOT EXISTS (
  SELECT FROM pg_proc p
  WHERE p.oid='public.oomniah_order_source_report_v1(bigint,date,date)'::regprocedure
    AND p.prosecdef
    AND pg_get_functiondef(p.oid) LIKE '%oomniah_access.require_session%'
    AND pg_get_functiondef(p.oid) LIKE '%oomniah_authority_require_v2%'
 ) THEN
  RAISE EXCEPTION 'POST_LAUNCH_07_SOURCE_REPORT_CONTRACT';
 END IF;
END
$guard$;

-- The existing authenticated session and revision checks take FOR SHARE locks.
-- PostgREST runs a STABLE RPC in a read-only transaction, which cannot take them.
ALTER FUNCTION public.oomniah_order_source_report_v1(bigint,date,date) VOLATILE;

COMMIT;
