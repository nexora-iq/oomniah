import DateField from '../admin-experience/DateField';
import AdminSelect from '../admin-experience/AdminSelect';
import {usePaymentWallet} from '../admin-finance/WalletContext';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {authorityApi} from '../authority/client';
import {supabase} from '../supabase';
import './fill.css';

type Row={
 account_id:string;agent_id:string;branch_id:string;account_state:string;fill_id:string;mode:string;quoted_iqd:string;
 amount_iqd:string|null;event_at:string;age_hours:number;cancelled_at:string|null;refund_state:string|null;exception_id:string|null;
 exception_reason:string|null;receipt_reference:string|null;payout_reference:string|null;receipt_method:string|null;
 agent_evidence:boolean;agent_method:string|null;last_followed_at:string|null;last_outcome:string|null;last_note:string|null;
 issuance_blocked:boolean;exception_hold:boolean;quote_stale:boolean;alert_due:boolean;
 can_receive:boolean;can_review:boolean;can_request:boolean;can_pay:boolean;can_cancel:boolean;
};
type Snapshot={threshold_hours:number;can_configure:boolean;has_more:boolean;rows:Row[];exception_cash_iqd:string|null;exception_due_iqd:string|null;exception_paid_iqd:string|null};
type Filters={p_filter:string;p_agent:string|null;p_branch:string|null;p_mode:string|null;p_from:string|null;p_to:string|null};
type Action='follow'|'receive'|'approve'|'reject'|'pay'|'request'|'cancel';
const initial:Filters={p_filter:'open',p_agent:null,p_branch:null,p_mode:null,p_from:null,p_to:null};
const labels:Record<Action,string>={follow:'تسجيل متابعة',receive:'توثيق قبض استثنائي',approve:'اعتماد الرد',reject:'رفض الرد',pay:'تأكيد الرد الفعلي',request:'إعادة طلب الرد',cancel:'إلغاء الحجز'};
const methods:Record<string,string>={zaincash:'زين كاش',mastercard:'ماستر كارد',asia_balance:'رصيد آسيا',cash:'نقداً',other:'أخرى'};
const statuses:Record<string,string>={requested:'رد قيد المراجعة',approved:'رد معتمد بانتظار التنفيذ',rejected:'رُفض الطلب والالتزام قائم',paid:'رُد المبلغ',short:'دفع ناقص',excess:'دفع زائد',late:'قبض بعد الإلغاء',contacted:'تم التواصل',pending:'قيد المتابعة',escalated:'مصعّد للمالية'};
const errors:Record<string,string>={FILL_USE_STANDARD_RECEIPT:'المبلغ مطابق. استخدم تأكيد القبض العادي من مالية الحساب.',FILL_SEPARATE_REVIEW_AND_PAYOUT:'يجب أن يؤكد الرد موظف مخول غير المراجع.',FILL_EXACT_AMOUNT_REQUIRED:'أدخل المبلغ الكامل المطابق.','23505':'المرجع مستخدم بالفعل.'};
const money=(value:string)=>BigInt(value).toLocaleString('en-US')+' د.ع';
const date=(value:string)=>new Date(value).toLocaleString('en-US',{timeZone:'Asia/Baghdad'});
const day=(value:FormDataEntryValue|null)=>value?String(value)+'T00:00:00+03:00':null;

async function rpc<T>(name:string,args:Record<string,unknown>):Promise<T>{
 const actor=await authorityApi.context();
 if(!actor.revision)throw Error('تعذّر التحقق من صلاحياتك.');
 const response=await supabase.rpc(name,{p_revision:actor.revision,...args});
 if(response.error)throw Error(errors[response.error.message]||errors[response.error.code]||'تعذّرت العملية. راجع الصلاحيات وحالة الحجز ثم حاول مجدداً.');
 return response.data as T;
}

