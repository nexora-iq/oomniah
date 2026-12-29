BEGIN;
SET LOCAL lock_timeout='5s';

DO $release$
BEGIN
 IF current_setting('oomniah.post_launch_08_approval',true) IS DISTINCT FROM 'approved' THEN
  RAISE EXCEPTION 'POST_LAUNCH_08_MIGRATION_APPROVAL_REQUIRED';
 END IF;
END $release$;

-- Report dimensions decorate the existing signed financial facts. Ledger and allocation code keep their original inputs.
CREATE VIEW oomniah_release.report_sales AS
WITH facts AS (
 SELECT f.*, CASE f.kind
  WHEN 'correction' THEN (SELECT r.order_id FROM oomniah_accounting.reversals r WHERE r.id=f.id)
  WHEN 'historical_correction' THEN (SELECT r.order_id FROM oomniah_issuance.refunds r WHERE r.id=f.id)
  ELSE f.id END AS order_id
 FROM oomniah_release.recognized_sales f
), report AS (
 SELECT f.*,sum(f.sales_iqd) OVER(PARTITION BY f.order_id) AS retained_iqd
 FROM facts f
)
SELECT f.id,f.at,f.account_id,f.branch_id,f.actor_id,
 CASE WHEN o.source IN('instagram','tiktok','whatsapp','other') THEN o.source ELSE 'unclassified' END AS source,
 f.payment_method,f.discount_iqd,f.sales_iqd,f.agent_iqd,f.platform_iqd,f.kind,
 coalesce(f.theme_id,g.theme_id) AS theme_id,coalesce(f.package,g.duration_type) AS package,
 f.order_id,coalesce(replacement.other_gift,c.gift_id) AS gift_id,c.customer_id,c.owner_id,
 coalesce(c.official,false) AS official,
 (f.kind='issue' AND f.sales_iqd>0 AND f.retained_iqd>0 AND o.status='confirmed') AS is_sale,
 o.mode
FROM report f
JOIN oomniah_accounting.orders o ON o.id=f.order_id
LEFT JOIN LATERAL (
 SELECT r.gift_id,r.customer_id,r.owner_id,r.official
 FROM oomniah_crm.orders r WHERE r.id=f.order_id AND r.record_kind='order'
 ORDER BY (r.customer_id IS NULL),(r.gift_id IS NULL),r.customer_id,r.gift_id LIMIT 1
) c ON true
LEFT JOIN LATERAL (
 SELECT r.other_gift FROM oomniah_treasury.sale_corrections r WHERE r.order_id=f.order_id AND r.kind='replacement'
  AND r.other_gift IS NOT NULL ORDER BY r.created_at DESC,r.other_gift LIMIT 1
) replacement ON true
LEFT JOIN public.gift_links g ON g.id=coalesce(replacement.other_gift,c.gift_id);

REVOKE ALL ON oomniah_release.report_sales FROM PUBLIC,anon,authenticated,service_role;

CREATE VIEW oomniah_release.report_link_states AS
SELECT g.id,g.kind,CASE WHEN coalesce(c.disabled,false) THEN 'disabled' ELSE g.state END AS state
FROM oomniah_crm.gifts g
LEFT JOIN oomniah_crm.link_controls c ON c.gift_id=g.id;
REVOKE ALL ON oomniah_release.report_link_states FROM PUBLIC,anon,authenticated,service_role;


CREATE FUNCTION oomniah_release.report_receipts(first_at timestamptz,last_at timestamptz)
RETURNS numeric LANGUAGE sql STABLE SET search_path='' AS $receipts$
 SELECT coalesce((
  SELECT sum(p.amount_iqd) FROM oomniah_treasury.payment_facts p
  JOIN LATERAL(SELECT min(e.effective_at) AS at FROM oomniah_treasury.entries e
   WHERE e.payment_id=p.id AND e.kind='payment' AND e.delta_iqd>0) posted ON true
  WHERE p.kind IN ('customer_payment','settlement_in') AND p.outcome='confirmed'
   AND posted.at>=first_at AND posted.at<last_at
 ),0)+coalesce((
  SELECT sum(e.amount_iqd) FROM oomniah_release.external_income e
  WHERE e.received_on::timestamp AT TIME ZONE 'Asia/Baghdad'>=first_at AND e.received_on::timestamp AT TIME ZONE 'Asia/Baghdad'<last_at
 ),0)
