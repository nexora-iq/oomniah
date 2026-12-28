BEGIN;
DO $approval$
BEGIN
 IF current_setting('oomniah.hotfix_03_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'HOTFIX_03_APPROVAL_REQUIRED';
 END IF;
END $approval$;
SET LOCAL lock_timeout='5s';

CREATE TABLE oomniah_issuance.fill_auto_grants (
 fill_id uuid PRIMARY KEY REFERENCES oomniah_issuance.fill_requests(id),
 authorized_by uuid NOT NULL,
 authorized_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 mode text NOT NULL CHECK (mode IN ('platform_collects','agent_collects')),
 method text NOT NULL,
 amount_iqd bigint NOT NULL CHECK (amount_iqd>0),
 payment_id uuid UNIQUE REFERENCES oomniah_accounting.payment_records(id),
 CHECK ((mode='platform_collects')=(payment_id IS NOT NULL))
);
ALTER TABLE oomniah_issuance.fill_auto_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON oomniah_issuance.fill_auto_grants FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION oomniah_issuance.confirmed_fill_payment(r oomniah_issuance.fill_requests)
RETURNS uuid LANGUAGE sql STABLE SET search_path='' AS $sql$
 SELECT p.id
 FROM oomniah_issuance.fill_funds f
 JOIN oomniah_accounting.payment_records p ON p.id=f.payment_id
 WHERE f.fill_id=r.id AND f.mode='platform_collects' AND f.order_id IS NULL
 AND p.account_id=r.account_id AND p.target_id=r.id AND p.kind='customer_payment' AND p.outcome='confirmed'
 AND p.amount_iqd=f.amount_iqd AND p.amount_iqd=(r.quote->>'total_iqd')::bigint
$sql$;

CREATE FUNCTION oomniah_issuance.fill_auto_ready(r oomniah_issuance.fill_requests,a oomniah_accounting.accounts)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $sql$
 SELECT r.consumed_at IS NULL AND r.commercial_snapshot IS NOT NULL AND r.fill_token_issued
 AND oomniah_issuance.fill_ready(r) IS TRUE AND oomniah_issuance.fill_current_authority(r,a)
 AND oomniah_issuance.can_issue(a.id)
 AND NOT EXISTS(SELECT FROM oomniah_crm.fill_controls WHERE fill_id=r.id AND disabled)
 AND EXISTS(SELECT FROM oomniah_issuance.fill_auto_grants g WHERE g.fill_id=r.id
   AND g.amount_iqd=(r.quote->>'total_iqd')::bigint AND g.mode=a.collection_mode AND g.mode=r.quote->>'collection_mode'
   AND CASE g.mode WHEN 'platform_collects' THEN g.payment_id=oomniah_issuance.confirmed_fill_payment(r)
       WHEN 'agent_collects' THEN g.method=r.approval->>'payment_method' ELSE false END)
$sql$;

ALTER FUNCTION public.oomniah_fill_manage_v1(uuid,bigint,text,uuid,text,jsonb) RENAME TO oomniah_fill_manage_before_auto;
REVOKE ALL ON FUNCTION public.oomniah_fill_manage_before_auto(uuid,bigint,text,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.oomniah_fill_manage_v1(
 p_account uuid,p_revision bigint,p_action text,p_id uuid DEFAULT NULL,p_hash text DEFAULT NULL,p_input jsonb DEFAULT '{}'
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $manager$
DECLARE
 a oomniah_accounting.accounts;
 r oomniah_issuance.fill_requests;
 result jsonb;
 approval jsonb:=CASE WHEN p_action='approve' THEN p_input->'auto_authorize' ELSE p_input END;
 paid uuid;
 method text;
 amount bigint;
 finance_allowed boolean;
BEGIN
 IF p_action='list' THEN
  result:=public.oomniah_fill_manage_before_auto(p_account,p_revision,p_action,p_id,p_hash,p_input);
  SELECT * INTO STRICT a FROM oomniah_accounting.accounts WHERE id=p_account;
  RETURN result||jsonb_build_object('can_authorize_new',CASE a.collection_mode
    WHEN 'agent_collects' THEN a.user_id=auth.uid()
    WHEN 'platform_collects' THEN oomniah_accounting.can_permission('finance.fill.receive',a.id)
     AND oomniah_accounting.can_permission('finance.cash.manage',a.id) ELSE false END);
 END IF;
 IF p_action NOT IN ('authorize_auto','review','issue') AND (p_action IS DISTINCT FROM 'approve' OR approval IS NULL) THEN
  RETURN public.oomniah_fill_manage_before_auto(p_account,p_revision,p_action,p_id,p_hash,p_input);
 END IF;
 PERFORM oomniah_access.require_session('shared');
 IF p_action='review' THEN
  result:=public.oomniah_fill_manage_before_auto(p_account,p_revision,p_action,p_id,p_hash,p_input);
  SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id AND account_id=p_account;
  SELECT * INTO STRICT a FROM oomniah_accounting.accounts WHERE id=p_account;
  paid:=oomniah_issuance.confirmed_fill_payment(r);
  finance_allowed:=oomniah_accounting.can_permission('finance.fill.receive',a.id);
  RETURN result||jsonb_build_object('auto_delivery',EXISTS(SELECT FROM oomniah_issuance.fill_auto_grants WHERE fill_id=r.id),
   'payment_confirmed',paid IS NOT NULL,'payment_method',coalesce((SELECT f.method FROM oomniah_issuance.fill_funds f WHERE f.fill_id=r.id),r.approval->>'payment_method'),
   'uploaded_photos',(SELECT count(*) FROM oomniah_issuance.fill_drafts WHERE fill_id=r.id AND kind='photo'),
   'can_authorize',r.consumed_at IS NULL AND r.cancelled_at IS NULL AND r.fill_token_issued AND r.commercial_snapshot IS NOT NULL
    AND a.collection_mode=r.quote->>'collection_mode'
    AND (a.collection_mode='agent_collects' AND a.user_id=auth.uid() OR a.collection_mode='platform_collects' AND finance_allowed
     AND (paid IS NOT NULL OR oomniah_accounting.can_permission('finance.cash.manage',a.id))));
 END IF;

 PERFORM pg_advisory_xact_lock_shared(27807001);
 IF p_action='approve' THEN
  result:=public.oomniah_fill_manage_before_auto(p_account,p_revision,p_action,p_id,p_hash,p_input-'auto_authorize');
 END IF;
 SELECT * INTO STRICT a FROM oomniah_accounting.accounts WHERE id=p_account;
 SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id AND account_id=p_account;
 PERFORM oomniah_issuance.fill_manager(a,p_revision);
 IF a.user_id<>auth.uid() THEN
  IF EXISTS(SELECT FROM oomniah_authority.subjects WHERE user_id=auth.uid() AND kind='agent') THEN
   RAISE EXCEPTION 'FILL_FORBIDDEN' USING ERRCODE='42501';
  END IF;
  PERFORM public.oomniah_authority_require_v2('links.issue',p_revision,a.branch_id,a.user_id);
 END IF;
 PERFORM 1 FROM oomniah_authority.subjects WHERE user_id IN(r.actor_id,a.user_id) ORDER BY user_id FOR SHARE;
 SELECT * INTO STRICT a FROM oomniah_accounting.accounts WHERE id=p_account FOR UPDATE;
 SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id AND account_id=p_account FOR UPDATE;
 IF p_action='issue' THEN
  IF r.consumed_at IS NULL AND EXISTS(SELECT FROM oomniah_issuance.fill_auto_grants WHERE fill_id=r.id) THEN
   RAISE EXCEPTION 'FILL_AUTO_ALREADY_ENABLED';
  END IF;
  RETURN public.oomniah_fill_manage_before_auto(p_account,p_revision,p_action,p_id,p_hash,p_input);
 END IF;

 IF approval->'confirmed' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(approval) IS DISTINCT FROM 'object'
  OR EXISTS(SELECT FROM jsonb_object_keys(approval) k WHERE k NOT IN ('confirmed','treasury_box_id','reference')) THEN
  RAISE EXCEPTION 'FILL_AUTO_CONFIRMATION_REQUIRED';
 END IF;
 IF a.collection_mode='platform_collects' THEN
  PERFORM oomniah_accounting.permission('finance.fill.receive',a.id,p_revision);
 ELSIF a.collection_mode<>'agent_collects' OR a.user_id<>auth.uid() THEN
  RAISE EXCEPTION 'FILL_FORBIDDEN' USING ERRCODE='42501';
 END IF;
 IF EXISTS(SELECT FROM oomniah_issuance.fill_auto_grants WHERE fill_id=r.id) THEN
  RETURN coalesce(result,jsonb_build_object('id',r.id,'state',oomniah_issuance.fill_state(r)))||'{"auto_delivery":true}';
 END IF;
 amount:=(r.quote->>'total_iqd')::bigint;
 method:=r.approval->>'payment_method';
 IF r.consumed_at IS NOT NULL OR r.cancelled_at IS NOT NULL OR NOT r.fill_token_issued OR r.commercial_snapshot IS NULL
  OR a.collection_mode IS DISTINCT FROM r.quote->>'collection_mode' OR amount IS NULL OR amount<1 OR method IS NULL
  OR NOT oomniah_issuance.can_issue(a.id) OR NOT oomniah_issuance.fill_current_authority(r,a)
  OR oomniah_website.maintenance_blocked('operations')
  OR EXISTS(SELECT FROM oomniah_crm.fill_controls WHERE fill_id=r.id AND disabled) THEN
  RAISE EXCEPTION 'FILL_NOT_READY_TO_ISSUE';
 END IF;
 IF a.collection_mode='platform_collects' THEN
  paid:=oomniah_issuance.confirmed_fill_payment(r);
  IF paid IS NULL THEN
   IF EXISTS(SELECT FROM oomniah_issuance.fill_funds WHERE fill_id=r.id) THEN RAISE EXCEPTION 'FILL_PREPAYMENT_REQUIRED';END IF;
   PERFORM public.oomniah_fill_finance_command_v1(a.id,r.id,'receive',p_revision,gen_random_uuid(),
    jsonb_build_object('amount_iqd',amount::text,'method',method,'reference',approval->>'reference',
     'note','تأكيد القبض لتخويل تسليم الهدية تلقائياً','treasury_box_id',approval->>'treasury_box_id'));
   paid:=oomniah_issuance.confirmed_fill_payment(r);
   IF paid IS NULL THEN RAISE EXCEPTION 'FILL_PREPAYMENT_REQUIRED';END IF;
  END IF;
  SELECT f.method INTO STRICT method FROM oomniah_issuance.fill_funds f WHERE f.fill_id=r.id;
 END IF;
 IF oomniah_issuance.fill_ready(r) IS DISTINCT FROM true THEN RAISE EXCEPTION 'FILL_NOT_READY_TO_ISSUE';END IF;
 INSERT INTO oomniah_issuance.fill_auto_grants(fill_id,authorized_by,mode,method,amount_iqd,payment_id)
 VALUES(r.id,auth.uid(),a.collection_mode,method,amount,paid);
 RETURN coalesce(result,jsonb_build_object('id',r.id,'state','ready'))||'{"auto_delivery":true}';
END
$manager$;
REVOKE ALL ON FUNCTION public.oomniah_fill_manage_v1(uuid,bigint,text,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_fill_manage_v1(uuid,bigint,text,uuid,text,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.oomniah_fill_music_v1(p_id uuid,p_hash text,p_action text,p_track uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $music$
DECLARE r oomniah_issuance.fill_requests;
 account_row oomniah_accounting.accounts;
 result jsonb;
 saved_track uuid;
BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' OR coalesce(p_hash,'')!~'^[a-f0-9]{64}$'
  OR oomniah_crm.original_fill_hash(p_id,p_hash) IS NULL THEN RETURN NULL;END IF;
 SELECT * INTO r FROM oomniah_issuance.fill_requests WHERE id=p_id;
 SELECT * INTO account_row FROM oomniah_accounting.accounts WHERE id=r.account_id;
 IF r.consumed_at IS NOT NULL OR r.cancelled_at IS NOT NULL
  OR oomniah_issuance.fill_state(r)<>'ready' OR NOT oomniah_issuance.fill_ready(r)
  OR NOT oomniah_issuance.fill_current_authority(r,account_row)
  OR oomniah_website.maintenance_blocked('gifts')
  OR EXISTS(SELECT FROM oomniah_crm.fill_controls WHERE fill_id=p_id AND disabled) THEN RETURN NULL;END IF;
 -- Completed customers can preview only their saved selection before approval.
 IF r.customer_submitted_at IS NOT NULL THEN
  IF p_action IS DISTINCT FROM 'play' OR oomniah_issuance.fill_auto_ready(r,account_row) IS DISTINCT FROM true THEN RETURN NULL;END IF;
  IF r.customer_draft?'music_track_id' THEN
   saved_track:=oomniah_audit.uuid_or_null(r.customer_draft->>'music_track_id');
  ELSE
   SELECT track_id INTO saved_track FROM oomniah_music.fills WHERE fill_id=p_id;
  END IF;
  SELECT jsonb_build_object('backend',backend,'digest',digest,'duration_ms',duration_ms) INTO result
  FROM oomniah_music.tracks WHERE id=saved_track AND id=p_track AND NOT archived;
  RETURN result;
 END IF;
 WITH available AS (
  SELECT m.track_id id,m.starts_at FROM oomniah_music.fills m WHERE m.fill_id=p_id
  UNION ALL
  SELECT oomniah_audit.uuid_or_null(public.oomniah_theme_preview_content_v1(t.slug)->>'track'),0
  FROM public.themes t WHERE oomniah_theme_assets.preview_slug(t.slug)
 ), tracks AS (
  SELECT DISTINCT ON(t.id) t.id,t.name,t.artist,t.duration_ms,t.backend,t.digest,eligible.starts_at
  FROM available eligible JOIN oomniah_music.tracks t ON t.id=eligible.id
  WHERE NOT t.archived
  ORDER BY t.id,eligible.starts_at DESC
 )
 SELECT CASE WHEN p_action='choices' THEN (
  SELECT jsonb_build_object('tracks',coalesce(jsonb_agg(jsonb_build_object(
   'id',id,'name',name,'artist',artist,'duration_ms',duration_ms,'start',starts_at
  ) ORDER BY name,id),'[]')) FROM tracks
 ) WHEN p_action='play' THEN (
  SELECT jsonb_build_object('backend',backend,'digest',digest,'duration_ms',duration_ms) FROM tracks WHERE id=p_track
 ) END INTO result;
 RETURN result;
END
$music$;
REVOKE ALL ON FUNCTION public.oomniah_fill_music_v1(uuid,text,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_fill_music_v1(uuid,text,text,uuid) TO service_role;

-- Keep the existing status, validation, version check, and submit/issue contracts.

ALTER FUNCTION public.oomniah_fill_customer_v1(uuid,text,text,jsonb,text) RENAME TO oomniah_fill_customer_before_auto;
REVOKE ALL ON FUNCTION public.oomniah_fill_customer_before_auto(uuid,text,text,jsonb,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.oomniah_fill_customer_v1(
 p_id uuid,p_hash text,p_action text,p_input jsonb DEFAULT '{}',p_base64 text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $customer$
DECLARE
 a oomniah_accounting.accounts;
 r oomniah_issuance.fill_requests;
 result jsonb;
 fields jsonb;
 selected_track uuid;
 order_id uuid;
BEGIN
 IF p_action NOT IN ('publish','status','delivery') OR auth.jwt()->>'role' IS DISTINCT FROM 'service_role'
  OR coalesce(p_hash,'')!~'^[a-f0-9]{64}$' THEN
  RETURN public.oomniah_fill_customer_before_auto(p_id,p_hash,p_action,p_input,p_base64);
 END IF;
 IF p_action='publish' AND p_input->'_auto_delivery'='true'::jsonb THEN
  PERFORM pg_advisory_xact_lock_shared(27807001);
  IF oomniah_crm.original_fill_hash(p_id,p_hash) IS NULL THEN RETURN '{"state":"missing"}';END IF;
  SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id;
  SELECT * INTO STRICT a FROM oomniah_accounting.accounts WHERE id=r.account_id;
  PERFORM 1 FROM oomniah_authority.subjects WHERE user_id IN(r.actor_id,a.user_id) ORDER BY user_id FOR SHARE;
  SELECT * INTO STRICT a FROM oomniah_accounting.accounts WHERE id=r.account_id FOR UPDATE;
  SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id FOR UPDATE;
  IF oomniah_crm.original_fill_hash(p_id,p_hash) IS NULL THEN RETURN '{"state":"missing"}';END IF;
  IF r.consumed_at IS NULL THEN
   IF oomniah_website.maintenance_blocked('gifts') OR oomniah_website.maintenance_blocked('operations') THEN
    RETURN '{"state":"maintenance"}';
   END IF;
   IF oomniah_issuance.fill_auto_ready(r,a) IS DISTINCT FROM true THEN RETURN '{"state":"payment_required"}';END IF;
   -- A subtransaction rolls back staging if issuance rejects the result.
   BEGIN
    IF r.customer_submitted_at IS NULL THEN
     result:=public.oomniah_fill_customer_before_auto(p_id,p_hash,'publish',
      (p_input-'_auto_delivery')||'{"_submit_for_review":true}',NULL);
     IF result->>'state'<>'saved' OR result->'submitted' IS DISTINCT FROM 'true'::jsonb THEN
      RAISE SQLSTATE 'P3641';
     END IF;
     SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id;
    END IF;
    fields:=r.customer_draft-'music_track_id';
    IF r.customer_draft?'music_track_id' THEN
     selected_track:=oomniah_audit.uuid_or_null(r.customer_draft->>'music_track_id');
    ELSE
     SELECT track_id,jsonb_set(fields,'{song_start_seconds}',to_jsonb(starts_at))
     INTO selected_track,fields FROM oomniah_music.fills WHERE fill_id=r.id AND track_id IS NOT NULL;
     IF NOT FOUND THEN fields:=r.customer_draft;END IF;
    END IF;
    IF selected_track IS NOT NULL THEN
     PERFORM 1 FROM oomniah_music.tracks WHERE id=selected_track AND NOT archived
      AND coalesce((fields->>'song_start_seconds')::integer,0)::bigint*1000<duration_ms FOR SHARE;
     IF NOT FOUND THEN result:='{"state":"music_unavailable"}';RAISE SQLSTATE 'P3641';END IF;
     INSERT INTO oomniah_music.issue_context VALUES(txid_current(),selected_track);
    END IF;
    result:=oomniah_issuance.fill_publish(r,a,fields);
    DELETE FROM oomniah_music.issue_context WHERE tx=txid_current();
    IF result->>'state'<>'issued' THEN RAISE SQLSTATE 'P3641';END IF;
    SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id;
    INSERT INTO oomniah_crm.fill_result_readers(fill_id,token_hash,gift_id)
     SELECT r.id,r.token_hash,r.gift_id
     UNION SELECT r.id,d.token_hash,r.gift_id FROM oomniah_crm.fill_delivery d WHERE d.fill_id=r.id
     ON CONFLICT DO NOTHING;
    SELECT order_number.order_id INTO STRICT order_id FROM oomniah_issuance.pos_sales order_number WHERE gift_id=r.gift_id;
    PERFORM oomniah_agent_ops.emit(a.id,'fill-delivered:'||r.id,'تم تسليم الهدية',
     'اعتمد الزبون هديته، وتم إصدار رابط الهدية وتسليمه.','important',order_id);
   EXCEPTION WHEN SQLSTATE 'P3641' THEN
    RETURN coalesce(result,'{"state":"retry"}'::jsonb);
   END;
  END IF;
  p_action:='delivery';
 ELSIF p_action='publish' AND jsonb_typeof(p_input)='object' THEN
  p_input:=(p_input-'_auto_delivery')||'{"_submit_for_review":true}';
 END IF;

 result:=public.oomniah_fill_customer_before_auto(p_id,p_hash,p_action,p_input,p_base64);
 IF result->>'state'='issued' THEN
  SELECT jsonb_build_object('plan_label',f.quote->>'plan_label','duration_type',f.quote->>'duration_type',
   'expires_at',l.expires_at,'unlimited',l.unlimited,'qr_design',q.design)
  INTO STRICT fields FROM oomniah_issuance.fill_requests f
  LEFT JOIN oomniah_issuance.lifecycle l ON l.gift_id=f.gift_id
  LEFT JOIN oomniah_issuance.qr_designs q ON q.gift_id=f.gift_id WHERE f.id=p_id;
  result:=result||fields;
 ELSIF p_action='status' AND (result->>'state'='ready' OR result->'submitted'='true'::jsonb) THEN
  SELECT * INTO STRICT r FROM oomniah_issuance.fill_requests WHERE id=p_id;
  SELECT * INTO STRICT a FROM oomniah_accounting.accounts WHERE id=r.account_id;
  IF oomniah_issuance.fill_auto_ready(r,a) THEN
   IF r.customer_submitted_at IS NOT NULL THEN
    SELECT jsonb_build_object('state','ready','saved_complete',true,
     'quote',r.quote-ARRAY['items','pricing_revision','agent_bps','collection_mode','qr_design'],
     'fields',(r.customer_draft-'song_id')||CASE WHEN NOT(r.customer_draft?'music_track_id') THEN coalesce(
      (SELECT jsonb_build_object('music_track_id',m.track_id,'song_start_seconds',m.starts_at)
       FROM oomniah_music.fills m WHERE m.fill_id=r.id AND m.track_id IS NOT NULL),'{}') ELSE '{}' END,
     'version',r.draft_revision,
     'drafts',coalesce(jsonb_agg(jsonb_build_object('id',d.id,'kind',d.kind) ORDER BY d.id),'[]'))
    INTO result FROM oomniah_issuance.fill_drafts d WHERE d.fill_id=r.id
     AND (r.customer_draft->'photo_ids'?d.id::text OR r.customer_draft->>'song_id'=d.id::text);
   END IF;
   result:=result||'{"auto_delivery":true}';
  END IF;
 END IF;
 RETURN result;
END
$customer$;
REVOKE ALL ON FUNCTION public.oomniah_fill_customer_v1(uuid,text,text,jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_fill_customer_v1(uuid,text,text,jsonb,text) TO service_role;
REVOKE ALL ON FUNCTION oomniah_issuance.confirmed_fill_payment(oomniah_issuance.fill_requests),
 oomniah_issuance.fill_auto_ready(oomniah_issuance.fill_requests,oomniah_accounting.accounts) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
