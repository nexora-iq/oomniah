import AdminSelect from '../admin-experience/AdminSelect';
import {usePaymentWallet} from '../admin-finance/WalletContext';
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {authorityApi} from '../authority/client';
import {supabase} from '../supabase';
import {Wallet,ClipboardList,Search,CheckCircle2} from 'lucide-react';
import {money as agentMoney,date as agentDate,agentCopy} from '../agent-workspace/format';
import {Modal,DataList} from '../agent-workspace/components';
import {SectionHeading,WorkspaceSkeleton} from '../agent-workspace/Motion';

type Action='reject_payment'|'receive'|'request'|'approve'|'reject'|'pay'|'agent_evidence';
type Row={id:string;created_at:string;recorded_at:string|null;paid_at:string|null;theme:string;mode:string;total_iqd:string;funds:string|null;
 status:string;refund_state:string|null;method:string|null;payout_method:string|null;receipt_reference:string|null;refund_reference:string|null;
 agent_evidence:boolean;agent_evidence_method:string|null;agent_evidence_note:string|null};
type Snapshot={agent:string;branch:string;staff:boolean;has_more:boolean;rows:Row[];actions:Record<string,boolean>;summary:Record<string,string>};
const actions:Record<Action,string>={reject_payment:'تعذر تأكيد الدفع',receive:'تأكيد الدفع الفعلي',request:'إعادة طلب الاسترجاع',approve:'اعتماد الاسترجاع',reject:'رفض الاسترجاع',pay:'تأكيد الرد الفعلي',agent_evidence:'توثيق رد الوكيل'};
const statuses:Record<string,string>={rejected:'تعذر تأكيد الدفع — رابط التعبئة موقوف',awaiting:'بانتظار القبض',ready:'حجز دون مبلغ مستحق',funded:'قبض مؤكد — لم تصدر الهدية',issued:'تم إصدار الهدية',cancelled:'ملغي — السجل المالي محفوظ',requested:'ملغى — الاسترجاع قيد المراجعة',approved:'استرجاع معتمد بانتظار الصرف',refund_rejected:'رُفض الطلب — التزام تاريخي قائم',paid:'تم تأكيد رد المبلغ'};
const agentStatuses:Record<string,string>={rejected:'تعذر تأكيد الدفع — رابط التعبئة غير متاح',awaiting:'الدفع قيد المراجعة',ready:'بانتظار تعبئة المعلومات',funded:'تم تأكيد الدفع — بانتظار إنشاء الهدية',issued:'تم إنشاء الهدية',cancelled:'ملغى'};
const methods:Record<string,string>={zaincash:'زين كاش',mastercard:'ماستر كارد',asia_balance:'رصيد آسيا',cash:'نقداً',other:'أخرى'};
const amounts=new Set<Action>(['receive','pay','agent_evidence']);
const format=(value:string)=>BigInt(value).toLocaleString('ar-IQ-u-nu-latn')+' د.ع';
const date=(value:string)=>new Date(value).toLocaleString('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad'});
const errors:Record<string,string>={FILL_EXACT_AMOUNT_REQUIRED:'يلزم المبلغ الكامل المطابق للحجز.',FILL_SEPARATE_REVIEW_AND_PAYOUT:'يجب أن يؤكد الصرف شخص مخوّل غير المراجع.',FILL_AGENT_EVIDENCE_REQUIRED:'يلزم مطابقة آخر توثيق من الوكيل والتحقق منه.',FILL_REFUND_STATE:'حدّث القائمة. حالة الاسترجاع لا تسمح بهذه العملية.',FILL_RECEIPT_STATE:'حدّث القائمة. الحجز لا يقبل تأكيد قبض آخر.','23505':'المرجع مستخدم بالفعل.'};

