import DateField from '../admin-experience/DateField';
import AdminSelect from '../admin-experience/AdminSelect';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {createProofApi} from '../agent-accounting/manualApi';
import {supabase} from '../supabase';
import {useAuthoritySession} from '../authority/client';
import {addDays,allRange,baghdadDay,customRange,financePresets,rangeFor,type Preset,type Range} from '../superadmin-v2/dates';
import {cashText,dateText} from '../superadmin-v2/display';
import {readFinance,writeFinance,type Action,type Data,type Kind,type Row} from './api';
import {ProfitNotice,WeeklyNotice} from './ProfitNotice';
import '../treasury/treasury.css';
import './finance.css';

const tabs=[
 ['overview','المؤشرات المالية','finance.treasury.read'],['rates','نسب الوكلاء','finance.rates.manage'],
 ['employees','شروط الرواتب','finance.payroll.manage'],['salary','استحقاقات الرواتب','finance.payroll.read'],
 ['policies','قواعد احتساب المبيعات','finance.policy.close'],['closes','الإقفالات','finance.policy.close'],
] as const;
const labels:Record<string,string>={
 amount_iqd:'المبلغ',paid_iqd:'المدفوع',remaining_iqd:'المتبقي',overdue_iqd:'متأخرات سابقة',week_paid_iqd:'مدفوع خلال الأسبوع',
 adjustments_iqd:'صافي التسويات العكسية',error_code:'رمز الخطأ',reference:'المرجع',actor:'معرف المنفذ',due_on:'الاستحقاق',paid_on:'تاريخ الدفع',
 agent_bps:'حصة الوكيل',platform_bps:'حصة أمنية',previous_bps:'الحصة السابقة',mode:'التحصيل',cadence:'الدورية',salary_type:'نوع الراتب',
 created_at:'وقت إنشاء الكشف',from:'بداية الأسبوع',kind:'النوع',state:'الحالة',proof_id:'مرجع الإثبات الخاص',target:'الواقعة المرتبطة',
 basis:'الأساس',rule:'قاعدة احتساب المبيعات',recognized_iqd:'الإيراد المسجل',commission_iqd:'عمولات الوكلاء',
 operating_iqd:'تكاليف التشغيل المستحقة',payroll_iqd:'الرواتب المستحقة',other_iqd:'التكاليف الأخرى',
};
const values:Record<string,string>={
 agent_debt:'دين للمنصة',agent_commission:'عمولة للوكيل',salary:'راتب',agent_collects:'A',platform_collects:'B',
 fixed:'ثابت',variable:'متغير بسقف',once:'مرة واحدة',weekly:'أسبوعي',monthly:'شهري',gross:'إجمالي',net:'صافي حصة المنصة',
 created:'أُنشئ الكشف',already_created:'الكشف موجود',failed:'فشل التنفيذ',incomplete:'نتيجة غير مكتملة',warning:'تحذير التكاليف',surplus:'فائض',settlement_in:'استلام تسوية',withdrawal_out:'صرف عمولة',refund_out:'دفع استرداد',
};
const metrics=[
 ['commercial_iqd','إجمالي القيمة التجارية'],['gift_sales_iqd','الهدايا الصادرة'],['service_sales_iqd','التعديل والتجديد'],['reversed_sales_iqd','قيمة الطلبات المعكوسة في الفترة'],
 ['receipts_iqd','المبالغ المستلمة المؤكدة لدى المنصة'],['refunds_paid_iqd','الاستردادات المدفوعة'],
 ['commission_earned_iqd','العمولات المثبتة خلال الفترة'],['commission_paid_iqd','العمولات المصروفة من المنصة'],
 ['commission_agent_retained_iqd','حصص A المحتفظ بها لدى الوكلاء حسب الإقرار'],
 ['commission_balance_iqd','رصيد العمولات الآن'],['operating_paid_iqd','التشغيل المدفوع'],
 ['salary_due_iqd','الرواتب المستحقة للفترة'],['salary_paid_iqd','الرواتب المدفوعة خلال الفترة'],
 ['salary_remaining_iqd','المتبقي الآن من استحقاقات الفترة'],['other_paid_iqd','مصروفات أخرى مدفوعة'],
 ['open_reservations','حجوزات الفترة غير الصادرة والمفتوحة الآن'],['cancelled_reservations','الحجوزات الملغاة خلال الفترة'],['cancelled_reservations_iqd','قيمة الحجوزات الملغاة'],
] as const;
const names:Record<Action,string>={
 rate:'تعديل نسبة الوكيل',salary_terms:'حفظ شروط الراتب',salary_due:'تسجيل استحقاق',salary_pay:'دفع راتب',
 policy:'اعتماد قواعد احتساب المبيعات',close:'إقفال فترة محاسبية',
};
const detailsLabel:Partial<Record<Kind,string>>={
 rate_history:'تاريخ تعديل الحصص',salary_payments:'سجل دفعات الراتب',week_details:'كشف التسوية',week_payments:'سجل التسليم والاستلام',week_runs:'سجل تنفيذ الجدولة',
};
const dateTime=new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad',dateStyle:'medium',timeStyle:'short'});
const uuid='[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
type Editor={action:Action;row?:Row;key:string};
type Details={kind:Kind;target?:string;week?:string;parent?:Details};

