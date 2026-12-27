import DetailSheet from '../admin-experience/DetailSheet';
import DateField from '../admin-experience/DateField';
import AdminSelect from '../admin-experience/AdminSelect';
import {Link,useNavigate} from 'react-router-dom';
import {permissionNames} from '../authority/permissionLabels';
import {useAuthoritySession} from '../authority/client';
import {recordPath} from '../records/api';

import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Bot, Clock3, Download, FileText, RotateCcw, Search, ShieldCheck, UserRound, Wallet} from 'lucide-react';
import {Button} from '../admin-experience/ui';
import {supabase} from '../supabase';
import type {AuditValues} from './data';
import {auditFilters,auditKinds,auditTime,outcomes,readAudit,type AuditEvent,type AuditPage,type AuditQuery} from './audit';
import './system-audit.css';

const scopes={platform:'المنصة',branch:'نطاق إصدار سابق',agent:'الوكيل',unknown:'نطاق تاريخي غير مثبت'};
const roles:Record<string,string>={owner:'المالك',staff:'موظف',agent:'وكيل',recipient:'مستلم بدون حساب',system:'تنفيذ آلي'};
const reasonLabels:Record<string,string>={P0A01:'تعذّر حفظ سجل التدقيق',REVIEW_REJECTED:'رُفض الطلب بالمراجعة',PAYMENT_FAILED:'فشل الدفع',GUARDIAN_DECLINED:'رفض ولي الأمر'};
const fields:Record<string,string>={manual_exempt:'إعفاء إداري لهذا الشهر',minimum:'الهدف الشهري',count:'المبيعات الفعلية',remaining:'المتبقي',progress:'نسبة الإنجاز',exemption_source:'مصدر الإعفاء',month:'شهر الربح',development_iqd:'تخصيص التطوير',founder_iqd:'تخصيص المؤسس',development_bps:'حصة التطوير من عشرة آلاف',currency:'العملة',cycle:'دورة التجديد',next_due:'موعد التجديد القادم',cost:'تكلفة الاشتراك',checks:'عدد الفحوص',created:'نتائج جديدة',existing:'نتائج موجودة',accepted:'قبلتها خدمة الإرسال',failed:'محاولات متعثرة',total_iqd:'المجموع بالدينار',agent_iqd:'حصة الوكيل',platform_iqd:'حصة أمنية',discount_iqd:'الخصم',
 kind:'نوع الهدية',photo_count:'عدد الصور',has_song:'توجد أغنية',order_id:'رقم الطلب',
 search_kind:'نوع البحث',authorization_scope:'نطاق التفويض',
 amount_iqd:'السعر بالدينار',fee_iqd:'رسوم الثيم',photo_iqd:'سعر الصورة',qr_iqd:'سعر QR',photo_limit:'حد الصور',
 label_changed:'تغيّر الاسم',permanent_edit_iqd:'رسوم تعديل الدائم',
 status:'الحالة',state:'الحالة',enabled:'مفعّل',active:'نشط',price_iqd:'السعر بالدينار',branch_id:'جهة الإصدار المرتبطة',
 blocked:'محجوب',activated_at:'وقت التفعيل',started_at:'بداية المدة',expires_at:'نهاية الصلاحية',days:'الأيام',months:'الأشهر',
 unlimited:'دائم',version:'نسخة المحتوى',changed_fields:'الحقول المعدّلة',bucket:'حساب القيد',direction:'اتجاه القيد',
 permission:'الصلاحية',agent_id:'معرف الوكيل',alert_hours:'عتبة المتابعة بالساعات',email_confirmed:'تأكيد البريد',
 decision:'القرار',outcome:'نتيجة المكالمة',collection_mode:'نظام التحصيل',consumed:'استُخدم',
};
const values:Record<string,string>={
 url:'رابط',public:'رمز عام',internal:'رمز داخلي',order:'طلب',platform:'المنصة',branch:'الفرع',agent:'الوكيل',
 active:'نشط',inactive:'غير نشط',suspended:'موقوف',pending:'قيد الانتظار',approved:'معتمد',rejected:'مرفوض',
 blocked:'محجوب',disabled:'معطّل',paid:'مدفوع',confirmed:'مؤكد',awaiting_payment:'بانتظار الدفع',
 agent_collects:'A · تحصيل الوكيل',platform_collects:'B · تحصيل المنصة',increase:'زيادة',decrease:'نقص',
 sender_name:'اسم المرسل',recipient_name:'اسم المستلم',message:'الرسالة',recipient_gender:'صيغة المخاطبة',
 song_url:'الأغنية',song_start_seconds:'بداية الأغنية',photo_ids:'الصور',song_id:'ملف الصوت',
};
function showValue(field:string,value:AuditValues[string]){
 if(value===null)return 'فارغ';
 if(typeof value==='boolean')return value?'نعم':'لا';
 if(Array.isArray(value))return value.map(v=>values[v]??'حقل آخر').join('، ')||'—';
 if(typeof value==='string'&&field.endsWith('_at')&&Number.isFinite(Date.parse(value)))return auditTime(value);
 return values[String(value)]??(/^[-+]?\d+(?:\.\d+)?$/.test(String(value))?String(value):'قيمة محمية');
}
export function Snapshot({label,data}:{label:string;data:AuditValues|null}){
 return <section className="sa-audit-snapshot"><h4>{label}</h4>
  {data&&Object.keys(data).length>0?<dl>{Object.entries(data).filter(([key])=>Object.hasOwn(fields,key)).map(([key,value])=><div key={key}>
   <dt>{fields[key]??'قيمة موثقة'}</dt><dd><bdi>{showValue(key,value)}</bdi></dd>
  </div>)}</dl>:<p>لا توجد قيم متاحة.</p>}
 </section>;
}
function Details({entry:e}:{entry:AuditEvent}){
 const a=useAuthoritySession()!;
 const has=(p:string)=>a.owner||a.permissions.some(g=>g.permission===p);
 const category=eventCategory(e);
 const categoryLabel=category==='finance'?'مالية':category==='security'?'أمان':automated(e)?'آلية':'إدارية';
 const rows=[
  ['الحساب المنفذ',actorLabel(e)],
  ['وقت التنفيذ',auditTime(e.occurred_at)],
  ['العنصر المتأثر',entityLabel(e)],
  ...(e.reason_code&&reasonLabels[e.reason_code]?[['السبب',reasonLabels[e.reason_code]]]:[]),
 ];
 const canOrder=e.order_id&&has('orders.view'),canGift=e.gift_id&&has('gifts.search'),canAgent=e.agent_id&&has('agents.review_identity');
 const hasVisibleSnapshot=(value:AuditValues|null|undefined)=>!!value&&Object.keys(value).some(key=>Object.hasOwn(fields,key));
 const before=hasVisibleSnapshot(e.change?.before),after=hasVisibleSnapshot(e.change?.after);
 const permission=e.permission?permissionNames[e.permission]:undefined;
 return <div className="om-audit-inspector" data-category={category}>
  <header><span className="om-audit-category">{categoryLabel}</span>{automated(e)&&categoryLabel!=='آلية'&&<span className="om-audit-category">تنفيذ آلي</span>}
   <span className="sa-audit-result" data-result={e.result}>{outcomes[e.result]}</span></header>
  <dl className="sa-audit-meta">{rows.map(([key,value])=><div key={key}><dt>{key}</dt><dd><bdi>{value}</bdi></dd></div>)}</dl>
  {(before||after)&&e.change&&<section><h3>التغييرات المسجّلة</h3><div className="sa-audit-changes">
   {before&&<Snapshot label="قبل" data={e.change.before}/>}
   {after&&<Snapshot label="بعد" data={e.change.after}/>}
  </div></section>}
  {(canOrder||canGift||canAgent)&&<nav className="ap-actions">
   {canOrder&&<Link className="ap-button ap-quiet" to={recordPath('admin','order',e.order_id!)}>فتح الطلب</Link>}
   {canGift&&<Link className="ap-button ap-quiet" to={recordPath('admin','gift',e.gift_id!)}>فتح الهدية</Link>}
   {canAgent&&<Link className="ap-button ap-quiet" to={'/control/platform/agents?agentProfile='+e.agent_id}>ملف الوكيل</Link>}
  </nav>}
  {(permission||e.actor_role||e.historical)&&<details><summary>معلومات التدقيق</summary>
   <dl className="sa-audit-meta">
    {permission&&<div><dt>الصلاحية</dt><dd>{permission}</dd></div>}
    {e.actor_role&&<div><dt>دور المنفّذ</dt><dd>{roles[e.actor_role]??'حساب مخول'}</dd></div>}
    {e.historical&&<div><dt>السجل</dt><dd>حدث تاريخي من سجل المصدر</dd></div>}
   </dl>
  </details>}
 </div>;
}
function entityLabel(e:AuditEvent){return ({order:'طلب',gift:'هدية',application:'طلب وكيل',agent:'وكيل',staff:'موظف',profile:'حساب',system_check:'فحص النظام',salary_due:'استحقاق راتب',campaign:'حملة',theme:'ثيم',payment:'دفعة',settlement:'تسوية',withdrawal:'سحب',expense:'مصروف',website:'إدارة الموقع',notification:'إشعار',ledger:'قيد مالي',automation_run:'تشغيل مهمة'} as Record<string,string>)[e.entity_type??'']??'عملية مرتبطة';}
function automated(e:AuditEvent){
 return e.actor_role==='system'||!e.actor_id&&['automation','monthly_close','monthly_statistics','push_worker','admin08_share'].includes(e.source);
}
function actorLabel(e:AuditEvent){return automated(e)?'تنفيذ آلي':e.actor_name??'حساب سابق أو غير متاح';}
function eventCategory(e:AuditEvent){
 const topic=e.event.split('.')[0];
 if(['auth','authentication','security','access','authority','session','recovery','identity','staff','account','onboarding','profile'].includes(topic)||/^(auth|security|authority)\./.test(e.permission??''))return 'security';
 if(['accounting','expense','finance','financial','ledger','payment','settlement','settlements','salary','treasury','payout','refund','withdrawal','monthly_close','payroll'].includes(topic)||/^agent\.payment\.|^sales\.(paid|confirmed)(\.|$)/.test(e.event)||/^(finance|accounting|treasury|payroll)\./.test(e.permission??''))return 'finance';
 return 'general';
}
type Cursor=NonNullable<AuditQuery['cursor']>;
export default function SystemAudit({revision}:{revision:string}){
 const navigate=useNavigate();
 const [filtersExpanded,setFiltersExpanded]=useState(false);
 const [selected,setSelected]=useState<AuditEvent>();
 const [actorOptions,setActorOptions]=useState<[string,string][]>([]);
 const [filters,setFilters]=useState<AuditQuery['filters']>(()=>new URLSearchParams(location.search).get('result')==='failure'||new URLSearchParams(location.search).get('result')==='denied'?{result:new URLSearchParams(location.search).get('result') as 'failure'|'denied',...(new URLSearchParams(location.search).get('event')?{event:new URLSearchParams(location.search).get('event')!}:{})}:{});
 const [bounds,setBounds]=useState<AuditQuery['window']>();
 const [trail,setTrail]=useState<Cursor[]>([]);
 const [page,setPage]=useState<AuditPage>();
 const [loading,setLoading]=useState(true),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const [inputError,setInputError]=useState(''),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState(false);
 const form=useRef<HTMLFormElement>(null),exportRequest=useRef<AbortController|null>(null);
 const cursor=trail.at(-1);
 useEffect(()=>{
  const ctrl=new AbortController();
  setLoading(true);setError(false);setPage(undefined);
  exportRequest.current?.abort();setExporting(false);setExportError(false);
  void Promise.resolve().then(()=>ctrl.signal.aborted?undefined:readAudit(supabase,revision,{filters,window:bounds,cursor},ctrl.signal))
   .then(result=>{
    if(!result||ctrl.signal.aborted)return;
    setPage(result);
    setActorOptions(previous=>[...new Map([...previous.filter(([id])=>id===filters.actor),...result.events.flatMap(e=>e.actor_id?[[e.actor_id,e.actor_name||'حساب سابق'] as [string,string]]:[])]).entries()]);
   })
   .catch(()=>{if(!ctrl.signal.aborted)setError(true);})
   .finally(()=>{if(!ctrl.signal.aborted)setLoading(false);});
  return ()=>{ctrl.abort();exportRequest.current?.abort();};
 },[revision,filters,bounds,cursor,retry]);
 function apply(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  try{
   setFilters(auditFilters(new FormData(event.currentTarget)));
   setInputError('');setBounds(undefined);setTrail([]);setFiltersExpanded(false);
  }catch(e){setInputError((e as Error).message);}
 }
 function reset(){
  navigate('/control/platform/audit',{replace:true});form.current?.reset();
  for(const name of ['result','event']){const field=form.current?.elements.namedItem(name);if(field instanceof HTMLSelectElement)field.value='';}
  setFilters({});setBounds(undefined);setTrail([]);setInputError('');
 }
 function applyPeriod(days:number){
  const to=new Date();
  const from=new Date(to.getTime()-(days-1)*86400000);
  const local=(value:Date)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Baghdad',year:'numeric',month:'2-digit',day:'2-digit'}).format(value);
  to.setTime(to.getTime()+86400000);
  const start=form.current?.elements.namedItem('from'),end=form.current?.elements.namedItem('to');
  if(start instanceof HTMLInputElement&&end instanceof HTMLInputElement){
   start.value=local(from)+'T00:00';end.value=local(to)+'T00:00';form.current?.requestSubmit();
  }
 }
 function next(){
  if(!page?.next_cursor)return;
  if(!bounds)setBounds({from:page.from,to:page.to});
  setTrail([...trail,page.next_cursor]);
 }
 async function exportPage(){
  if(!page||exporting)return;
  const ctrl=new AbortController();exportRequest.current=ctrl;
  setExporting(true);setExportError(false);
  try{
   const authorised=await readAudit(supabase,revision,{filters,window:{from:page.from,to:page.to},cursor},ctrl.signal);
   if(ctrl.signal.aborted)return;
   const data={zone:authorised.zone,from:authorised.from,to:authorised.to,events:authorised.events};
   const href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
   const link=document.createElement('a');link.href=href;link.download='oomniah-audit-page-'+(trail.length+1)+'.json';link.click();
   setTimeout(()=>URL.revokeObjectURL(href),1000);
  }catch{if(!ctrl.signal.aborted)setExportError(true);}
  finally{if(!ctrl.signal.aborted)setExporting(false);}
 }
 const types={...auditKinds};
 return <div className="sa-audit" data-testid="system-audit">
  <header className="sa-page-heading adm-page-head">
   <div><h1>سجل العمليات</h1><p>راجع نتائج العمليات والتغييرات الموثقة على الخادم.</p></div>
   <span className="sa-time-tag"><Clock3 size={17}/> توقيت بغداد</span>
  </header>
  <button type="button" className="sa-button sa-audit-filter-toggle" aria-controls="sa-audit-filter-form" aria-expanded={filtersExpanded}
   onClick={()=>setFiltersExpanded(!filtersExpanded)}><Search size={17}/> {filtersExpanded?'إخفاء الفلاتر':'عرض الفلاتر'}</button>
  <form id="sa-audit-filter-form" data-expanded={filtersExpanded} className="ap-card sa-surface sa-audit-filters" aria-label="تصفية سجل العمليات" ref={form} onSubmit={apply}>
   <label>بحث<input name="search" maxLength={100} placeholder="اسم المنفذ أو العملية"/></label><label>القسم<AdminSelect name="section"><option value="">الكل</option>{Object.entries({accounts:'الحسابات والأمان',agents:'الوكلاء',finance:'المالية',gifts:'الهدايا والطلبات',catalog:'الكتالوج',website:'الموقع والحملات',system:'النظام'}).map(([v,l])=><option key={v} value={v}>{l}</option>)}</AdminSelect></label><label>الكيان<AdminSelect name="entity"><option value="">الكل</option>{Object.entries({order:'طلب',gift:'هدية',application:'طلب وكيل',profile:'حساب',staff:'موظف',campaign:'حملة',theme:'ثيم',system_check:'فحص النظام'}).map(([v,l])=><option key={v} value={v}>{l}</option>)}</AdminSelect></label><label>الترتيب<AdminSelect name="sort"><option value="desc">الأحدث أولاً</option><option value="asc">الأقدم أولاً</option></AdminSelect></label>
   <label>من<DateField name="from" type="datetime-local"/></label>
   <label>قبل<DateField name="to" type="datetime-local"/></label>
   <label>المنفذ في النتائج<AdminSelect name="actor"><option value="">الكل</option>{actorOptions.map(([id,name])=><option key={id} value={id}>{name}</option>)}</AdminSelect></label>

   <label>نوع العملية<AdminSelect name="event" defaultValue={filters.event??''}><option value="">الكل</option>{Object.entries(types).map(([code,label])=><option key={code} value={code}>{label}</option>)}</AdminSelect></label>
   <label>النتيجة<AdminSelect name="result" defaultValue={filters.result??''}><option value="">الكل</option>
    {Object.entries(outcomes).map(([key,label])=><option key={key} value={key}>{label}</option>)}</AdminSelect>
   </label>
   <div className="sa-audit-actions"><button type="submit" className="sa-button sa-primary"><Search size={17}/> تطبيق الفلاتر</button>
    <button type="button" className="sa-button" onClick={reset}>عمليات اليوم</button><button type="button" className="sa-button" onClick={()=>applyPeriod(7)}>آخر 7 أيام</button></div>
   {inputError&&<p role="alert" className="sa-error">{inputError}</p>}
  </form>
  <div className="sa-audit-toolbar">
   <p className="sa-muted" aria-live="polite">{page?<><bdi>{auditTime(page.from)}</bdi> إلى <bdi>{auditTime(page.to)}</bdi> · الصفحة {trail.length+1}</>:'عمليات اليوم ما لم تحدد فترة'}</p>
   <button className="sa-button" disabled={!page?.events.length||exporting} onClick={()=>void exportPage()}><Download size={17}/> {exporting?'جارٍ التصدير…':'تصدير صفحة السجل'}</button>
  </div>
  {exportError&&<p role="alert" className="sa-error">تعذّر تصدير السجلات المصرح بها. تحقق من الجلسة وحاول مجدداً.</p>}
  {loading&&<div className="sa-audit-loading" role="status"><p>جارٍ تحميل السجل…</p><div/><div/><div/></div>}
  {error&&<div className="sa-surface sa-failure" role="alert"><h2>تعذّر تحميل سجل العمليات</h2>
   <button className="sa-button" onClick={()=>setRetry(v=>v+1)}><RotateCcw size={17}/> إعادة المحاولة</button></div>}
  {page&&<section aria-label="نتائج سجل العمليات">
   {!page.events.length&&<p className="sa-surface sa-empty">لا توجد عمليات مطابقة ضمن صلاحيات هذه الجلسة.</p>}
   {!!page.events.length&&<div className="om-audit-results">
    <div className="om-audit-columns" aria-hidden="true"><span>العملية</span><span>المنفّذ</span><span>وقت التنفيذ</span><span>الكيان</span><span>النتيجة</span><span/></div>
    <ul className="om-audit-list">{page.events.map(e=>{
     const category=eventCategory(e),EventIcon=category==='finance'?Wallet:category==='security'?ShieldCheck:FileText;
     const ActorIcon=automated(e)?Bot:e.actor_id||e.actor_name?UserRound:null;
     return <li className="om-audit-columns om-audit-row" data-category={category} key={e.source+e.id}>
      <div className="om-audit-title"><span className="om-audit-icon"><EventIcon size={18}/></span><div><h3>{auditKinds[e.event]??'إجراء مسجل'}</h3>
       <small>{category==='finance'?'مالي · ':category==='security'?'أمان · ':''}{scopes[e.scope]}</small></div></div>
      <span className="om-audit-actor">{ActorIcon&&<ActorIcon size={16} aria-hidden="true"/>}{actorLabel(e)}</span>
      <time dateTime={e.occurred_at}>{auditTime(e.occurred_at)}</time>
      <span className="om-audit-entity">{entityLabel(e)}</span>
      <span className="sa-audit-result" data-result={e.result}>{outcomes[e.result]}</span>
      <Button kind="quiet" onClick={()=>setSelected(e)}>تفاصيل الحدث</Button>
     </li>;
    })}</ul>
   </div>}
  </section>}
  {selected&&<DetailSheet title={auditKinds[selected.event]??"تفاصيل الحدث"} onClose={()=>setSelected(undefined)}><Details entry={selected}/></DetailSheet>}
  {(trail.length>0||!!page?.next_cursor)&&<nav className="sa-audit-pager" aria-label="صفحات السجل">
   <button className="sa-button" disabled={!trail.length||loading} onClick={()=>setTrail(trail.slice(0,-1))}>الصفحة السابقة</button>
   <button className="sa-button" disabled={!page?.next_cursor||loading} onClick={next}>الصفحة التالية</button>
  </nav>}
 </div>;
}
