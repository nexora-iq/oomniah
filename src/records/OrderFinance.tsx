import {useCallback,useEffect,useMemo,useState,type FormEvent}from'react';
import {supabase}from'../supabase';
import {createManualAccountingApi,type ManualSnapshot,type FinanceOrderTarget}from'../agent-accounting/manualApi';
import RefundWorkflow from'../issuance/RefundWorkflow';
import PaymentReviewFields from'../admin-finance/PaymentReviewFields';
import {submitPaymentReview}from'../admin-finance/paymentReviewCommand';
import {recordRpc,type Area}from'./api';
import {useAuthoritySession}from'../authority/client';
export default function OrderFinance({account,order,area,onChanged}:{account:string;order:string;area:Area;onChanged:()=>void}){
 const revision=useAuthoritySession()?.revision??'',[offset,setOffset]=useState(0);
 const api=useMemo(()=>createManualAccountingApi(async(n,a)=>await supabase.rpc(n==='oomniah_accounting_read_v2'?'oomniah_record_finance_v1':n,n==='oomniah_accounting_read_v2'?{p_revision:revision,p_area:area,p_order:order,p_offset:offset}:a),undefined,true),[revision,area,order,offset]),[data,setData]=useState<ManualSnapshot>(),[target,setTarget]=useState<FinanceOrderTarget|null>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{try{const [s,t]=await Promise.all([api.read(account),api.orderTarget!(order)]);setData({...s,orders:s.orders.filter(o=>o.id===order),refund_orders:s.refund_orders?.filter(o=>o.order_id===order),refunds:s.refunds?.filter(r=>r.order_id===order),issued_gifts:s.issued_gifts?.filter(g=>g.order_id===order)});setTarget(t);setError('');}catch(e){setError((e as Error).message);}},[api,account,order]);
 useEffect(()=>{void load();},[load]);
 if(error)return <section className="pw-card"><p role="alert">تعذّر تحميل إجراءات الطلب المالية بالصلاحية الحالية.</p><button onClick={()=>void load()}>إعادة المحاولة</button></section>;
 if(!data)return <p role="status">جارٍ قراءة إجراءات الطلب المسموحة…</p>;
 const row={id:order,account_id:account,kind:'order',state:target?.status,remaining_iqd:target?.remaining_iqd,amount_iqd:target?.total_iqd};
 async function review(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!data||busy)return;setBusy(true);try{await submitPaymentReview(row,new FormData(e.currentTarget),data.actor_id!,recordRpc,sessionStorage);await load();onChanged();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const hasRefund=(area!=='agent'&&(data.refund_orders?.some(o=>o.cap_iqd!=='0')??false))||(data.refunds?.length??0)>0;
 const refundActions=area==='agent'?{request:false,approve:false,pay:false,stop:false}:data.refund_actions;
 return <section className="pw-card"><h3>المراجعة والإجراءات المالية لهذا الطلب</h3>{target&&target.remaining_iqd!=='0'&&data.actions.collect&&<form onSubmit={review}><PaymentReviewFields row={row} busy={busy} allowedOperations={['collect']}/><button disabled={busy}>حفظ مراجعة القبض</button></form>}{hasRefund&&<RefundWorkflow api={api} account={account} data={{...data,refund_actions:refundActions,refunds:data.refunds?.slice(0,50)}} onChanged={async()=>{await load();onChanged();}} orderLabel={()=>'الطلب المحدد'} showSummary={false}/>}{((data.refunds?.length??0)>50||offset>0)&&<nav><button disabled={!offset} onClick={()=>setOffset(n=>Math.max(0,n-50))}>استرجاعات أحدث</button><button disabled={(data.refunds?.length??0)<=50} onClick={()=>setOffset(n=>n+50)}>استرجاعات أقدم</button></nav>}<small>استرجاع الهدية بعد إصدار رابطها النهائي مقفول في العقد الحالي. سجلات الاسترجاع السابقة محفوظة؛ اعتماد سابق لا يعني تأكيد الصرف.</small></section>;
}
