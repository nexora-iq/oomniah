import {useInlineDecision} from '../admin-experience/useInlineDecision';
import AdminSelect from '../admin-experience/AdminSelect';
import AgentSelect from '../superadmin-v2/AgentSelect';
import {useFinancialAttempt,type AttemptAction} from './financialAttempt';

import FillManagerEntry from '../customer-fill/FillManagerEntry';
import {fillFinanceEnabled} from '../customer-fill/protocol';
import FillOperationsPanel from '../customer-fill/FillOperationsPanel';
import {useAuthoritySession} from '../authority/client';
import LinkMaintenanceActions from '../issuance/LinkMaintenanceActions';
import IssuedOrderReview from '../issuance/IssuedOrderReview';
import IssuedGiftLink from '../issuance/IssuedGiftLink';
import PaymentReviewPanel from '../agent-workspace/PaymentReviewPanel';
import{useCallback,useEffect,useRef,useState}from'react';
import type{FinanceOrderTarget,FinanceRecordLink,FinanceRecordTarget,ManualApi,ManualSnapshot}from'./manualApi';import{money,baghdadDate,type Operation}from'./api';import'./accounting.css';
export function ManualAccounting({api,administrator=false,initialSearch='',initialOrder,initialRecord}:{api:ManualApi;administrator?:boolean;initialSearch?:string;initialOrder?:string;initialRecord?:FinanceRecordLink}){
 const[accounts,setAccounts]=useState<{id:string;label:string}[]>([]),[selected,setSelected]=useState(''),[data,setData]=useState<ManualSnapshot|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[preview,setPreview]=useState('');
 const [target,setTarget]=useState<FinanceOrderTarget|null>(null),[targetStatus,setTargetStatus]=useState<''|'loading'|'missing'|'error'>('');
 const [record,setRecord]=useState<FinanceRecordTarget|null>(null);
 const recordId=initialRecord?.id??(!administrator?initialOrder:undefined),recordKind=initialRecord?.kind??'order';
 const [targetRetry,setTargetRetry]=useState(0);
 const owner=data?.link_maintenance_owner===true;
 const authority=useAuthoritySession();
 const actor=data?.actor_id??authority?.user_id;
 const attempt=useFinancialAttempt(actor&&selected?actor+':accounting:'+selected:undefined);
 const [pickedAgent,setPickedAgent]=useState(''),[search,setSearch]=useState(initialSearch),[mode,setMode]=useState(''),[accountOffset,setAccountOffset]=useState(0),[recordOffset,setRecordOffset]=useState(0);
 const request=useRef(crypto.randomUUID()),uploadRequest=useRef(crypto.randomUUID()),gift=useRef(crypto.randomUUID()),locked=useRef(false),readSequence=useRef(0);
 const {ask,confirmation}=useInlineDecision();
 const reload=useCallback(async()=>{const seq=++readSequence.current;if(!selected)return;try{const snapshot=await api.read(selected,{offset:recordOffset});if(seq===readSequence.current)setData(snapshot);}catch(e){if(seq===readSequence.current){setError((e as Error).message);setData(null);}}},[api,selected,recordOffset]);
 useEffect(()=>{
  if(!administrator||!initialOrder||!api.orderTarget)return;
  let live=true;setTargetStatus('loading');
  void api.orderTarget(initialOrder).then(order=>{
   if(!live)return;
   setTarget(order);setTargetStatus(order?'':'missing');
   if(order)setSelected(order.account_id);
  }).catch(()=>{if(live)setTargetStatus('error');});
  return()=>{live=false;};
 },[administrator,initialOrder,api,targetRetry]);
 useEffect(()=>{
  if(!recordId||!api.recordTarget)return;
  let live=true;setTargetStatus('loading');
  void api.recordTarget({id:recordId,kind:recordKind}).then(result=>{
   if(!live)return;
   setRecord(result);setTargetStatus(result?'':'missing');
   if(result)setSelected(result.account_id);
  }).catch(()=>{if(live)setTargetStatus('error');});
  return()=>{live=false;};
 },[recordId,recordKind,api,targetRetry]);
 const invalidateRead=useCallback(()=>{readSequence.current++;},[]);
 const linkedAccount=target?.account_id??record?.account_id;
 useEffect(()=>{let alive=true;void(administrator?api.overview({search,mode:mode||undefined,offset:accountOffset}).then(r=>r.accounts.map(a=>({id:a.id,label:(a.name||'حساب وكيل')+' · '+(a.collection_mode==='agent_collects'?'A':'B')+' · '+(a.state==='active'?'نشط':'موقوف')}))):api.myAccounts!().then(r=>r.accounts.map(a=>({id:a.account_id,label:a.account_id.slice(0,8)+' · '+a.mode})))).then(rows=>{if(alive){setAccounts(rows);setSelected(previous=>linkedAccount===previous||rows.some(a=>a.id===previous)?previous:rows[0]?.id||'');}}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[api,administrator,search,mode,accountOffset,linkedAccount]);
 useEffect(()=>{setData(null);setError('');setNotice('');setPreview('');void reload();return invalidateRead;},[reload,invalidateRead]);
 useEffect(()=>{if(!preview)return;const timer=setTimeout(()=>setPreview(''),30000);return()=>clearTimeout(timer);},[preview]);
 useEffect(()=>{request.current=crypto.randomUUID();uploadRequest.current=crypto.randomUUID();gift.current=crypto.randomUUID();setRecordOffset(0);},[selected]);
 const linkedKind=record?.account_id===selected?record.kind:target?.account_id===selected?'order':undefined;
 const suggestedOperation=linkedKind==='settlement'?
  ['submitted','partial'].includes(record?.status??'')?'settlement_apply':'':
  linkedKind==='withdrawal'?record?.status==='requested'?'withdraw_approve':record?.status==='approved'?'withdraw_pay':'':
  target&&target.status!=='awaiting_payment'?'':'collect';
 async function resolveAttempt(action:AttemptAction){
  const previous=attempt.read();
  if(!previous||!api.attempt)return false;
  const {state}=await api.attempt(selected,previous.operation,previous.id,action);
  if(state==='unknown'){setNotice('لم يصل تأكيد للحفظ. أعد إرسال العملية نفسها أو أنهِ المحاولة قبل تسجيل عملية مختلفة.');return false;}
  attempt.clear();
  uploadRequest.current=crypto.randomUUID();
  if(state==='committed'){
   await reload();
   if(initialOrder||initialRecord)setTargetRetry(n=>n+1);
  }
  setNotice(state==='committed'?'وجدنا العملية محفوظة. حُدّث الحساب.':'أُغلقت المحاولة السابقة؛ لن تسجّل حركة مالية لاحقاً.');
  return true;
 }
 async function inspectAttempt(action:AttemptAction){
  if(locked.current)return;
  locked.current=true;setBusy(true);setError('');setNotice('');
  try{await resolveAttempt(action);}catch(e){setError((e as Error).message);}
  finally{locked.current=false;setBusy(false);}
 }
 async function act(operation:Operation,input:Record<string,unknown>,held=false,uploadKey?:string){if(locked.current&&!held)return false;locked.current=true;setBusy(true);setError('');setNotice('');try{if(api.attempt&&!held&&await resolveAttempt('read').catch(()=>false))return false;const key=api.attempt?await attempt.begin(operation,input,uploadKey):request.current;const r=await api.command(selected,operation,input,key);if(api.attempt)attempt.clear();setNotice('حُفظت العملية: '+r.id+' — لم ينفذ التطبيق تحويلاً مصرفياً أو يصدر رابط هدية.');request.current=crypto.randomUUID();gift.current=crypto.randomUUID();await reload();if(initialOrder||initialRecord)setTargetRetry(n=>n+1);return true;}catch(e){setError((e as Error).message);return false;}finally{locked.current=false;setBusy(false);}}
 return<section className="agent-accounting" dir="rtl"><header><h1>{administrator?'حسابات الوكلاء — الإدارة':'حساب الوكيل المالي'}</h1><button onClick={()=>void reload()} disabled={busy}>تحديث الصلاحيات والحساب</button></header><p>إصدار الروابط من مساحة الوكيل الموثوقة ومستقل عن تأكيد دفع أمنية. لا بنك أو بوابة دفع.</p>
 {targetStatus==='loading'&&<p role="status">جارٍ تحديد الحساب والطلب…</p>}
 {targetStatus==='missing'&&<p role="alert">الطلب غير متاح ضمن صلاحيتك.</p>}
 {targetStatus==='error'&&<p role="alert">تعذّر تحميل الطلب. <button onClick={()=>setTargetRetry(n=>n+1)}>إعادة المحاولة</button></p>}
 {record?.account_id===selected&&record&&<section className="ac-card" aria-label="العملية المحددة">
  <h2>{record.kind==='order'?'الطلب المحدد':record.kind==='settlement'?'التسوية المحددة':'السحب المحدد'}</h2>
  <bdi>{record.id}</bdi><p>{money(record.amount_iqd)} · {({confirmed:'مؤكد',awaiting_payment:'بانتظار الدفع',reversed:'معكوس',
   submitted:'قيد المراجعة',partial:'مسددة جزئياً',approved:'معتمدة',requested:'قيد الطلب',paid:'مدفوع',failed:'تعذّر الصرف',rejected:'مرفوض'} as Record<string,string>)[record.status]??record.status}</p>
 </section>}
 {target?.account_id===selected&&target&&<section className="ac-card" aria-label="الطلب المحدد">
  <h2>الطلب المحدد</h2><bdi>{target.order_id}</bdi><p>قيمة الطلب {money(target.total_iqd)}</p>
  <p>{target.status==='reversed'?'طلب معكوس':target.mode==='agent_collects'?'تحصيل الوكيل':target.status==='confirmed'?'الدفع مؤكد':'بانتظار اكتمال تأكيد الدفع'}</p>
  {target.mode==='platform_collects'&&target.status==='awaiting_payment'&&<p>المتبقي للاستلام الدفع {money(target.remaining_iqd)}</p>}
  {data?.actions.collect&&target.mode==='platform_collects'&&target.status==='awaiting_payment'&&<button type="button" onClick={()=>document.querySelector<HTMLInputElement>('#manual-order-decision [name=amount_iqd]')?.focus()}>فتح نموذج تأكيد الدفع</button>}
 </section>}
 {administrator&&fillFinanceEnabled&&import.meta.env.VITE_CUSTOMER_FILL_OPERATIONS_V1==='true'&&<FillOperationsPanel/>}
 {administrator&&<><form className="ac-card" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setSearch(String(f.get('search')||''));setMode(String(f.get('mode')||''));setAccountOffset(0);}}><AgentSelect name="agent_choice" value={pickedAgent} onChange={a=>{setPickedAgent(a?.user_id??'');setSearch(a?.account_id??'');setAccountOffset(0);}}/><input name="search" type="hidden" value={search}/><label>نظام التحصيل<AdminSelect name="mode"><option value="">الكل</option><option value="agent_collects">A</option><option value="platform_collects">B</option></AdminSelect></label><button disabled={busy}>تطبيق البحث</button></form><div className="ac-actions"><button disabled={busy||accountOffset===0} onClick={()=>setAccountOffset(v=>Math.max(0,v-50))}>صفحة الحسابات السابقة</button><span>صفحة {accountOffset/50+1}</span><button disabled={busy||accounts.length<50||accountOffset>=100000} onClick={()=>setAccountOffset(v=>v+50)}>صفحة الحسابات التالية</button></div></>}
 <label>الحساب<AdminSelect data-testid="account" value={selected} disabled={busy} onChange={e=>{if(e.target.value!==selected){readSequence.current++;setData(null);setSelected(e.target.value);}}}>{linkedAccount&&!accounts.some(a=>a.id===linkedAccount)&&<option value={linkedAccount}>حساب الطلب المحدد</option>}{accounts.map(a=><option value={a.id} key={a.id}>{a.label}</option>)}</AdminSelect></label>
 {error&&<p className="ac-error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{!accounts.length&&<p>{search?'لم يُعثر على حساب مطابق ضمن صلاحيتك. راجع معرّف الحساب أو أزل البحث.':'لا حسابات مالية متاحة بالصلاحيات الحالية؛ الحساب قد ينتظر الربط أو التحقق الثنائي.'}</p>}
 {confirmation}{data&&attempt.pending&&api.attempt&&<div className="ac-card" role="status"><p>توجد محاولة مالية سابقة. تحقق من نتيجتها قبل تسجيل عملية مختلفة.</p><button type="button" disabled={busy} onClick={()=>void inspectAttempt('read')}>التحقق من المحاولة السابقة</button>{' '}<button type="button" disabled={busy} onClick={()=>ask('إنهاء محاولة الحفظ السابقة إذا لم تُسجّل؟',()=>void inspectAttempt('retire'))}>إنهاء المحاولة السابقة</button></div>}
 {data&&<><p>معرف الحساب: <bdi>{selected}</bdi></p><div className="ac-actions"><button disabled={busy||recordOffset===0} onClick={()=>setRecordOffset(v=>Math.max(0,v-50))}>السجلات السابقة</button><span>صفحة السجلات {recordOffset/50+1} — الأرصدة لكامل التاريخ</span><button disabled={busy||![data.orders,data.settlements,data.withdrawals,data.audit,data.refunds||[]].some(r=>r.length===50)||recordOffset>=100000} onClick={()=>setRecordOffset(v=>v+50)}>السجلات التالية</button></div><p>النظام: <b>{data.mode==='agent_collects'?'A — الوكيل يستلم':'B — المنصة تستلم'}</b> · الجاهزية: {data.financial_ready?'مكتملة':'مقفلة للوكيل'}</p><div className="ac-metrics">{[['التزام الوكيل',data.summary.platform_due_iqd],['المتاح للسحب',data.summary.available_iqd],['المحجوز',data.summary.reserved_iqd],['المبيعات المؤكدة',data.summary.confirmed_sales_iqd]].map(([title,value])=><article key={title}><span>{title}</span><strong>{money(value)}</strong></article>)}</div>
 {!administrator&&<>{!data.actions.create_order&&<p>إنشاء الطلب وإصدار الرابط من مساحة الوكيل الموثوقة فقط.</p>}{data.actions.create_order&&<form className="ac-card" data-testid="create-order" onSubmit={e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));void act('create_order',{gift_reference:gift.current,items:[{sku:f.sku,quantity:1},...(f.qr?[{sku:'qr',quantity:1}]:[])],source:f.source,payment_method:f.payment_method,acknowledged:true});}}><h2>تسجيل طلب وإذن إصدار</h2><label>الباقة<AdminSelect name="sku">{data.catalog.filter(c=>c.kind==='base').map(c=><option value={c.sku} key={c.sku}>{c.sku} · {money(c.unit_iqd)}</option>)}</AdminSelect></label><label><input type="checkbox" name="qr"/>QR بالسعر الخادمي</label><label>المصدر<AdminSelect name="source"><option value="whatsapp">WhatsApp</option><option value="instagram">Instagram</option><option value="tiktok">TikTok</option></AdminSelect></label><label>طريقة الدفع الوصفية<AdminSelect name="payment_method"><option value="zaincash">ZainCash</option><option value="mastercard">Mastercard</option><option value="asia_balance">رصيد آسيا</option></AdminSelect></label><label><input required type="checkbox"/>{data.mode==='agent_collects'?'أؤكد استلام مبلغ الزبون وألتزم بتسوية حصة أمنية أسبوعياً.':'أؤكد صحة الطلب؛ إصدار الهدية لا يثبت تأكيد دفع أمنية وعمولتي لا تسحب قبل تأكيده يدوياً.'}</label><button disabled={busy||!data.actions.create_order}>حفظ الطلب</button></form>}
 <form className="ac-card" data-testid="agent-request" onSubmit={async e=>{e.preventDefault();if(locked.current)return;const f=new FormData(e.currentTarget),amount=String(f.get('amount_iqd'));if(data.mode==='agent_collects'){const image=f.get('proof') as File;locked.current=true;setBusy(true);try{if(api.attempt&&await resolveAttempt('read').catch(()=>false))return;const previous=api.attempt?attempt.read():null;if(previous&&previous.operation!=='settlement_request')throw Error('تحقق من العملية المالية السابقة أولاً.');const uploadKey=previous?.id??uploadRequest.current;const proofId=await api.uploadProof!(selected,image,uploadKey);if(await act('settlement_request',{amount_iqd:amount,proof_id:proofId},true,uploadKey))uploadRequest.current=crypto.randomUUID();}catch(err){setError((err as Error).message);}finally{locked.current=false;setBusy(false);}}else await act('withdraw_request',{amount_iqd:amount});}}><h2>{data.mode==='agent_collects'?'طلب تسوية أسبوعية':'طلب سحب'}</h2><label>المبلغ IQD<input name="amount_iqd" required pattern="[1-9][0-9]*" inputMode="numeric"/></label>{data.mode==='agent_collects'&&<label>إثبات التحويل الخاص<input name="proof" type="file" accept="image/png,image/jpeg" required/></label>}<button disabled={busy||!data.financial_ready}>تقديم الطلب</button></form></>}
 {administrator&&<form className="ac-card" id="manual-order-decision" key={selected+':'+(target?.account_id===selected?target.order_id:record?.account_id===selected?record.id:'')} data-testid="manual-review" onSubmit={e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget)),op=f.operation as Operation;if(!op||!data.actions[op])return;const target=op==='collect'||op==='reverse_accrual'?'order_id':op.startsWith('settlement')?'settlement_id':'withdrawal_id';const manual=['collect','settlement_apply','withdraw_pay','withdraw_fail'].includes(op);void act(op,{[target]:f.target_id,...(manual?{amount_iqd:f.amount_iqd,reference:f.reference,review_note:f.review_note}:{}),...(['reverse_accrual','settlement_reject','withdraw_reject','withdraw_fail'].includes(op)?{reason:f.review_note}:{})});}}><h2>قرار مالي مخول — بعد المراجعة خارج النظام</h2><label>العملية<AdminSelect name="operation" required defaultValue={data.actions[suggestedOperation]?suggestedOperation:''}><option value="" disabled>اختر القرار</option>{(['collect','settlement_apply','settlement_reject','withdraw_approve','withdraw_pay','withdraw_reject','withdraw_fail','reverse_accrual']as Operation[]).filter(op=>data.actions[op]).map(op=><option value={op} key={op}>{({collect:'تأكيد دفع أمنية',settlement_apply:'تأكيد وصول التسوية',settlement_reject:'رفض التسوية',withdraw_approve:'اعتماد السحب — دون صرف',withdraw_pay:'تأكيد الصرف الفعلي',withdraw_reject:'رفض السحب',withdraw_fail:'توثيق فشل نهائي للتحويل',reverse_accrual:'قيد عكسي'}as any)[op]}</option>)}</AdminSelect></label><label>معرف الطلب/التسوية/السحب<input name="target_id" defaultValue={target?.account_id===selected?target.order_id:record?.account_id===selected?record.id:''} required/></label><label>المبلغ IQD — للتأكيدات<input name="amount_iqd" inputMode="numeric"/></label><label>المرجع الخارجي المستقل<input name="reference" minLength={8} maxLength={160}/></label><label><input type="checkbox" required/>راجعت المستفيد والمبلغ ووقوع العملية فعلياً خارج النظام. صورة الوكيل وحدها ليست إثبات استلام الدفع.</label><button disabled={busy||!Object.values(data.actions).some(Boolean)}>تسجيل القرار</button></form>}
 {data.mode==='agent_collects'&&<p>موعد التسوية الأسبوعية: {baghdadDate(data.summary.next_due_at)} · الالتزام المتأخر: {money(data.summary.overdue_iqd)}</p>}
 {administrator&&authority&&(fillFinanceEnabled||authority.permissions.some(p=>p.permission==='links.fill.manage'))&&
  <FillManagerEntry key={'fill:'+selected} account={selected}
   canManage={authority.permissions.some(p=>p.permission==='links.fill.manage')}
   canCancel={authority.permissions.some(p=>p.permission==='links.fill.cancel')}/>}

 {administrator&&<IssuedOrderReview key={'review:'+selected} api={api} account={selected} data={data} onChanged={reload}/>}
 {administrator&&data.actions.collect===true&&<PaymentReviewPanel key={'payments:'+selected} api={api} account={selected} data={data} onChanged={reload} canPolicy={authority?.owner===true||authority?.permissions.some(p=>p.permission==='agents.approve')===true}/>}
 <section className="ac-card"><h2>الطلبات</h2>{data.orders.map(o=><article key={o.id}><code>{o.id}</code><p>{money(o.total_iqd)} · {o.payment_status} · {baghdadDate(o.created_at)}</p><p>إذن إصدار: {data.issuance_intents.find(i=>i.order_id===o.id)?.link_issued?'صدر الرابط من POS الموثوق':data.issuance_intents.some(i=>i.order_id===o.id)?'إذن مسجل؛ الإصدار من POS':'غير متاح'}</p>{data.issued_gifts?.filter(g=>g.order_id===o.id).map(g=><IssuedGiftLink key={g.order_id} gift={g}/>)}{administrator&&owner&&data.refund_orders?.filter(d=>d.order_id===o.id&&d.kind==='issue').map(d=><LinkMaintenanceActions key={d.order_id} gift={d.gift_id} onChanged={()=>void reload()}/>)}{data.refund_orders?.find(d=>d.order_id===o.id&&d.kind!=='issue')&&<p>طلب خدمة مستقل عن الإصدار</p>}</article>)}</section>
 <section className="ac-card"><h2>التسويات</h2>{data.settlements.map(s=><article key={s.id}><code>{s.id}</code><p>{money(s.requested_iqd)} · المعتمد {money(s.applied_iqd)} · {s.status}</p><button onClick={async()=>{try{setPreview(await api.proofUrl!(selected,s.proof_id));}catch(e){setError((e as Error).message);}}}>عرض الإثبات الخاص — 30 ثانية</button></article>)}</section>
 <section className="ac-card"><h2>السحوبات</h2>{data.withdrawals.map(w=><article key={w.id}><code>{w.id}</code><p>{money(w.amount_iqd)} · {w.status}</p></article>)}</section>
 {administrator&&<section className="ac-card"><h2>التأكيدات اليدوية المسجلة</h2>{data.verified_records.map(r=><article key={r.id}><code>{r.target_id}</code><p>{money(r.amount_iqd)} · {r.kind} · {r.outcome}</p><p>مرجع المراجعة: {r.external_reference} · {baghdadDate(r.verified_at)}</p></article>)}</section>}
 <section className="ac-card"><h2>سجل التدقيق</h2>{data.audit.map(a=><p key={a.id}>{a.event} · {baghdadDate(a.created_at)} · {a.actor_id}</p>)}</section></>}
 {preview&&<div role="dialog" aria-label="إثبات خاص" style={{position:'fixed',inset:0,zIndex:10000,background:'#221c',padding:20,overflow:'auto'}}><button onClick={()=>setPreview('')}>إغلاق</button><img src={preview} referrerPolicy="no-referrer" alt="إثبات خاص للمراجعة" style={{maxWidth:'100%',maxHeight:'80vh'}}/></div>}
 </section>;
}