function display(key:string,value:string|number){
 if(key.endsWith('_iqd'))return cashText(value);
 if(key.endsWith('_bps'))return (Number(value)/100).toLocaleString('ar-IQ-u-nu-latn')+'٪';
 if(key.endsWith('_on')||key==='from')return dateText(String(value));
 if(key.endsWith('_at'))return dateTime.format(new Date(value));
 return values[String(value)]??String(value);
}

export default function FinanceIntelligence({weekly=false}:{weekly?:boolean}){
 const actor=useAuthoritySession();
 const revision=String(actor?.revision??'');
 const has=(permission:string,branch?:string|null)=>actor?.permissions.some(p=>p.permission===permission&&
  (branch===undefined||p.scope_kind==='platform'||p.scope_kind==='branch'&&p.branch_id===branch))===true;
 const visible=tabs.filter(([id, ,permission])=>id!=='overview'&&has(permission));
 const [tab,setTab]=useState<Kind>(weekly?'weeks':visible[0]?.[0]??'salary');
 const [range,setRange]=useState<Range>(allRange);
 const [query,setQuery]=useState({branch:'',search:''});
 const [detail,setDetail]=useState<Details>();
 const [editor,setEditor]=useState<Editor>();
 const [data,setData]=useState<Data>(),[error,setError]=useState(''),[filterError,setFilterError]=useState('');
 const [offset,setOffset]=useState(0),[retry,setRetry]=useState(0);
 const selected=weekly?'weeks':visible.some(([k])=>tab===k)?tab:visible[0]?.[0]??tab;
 const kind=detail?.kind??selected,week=detail?.week,target=detail?.target;
 useEffect(()=>{
  const ctrl=new AbortController();
  setData(undefined);setError('');
  void readFinance(revision,{kind,week,target,range,offset,branch:query.branch||undefined,search:detail?'':query.search},ctrl.signal)
   .then(v=>{if(!ctrl.signal.aborted)setData(v);}).catch(e=>{if(!ctrl.signal.aborted)setError((e as Error).message);});
  return()=>ctrl.abort();
 },[revision,kind,week,target,range,offset,query,retry,detail]);
 const start=(action:Action,row?:Row)=>setEditor({action,row,key:crypto.randomUUID()});
 const changeDetail=(next?:Details)=>{setDetail(next);setOffset(0);setEditor(undefined);};
 function apply(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),preset=f.get('preset') as Preset,today=baghdadDay();
  const next=preset==='custom'?customRange(String(f.get('from')),String(f.get('through')),today,true):rangeFor(preset,today);
  if(!next){setFilterError('اختر فترة مرتبة حتى اليوم.');return;}
  setFilterError('');setOffset(0);setQuery({branch:String(f.get('branch')??'').trim(),search:String(f.get('search')??'').trim()});setRange(next);
 }
 function rowActions(row:Row){
  const d=row.details;
  if(kind==='week_payments'&&typeof d.proof_id==='string'&&has('finance.view'))return <PrivateProof id={d.proof_id}/>;
  switch(kind){
   case 'rates':return <><button onClick={()=>start('rate',row)}>تعديل النسبة</button>
    <button onClick={()=>changeDetail({kind:'rate_history',target:row.id})}>سجل التعديلات</button></>;
   case 'employees':return has('finance.payroll.manage',row.branch_id)?<>
    <button onClick={()=>start('salary_terms',row)}>ضبط الراتب</button><button onClick={()=>start('salary_due',row)}>تسجيل استحقاق</button></>:null;
   case 'salary':return <>{d.remaining_iqd!=='0'&&has('finance.payroll.pay',row.branch_id)&&has('finance.cash.manage')&&<button onClick={()=>start('salary_pay',row)}>دفع راتب</button>}
    <button onClick={()=>changeDetail({kind:'salary_payments',target:row.id})}>سجل الدفعات</button></>;
   case 'weeks':return <button onClick={()=>changeDetail({kind:'week_details',week:String(d.week)})}>عرض كشف الخميس</button>;
   case 'week_details':return d.kind==='salary'
    ?<button onClick={()=>changeDetail({kind:'salary_payments',target:String(d.entity),parent:detail})}>سجل دفعات الراتب</button>
    :<button onClick={()=>changeDetail({kind:'week_payments',target:String(d.entity),week,parent:detail})}>سجل التسليم والاستلام</button>;
   default:return null;
  }
 }
 return <section className="fi-page" data-testid={weekly?'finance-weekly':'finance-intelligence'}>
  <h2>{weekly?'تسويات الخميس':'الإيرادات والرواتب والحصص'}</h2>
  {weekly&&<p>من الجمعة إلى نهاية الخميس بتوقيت بغداد. تُحفظ الأرصدة عند الإقفال. تأكيدات استلام المبلغ والصرف تتم من عمليات الوكلاء أو الرواتب.</p>}
  {!weekly&&<nav className="sa-switch" aria-label="أقسام الإدارة المالية">{visible.map(([id,label])=><button key={id} aria-pressed={selected===id}
   onClick={()=>{setTab(id);changeDetail();}}>{label}</button>)}</nav>}
  {detail?<button className="sa-button" onClick={()=>changeDetail(detail.parent)}>رجوع من {detailsLabel[kind]}</button>
   :<FinanceFilters kind={kind} apply={apply}/>}
  {filterError&&<p className="sa-error" role="alert">{filterError}</p>}
  {kind==='weeks'&&actor?.owner&&<button className="sa-button" onClick={()=>changeDetail({kind:'week_runs'})}>سجل تنفيذ الجدولة</button>}
  {kind==='week_details'&&<button className="sa-button" onClick={()=>changeDetail({kind:'week_payments',week,parent:detail})}>حركات استلام المبلغ والصرف في الأسبوع</button>}
  {kind==='policies'&&<button className="sa-button" onClick={()=>start('policy')}>{names.policy}</button>}
  {kind==='closes'&&<a className="sa-button" href="/control/platform/reports">الإقفال الشهري والعمليات المجدولة</a>}
  {editor&&<EditorForm key={editor.key} editor={editor} revision={revision} refresh={()=>setRetry(v=>v+1)} cancel={()=>setEditor(undefined)}/>}
  {error?<p role="alert" className="sa-error">{error} <button className="sa-button" onClick={()=>setRetry(v=>v+1)}>إعادة المحاولة</button></p>
   :!data?<p role="status">جارٍ تحميل التقارير…</p>:<>
    {!detail&&<p className="sa-muted" data-testid="finance-period">{dateText(data.period.from)} إلى {dateText(addDays(data.period.to,-1))} · توقيت بغداد</p>}
    {kind==='overview'&&<><div className="tr-kpis">{metrics.map(([key,label])=>{
     const value=data.totals?.[key];
     return <article className="sa-surface" key={key}><p>{label}</p><strong>{key.endsWith('_iqd')?cashText(value):value??'غير متاح'}</strong></article>;
    })}</div>{actor?.owner&&<ProfitNotice title="صافي الربح للفترة" profit={data.profit}/>}</>}
    {(kind==='weeks'||kind==='week_details')&&data.notice&&<WeeklyNotice notice={data.notice}/>}
    {kind!=='overview'&&!data.rows?.length&&<p className="sa-empty">لا توجد سجلات ضمن الفترة والنطاق المحددين.</p>}
    {data.rows?.map(row=><article className="sa-surface fi-row" key={row.id}>
     <header><h3>{row.name}</h3>{row.at&&<time dateTime={row.at}>{dateTime.format(new Date(row.at))}</time>}</header>
     <dl className="tr-metrics">{Object.entries(row.details).filter(([key,value])=>value!==null&&!['entity','week'].includes(key)).map(([key,value])=>
      <div key={key}><dt>{labels[key]??key}</dt><dd>{display(key,value!)}</dd></div>)}</dl>
     {row.details.remaining_iqd!=null&&<p className="sa-muted">{Number(row.details.remaining_iqd)<0?'رصيد دائن':row.details.remaining_iqd==='0'?'مكتمل':row.details.paid_iqd==='0'?'مستحق':'مدفوع جزئياً'}</p>}
     <div className="sa-switch">{rowActions(row)}</div>
    </article>)}
    {(offset>0||data.has_more)&&<nav className="sa-switch" aria-label="صفحات المالية">
     <button disabled={!offset} onClick={()=>setOffset(n=>n-40)}>السابق</button>
     <button disabled={!data.has_more} onClick={()=>setOffset(n=>n+40)}>التالي</button>
    </nav>}
   </>}
 </section>;
}