export default function FillOperationsPanel(){
 const treasuryWallet=usePaymentWallet();
 const [data,setData]=useState<Snapshot>(),[filters,setFilters]=useState(initial),[offset,setOffset]=useState(0);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [selection,select]=useState<{row:Row;action:Action}>(),attempt=useRef<{fingerprint:string;id:string}|null>(null),serial=useRef(0);
 const decision=useRef<HTMLFormElement>(null);
 async function load(query:Filters,page:number){
  const id=++serial.current;setLoading(true);setError('');
  try{
   const result=await rpc<Snapshot>('oomniah_fill_operations_read_v1',{...query,p_offset:page});
   if(id===serial.current){setData(result);setFilters(query);setOffset(page);}
  }catch(e){if(id===serial.current){setData(undefined);setError((e as Error).message);}}
  finally{if(id===serial.current)setLoading(false);}
 }
 useEffect(()=>{void load(initial,0);},[]);
 useEffect(()=>{if(selection)decision.current?.focus();},[selection]);
 function filter(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const f=new FormData(event.currentTarget);
  void load({p_filter:String(f.get('filter')),p_agent:String(f.get('agent')).trim()||null,p_branch:String(f.get('branch')).trim()||null,
   p_mode:String(f.get('mode'))||null,p_from:day(f.get('from')),p_to:day(f.get('to'))},0);
 }
 async function saveSetting(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(busy)return;
  const hours=Number(new FormData(event.currentTarget).get('hours'));setBusy(true);setError('');setNotice('');
  try{await rpc('oomniah_fill_follow_settings_v1',{p_hours:hours});await load(filters,offset);setNotice('حُفظت عتبة المتابعة.');}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 async function decide(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!selection||busy)return;
  const {row,action}=selection,f=new FormData(event.currentTarget);
  const input:Record<string,unknown>={note:f.get('note')};
  if(action==='follow')input.outcome=f.get('outcome');
  if(row.exception_id)input.exception_id=row.exception_id;
  if(action==='receive'||action==='pay'){
   input.amount_iqd=action==='pay'?row.amount_iqd:String(f.get('amount'));
   input.method=f.get('method');input.reference=f.get('reference');
  }
  const fingerprint=JSON.stringify([row.fill_id,action,input]);
  const request=attempt.current?.fingerprint===fingerprint?attempt.current:{fingerprint,id:crypto.randomUUID()};
  attempt.current=request;
  setBusy(true);setError('');setNotice('');
  try{
   if(action==='cancel')await rpc('oomniah_fill_manage_v1',{p_account:row.account_id,p_action:'cancel',p_id:row.fill_id});
   else{
    const isOperation=row.exception_id||action==='receive'||action==='follow';
    await rpc(isOperation?'oomniah_fill_operations_command_v1':'oomniah_fill_finance_command_v1',
     {p_account:row.account_id,p_fill:row.fill_id,p_action:action,p_request:request.id,p_input:['receive','pay'].includes(action)?{...input,treasury_box_id:treasuryWallet||null}:input});
   }
   attempt.current=null;select(undefined);await load(filters,offset);setNotice('حُفظت العملية.');
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 function button(row:Row,action:Action){
  return <button type="button" disabled={busy||loading} onClick={()=>{setError('');setNotice('');select({row,action});}}>{labels[action]}</button>;
 }
 return <section className="fill-card ac-card" data-testid="fill-operations" aria-busy={loading}>
  <h2>متابعة حجوزات التعبئة</h2>
  {loading&&<p role="status">جارٍ تحميل الحجوزات…</p>}
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  <form onSubmit={filter}>
   <label>القائمة<AdminSelect name="filter" defaultValue="open"><option value="open">مدفوعة ولم تصدر</option><option value="overdue">تحتاج متابعة</option><option value="refunds">رد حجوزات ملغاة</option><option value="unfunded">حجوزات B دون قبض عادي</option><option value="exceptions">استثناءات القبض</option></AdminSelect></label>
   <label>معرّف الوكيل<input name="agent" maxLength={36} /></label>
   <label>معرّف الفرع<input name="branch" maxLength={36} /></label>
   <label>نظام التحصيل<AdminSelect name="mode"><option value="">الكل</option><option value="agent_collects">A</option><option value="platform_collects">B</option></AdminSelect></label>
   <label>من تاريخ<DateField type="date" name="from"/></label><label>قبل تاريخ<DateField type="date" name="to"/></label>
   <button disabled={busy||loading}>عرض الحجوزات</button>
  </form>
  {data&&<>
   {data.can_configure&&<form onSubmit={saveSetting}>
    <label>عتبة تذكير المتابعة بالساعات<input key={data.threshold_hours} name="hours" type="number" min={1} max={8760} defaultValue={data.threshold_hours} required/></label>
    <button disabled={busy||loading}>حفظ العتبة</button>
   </form>}
   {data.exception_cash_iqd!==null&&<p>قبض استثنائي {money(data.exception_cash_iqd)} · مستحق الرد {money(data.exception_due_iqd||'0')} · رد مؤكد {money(data.exception_paid_iqd||'0')}</p>}
   {!data.rows.length&&!loading&&<p>لا توجد حجوزات مطابقة.</p>}
   {data.rows.map(row=><article key={row.exception_id||row.fill_id}>
    <h3>{row.exception_reason?statuses[row.exception_reason]:row.refund_state?'رد حجز':row.cancelled_at?'حجز ملغى':row.amount_iqd?'حجز مدفوع':'حجز بانتظار القبض'}</h3>
    <p>الحجز <bdi>{row.fill_id}</bdi></p><p>الوكيل <bdi>{row.agent_id}</bdi> · الفرع <bdi>{row.branch_id}</bdi></p>
    <p>{row.mode==='agent_collects'?'A · لدى الوكيل':'B · لدى المنصة'} · {row.amount_iqd?money(row.amount_iqd):'السعر '+money(row.quoted_iqd)} · {date(row.event_at)} · {row.age_hours} ساعة</p>
    {row.receipt_reference&&<p>مرجع القبض <bdi>{row.receipt_reference}</bdi></p>}
    {row.payout_reference&&<p>مرجع الرد <bdi>{row.payout_reference}</bdi></p>}
    {row.refund_state&&<p>{statuses[row.refund_state]}</p>}
    {row.issuance_blocked&&<p>{row.account_state==='blocked'?'الوكيل موقوف':'الإصدار متوقف بالصلاحيات الحالية'}</p>}
    {!row.cancelled_at&&row.exception_hold&&<p>الإصدار معلق لحين تسوية استثناء القبض.</p>}
    {!row.cancelled_at&&row.quote_stale&&<p>تغيّر الكتالوج. يلزم مراجعة السعر المعتمد.</p>}
    {row.alert_due&&<strong>تحتاج متابعة</strong>}
    {row.last_followed_at&&<p>{statuses[row.last_outcome||'']} · {date(row.last_followed_at)} · {row.last_note}</p>}
    {row.amount_iqd&&row.refund_state!=='paid'&&button(row,'follow')}
    {!row.cancelled_at&&row.can_cancel&&button(row,'cancel')}
    {row.mode==='platform_collects'&&!row.exception_id&&row.can_receive&&button(row,'receive')}
    {(row.refund_state==='requested'||(row.exception_id&&row.refund_state==='rejected'))&&row.can_review&&<>{button(row,'approve')}{button(row,'reject')}</>}
    {!row.exception_id&&row.refund_state==='rejected'&&row.can_request&&button(row,'request')}
    {row.refund_state==='approved'&&row.can_pay&&(row.mode==='platform_collects'||row.agent_evidence)&&button(row,'pay')}
   </article>)}
   {(offset>0||data.has_more)&&<nav aria-label="صفحات حجوزات التعبئة">
    <button disabled={loading||busy||!offset} onClick={()=>void load(filters,offset-50)}>السابق</button>
    <button disabled={loading||busy||!data.has_more||offset>=100000} onClick={()=>void load(filters,offset+50)}>التالي</button>
   </nav>}
  </>}
  {selection&&<form ref={decision} tabIndex={-1} key={(selection.row.exception_id||selection.row.fill_id)+selection.action} onSubmit={decide} data-testid="fill-operations-decision">
   <h3>{labels[selection.action]}</h3><p>الحجز <bdi>{selection.row.fill_id}</bdi></p>
   {selection.action==='follow'&&<label>النتيجة<AdminSelect name="outcome"><option value="contacted">تم التواصل</option><option value="pending">قيد المتابعة</option><option value="escalated">تصعيد للمالية</option></AdminSelect></label>}
   {selection.action==='receive'&&<label>المبلغ المقبوض فعلياً<input name="amount" inputMode="numeric" pattern="[1-9][0-9]{0,15}" required/></label>}
   {selection.action==='pay'&&selection.row.amount_iqd&&<p>مبلغ الرد الكامل {money(selection.row.amount_iqd)}</p>}
   {['receive','pay'].includes(selection.action)&&<>
    <label>الطريقة<AdminSelect name="method" defaultValue={selection.row.agent_method||selection.row.receipt_method||'zaincash'}>{Object.entries(methods).map(([value,label])=><option key={value} value={value}>{label}</option>)}</AdminSelect></label>
    <label>المرجع الخارجي<input name="reference" minLength={8} maxLength={160} required defaultValue={selection.row.mode==='agent_collects'?selection.row.payout_reference||'':''}/></label>
    <label className="fill-check"><input type="checkbox" required/>تحققت من الحركة الفعلية خارج المنصة.</label>
   </>}
   {selection.action==='cancel'?<p>هل تريد إلغاء رابط التعبئة؟ لن يتمكن الزبون من استخدامه لإنشاء الهدية بعد الإلغاء. يبقى أي دفع فعلي للمنصة محفوظاً للمراجعة المستقلة.</p>:<label>نتيجة المتابعة أو المراجعة<input name="note" minLength={10} maxLength={500} required/></label>}
   <button disabled={busy}>حفظ القرار</button><button type="button" disabled={busy} onClick={()=>select(undefined)}>رجوع</button>
  </form>}
 </section>;
}
