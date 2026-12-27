import AdminSelect from '../admin-experience/AdminSelect';
import {useRef,useState,type FormEvent} from 'react';
import {baghdadDate,money} from '../agent-accounting/api';
import type {ManualApi,ManualSnapshot,RefundAction} from '../agent-accounting/manualApi';
import {intentStore} from './intentStore';
import{useAuthoritySession}from'../authority/client';

const labels={requested:'قيد المراجعة',approved:'مستحق ولم يُصرف',rejected:'مرفوض',paid:'صُرف بتأكيد يدوي'};
const kinds={issue:'الإصدار',edit:'تعديل',renew:'تجديد'};
export default function RefundWorkflow({api,account,data,onChanged,orderLabel,showSummary=true}:{api:ManualApi;account:string;data:ManualSnapshot;onChanged:()=>Promise<void>;orderLabel?:(id:string)=>string;showSummary?:boolean}){
 const founder=useAuthoritySession()?.owner===true;
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [selected,setSelected]=useState(''),[decision,setDecision]=useState<RefundAction>('approve');
 const lock=useRef(false);
 const actions=data.refund_actions;
 if(!actions||!api.refund)return null;
 const orders=data.refund_orders?.filter(o=>o.cap_iqd!=='0')||[];
 const list=data.refunds||[];
 const record=list.find(r=>r.id===selected);
 const summary=data.summary as typeof data.summary&Record<string,string>;
 async function act(event:FormEvent<HTMLFormElement>,action:RefundAction){
  event.preventDefault();if(lock.current)return;
  const form=new FormData(event.currentTarget),reason=String(form.get('reason')??'');
  let input:Record<string,unknown>={reason};
  if(action==='request')input={...input,order_id:String(form.get('order')),amount_iqd:String(form.get('amount'))};
  else{
   if(!record)return;
   input={...input,refund_id:record.id};
   if(action==='approve')input.stop_link=form.has('stop_link');
   if(action==='pay')input={...input,amount_iqd:record.amount_iqd,reference:String(form.get('reference')),confirmed:form.has('confirmed')};
  }
  lock.current=true;setBusy(true);setError('');setMessage('');
  const store=intentStore(sessionStorage,`oomniah:refund:${data.actor_id}:${account}:${action}:${input.order_id||input.refund_id}`);
  try{
   const pending=store.read();
   if(pending&&api.refundStatus){
    const recovered=await api.refundStatus(account,pending.id);
    if(recovered.state!=='unknown'){
     store.clear();setMessage(labels[recovered.state]);setSelected('');await onChanged();return;
    }
   }
   const request=await store.save(crypto.randomUUID(),input);
   const result=await api.refund!(account,action,input,request);
   store.clear();setMessage(labels[result.state]);setSelected('');await onChanged();
  }catch(e){if((e as {definitive?:boolean}).definitive)store.clear();setError((e as Error).message);}
  finally{lock.current=false;setBusy(false);}
 }
 return <section className="ac-card refund-workflow">
  <h2>الاسترجاع المالي</h2>
  {showSummary&&<dl><dt>مستحق للصرف</dt><dd>{money(summary.refund_due_iqd||'0')}</dd><dt>مصروف في الفترة</dt><dd>{money(summary.refunded_iqd||'0')}</dd>
   <dt>عمولة محجوزة للاسترجاع</dt><dd>{money(summary.refund_reserved_iqd||'0')}</dd><dt>عمولة تُسترد من المتاح</dt><dd>{money(summary.refund_recovery_iqd||'0')}</dd>
   <dt>رصيد تسوية سابق مستحق للوكيل</dt><dd>{money(summary.refund_credit_iqd||'0')}</dd></dl>}
  {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  {actions.request&&orders.length>0&&<form data-testid="refund-request" onSubmit={e=>void act(e,'request')}>
   <label>الطلب<AdminSelect name="order" required>{orders.map(o=><option key={o.order_id} value={o.order_id}>{kinds[o.kind]} · {orderLabel?.(o.order_id)??o.order_id} · الحد {money(o.cap_iqd)}</option>)}</AdminSelect></label>
   <label>المبلغ IQD<input name="amount" required inputMode="numeric" pattern="[1-9][0-9]{0,15}"/></label>
   {!founder&&<label>السبب<input name="reason" required minLength={10} maxLength={500}/></label>}<button disabled={busy}>طلب استرجاع</button>
  </form>}
  {list.length>0&&<ul>{list.map(r=><li key={r.id}>{money(r.amount_iqd)} · {labels[r.state]}{r.stop_link?' · الرابط موقوف':''}
   <p>الطلب <code>{r.order_id}</code>{r.requested_at&&<> · {baghdadDate(r.requested_at)}</>}</p>
   {r.reason&&<p>{r.reason}</p>}
   {((actions.approve&&['requested','approved'].includes(r.state))||(actions.pay&&r.state==='approved'))&&
    <button type="button" disabled={busy} onClick={()=>{setSelected(r.id);setDecision(r.state==='requested'?'approve':actions.pay?'pay':'reject');}}>فتح القرار</button>}</li>)}</ul>}
  {record&&<form key={record.id} data-testid="refund-decision" onSubmit={e=>void act(e,decision)}>
   <p>الطلب <code>{record.order_id}</code> · المبلغ {money(record.amount_iqd)}</p>
   <label>القرار<AdminSelect name="decision" value={decision} onChange={e=>setDecision(e.target.value as RefundAction)}>
    {actions.approve&&record.state==='requested'&&<option value="approve">اعتماد المبلغ دون صرف</option>}
    {actions.approve&&<option value="reject">رفض الاسترجاع</option>}
    {actions.pay&&record.state==='approved'&&<option value="pay">تأكيد الصرف الفعلي</option>}
   </AdminSelect></label>
   {decision==='approve'&&actions.stop&&<label><input type="checkbox" name="stop_link"/>إيقاف الرابط</label>}
   {decision==='pay'&&<><label>مرجع الصرف الخارجي<input name="reference" required minLength={8} maxLength={160}/></label>
    <label><input type="checkbox" name="confirmed" required/>تحققت من دفع هذا المبلغ فعلياً خارج المنصة</label></>}
   {!founder&&<label>سبب القرار أو ملاحظة التحقق<input name="reason" required minLength={10} maxLength={500}/></label>}
   <button disabled={busy}>حفظ القرار</button>
  </form>}
 </section>;
}
