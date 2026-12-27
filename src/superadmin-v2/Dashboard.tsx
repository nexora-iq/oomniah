import DateField from '../admin-experience/DateField';
import AdminSelect from '../admin-experience/AdminSelect';
import {lazy,Suspense,useEffect,useState,type FormEvent} from 'react';
import {ArrowDownLeft,ArrowUpRight,CalendarDays,ChevronDown,CircleAlert,CircleDollarSign,Clock3,Gift,Info,ReceiptText,Wallet} from 'lucide-react';
import {supabase} from '../supabase';
import {addDays,baghdadDay,customRange,financePresets,presets,rangeFor,zone,type Preset,type Range} from './dates';
import {readDashboard,type DashboardData,type Financial,type Operations} from './data';

import {intelligenceEnabled} from '../financial-intelligence/api';
import {FinancePulse} from '../financial-intelligence/ProfitNotice';

const Trends=lazy(()=>import('./Trends'));
import {counts,dateText,money} from './display';
const time=new Intl.DateTimeFormat('ar-IQ',{timeZone:zone,dateStyle:'medium',timeStyle:'short'});
const financialCards=[
 {key:'sales_iqd',label:'قيمة الهدايا الصادرة',description:'قيمة عقود الهدايا عند الإصدار بعد الخصم، بما فيها طلبات B المعلقة.',icon:ReceiptText},
 {key:'receipts_iqd',label:'المبالغ المستلمة المؤكدة',description:'مدفوعات الزبائن وتسويات الوكلاء المؤكدة في سجل المنصة.',icon:ArrowDownLeft},
 {key:'refunded_iqd',label:'مبالغ أُعيدت فعلياً',description:'حركات رد مؤكدة من صندوق المنصة حسب تاريخ توثيقها.',icon:ArrowUpRight},
 {key:'prepaid_iqd',label:'قبض لحجوزات لم تصدر',description:'قبض B العادي لحجوزات مدفوعة قائمة لحظة القراءة.',icon:Wallet},
] as const;
const periodMoney:[keyof Financial,string][]=[['commission_earned_iqd','العمولة المثبتة إجمالاً'],['commission_paid_iqd','العمولة المدفوعة']];
const snapshotMoney:[keyof Financial,string][]=[['commission_payable_iqd','رصيد عمولات الوكلاء'],['agent_debt_iqd','ديون الوكلاء للمنصة'],['platform_refund_due_iqd','مستحق الرد من المنصة'],['agent_refund_due_iqd','مستحق الرد من الوكيل']];
const operations:[keyof Operations,string][]=[
 ['issued','هدايا صادرة'],['active','روابط فعّالة'],['awaiting_open','بانتظار أول فتح'],['expired','روابط منتهية'],
 ['open_bookings','حجوزات مفتوحة'],['funded_bookings','حجوزات مدفوعة غير مكتملة'],['overdue','حجوزات تجاوزت عتبة المتابعة'],
 ['agents','الوكلاء'],['active_agents','وكلاء نشطون'],['suspended','حسابات موقوفة أو محجوبة'],['branches','الفروع'],['staff','الموظفون'],
 ['renewals','تجديدات'],['edits','تعديلات'],['refunds','ردود مؤكدة من المنصة'],['themes','ثيمات مستخدمة'],
];
const eventLabels:Record<string,string>={
 issued:'إصدار هدية',recipient_first_open:'الفتح الأول',link_edit:'تعديل محتوى',link_renew:'تجديد رابط',
 customer_fill_approved:'اعتماد حجز تعبئة',customer_fill_cancelled:'إلغاء حجز تعبئة',collect:'توثيق قبض',
 refund_pay:'تأكيد رد هدية',settlement_apply:'تطبيق تسوية',withdraw_pay:'تأكيد صرف عمولة',fill_receive:'قبض حجز',
 fill_pay:'رد مبلغ حجز',fill_operations_receive:'توثيق قبض استثنائي',fill_operations_pay:'رد قبض استثنائي',fill_operations_follow:'متابعة حجز',
};
export function LoadingDashboard(){
 return <div className="sa-skeleton" role="status" aria-label="جارٍ تحميل المؤشرات"><div/><div/><div/><div/><section/></div>;
}
export default function Dashboard({revision,onAlerts,openFinance,openTreasury,openWeekly}:{revision:string;onAlerts:(count:number|null)=>void;openFinance?:()=>void;openTreasury?:()=>void;openWeekly?:()=>void}){
 const [preset,setPreset]=useState<Preset>('recent'),[range,setRange]=useState<Range>();
 const [data,setData]=useState<DashboardData>(),[loading,setLoading]=useState(true),[error,setError]=useState(false);
 const [filterError,setFilterError]=useState(''),[retry,setRetry]=useState(0);
 const [accountCounts,setAccountCounts]=useState<{authority_accounts:number;financial_accounts:number}>();
 const [countError,setCountError]=useState(false);
 const [serverDay,setServerDay]=useState<string>();
 const today=serverDay??baghdadDay();
 useEffect(()=>{
  const ctrl=new AbortController();
  setLoading(true);setError(false);setData(undefined);onAlerts(null);
  void Promise.resolve().then(()=>ctrl.signal.aborted?undefined:readDashboard(supabase,revision,range,ctrl.signal)).then(value=>{
   if(value&&!ctrl.signal.aborted){setData(value);setServerDay(baghdadDay(new Date(value.as_of)));onAlerts(value.operations.follow_up);}
  }).catch(()=>{if(!ctrl.signal.aborted)setError(true);}).finally(()=>{if(!ctrl.signal.aborted)setLoading(false);});
  return()=>ctrl.abort();
 },[revision,range,retry,onAlerts]);
 useEffect(()=>{
  const controller=new AbortController();
  setAccountCounts(undefined);setCountError(false);
  const load=async()=>{
   try{
    const {data,error}=await supabase.rpc('oomniah_admin_account_counts_v1',{p_revision:revision}).abortSignal(controller.signal);
    if(error)throw error;
    if(!controller.signal.aborted)setAccountCounts(data);
   }catch{if(!controller.signal.aborted)setCountError(true);}
  };
  void load();return()=>controller.abort();
 },[revision,retry]);
 function choose(value:Preset){
  setPreset(value);setFilterError('');
  if(value!=='custom')setRange(rangeFor(value,today));
 }
 function applyRange(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const form=new FormData(event.currentTarget);
  const next=customRange(String(form.get('from')),String(form.get('through')),today,intelligenceEnabled);
  if(!next){setFilterError('اختر فترة مرتبة حتى اليوم.');return;}
  setFilterError('');setRange(next);
 }
 const dates=data?.period||(range?.to?range:undefined)||rangeFor('recent',today);
 return <div className="sa-dashboard">
  <header className="sa-page-heading">
   <div><h1>نظرة عامة</h1><p>مبيعات الهدايا واستلام المبلغ الفعلي وحالة التشغيل في أمنية.</p></div>
   <div className="sa-time-tag"><Clock3 size={17}/> توقيت بغداد</div>
  </header>
  <section className="sa-filters" aria-label="الفترة">
   <div className="sa-range"><CalendarDays size={18}/><bdi>{dateText(dates.from)} – {dateText(addDays(dates.to,-1))}</bdi></div>
   <label className="sa-period"><span className="sa-visually-hidden">اختيار الفترة</span><AdminSelect value={preset} onChange={e=>choose(e.target.value as Preset)}>
    {(intelligenceEnabled?financePresets:presets).map(([value,label])=><option key={value} value={value}>{label}</option>)}
   </AdminSelect><ChevronDown size={15}/></label>
   {preset==='custom'&&<form className="sa-custom" onSubmit={applyRange}>
    <label>من<DateField name="from" type="date" max={today} required defaultValue={dates.from}/></label>
    <label>إلى<DateField name="through" type="date" max={today} required defaultValue={addDays(dates.to,-1)}/></label>
    <button className="sa-button sa-primary" disabled={loading} type="submit">تطبيق الفترة</button>
   </form>}
   {filterError&&<p role="alert" className="sa-error">{filterError}</p>}
  </section>
  {loading&&<LoadingDashboard/>}
  {error&&<section className="sa-surface sa-failure" role="alert">
   <CircleAlert size={24}/><div><h2>تعذّر تحميل المؤشرات</h2><p>تحقق من الاتصال وصلاحية جلسة الإدارة.</p></div>
   <button className="sa-button" onClick={()=>setRetry(v=>v+1)}>إعادة المحاولة</button>
  </section>}
  {data&&<>
   {intelligenceEnabled&&openTreasury&&<FinancePulse revision={revision} range={range??dates} openWeekly={openWeekly}/>}
   <div className="sa-kpis" data-testid="dashboard-kpis">
    {financialCards.map(({key,label,description,icon:Icon})=><article key={key} className="sa-surface sa-kpi">
     <div className="sa-kpi-top"><span className="sa-kpi-icon"><Icon size={21}/></span><details className="sa-info"><summary aria-label={`شرح ${label}`}><Info size={16}/></summary><p>{description}</p></details></div>
     <p>{label}</p><strong><bdi>{money(data.financial[key])}</bdi> <small>د.ع</small></strong>
     <span className="sa-muted">{key==='prepaid_iqd'?'رصيد حالي':'خلال الفترة'}</span>
    </article>)}
   </div>
   <div className="sa-overview-grid">
    <Suspense fallback={<section className="sa-surface sa-chart-wait"><LoadingDashboard/></section>}>
     <Trends series={data.series} grouping={data.period.grouping}/>
    </Suspense>
    <section className="sa-surface sa-operations">
     <div className="sa-panel-head"><div><h2>حالة التشغيل</h2><p>أحداث الفترة وأرصدة لحظة القراءة</p></div><Gift size={20}/></div>
     <dl className="sa-operation-list">{operations.slice(0,7).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{counts.format(data.operations[key])}</dd></div>)}</dl>
     <details><summary>المزيد من المؤشرات</summary><dl className="sa-operation-list">{operations.slice(7).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{counts.format(data.operations[key])}</dd></div>)}</dl></details>
     <h3>الحسابات لحظة القراءة</h3>
     {accountCounts?<dl className="sa-operation-list"><div><dt>حسابات مسجّلة في Authority v2</dt><dd>{counts.format(accountCounts.authority_accounts)}</dd></div>
      <div><dt>حسابات مالية مرتبطة</dt><dd>{counts.format(accountCounts.financial_accounts)}</dd></div></dl>:
      countError?<p role="alert">تعذّر تحميل أعداد الحسابات. <button onClick={()=>setRetry(n=>n+1)}>إعادة المحاولة</button></p>:<p role="status">جارٍ تحميل الحسابات…</p>}
     {data.operations.follow_up>0&&openFinance&&<button className="sa-button sa-follow" onClick={openFinance}>حجوزات تحتاج متابعة <bdi>{counts.format(data.operations.follow_up)}</bdi></button>}
    </section>
   </div>
   <div className="sa-overview-grid sa-second-grid">
    <Breakdowns data={data}/>
    <section className="sa-surface sa-balances">
     <div className="sa-panel-head"><div><h2>الاستحقاقات والأرصدة</h2><p>من الدفتر المالي الموحّد</p></div><CircleDollarSign size={20}/></div>
     <h3>خلال الفترة</h3><MoneyList rows={periodMoney} data={data.financial}/>
     <h3>لحظة القراءة</h3><MoneyList rows={snapshotMoney} data={data.financial}/>
    </section>
   </div>
   <div className="sa-overview-grid sa-second-grid">
    <section className="sa-surface sa-activity">
     <div className="sa-panel-head"><div><h2>النشاط الأخير</h2><p>من سجلات الإصدار والمالية خلال الفترة</p></div><Clock3 size={20}/></div>
     {data.activity.length?<ul>{data.activity.map(e=><li key={e.id}>
      <span className="sa-event-dot"/><strong>{eventLabels[e.event]||e.event}</strong>
      <time dateTime={e.occurred_at}>{time.format(new Date(e.occurred_at))}</time>
     </li>)}</ul>:<p className="sa-empty">لا توجد أحداث مسجلة خلال الفترة.</p>}
    </section>
    <section className="sa-surface sa-unavailable">
     {openTreasury?<><h2>المصروفات وحركة النقد</h2><p>تعرض المالية الصناديق والوقائع الموثقة.</p>
      <button className="sa-button sa-follow" onClick={openTreasury}>فتح تقارير المالية</button></>:<>
      <h2>مؤشرات مالية غير متاحة</h2>
      <dl><div><dt>المصاريف والربح الصافي</dt><dd>يلزم مصدر مصروفات وتكلفة إيراد معتمدان.</dd></div>
       <div><dt>رصيد الصندوق والتدفق النقدي الصافي</dt><dd>يلزم رصيد افتتاحي وحركات نقدية مكتملة.</dd></div></dl>
     </>}
    </section>
   </div>
   <p className="sa-as-of">آخر قراءة <time dateTime={data.as_of}>{time.format(new Date(data.as_of))}</time></p>
  </>}
 </div>;
}
function MoneyList({rows,data}:{rows:[keyof Financial,string][];data:Financial}){
 return <dl className="sa-operation-list">{rows.map(([key,label])=><div key={key}><dt>{label}</dt><dd><bdi>{money(data[key])}</bdi> د.ع</dd></div>)}</dl>;
}
const modes:Record<string,string>={agent_collects:'A · تحصيل الوكيل',platform_collects:'B · تحصيل المنصة'};
const plans:Record<string,string>={daily:'يومية',monthly:'شهرية',yearly:'سنوية',weekly:'أسبوعية',permanent:'دائمة',capture:'تصوير'};
const categories=[['modes','التحصيل'],['agents','الوكلاء'],['themes','الثيمات'],['plans','الباقات']] as const;
function Breakdowns({data}:{data:DashboardData}){
 const [category,setCategory]=useState<typeof categories[number][0]>('modes');
 const rows=data[category],largest=Math.max(1,...rows.map(r=>r.count));
 return <section className="sa-surface sa-breakdown">
  <div className="sa-panel-head"><div><h2>توزيع الهدايا الصادرة</h2><p>حسب الفئة خلال الفترة</p></div></div>
  <div className="sa-switch" aria-label="فئات الإصدار">{categories.map(([id,label])=><button key={id} aria-pressed={category===id} onClick={()=>setCategory(id)}>{label}</button>)}</div>
  {rows.length?<ul>{rows.map(r=><li key={r.id||r.label}>
   <div><strong>{modes[r.label]||plans[r.label]||r.label}</strong><span>{counts.format(r.count)} هدية{r.amount_iqd?' · '+money(r.amount_iqd)+' د.ع':''}</span></div>
   <meter min={0} max={largest} value={r.count} aria-label={(modes[r.label]||plans[r.label]||r.label)+' '+r.count}/>
  </li>)}</ul>:<p className="sa-empty">لا توجد هدايا صادرة خلال الفترة.</p>}
 </section>;
}