$receipts$;
REVOKE ALL ON FUNCTION oomniah_release.report_receipts(timestamptz,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION oomniah_release.order_source_totals(first_at timestamptz,last_at timestamptz,official_only boolean)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $sources$
 WITH placed AS (
  SELECT DISTINCT ON (o.id) o.id,o.customer_id,o.status,
   CASE WHEN o.source='other' AND nullif(btrim(o.source_other),'') IS NOT NULL THEN 'other:'||lower(left(btrim(o.source_other),100))
    WHEN o.source IN('instagram','tiktok','whatsapp','other') THEN o.source ELSE 'unclassified' END AS source,
   CASE WHEN o.source='other' THEN nullif(left(btrim(o.source_other),100),'') END AS source_label
  FROM oomniah_crm.orders o
  WHERE o.created_at>=first_at AND o.created_at<last_at AND o.total_iqd>0 AND (NOT official_only OR o.official)
   AND NOT EXISTS(SELECT FROM oomniah_issuance.link_adjustments a WHERE a.order_id=o.id)
   AND NOT EXISTS(SELECT FROM oomniah_issuance.lifecycle l WHERE l.gift_id=o.gift_id AND l.capture)
   AND NOT EXISTS(SELECT FROM oomniah_accounting.collection_events e WHERE e.order_id=o.id AND e.kind='approved_free')
  ORDER BY o.id,(o.customer_id IS NULL),o.customer_id
 ), order_counts AS (
  SELECT source,min(source_label) AS source_label,count(*) AS orders,count(DISTINCT customer_id) AS customers,
   count(*) FILTER(WHERE status IN ('awaiting_payment','paid_pending','open')) AS pending,
   count(*) FILTER(WHERE status IN ('cancelled','reversed','rejected')) AS cancelled
  FROM placed GROUP BY source
 ), sale_counts AS (
  SELECT CASE WHEN f.source='other' AND nullif(btrim(o.source_other),'') IS NOT NULL THEN 'other:'||lower(left(btrim(o.source_other),100))
    ELSE f.source END AS source, min(CASE WHEN f.source='other' THEN nullif(left(btrim(o.source_other),100),'') END) AS source_label,
   count(*) FILTER(WHERE f.is_sale) AS sales,count(DISTINCT f.gift_id) FILTER(WHERE f.is_sale) AS links,
   sum(f.sales_iqd) AS net_iqd
  FROM oomniah_release.report_sales f JOIN oomniah_accounting.orders o ON o.id=f.order_id
  WHERE f.at>=first_at AND f.at<last_at AND (NOT official_only OR f.official) GROUP BY 1
 ), payment_dimensions AS (
  SELECT coalesce(o.source,f.approval->>'source') AS source,
   coalesce(o.source_other,f.approval->>'source_other') AS source_other,p.amount_iqd
  FROM oomniah_treasury.payment_facts p
  LEFT JOIN oomniah_issuance.fill_funds funding ON funding.payment_id=p.id
  LEFT JOIN oomniah_issuance.fill_requests f ON f.id=funding.fill_id
  LEFT JOIN oomniah_accounting.orders o ON o.id=coalesce(funding.order_id,p.target_id)
  WHERE p.kind='customer_payment' AND p.outcome='confirmed' AND p.verified_at>=first_at AND p.verified_at<last_at
   AND (o.id IS NOT NULL OR f.id IS NOT NULL)
   AND (NOT official_only OR EXISTS(SELECT FROM oomniah_accounting.platform_accounts a WHERE a.account_id=p.account_id))
   AND NOT EXISTS(SELECT FROM oomniah_issuance.pos_sales s JOIN oomniah_issuance.lifecycle l ON l.gift_id=s.gift_id
    WHERE s.order_id=o.id AND l.capture)
  UNION ALL
  SELECT o.source,o.source_other,c.amount_iqd FROM oomniah_accounting.collection_events c
  JOIN oomniah_accounting.orders o ON o.id=c.order_id
  WHERE NOT official_only AND c.kind='agent_attested' AND o.mode='agent_collects' AND c.created_at>=first_at AND c.created_at<last_at
   AND EXISTS(SELECT FROM oomniah_release.report_sales f WHERE f.order_id=o.id AND f.sales_iqd>0)
   AND NOT EXISTS(SELECT FROM oomniah_treasury.payment_facts p WHERE p.target_id=o.id AND p.kind='customer_payment' AND p.outcome='confirmed')
 ), payments AS (
  SELECT CASE WHEN d.source='other' AND nullif(btrim(d.source_other),'') IS NOT NULL THEN 'other:'||lower(left(btrim(d.source_other),100))
    WHEN d.source IN ('instagram','tiktok','whatsapp','other') THEN d.source ELSE 'unclassified' END AS source,
   min(CASE WHEN d.source='other' THEN nullif(left(btrim(d.source_other),100),'') END) AS source_label,sum(d.amount_iqd) AS received_iqd
  FROM payment_dimensions d GROUP BY 1
 ), names AS (
  SELECT source FROM (VALUES('instagram'),('tiktok'),('unclassified')) standard(source)
  UNION SELECT source FROM order_counts UNION SELECT source FROM sale_counts UNION SELECT source FROM payments
 ), totals AS (SELECT sum(net_iqd) AS net_iqd FROM sale_counts)
 SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
  'source',n.source,'source_label',coalesce(o.source_label,s.source_label,p.source_label),
  'orders',coalesce(o.orders,0),'confirmed',coalesce(s.sales,0),'sales',coalesce(s.sales,0),'customers',coalesce(o.customers,0),
  'pending',coalesce(o.pending,0),'cancelled',coalesce(o.cancelled,0),'links',coalesce(s.links,0),
  'net_iqd',coalesce(s.net_iqd,0)::text,'received_iqd',coalesce(p.received_iqd,0)::text,
  'share_pct',CASE WHEN t.net_iqd>0 THEN round(coalesce(s.net_iqd,0)*100/t.net_iqd,1) END
 )) ORDER BY CASE n.source WHEN 'instagram' THEN 1 WHEN 'tiktok' THEN 2 WHEN 'unclassified' THEN 4 ELSE 3 END,n.source),'[]')
 FROM names n CROSS JOIN totals t LEFT JOIN order_counts o USING(source) LEFT JOIN sale_counts s USING(source) LEFT JOIN payments p USING(source)
