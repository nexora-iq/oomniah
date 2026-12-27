import {useInlineDecision} from '../admin-experience/useInlineDecision';
import DateField from '../admin-experience/DateField';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {ManualApi,ManualSnapshot} from '../agent-accounting/manualApi';
import {call,type Goal} from './api';
import {money,date,Status} from './components';
type Row={id:string;created_at:string;total_iqd:string;remaining_iqd:number;payment_method:string;review_state:string;reason:string|null;kind:string;customer_name:string|null;customer_contact:string|null};
type Queue={items:Row[];pending:number;pending_limit:number;goal:Goal;actor_revision:string;agent_revision:string};
export default function PaymentReviewPanel({account,data,api,onChanged,canPolicy}:{account:string;data:ManualSnapshot;api:ManualApi;onChanged:()=>Promise<void>;canPolicy:boolean}){
 const [queue,setQueue]=useState<Queue|null>(null),[page,setPage]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const {ask,confirmation,decisionPending}=useInlineDecision();
 const attempt=useRef<{key:string;fingerprint:string}|null>(null),locked=useRef(false);
 const load=useCallback(async()=>{setQueue(await call<Queue>('oomniah_agent_payment_queue_v1',{p_account:account,p_page:page}));},[account,page]);
 useEffect(()=>{void load().catch(e=>setError(e.message));},[load,data.summary.pending_orders]);
 async function command(kind:'collect'|'reject'|'limit'|'exception',input:Record<string,unknown>){
  if(locked.current||!queue)return;locked.current=true;setBusy(true);setError('');setMessage('');const fingerprint=JSON.stringify([kind,input]);
  try{
   if(attempt.current&&attempt.current.fingerprint!==fingerprint)throw Error('توجد محاولة غير محسومة. أعد إرسال نفس العملية أولاً.');
   const saved=attempt.current??{key:crypto.randomUUID(),fingerprint};attempt.current=saved;
   if(kind==='collect')await api.command(account,'collect',input,saved.key);
   else if(kind==='reject')await call('oomniah_agent_payment_review_v1',{p_order:input.order_id,p_revision:queue.actor_revision,p_agent_revision:queue.agent_revision,p_request:saved.key,p_reason:input.reason});
   else await call('oomniah_agent_policy_v1',{p_account:account,p_revision:queue.actor_revision,p_request:saved.key,p_limit:kind==='limit'?Number(input.limit):null,p_month:kind==='exception'?input.month:null,p_reason:input.reason});
   attempt.current=null;setMessage('حُفظت العملية في الخادم.');await load();await onChanged();
  }catch(e){setError((e as Error).message);}finally{locked.current=false;setBusy(false);}
 }
 if(!data.actions.collect)return null;
 return <section className="ac-card" aria-label="مراجعة دفعات الوكيل"><h2>مراجعة الدفع وحدود الوكيل</h2>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}{confirmation}{queue?<><p>طلبات B قيد المراجعة: {queue.pending} / {queue.pending_limit}</p>{queue.items.slice(0,20).map(o=><article key={o.id}><h3>{o.kind==='renew'?'تجديد معلق — الاستحقاق السابق محفوظ':'إصدار هدية'}</h3><code>{o.id}</code><p>{o.customer_name} · {o.customer_contact}</p><p>{money(o.total_iqd)} · المتبقي {money(o.remaining_iqd)} · {date(o.created_at)}</p><Status value={o.review_state}/>{o.reason&&<p>سبب المراجعة السابقة: {o.reason}</p>}
 <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);ask('هل تؤكد استلام المبلغ الفعلي والتحقق من المرجع؟',()=>void command('collect',{order_id:o.id,amount_iqd:String(f.get('amount')),reference:String(f.get('reference')),review_note:String(f.get('note'))}));}}><label>المبلغ المستلم فعلياً<input type="number" name="amount" min="1" max={o.remaining_iqd} defaultValue={o.remaining_iqd} required/></label><label>مرجع مستقل<input name="reference" minLength={8} maxLength={200} required/></label><label>ملاحظة التحقق<textarea name="note" minLength={10} maxLength={1000} required/></label><button disabled={busy||decisionPending}>تأكيد الدفع الفعلي{o.review_state==='rejected'?' ومعالجة التعطيل':''}</button></form>
 {data.refund_actions?.stop&&o.review_state!=='rejected'&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);ask(o.kind==='renew'?'رفض دفع التجديد مع إبقاء المدة السابقة؟':'رفض الدفع وتعطيل الرابط غير المدفوع؟',()=>void command('reject',{order_id:o.id,reason:String(f.get('reason'))}));}}><label>سبب تعذر تأكيد الدفع<textarea name="reason" minLength={10} maxLength={1000} required/></label><button disabled={busy||decisionPending}>تعذر تأكيد الدفع</button></form>}</article>)}<div className="ac-actions"><button disabled={page===0||busy||decisionPending} onClick={()=>setPage(p=>p-1)}>السابق</button><button disabled={queue.items.length<=20||busy||decisionPending} onClick={()=>setPage(p=>p+1)}>التالي</button></div>
 {canPolicy&&<><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void command('limit',{limit:f.get('limit'),reason:f.get('reason')});}}><h3>حد الطلبات المعلقة</h3><input aria-label="حد الطلبات المعلقة" type="number" name="limit" min="0" max="10000" defaultValue={queue.pending_limit} key={queue.pending_limit} required/><label>سبب التعديل<textarea name="reason" minLength={10} maxLength={1000} required/></label><button disabled={busy||decisionPending}>حفظ الحد</button><p>خفض الحد لا يلغي الطلبات السابقة.</p></form><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void command('exception',{month:String(f.get('month'))+'-01',reason:f.get('reason')});}}><h3>استثناء هدف شهري وإعادة تفعيل البيع</h3><p>الحالة: {queue.goal.held?'البيع موقوف':'البيع غير موقوف'} · شهر الانضمام {queue.goal.joined_month}</p><label>الشهر غير المستوفى<DateField type="month" name="month" required/></label><label>سبب الاستثناء<textarea name="reason" minLength={10} maxLength={1000} required/></label><button disabled={busy||decisionPending}>اعتماد استثناء موثق</button></form></>}
 </>:<p role="status">جارٍ قراءة الطلبات والصلاحيات…</p>}</section>;
}