function PrivateProof({id}:{id:string}){
 const [url,setUrl]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 async function view(){
  setBusy(true);setError(false);setUrl('');
  try{
   const proof=createProofApi(import.meta.env.VITE_ACCOUNTING_PROOF_API||'/functions/v1/manual-accounting-proofs',async()=>{
    const {data}=await supabase.auth.getSession();
    if(!data.session)throw Error('Session unavailable');
    return data.session.access_token;
   },()=>{throw Error('Read only');});
   const target=new URL(await proof.proofUrl!('',id));
   if(target.origin!==location.origin&&target.protocol!=='https:')throw Error('Invalid proof URL');
   setUrl(target.href);
  }catch{setError(true);}
  finally{setBusy(false);}
 }
 return <><button type="button" onClick={()=>void view()} disabled={busy}>طلب رابط الإثبات الخاص</button>
  {url&&<a href={url} target="_blank" rel="noopener noreferrer">فتح الإثبات المؤقت</a>}
  {error&&<p role="alert">تعذّر عرض الإثبات ضمن الصلاحيات الحالية.</p>}</>;
}

function FinanceFilters({kind,apply}:{kind:Kind;apply:(e:FormEvent<HTMLFormElement>)=>void}){
 const [preset,setPreset]=useState<Preset>('all');
 return <form className="sa-surface tr-form" aria-label="فلاتر التقارير المالية" onSubmit={apply}>
  <label>الفترة<AdminSelect name="preset" value={preset} onChange={e=>setPreset(e.target.value as Preset)}>{financePresets.map(([value,label])=><option key={value} value={value}>{label}</option>)}</AdminSelect></label>
  {preset==='custom'&&<><label>من<DateField type="date" name="from" required max={baghdadDay()}/></label>
   <label>إلى<DateField type="date" name="through" required max={baghdadDay()}/></label></>}

  {kind!=='overview'&&<label>بحث<input name="search" maxLength={100}/></label>}
  <button className="sa-button" type="submit">تطبيق الفترة</button>
 </form>;
}