$sources$;
REVOKE ALL ON FUNCTION oomniah_release.order_source_totals(timestamptz,timestamptz,boolean) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.oomniah_order_source_report_v2(p_revision bigint,p_from date,p_to date,p_scope text DEFAULT 'platform')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $report$
BEGIN
 PERFORM oomniah_access.require_session('admin');
 IF NOT oomniah_authority.is_owner(auth.uid()) THEN RAISE EXCEPTION 'ADMIN_FINANCE_FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM public.oomniah_authority_require_v2('gifts.search',p_revision,NULL,NULL);
 IF p_from IS NULL OR p_to IS NULL OR NOT isfinite(p_from) OR NOT isfinite(p_to) OR p_from>=p_to
  OR p_scope IS NULL OR p_scope NOT IN ('platform','official') THEN
  RAISE EXCEPTION 'ORDER_SOURCE_REPORT_PERIOD' USING ERRCODE='22023';
 END IF;
 RETURN oomniah_release.order_source_totals(p_from::timestamp AT TIME ZONE 'Asia/Baghdad',p_to::timestamp AT TIME ZONE 'Asia/Baghdad',p_scope='official');
END $report$;
REVOKE ALL ON FUNCTION public.oomniah_order_source_report_v2(bigint,date,date,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_order_source_report_v2(bigint,date,date,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.oomniah_order_source_report_v1(p_revision bigint,p_from date,p_to date)
RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $legacy$
 SELECT public.oomniah_order_source_report_v2(p_revision,p_from,p_to,'platform')
$legacy$;


-- Replace read expressions only. Existing authorization and export contracts remain in their entry points.
DO $reports$
DECLARE
 founder text:=pg_get_functiondef('public.oomniah_founder_read_v1(bigint,text,date,date,jsonb,integer)'::regprocedure);
 reports text:=pg_get_functiondef('public.oomniah_admin_reports_v2(bigint,date,date,text,jsonb,integer)'::regprocedure);
 series_rows text:=pg_get_functiondef('public.oomniah_admin_reports_before_series(bigint,date,date,text,jsonb,integer)'::regprocedure);
 treasury text:=pg_get_functiondef('oomniah_access.oomniah_treasury_read_v1(bigint,text,date,date,uuid,uuid,text,uuid,text,text,integer)'::regprocedure);
 report_rows text:=pg_get_functiondef('public.oomniah_admin_reports_before_admin09(bigint,date,date,text,jsonb,integer)'::regprocedure);
 finance text:=pg_get_functiondef('oomniah_access.oomniah_admin_finance_read_v1(bigint,text,date,date,integer,text,uuid,text)'::regprocedure);
 people text:=pg_get_functiondef('public.oomniah_admin_people_read_before_318(bigint,text,uuid,jsonb)'::regprocedure);
 customer text:=pg_get_functiondef('oomniah_crm.customer_rows(jsonb)'::regprocedure);
 home text:=pg_get_functiondef('public.oomniah_agent_home_v1(bigint,uuid,date,date)'::regprocedure);
 old_receipts constant text:=$old$(SELECT coalesce(sum(delta_iqd),0)::text FROM oomniah_treasury.entries WHERE kind IN('payment','external_income') AND delta_iqd>0 AND effective_at>=first_day::timestamp AT TIME ZONE 'Asia/Baghdad' AND effective_at<last_day::timestamp AT TIME ZONE 'Asia/Baghdad')$old$;
 old_day constant text:=$old$OR p_to<>p_from+1$old$;
 old_facts constant text:='oomniah_release.recognized_sales';
 old_customer_report constant text:=$old$JOIN oomniah_crm.orders o ON o.customer_id=p.id AND o.created_at>=start_at AND o.created_at<end_at AND o.status='confirmed' AND o.record_kind='order'$old$;
 old_customer_value constant text:=$old$count(o.id) count,count(DISTINCT o.gift_id) gifts,coalesce(sum(o.total_iqd),0)::text sales_iqd FROM oomniah_crm.people$old$;
BEGIN
 IF strpos(founder,old_receipts)=0 OR strpos(reports,old_day)=0
  OR strpos(reports,'AND f.kind IN(''issue'',''renew'',''edit'')')=0 OR strpos(report_rows,old_customer_report)=0
  OR strpos(report_rows,old_customer_value)=0 OR strpos(people,'LEFT JOIN oomniah_issuance.products p ON p.duration_type=f.package')=0
  OR strpos(customer,'oomniah_crm.purchase_facts')=0 OR strpos(home,'oomniah_crm.purchase_facts')=0
  OR strpos(finance,'count(*) n,sum(f.sales_iqd)')=0
  OR strpos(series_rows,'SELECT o.id,o.customer_id,o.gift_id,o.total_iqd')=0
  OR strpos(treasury,'SELECT s.* FROM oomniah_treasury.sales_facts s JOIN accounts a ON a.id=s.account_id')=0 THEN
  RAISE EXCEPTION 'POST_LAUNCH_08_REPORT_CONTRACT';END IF;

 founder:=replace(founder,old_facts,'oomniah_release.report_sales');
 founder:=replace(founder,'oomniah_crm.gifts WHERE state=','oomniah_release.report_link_states WHERE state=');
 founder:=replace(founder,old_receipts,$new$oomniah_release.report_receipts(first_day::timestamp AT TIME ZONE 'Asia/Baghdad',last_day::timestamp AT TIME ZONE 'Asia/Baghdad')::text$new$);
 founder:=replace(founder,'WHERE sales_iqd>0 AND at>=','WHERE is_sale AND at>=');
 founder:=replace(founder,'WHERE f.sales_iqd>0 AND(f.at','WHERE f.is_sale AND(f.at');
 founder:=replace(founder,'WHERE f.sales_iqd>0 AND f.at>=','WHERE f.is_sale AND f.at>=');
 founder:=replace(founder,$old$g.id gift_id FROM oomniah_release.report_sales$old$,$new$f.gift_id FROM oomniah_release.report_sales$new$);
 founder:=replace(founder,$old$ LEFT JOIN oomniah_crm.gifts g ON g.order_id=o.id$old$,'');
 founder:=replace(founder,$old$coalesce(t.name,'ثيم محفوظ') name,count(*) count,sum(f.sales_iqd)::text sales_iqd FROM oomniah_release.report_sales f LEFT JOIN public.themes t ON t.id::text=f.theme_id WHERE f.is_sale AND f.at>=$old$,
  $new$coalesce(t.name,'ثيم محفوظ') name,count(*) FILTER(WHERE f.is_sale) count,sum(f.sales_iqd)::text sales_iqd FROM oomniah_release.report_sales f LEFT JOIN public.themes t ON t.id::text=f.theme_id WHERE f.at>=$new$);
 founder:=replace(founder,$old$GROUP BY t.name ORDER BY count(*) DESC,sum(f.sales_iqd) DESC LIMIT 5$old$,
  $new$GROUP BY f.theme_id,t.name ORDER BY count(*) FILTER(WHERE f.is_sale) DESC,sum(f.sales_iqd) DESC,f.theme_id LIMIT 6$new$);
 founder:=replace(founder,$old$ 'subscriptions_due',($old$,$new$
 'disabled',(SELECT count(DISTINCT id) FROM oomniah_release.report_link_states WHERE state='disabled' AND kind<>'studio'),
 'gift_links',(SELECT count(DISTINCT id) FROM oomniah_release.report_link_states WHERE kind<>'studio'),
 'fill_links',(SELECT count(*) FROM oomniah_issuance.fill_requests),
 'subscriptions_due',($new$);
 founder:=replace(founder,$old$'net_cash_iqd',(SELECT$old$,$new$
 'refunds_iqd',(SELECT coalesce(-sum(f.sales_iqd),0)::text FROM oomniah_release.report_sales f
   WHERE f.kind='historical_correction' AND f.at>=first_day::timestamp AT TIME ZONE 'Asia/Baghdad' AND f.at<last_day::timestamp AT TIME ZONE 'Asia/Baghdad'),
 'duplicate_receipts_iqd',(SELECT coalesce(sum(p.amount_iqd),0)::text
   FROM oomniah_treasury.duplicate_receipt_corrections r JOIN oomniah_accounting.payment_records p ON p.id=r.payment_id
   WHERE p.verified_at>=first_day::timestamp AT TIME ZONE 'Asia/Baghdad' AND p.verified_at<last_day::timestamp AT TIME ZONE 'Asia/Baghdad'),
 'sales_corrections_iqd',(SELECT coalesce(sum(o.total_iqd),0)::text FROM oomniah_treasury.sale_corrections sc
   JOIN oomniah_accounting.orders o ON o.id=sc.order_id WHERE sc.reversal_id IS NOT NULL
    AND sc.created_at>=first_day::timestamp AT TIME ZONE 'Asia/Baghdad' AND sc.created_at<last_day::timestamp AT TIME ZONE 'Asia/Baghdad'),
 'net_cash_iqd',(SELECT$new$);
 EXECUTE founder;

 reports:=replace(reports,old_facts,'oomniah_release.report_sales');
 reports:=replace(reports,$old$channel<>'sales_day'$old$,$new$channel NOT IN('sales_day','sales_period')$new$);
 -- The daily export keeps its one-day contract. The sales dashboard can select a separate reporting period.
 reports:=replace(reports,old_day,$new$OR (channel='sales_day' AND p_to<>p_from+1) OR p_from>=p_to$new$);
 reports:=replace(reports,$old$count(*) FILTER(WHERE f.sales_iqd>0) confirmed$old$,$new$count(*) FILTER(WHERE f.is_sale) confirmed$new$);
 reports:=replace(reports,$old$AND f.kind IN('issue','renew','edit')$old$,'');
 reports:=replace(reports,$old$count(*) FILTER(WHERE f.kind='issue' AND f.sales_iqd>0)$old$,$new$count(*) FILTER(WHERE f.is_sale)$new$);
 reports:=replace(reports,$old$'sales_iqd',s.sales_iqd,'links'$old$,$new$'sales_iqd',s.sales_iqd,'received_iqd',(
   SELECT coalesce(sum(p.amount_iqd),0)::text FROM oomniah_treasury.payment_facts p JOIN oomniah_accounting.platform_accounts a ON a.account_id=p.account_id
   CROSS JOIN limits WHERE p.outcome='confirmed' AND p.kind IN ('customer_payment','fill_payment') AND p.verified_at>=start_at AND p.verified_at<end_at
  ),'links'$new$);
 EXECUTE reports;

 report_rows:=replace(report_rows,old_facts,'oomniah_release.report_sales');
 report_rows:=replace(report_rows,'count(f.id) count','count(*) FILTER(WHERE f.is_sale) count');
 report_rows:=replace(report_rows,$old$END package,count(*) count$old$,$new$END package,count(*) FILTER(WHERE f.is_sale) count$new$);
 report_rows:=replace(report_rows,$old$WHEN 'edit' THEN 'تعديل مدفوع' ELSE$old$,$new$WHEN 'edit' THEN 'تعديل مدفوع' WHEN 'correction' THEN 'تصحيح بيع' WHEN 'historical_correction' THEN 'استرداد منفذ' ELSE$new$);
 report_rows:=replace(report_rows,old_customer_report,$new$JOIN oomniah_release.report_sales o ON o.customer_id=p.id AND o.at>=start_at AND o.at<end_at$new$);
 report_rows:=replace(report_rows,old_customer_value,$new$count(*) FILTER(WHERE o.is_sale) count,count(DISTINCT o.gift_id) FILTER(WHERE o.is_sale) gifts,coalesce(sum(o.sales_iqd),0)::text sales_iqd FROM oomniah_crm.people$new$);
 report_rows:=replace(report_rows,$old$ORDER BY coalesce(sum(o.total_iqd),0) DESC,p.id$old$,$new$ORDER BY coalesce(sum(o.sales_iqd),0) DESC,p.id$new$);
 EXECUTE report_rows;

 series_rows:=replace(series_rows,old_facts,'oomniah_release.report_sales');
 series_rows:=replace(series_rows,'SELECT f.*,a.user_id AS agent_user,(p.account_id IS NOT NULL) AS official','SELECT f.*,a.user_id AS agent_user');
 series_rows:=replace(series_rows,'SELECT o.id,o.customer_id,o.gift_id,o.total_iqd','SELECT o.id,o.customer_id,o.gift_id,o.sales_iqd AS total_iqd,o.is_sale');
 series_rows:=replace(series_rows,'FROM oomniah_crm.orders o JOIN oomniah_crm.people p ON o.customer_id=p.id',
  'FROM oomniah_release.report_sales o JOIN oomniah_crm.people p ON o.customer_id=p.id');
 series_rows:=replace(series_rows,$old$WHERE o.created_at>=start_at AND o.created_at<end_at AND o.status='confirmed' AND o.record_kind='order'$old$,
  $new$WHERE o.at>=start_at AND o.at<end_at$new$);
 series_rows:=replace(series_rows,$old$count(o.id) count,count(DISTINCT o.gift_id) gifts$old$,$new$count(*) FILTER(WHERE o.is_sale) count,count(DISTINCT o.gift_id) FILTER(WHERE o.is_sale) gifts$new$);
 series_rows:=replace(series_rows,$old$'count',count(DISTINCT customer_id),'orders',count(*)$old$,
  $new$'count',count(DISTINCT customer_id) FILTER(WHERE is_sale),'orders',count(*) FILTER(WHERE is_sale)$new$);
 series_rows:=replace(series_rows,'count(*) count FROM facts','count(*) FILTER(WHERE is_sale) count FROM facts');
 series_rows:=replace(series_rows,'revenue_iqd,count(*) count','revenue_iqd,count(*) FILTER(WHERE is_sale) count');
 series_rows:=replace(series_rows,'count(*) count,sum(f.sales_iqd)','count(*) FILTER(WHERE f.is_sale) count,sum(f.sales_iqd)');
 series_rows:=replace(series_rows,'count(f.id) count','count(*) FILTER(WHERE f.is_sale) count');
 series_rows:=replace(series_rows,$old$jsonb_build_object('count',count(*),'sales_iqd'$old$,$new$jsonb_build_object('count',count(*) FILTER(WHERE is_sale),'sales_iqd'$new$);
 series_rows:=replace(series_rows,$old$LEFT JOIN oomniah_issuance.products p ON p.duration_type=f.package$old$,
  $new$LEFT JOIN LATERAL(SELECT p.label FROM oomniah_issuance.products p WHERE p.duration_type=f.package ORDER BY p.active DESC,p.capture,p.display_order,p.sku LIMIT 1)p ON true$new$);
 series_rows:=replace(series_rows,$old$WHEN 'edit' THEN 'تعديل مدفوع' ELSE$old$,$new$WHEN 'edit' THEN 'تعديل مدفوع' WHEN 'correction' THEN 'تصحيح بيع' WHEN 'historical_correction' THEN 'استرداد منفذ' ELSE$new$);
 EXECUTE series_rows;

 treasury:=replace(treasury,$old$profit:=oomniah_finance.profit(date_from,date_to,now_at);$old$,
  $new$profit:=oomniah_release.period_profit(date_from,date_to);$new$);
 treasury:=replace(treasury,$old$profit->>'recognized_iqd'$old$,$new$profit->>'revenue_iqd'$new$);
 treasury:=replace(treasury,$old$LEFT JOIN oomniah_treasury.entries m ON m.payment_id=p.id LEFT JOIN oomniah_treasury.boxes b ON b.id=m.box_id$old$,
  $new$LEFT JOIN LATERAL(SELECT e.id,e.box_id FROM oomniah_treasury.entries e WHERE e.payment_id=p.id ORDER BY e.recorded_at,e.id LIMIT 1)m ON true
   LEFT JOIN oomniah_treasury.boxes b ON b.id=m.box_id$new$);
 treasury:=replace(treasury,$old$SELECT s.* FROM oomniah_treasury.sales_facts s JOIN accounts a ON a.id=s.account_id
   WHERE s.created_at>=start_at AND s.created_at<end_at$old$,$new$
   SELECT s.at AS created_at,s.sales_iqd AS total_iqd,CASE WHEN EXISTS(SELECT FROM oomniah_issuance.link_adjustments x WHERE x.order_id=s.order_id)
    THEN 'service' ELSE 'gift' END AS kind
   FROM oomniah_release.report_sales s JOIN accounts a ON a.id=s.account_id WHERE s.at>=start_at AND s.at<end_at$new$);
 treasury:=replace(treasury,$old$SELECT e.created_at,e.agent_iqd FROM oomniah_accounting.agent_earnings e JOIN accounts a ON a.id=e.account_id
   WHERE e.created_at>=start_at AND e.created_at<end_at$old$,$new$
   SELECT e.at AS created_at,e.agent_iqd FROM oomniah_release.report_sales e JOIN accounts a ON a.id=e.account_id
   WHERE e.at>=start_at AND e.at<end_at$new$);
 treasury:=replace(treasury,$old$SELECT sum(s.total_iqd) billed FROM oomniah_treasury.sales_facts s WHERE s.account_id=a.id AND s.created_at>=start_at AND s.created_at<end_at$old$,
  $new$SELECT sum(s.sales_iqd) billed FROM oomniah_release.report_sales s WHERE s.account_id=a.id AND s.at>=start_at AND s.at<end_at$new$);
 EXECUTE treasury;

 finance:=replace(finance,old_facts,'oomniah_release.report_sales');
 finance:=replace(finance,$old$count(*) n,sum(f.sales_iqd)$old$,$new$count(*) FILTER(WHERE f.is_sale) n,sum(f.sales_iqd)$new$);
 finance:=replace(finance,$old$'gift_count',(SELECT count(*) FROM oomniah_issuance.pos_sales WHERE created_at>=start_at AND created_at<end_at)$old$,
  $new$'gift_count',(SELECT count(*) FROM oomniah_release.report_sales WHERE is_sale AND at>=start_at AND at<end_at)$new$);
 finance:=replace(finance,$old$'active_links',(SELECT count(*) FROM public.gift_links g LEFT JOIN oomniah_issuance.lifecycle l ON l.gift_id=g.id WHERE g.status='active' AND NOT coalesce(l.suspended,false) AND (l.activated_at IS NOT NULL AND (l.unlimited OR l.expires_at>statement_timestamp()) OR g.lifecycle_policy='legacy' AND g.expires_at>statement_timestamp()))$old$,
  $new$'active_links',(SELECT count(DISTINCT id) FROM oomniah_release.report_link_states WHERE state='active' AND kind<>'studio')$new$);
 EXECUTE finance;

 people:=replace(people,old_facts,'oomniah_release.report_sales');
 people:=replace(people,$old$SELECT count(*) n,sum(sales_iqd)$old$,$new$SELECT count(*) FILTER(WHERE is_sale) n,sum(sales_iqd)$new$);
 people:=replace(people,$old$ AND kind='issue' AND at>=first_at$old$,$new$ AND at>=first_at$new$);
 people:=replace(people,$old$'count',count(*),'sales_iqd'$old$,$new$'count',count(*) FILTER(WHERE is_sale),'sales_iqd'$new$);
 people:=replace(people,$old$name,count(*) n,sum(f.sales_iqd)$old$,$new$name,count(*) FILTER(WHERE f.is_sale) n,sum(f.sales_iqd)$new$);
 people:=replace(people,$old$LEFT JOIN oomniah_issuance.products p ON p.duration_type=f.package$old$,
  $new$LEFT JOIN LATERAL(SELECT p.label FROM oomniah_issuance.products p WHERE p.duration_type=f.package ORDER BY p.active DESC,p.capture,p.display_order,p.sku LIMIT 1)p ON true$new$);
 EXECUTE people;

 customer:=replace(customer,'oomniah_crm.purchase_facts','oomniah_release.report_sales');
 customer:=replace(customer,$old$visible AND kind IN('issue','renew','edit') AND sales_iqd>0$old$,$new$visible AND is_sale$new$);
 customer:=replace(customer,$old$visible AND kind='issue' AND sales_iqd>0$old$,$new$visible AND is_sale$new$);
 customer:=replace(customer,$old$visible AND sales_iqd>0$old$,$new$visible AND is_sale$new$);
 EXECUTE customer;

 home:=replace(home,$old$SELECT * FROM oomniah_crm.purchase_facts
   WHERE owner_id=account.user_id AND branch_id=account.branch_id AND NOT official AND at>=starts AND at<ends$old$,
  $new$SELECT f.*,t.name AS theme_name,f.package AS plan_label
   FROM oomniah_release.report_sales f LEFT JOIN public.themes t ON t.id::text=f.theme_id
   WHERE f.account_id=account.id AND NOT f.official AND f.at>=starts AND f.at<ends$new$);
 home:=replace(home,$old$count(DISTINCT order_id) FROM facts WHERE kind IN ('issue','renew','edit') AND sales_iqd>0$old$,
  $new$count(DISTINCT order_id) FROM facts WHERE is_sale$new$);
 home:=replace(home,$old$'profit_iqd',(SELECT$old$,$new$
  'received_iqd',CASE WHEN account.collection_mode='agent_collects' THEN
   (SELECT coalesce(sum(c.amount_iqd),0)::text FROM oomniah_accounting.collection_events c
    WHERE c.account_id=account.id AND c.kind='agent_attested' AND c.created_at>=starts AND c.created_at<ends
     AND EXISTS(SELECT FROM oomniah_release.report_sales f WHERE f.order_id=c.order_id AND f.sales_iqd>0))
   ELSE (SELECT coalesce(sum(p.amount_iqd),0)::text FROM oomniah_treasury.payment_facts p WHERE p.account_id=account.id
    AND p.kind='customer_payment' AND p.outcome='confirmed' AND p.verified_at>=starts AND p.verified_at<ends) END,
  'profit_iqd',(SELECT$new$);
 EXECUTE home;
END $reports$;

-- The sharing worker gets only the cover decision. Recipient material stays in the established private read.
CREATE FUNCTION public.oomniah_gift_share_v1(p_short_id text,p_route text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $share$
DECLARE payload jsonb; gift jsonb;
BEGIN
 IF coalesce(p_short_id,'')!~'^[A-Za-z0-9_-]{1,128}$' OR coalesce(p_route,'')!~'^[a-z0-9][a-z0-9_-]{0,99}$' THEN
  RETURN NULL;
 END IF;
 IF p_route='vip' THEN
  payload:=public.oomniah_read_vip_v1(p_short_id);
  IF payload->>'status'='active' THEN RETURN '{"available":true}'::jsonb; END IF;
  RETURN NULL;
 END IF;
 payload:=public.oomniah_read_gift_v2(p_short_id);
 gift:=payload->'gift';
 IF payload->>'outcome' IS DISTINCT FROM 'ok' OR gift IS NULL
  OR NOT (coalesce(gift->>'short_id'=p_short_id,false) OR coalesce(payload->>'link_alias'=p_short_id,false))
  OR NOT (p_route='g' OR coalesce(gift->>'theme_slug'=p_route,false) OR coalesce(gift->>'delivery_slug'=p_route,false)
   OR coalesce(gift->>'lifecycle_policy'='legacy',false)) THEN
  RETURN NULL;
 END IF;
 RETURN jsonb_build_object('available',true,'theme_slug',coalesce(gift->>'theme_slug',CASE WHEN p_route<>'g' THEN p_route END));
END $share$;
REVOKE ALL ON FUNCTION public.oomniah_gift_share_v1(text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.oomniah_gift_share_v1(text,text) TO anon,authenticated;


COMMIT;