export default function FillFinancePanel({account,onChanged,workspace=false,initialFill='',recordReference}:{account:string;onChanged:()=>Promise<void>;workspace?:boolean;initialFill?:string;recordReference?:string}){
 const treasuryWallet=usePaymentWallet();
 const [data,setData]=useState<Snapshot>(),[filter,setFilter]=useState('all'),[search,setSearch]=useState(initialFill),[offset,setOffset]=useState(0);
 const [selected,select]=useState<{row:Row;action:Action}>(),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const locked=useRef(false),receipt=useRef<{id:string;key:string}|null>(null),sequence=useRef(0);
 const invalidate=useCallback(()=>{sequence.current++;},[]);
 async function load(nextFilter=filter,nextSearch=search,nextOffset=offset){
  const version=++sequence.current;
  try{
   const actor=await authorityApi.context();
   const {data:value,error}=await supabase.rpc('oomniah_fill_finance_read_v1',{p_account:account,p_revision:actor.revision,p_filter:nextFilter,p_search:nextSearch,p_offset:nextOffset});
   if(error)throw Error('تعذّر تحميل مالية الحجوزات. تحقق من الصلاحيات.');
   if(version===sequence.current){setData(value);setFilter(nextFilter);setSearch(nextSearch);setOffset(nextOffset);}
  }catch(e){if(version===sequence.current)setError((e as Error).message);}
 }
 useEffect(()=>{void load();return invalidate;
 // Account changes remount this panel.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[account]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!selected||locked.current)return;
  locked.current=true;setBusy(true);setMessage('');setError('');
  const {row,action}=selected,form=new FormData(event.currentTarget);
  const input=amounts.has(action)?{amount_iqd:action==='receive'?row.total_iqd:row.funds,method:form.get('method'),reference:form.get('reference'),note:form.get('note')}:{note:form.get('note')};
  const key=JSON.stringify([row.id,action,input]);
  const attempt=receipt.current?.key===key?receipt.current:{key,id:crypto.randomUUID()};
  receipt.current=attempt;
  try{
   const actor=await authorityApi.context();
   const {error}=await supabase.rpc('oomniah_fill_finance_command_v1',{p_account:account,p_revision:actor.revision,p_fill:row.id,p_action:action,p_request:attempt.id,p_input:action==='receive'?{...input,treasury_box_id:treasuryWallet||null}:input});
   if(error)throw Error(errors[error.message]||errors[error.code]||'تعذر تأكيد النتيجة. أعد المحاولة بنفس البيانات أو حدّث القائمة.');
   receipt.current=null;select(undefined);setMessage('حُفظ القرار المالي.');await load();await onChanged();
  }catch(e){setError((e as Error).message);}
  finally{locked.current=false;setBusy(false);}
 }
 const button=(row:Row,action:Action)=><button type="button" disabled={busy} onClick={()=>{select({row,action});setError('');setMessage('');}}>{actions[action]}</button>;
 if(workspace)return <section className="aw-finance-reservations" data-testid="fill-finance">
  <SectionHeading title="حالة دفع الروابط تعبئة" detail="حالة المبلغ المرتبط بطلب الزبون، وفق المراجعة الفعلية." icon={<Wallet/>} tone="orange"/>
  {error&&<p className="aw-alert" role="alert">{agentCopy(error)}</p>}{message&&<p className="aw-feedback" role="status"><CheckCircle2/>{agentCopy(message)}</p>}
  {!data?<WorkspaceSkeleton/>:<>
   <p className="aw-note">رابط التعبئة ليس بيعاً. تظهر الأرباح بعد إصدار الهدية وتحقق شروط الدفع.</p>
   {!recordReference&&<form className="aw-card aw-fill-filters" onSubmit={event=>{event.preventDefault();const f=new FormData(event.currentTarget);void load(String(f.get('filter')),String(f.get('search')).trim(),0);}}>
    <label>الحالة<AdminSelect name="filter" defaultValue={filter}><option value="all">كل روابط التعبئة</option><option value="awaiting">الدفع قيد المراجعة</option><option value="funded">مدفوعة غير مكتملة</option><option value="issued">الهدية صدرت</option></AdminSelect></label>
    <label>البحث<input name="search" placeholder="مرجع الدفع، إن وجد" defaultValue={search} maxLength={160}/></label><button className="aw-button aw-secondary" disabled={busy}><Search/>بحث</button>
   </form>}
   {data.rows.filter(row=>!recordReference||row.id===initialFill).map(row=><article className="aw-card aw-fill-request" key={row.id}>
    <div className="aw-fill-request-heading"><span className="aw-icon-tile" data-tone={row.status==='issued'?'green':'orange'}><ClipboardList/></span><div><h3>{row.theme}</h3><p>{agentDate(row.created_at)}</p></div><span className="aw-status aw-status-pending">{agentCopy(agentStatuses[row.status]??(row.status==='refund'?'سجل تاريخي محفوظ':'تحتاج متابعة'))}</span></div>
    <DataList rows={[["المبلغ",agentMoney(row.total_iqd)],["تاريخ تأكيد الدفع",row.recorded_at?agentDate(row.recorded_at):'قيد المراجعة'],["حالة الطلب",row.status==='cancelled'?'ملغى':row.status==='issued'?'صدرت الهدية':'قيد الإعداد']]}/>
    <div className="aw-row-actions">{data.actions.receive&&row.mode==='platform_collects'&&['awaiting','rejected'].includes(row.status)&&<button className="aw-button" disabled={busy} onClick={()=>select({row,action:'receive'})}>تأكيد الدفع</button>}{data.actions.reject_payment&&row.mode==='platform_collects'&&row.status==='awaiting'&&button(row,'reject_payment')}</div>
   </article>)}
   {!data.rows.length&&<div className="aw-empty"><ClipboardList/><h3>لا توجد نتائج</h3></div>}
   <nav className="aw-pagination"><button disabled={!offset||busy} onClick={()=>void load(filter,search,offset-50)}>الأحدث</button><button disabled={!data.has_more||busy} onClick={()=>void load(filter,search,offset+50)}>الأقدم</button></nav>
  </>}
  {selected&&<Modal title={agentCopy(actions[selected.action])} onClose={()=>{if(!busy)select(undefined);}}><form data-testid="fill-finance-decision" onSubmit={submit}><DataList rows={[["رابط التعبئة",selected.row.theme],["المبلغ",agentMoney(selected.action==='receive'?selected.row.total_iqd:selected.row.funds??'0')]]}/>{amounts.has(selected.action)&&<><label>طريقة الدفع<AdminSelect name="method" defaultValue={selected.row.agent_evidence_method||selected.row.method||'zaincash'}>{Object.entries(methods).map(([key,label])=><option key={key} value={key}>{label}</option>)}</AdminSelect></label><label>مرجع العملية<input name="reference" minLength={8} maxLength={160} required defaultValue={selected.action==='pay'&&selected.row.mode==='agent_collects'?selected.row.refund_reference||'':''}/></label><label className="aw-check"><input type="checkbox" required/>أؤكد إتمام العملية فعلياً خارج المنصة.</label></>}<label>ملاحظة المراجعة<input name="note" minLength={10} maxLength={500} required/></label><button className="aw-button" disabled={busy}>{busy?'جارٍ الحفظ…':'تأكيد وحفظ'}</button></form></Modal>}
 </section>;
 return <section className="fill-card" data-testid="fill-finance">
  <h3>دفعات حجوزات التعبئة والسجل التاريخي</h3>
  {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  {!recordReference&&<form onSubmit={event=>{event.preventDefault();const f=new FormData(event.currentTarget);void load(String(f.get('filter')),String(f.get('search')).trim(),0);}}>
   <label>الحالة<AdminSelect name="filter" defaultValue={filter}><option value="all">كل الحجوزات</option><option value="awaiting">بانتظار القبض</option><option value="funded">مدفوعة غير مكتملة</option><option value="refund">الاسترجاعات</option><option value="issued">صادرة</option></AdminSelect></label>
   <label>بحث بمعرف الحجز أو المرجع المتاح<input name="search" defaultValue={search} maxLength={160}/></label><button>تحديث النتائج</button>
  </form>}
  {recordReference&&<button type="button" onClick={()=>void load()}>تحديث مراجعة الحجز</button>}
  {data&&<>
   {data.staff&&!recordReference&&<p>الوكيل <bdi>{data.agent}</bdi> · الفرع <bdi>{data.branch}</bdi></p>}
   {data.rows.filter(row=>!recordReference||row.id===initialFill).map(row=><article key={row.id}>
    <h4>{row.theme} · {statuses[row.refund_state==='rejected'?'refund_rejected':row.refund_state||row.status]}</h4>
    <p><span>{recordReference??row.id}</span> · {date(row.created_at)} · {format(row.total_iqd)}</p>
    {row.recorded_at&&<p>وقت توثيق الاستلام {date(row.recorded_at)} · {methods[row.method||'']}</p>}
    {row.receipt_reference&&<p>مرجع القبض <bdi>{row.receipt_reference}</bdi></p>}
    {row.refund_reference&&<p>مرجع الرد <bdi>{row.refund_reference}</bdi>{row.payout_method&&' · '+methods[row.payout_method]}</p>}
    {row.agent_evidence_note&&<p>{row.agent_evidence_note}</p>}
    {row.paid_at&&<p>وقت تأكيد الرد {date(row.paid_at)}</p>}
    {data.actions.receive&&row.mode==='platform_collects'&&['awaiting','rejected'].includes(row.status)&&button(row,'receive')}{data.actions.reject_payment&&row.mode==='platform_collects'&&row.status==='awaiting'&&button(row,'reject_payment')}
   </article>)}
   {(offset>0||data.has_more)&&<><button disabled={!offset} onClick={()=>void load(filter,search,offset-50)}>الأحدث</button><button disabled={!data.has_more} onClick={()=>void load(filter,search,offset+50)}>الأقدم</button></>}
  </>}
  {selected&&<form data-testid="fill-finance-decision" key={selected.row.id+selected.action} onSubmit={submit}>
   <h4>{actions[selected.action]} · {format(selected.action==='receive'?selected.row.total_iqd:selected.row.funds||'0')}</h4>
   <span>{recordReference??selected.row.id}</span>
   {amounts.has(selected.action)&&<>
    <label>طريقة الدفع<AdminSelect name="method" defaultValue={selected.row.agent_evidence_method||selected.row.method||'zaincash'}>{Object.entries(methods).map(([key,label])=><option key={key} value={key}>{label}</option>)}</AdminSelect></label>
    <label>المرجع الخارجي<input name="reference" minLength={8} maxLength={160} required defaultValue={selected.action==='pay'&&selected.row.mode==='agent_collects'?selected.row.refund_reference||'':''}/></label>
    <label className="fill-check"><input type="checkbox" required/>تحققت من العملية الفعلية خارج المنصة.</label>
   </>}
   <label>ملاحظة المراجعة<input name="note" minLength={10} maxLength={500} required/></label>
   <button disabled={busy}>حفظ القرار المالي</button><button type="button" disabled={busy} onClick={()=>select(undefined)}>رجوع</button>
  </form>}
 </section>;
}