function EditorForm({editor,revision,refresh,cancel}:{editor:Editor;revision:string;refresh:()=>void;cancel:()=>void}){
 const {action,row}=editor;
 const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const pending=useRef<{signature:string;id:string}|undefined>(undefined);
 const locked=useRef(false);
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{heading.current?.focus();},[]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(locked.current)return;
  const fields=Object.fromEntries([...new FormData(e.currentTarget)].map(([k,v])=>[k,String(v)]));
  const payload:Record<string,string|boolean>={...fields,confirmed:fields.confirmed==='on'};
  if(action==='rate')payload.bps=String(Math.round(Number(fields.bps)*100));
  if(action==='close')payload.end=addDays(fields.end,1);
  const signature=JSON.stringify(payload);
  if(pending.current?.signature!==signature)pending.current={signature,id:crypto.randomUUID()};
  locked.current=true;setBusy(true);setError('');setMessage('');
  try{await writeFinance(revision,action,pending.current.id,payload);setMessage('تم حفظ العملية.');refresh();}
  catch(e){setError((e as Error).message);}
  finally{locked.current=false;setBusy(false);}
 }
 const moneyField=(name:string,label:string,minimum=0)=><label>{label}<input name={name} required inputMode="numeric"
  pattern={minimum?'[1-9][0-9]{0,17}':'[0-9]{1,18}'}/></label>;
 return <section className="sa-surface tr-editor">
  <h3 tabIndex={-1} ref={heading}>{names[action]}{row?' · '+row.name:''}</h3>
  <form className="tr-form" onSubmit={e=>void submit(e)}>
   {action==='rate'&&<><input type="hidden" name="account" value={row?.id}/>
    <label>حصة الوكيل ٪<input name="bps" type="number" min="0" max="100" step="0.01" defaultValue={Number(row?.details.agent_bps)/100} required/></label></>}
   {(action==='salary_terms'||action==='salary_due')&&<input type="hidden" name="employee" value={row?.id}/>}
   {action==='salary_terms'&&<>{moneyField('amount','المبلغ الثابت أو سقف المتغير (د.ع)',1)}<label>نوع الراتب<AdminSelect name="salary_type"><option value="fixed">ثابت</option><option value="variable">متغير بسقف</option></AdminSelect></label><label>الدورية<AdminSelect name="cadence">
    <option value="monthly">شهري</option><option value="weekly">أسبوعي</option><option value="once">مرة واحدة</option></AdminSelect></label></>}
   {action==='salary_due'&&row?.details.salary_type==='variable'&&moneyField('amount','مبلغ الاستحقاق المعتمد (د.ع)',1)}
   {action==='salary_pay'&&<><input type="hidden" name="due" value={row?.id}/>
    <label>معرّف صندوق الدفع<input name="box" dir="ltr" pattern={uuid} required/></label>{moneyField('amount','المبلغ المدفوع (د.ع)',1)}</>}
   {action==='policy'&&<><label>أساس الإيراد<AdminSelect name="basis"><option value="gross">القيمة الإجمالية</option><option value="net">صافي حصة المنصة</option></AdminSelect></label>
    <label>قاعدة احتساب المبيعات والتكاليف<textarea name="rule" minLength={20} maxLength={1000} required/></label></>}
   {action!=='rate'&&<label>{action==='salary_terms'?'أول استحقاق':action==='policy'?'بدء العمل بالسياسة':action==='close'?'بداية الفترة':'تاريخ الاستحقاق أو الدفع'}
    <DateField type="date" name="day" required defaultValue={action==='close'?undefined:baghdadDay()}/></label>}
   {action==='close'&&<><label>آخر يوم في الفترة<DateField type="date" name="end" required max={addDays(baghdadDay(),-1)}/></label>
    {moneyField('recognized','الإيراد المسجل بعد التسويات')}{moneyField('commission','عمولة الوكيل')}
    {moneyField('operating','التشغيل المستحق')}{moneyField('other','التكاليف الأخرى')}{moneyField('legacy_payroll','رواتب مستحقة خارج سجل الرواتب الجديد')}
    <p className="sa-muted">طابق القيم مع مستندات الإقفال. يُضاف الراتب المسجل في النظام آلياً. سجّل الرواتب الخارجية فقط في الحقل المخصص لها.</p></>}
   {action!=='salary_terms'&&action!=='salary_due'&&<label>مرجع المستند أو الدفع<input name="reference" required minLength={3} maxLength={120}/></label>}
   <label className="tr-confirm"><input type="checkbox" name="confirmed" required/>{action==='salary_pay'?'أؤكد أن الدفع تم فعلياً من الصندوق.':'أؤكد صحة البيانات والمستند المؤيد لهذه العملية.'}</label>
   <button type="submit" className="sa-button sa-primary" disabled={busy||Boolean(message)}>{busy?'جارٍ الحفظ…':'تأكيد الحفظ'}</button>
   <button type="button" className="sa-button" disabled={busy} onClick={cancel}>إغلاق</button>
  </form>
  {error&&<p className="sa-error" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 </section>;
}
