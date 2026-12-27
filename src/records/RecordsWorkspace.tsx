import {useInlineDecision} from '../admin-experience/useInlineDecision';
import {customerProfileUrl} from '../operations/customerProfile';
import DateField from '../admin-experience/DateField';
import AdminSelect from '../admin-experience/AdminSelect';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {Link,useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {useAuthoritySession} from '../authority/client';
import {number,money,date} from '../agent-workspace/format';
import {durationLabel} from '../agent-workspace/format';
import {Status} from '../agent-workspace/components';
import {WorkspaceSkeleton,CountValue} from '../agent-workspace/Motion';
import DetailSheet,{DetailSkeleton} from '../admin-experience/DetailSheet';
import {ErrorState} from '../admin-experience/ui';
import {useRecordDetail} from './useRecordDetail';
import GiftRecord from './GiftRecord';
import {channelLabel} from '../operations/channels';
import {intentStore} from '../issuance/intentStore';
import {auditKinds} from '../superadmin-v2/audit';
import CustomerPicker from './CustomerPicker';
import OrderFinance from './OrderFinance';
import FillFinancePanel from '../customer-fill/FillFinancePanel';
import {WalletContext,WalletSelect} from '../admin-finance/WalletContext';
import {listRecords,recordRpc,recordPath,type Area,type Section,type RecordKind,type Entry,type Detail} from './api';
import '../pages/pos/workspace.css';import './records.css';
const labels:Record<string,string>={orders:'الطلبات',gifts:'الهدايا والروابط',customers:'الزبائن',paid:'مبيعات أمنية',agent:'مبيعات وكيل',free:'هدية مجانية',studio:'استوديو',legacy:'هدية قديمة',active:'نشطة',waiting:'بانتظار أول فتح',expired:'منتهية',disabled:'موقوفة',confirmed:'مؤكد',awaiting_payment:'بانتظار مراجعة الدفع',cancelled:'ملغى',open:'حجز مفتوح',paid_pending:'مبلغ موثق بانتظار الإصدار',issued:'تم الإصدار',ready:'جاهز',pending:'قيد الانتظار',approved:'معتمد',requested:'قيد المراجعة',rejected:'مرفوض',paid_out:'تم الصرف'};
const label=(v?:string|null)=>v?labels[v]??'حالة موثقة':'—';
const kindFor=(section:Section,row:Entry):RecordKind=>section==='customers'?'customer':section==='gifts'?'gift':row.record_kind??'order';
function Fields({rows}:{rows:[string,React.ReactNode][]}){return <dl className="record-dl">{rows.filter(([,v])=>v!==undefined).map(([title,value])=><div key={title}><dt>{title}</dt><dd>{value==null||value===''?'غير مسجل':value}</dd></div>)}</dl>;}
export default function RecordsWorkspace({area,section,onManageFill,showAgentTabs=true}:{area:Area;section:Section;showAgentTabs?:boolean;onManageFill?:(id:string)=>void}){
 const navigate=useNavigate();
 const [selected,setSelected]=useState<{id:string;kind:RecordKind;section:Section}>();
 const a=useAuthoritySession()!,rev=a.revision??'',[params,setParams]=useSearchParams();
 const opened=selected?.section===section?selected:undefined;
 const id=opened?.id??params.get('record')??params.get('reservation')??params.get('orderId');
 const recordKind=opened?.kind??(params.get('recordKind')??(params.has('reservation')?'reservation':params.has('orderId')?'order':null)) as RecordKind|null;
 const customer=params.get('customer'),expiring=area==='admin'&&section==='gifts'&&params.get('expiring')==='1';
 const fillOnly=area==='agent'&&section==='orders'&&params.get('type')==='fill';
 const [owners,setOwners]=useState<{id:string;name:string}[]>([]),[owner,setOwner]=useState(''),[recordType,setRecordType]=useState(''),[rows,setRows]=useState<Entry[]>([]),[more,setMore]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0),[offset,setOffset]=useState(0);
 const [search,setSearch]=useState(''),[status,setStatus]=useState(''),[kind,setKind]=useState(''),[source,setSource]=useState(''),[theme,setTheme]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[sort,setSort]=useState('newest'),[query,setQuery]=useState<Record<string,unknown>>({});
 const [historyOffset,setHistoryOffset]=useState(0),[create,setCreate]=useState(false);
 const refresh=useCallback(()=>setRetry(v=>v+1),[]);
 const record=useRecordDetail(area,recordKind==='gift'?null:recordKind,id,historyOffset);
 const closeRecord=()=>{
   if(opened){setSelected(undefined);return;}
   setParams(current=>{
   const next=new URLSearchParams(current);
   for(const name of ['record','recordKind','reservation','orderId'])next.delete(name);
   return next;
   },{replace:true,preventScrollReset:true});
 };
 const go=(kind:RecordKind,key:string)=>{
   setHistoryOffset(0);
   const nextSection=kind==='gift'?'gifts':kind==='customer'?'customers':'orders';
   if(nextSection!==section){setSelected(undefined);navigate(recordPath(area,kind,key));return;}
   setSelected({kind,id:key,section});
 };
 useEffect(()=>{
   let live=true;
   setBusy(true);setError('');
   void listRecords(rev,area,section,{...query,offset,...(customer?{customer}:{}),...(expiring?{expiring:true}:{}),...(fillOnly?{record_kind:'reservation'}:{})})
     .then(data=>{if(live){setRows(data.rows.slice(0,50));setOwners(data.owners??[]);setMore(data.has_more);}})
     .catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setBusy(false);});
   return()=>{live=false;};
 },[area,section,rev,query,offset,retry,customer,expiring,fillOnly]);
 const refreshRecord=()=>{record.refresh();refresh();};
 const giftRow=recordKind==='gift'?rows.find(row=>row.id===id):undefined;
 useEffect(()=>{if(area!=='agent'||id)return;const timer=window.setInterval(()=>{if(!document.hidden)refresh();},30000);return()=>clearInterval(timer);},[area,id,refresh]);
 const canCreate=section==='customers'&&(a.owner||a.permissions.some(p=>p.permission==='customers.manage')||area!=='admin'&&a.permissions.some(p=>p.permission==='links.issue'));
 return <div className="pos-workspace records-workspace" dir="rtl"><header><h2>{fillOnly?'طلبات التعبئة':labels[section]}</h2></header>
  {area==='agent'&&showAgentTabs&&<nav className="record-tabs" aria-label="السجلات">
   <Link to={recordPath('agent','order')} aria-current={section==='orders'&&!fillOnly?'page':undefined}>الطلبات</Link>
   <Link to={recordPath('agent','customer')} aria-current={section==='customers'?'page':undefined}>الزبائن</Link>
   <Link to={recordPath('agent','reservation')+'?type=fill'} aria-current={fillOnly?'page':undefined}>طلبات التعبئة</Link>
  </nav>}
  {error&&<section className="pw-card"><p role="alert">{error}</p><button onClick={refresh}>إعادة المحاولة</button></section>}
  {id&&recordKind==='gift'&&<GiftRecord key={id} area={area} id={id} row={giftRow} onClose={closeRecord} onChanged={refresh} go={go}/>}
  {id&&recordKind&&recordKind!=='gift'&&<DetailSheet key={id} title={recordKind==='customer'?'ملف الزبون':recordKind==='reservation'?'ملف حجز التعبئة':'ملف الطلب'} onClose={closeRecord}>
    {recordKind==='reservation'&&onManageFill&&<button className="aw-button aw-secondary" onClick={()=>onManageFill(id)}>متابعة رابط التعبئة</button>}
    {record.error&&<ErrorState message={record.error} retry={record.refresh}/>}
    {record.data?<RecordProfile area={area} kind={recordKind} detail={record.data} reload={refreshRecord} go={go} historyOffset={historyOffset} historyPage={setHistoryOffset}/>:!record.error&&<DetailSkeleton/>}
  </DetailSheet>}
   {expiring&&<p className="ap-toast">الروابط النشطة التي تنتهي خلال 7 أيام.</p>}<form className="record-filters" onSubmit={e=>{e.preventDefault();setOffset(0);const q:Record<string,unknown>={search,status,kind,source,theme,sort,owner,record_kind:recordType};if(from)q.from=from+'T00:00:00+03:00';if(to)q.to=new Date(+new Date(to+'T00:00:00+03:00')+86400000).toISOString();setQuery(q);}}>
    <label>بحث<input name="record_search" value={search} maxLength={512} placeholder={section==='gifts'?'الرابط أو الاسم أو رقم التعريف':'الاسم أو معلومات التواصل أو رقم الطلب'} onChange={e=>setSearch(e.target.value)}/></label>
    {section!=='customers'&&<><label>الحالة<AdminSelect value={status} onChange={e=>setStatus(e.target.value)}><option value="">الكل</option>{(section==='gifts'?['active','waiting','expired','disabled']:['confirmed','awaiting_payment','open','paid_pending','cancelled','issued']).map(k=><option key={k} value={k}>{label(k)}</option>)}</AdminSelect></label><label>المصدر<AdminSelect value={source} onChange={e=>setSource(e.target.value)}><option value="">الكل</option>{['whatsapp','instagram','tiktok','other'].map(k=><option key={k} value={k}>{channelLabel('source',k)}</option>)}</AdminSelect></label></>}
    {section==='customers'&&<label>مصدر التعامل<AdminSelect value={source} onChange={e=>setSource(e.target.value)}><option value="">الكل</option>{['whatsapp','instagram','tiktok','other'].map(k=><option key={k} value={k}>{channelLabel('source',k)}</option>)}</AdminSelect></label>}
    {section==='gifts'&&<>{area!=='agent'&&<label>النوع<AdminSelect value={kind} onChange={e=>setKind(e.target.value)}><option value="">الكل</option>{['paid','agent','free','studio','legacy'].map(k=><option key={k} value={k}>{label(k)}</option>)}</AdminSelect></label>}<label>اسم الثيم<input value={theme} onChange={e=>setTheme(e.target.value)} placeholder="اختياري"/></label></>}
    {area==='admin'&&owners.length>0&&<label>المسؤول<AdminSelect value={owner} onChange={e=>setOwner(e.target.value)}><option value="">الكل</option>{owners.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</AdminSelect></label>}{section==='orders'&&!fillOnly&&<label>نوع الطلب<AdminSelect value={recordType} onChange={e=>setRecordType(e.target.value)}><option value="">المبيعات والحجوزات</option><option value="order">مبيعات</option><option value="reservation">حجوزات تعبئة</option></AdminSelect></label>}
    <label>من تاريخ<DateField type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>إلى تاريخ<DateField type="date" min={from} value={to} onChange={e=>setTo(e.target.value)}/></label><label>الترتيب<AdminSelect value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">الأحدث أولاً</option><option value="oldest">الأقدم أولاً</option></AdminSelect></label><button type="submit">عرض النتائج</button>
   </form>{canCreate&&<button onClick={()=>setCreate(v=>!v)}>إضافة زبون</button>}{create&&<CustomerForm area={area} done={key=>{setCreate(false);go('customer',key);}}/>}
   {busy&&!rows.length?(area==='agent'?<WorkspaceSkeleton/>:<p role="status">جارٍ تحميل الدليل…</p>):!rows.length&&!error?<section className="pw-card">لا توجد سجلات مطابقة.</section>:<section className="record-list">{rows.map(r=>area==='agent'?<article className="pw-card aw-record-entry" key={r.id}><h3>{r.name||r.customer_name||r.recipient_name||r.theme_name||'سجل محفوظ'}</h3>{section==='customers'?<Fields rows={[["التواصل",r.contact],["المشتريات المؤكدة",r.confirmed_purchases==null?null:<CountValue key="purchases" value={r.confirmed_purchases}/>],["آخر شراء مؤكد",date(r.last_purchase)]]}/>:<><Status value={r.state??r.status??''}/><Fields rows={[["الباقة",r.plan_label??(r.duration_type?durationLabel(r.duration_type):undefined)],["التاريخ",date(r.created_at)],["المبلغ",r.total_iqd!=null?money(r.total_iqd):undefined]]}/></>}<button type="button" className="aw-button aw-secondary" disabled={section==='customers'&&r.can_profile===false} onClick={()=>go(kindFor(section,r),r.id)}>عرض التفاصيل</button></article>:<article className="pw-card" key={r.id}><h3>{r.name||r.customer_name||r.recipient_name||r.theme_name||r.reference||'سجل محفوظ'}</h3>{section==='customers'?<Fields rows={[["التواصل",r.contact],['المسؤولون',r.operators?.join('، ')],['مصادر التعامل',r.sources?.map(s=>channelLabel('source',s)).join('، ')],["أول تعامل",r.first_order?date(r.first_order):'غير مسجل'],['آخر تعامل',r.last_order?date(r.last_order):'غير مسجل'],['الطلبات',number(r.orders??0)],['الهدايا',number(r.gifts??0)],['إجمالي المشتريات',r.purchases_iqd!=null?money(r.purchases_iqd):undefined]]}/>:<Fields rows={[["رقم التعريف",r.reference],["النوع",r.record_kind==='reservation'?'حجز تعبئة':label(r.kind)],["الحالة",label(r.state??r.status)],["الثيم",r.theme_name],['الباقة',r.plan_label],['المسؤول',r.actor_name],['التاريخ',date(r.created_at)],['المبلغ',r.total_iqd!=null?money(r.total_iqd):undefined],['المقبوض',r.received_iqd!=null?money(r.received_iqd):undefined]]}/>}<button disabled={section==='customers'&&r.can_profile===false} onClick={()=>go(kindFor(section,r),r.id)}>عرض التفاصيل</button>{section==='customers'&&r.can_profile===false&&<small>عرض الاسم فقط؛ ملف التواصل غير مخول.</small>}</article>)}</section>}
   <nav className="record-actions" aria-label="صفحات الدليل"><button disabled={busy||offset===0} onClick={()=>setOffset(n=>Math.max(0,n-50))}>السابق</button><span>صفحة {number(offset/50+1)}</span><button disabled={busy||!more} onClick={()=>setOffset(n=>n+50)}>التالي</button></nav>
 </div>;
}
export function CustomerForm({area,profile,done}:{area:Area;profile?:Detail['record'];done:(id:string)=>void}){
 const a=useAuthoritySession()!,[name,setName]=useState(profile?.name??''),[contact,setContact]=useState(profile?.contact??''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');const input={name,contact,version:profile?.version??0},store=intentStore(sessionStorage,'oomniah:customer:'+a.user_id+':'+(profile?.id??'new'));try{const id=await store.save(crypto.randomUUID(),input);const r=await recordRpc<{id:string}>('oomniah_customer_command_v1',{p_revision:a.revision,p_area:area,p_request:id,p_action:profile?'update':'create',p_customer:profile?.id??null,p_input:input});store.clear();done(r.id);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <form className="pw-card record-section" onSubmit={submit}><h3>{profile?'تصحيح بيانات الزبون':'زبون جديد'}</h3><label>الاسم<input name="crm_name" value={name} maxLength={200} required onChange={e=>setName(e.target.value)}/></label><label>التواصل<input name="crm_contact" value={contact??''} maxLength={200} onChange={e=>setContact(e.target.value)}/></label><p>تبقى بيانات الطلبات السابقة مجمدة كما سُجلت وقتها.</p>{error&&<p role="alert">{error}</p>}<button disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ البيانات'}</button></form>;
}
export function RecordProfile({area,kind,detail,reload,go,historyOffset,historyPage,modern=false}:{area:Area;kind:Exclude<RecordKind,'gift'>;detail:Detail;reload:()=>void;go:(kind:RecordKind,id:string)=>void;historyOffset:number;historyPage:(n:number)=>void;modern?:boolean}){
 const a=useAuthoritySession()!,r=detail.record;
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[edit,setEdit]=useState(false),[note,setNote]=useState(''),[notice,setNotice]=useState(''),[wallet,setWallet]=useState('');
 const {ask,confirmation}=useInlineDecision();
 const [customerLink,setCustomerLink]=useState<{id:string;name:string}>();
 const orderContact=customerProfileUrl(r.contact??'',r.source);
 async function act(action:string,input:Record<string,unknown>={}){setBusy(true);setError('');const store=intentStore(sessionStorage,'oomniah:record:'+a.user_id+':'+r.id+':'+action);try{const request=await store.save(crypto.randomUUID(),input);await recordRpc('oomniah_record_command_v1',{p_revision:a.revision,p_area:area,p_request:request,p_kind:kind,p_id:r.id,p_action:action,p_input:input});store.clear();setNotice('حُفظ الإجراء.');reload();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function addNote(e:FormEvent){e.preventDefault();setBusy(true);setError('');const store=intentStore(sessionStorage,'oomniah:customer-note:'+a.user_id+':'+r.id);try{const request=await store.save(crypto.randomUUID(),{body:note});await recordRpc('oomniah_customer_command_v1',{p_revision:a.revision,p_area:area,p_request:request,p_action:'note',p_customer:r.id,p_input:{body:note}});store.clear();setNote('');reload();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <article className="record-profile">{confirmation}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {orderContact&&<a className="aw-button aw-secondary" target="_blank" rel="noopener noreferrer" href={orderContact}>فتح حساب الزبون</a>}
  <section className="pw-card"><h3>{modern?'معلومات الهدية والعملية':r.name||r.reference||r.theme_name}</h3><Fields rows={kind==='customer'?[["الاسم",r.name],["التواصل",r.contact],["سُجل في",date(r.created_at)],...(area==='agent'?[['المشتريات المؤكدة',r.confirmed_purchases],['قيمة المشتريات المؤكدة',money(r.purchases_iqd)],['الهدايا الفعالة',r.active_gifts],['آخر شراء مؤكد',date(r.last_purchase)]] as [string,React.ReactNode][]:[['المشتريات المسجلة',r.purchases_iqd!=null?money(r.purchases_iqd):undefined],['المقبوض',r.receipts_iqd!=null?money(r.receipts_iqd):undefined]] as [string,React.ReactNode][])]:[['النوع',kind==='reservation'?'حجز تعبئة':label(r.kind)],...(!modern||kind==='order'?[['الحالة',label(r.state??r.status)],['الثيم',r.theme_name],['الباقة',r.plan_label??durationLabel(r.duration_type??'')],['الزبون',r.customer_name],['التواصل',r.contact],['تاريخ الإنشاء',date(r.created_at)]] as [string,React.ReactNode][]:[]),['المسؤول',r.operator],['المصدر',channelLabel('source',r.source,r.source_other)],['اسم المهدي',r.sender_name],['اسم المستلم',r.recipient_name],['بداية الأغنية',r.song_start_seconds!=null?number(r.song_start_seconds)+' ثانية':undefined],...(!modern?[['أول فتح فعلي',r.activated_at?date(r.activated_at):undefined],['نهاية الصلاحية',r.expires_at?date(r.expires_at):undefined]] as [string,React.ReactNode][]:[]),['طريقة الدفع',r.payment_method?channelLabel('payment',r.payment_method,r.payment_other):undefined],['السعر الأصلي',r.price!=null?money(r.price):undefined],['المبلغ المجمد',r.total_iqd!=null?money(r.total_iqd):undefined],['الخصم',r.discount_iqd!=null?money(r.discount_iqd):undefined],['المقبوض',r.received_iqd!=null?money(r.received_iqd):undefined]]}/>{r.message&&<section><h4>الرسالة</h4><p className="record-message">{r.message}</p></section>}
   <div className="record-actions">{r.customer_id&&<button onClick={()=>go('customer',r.customer_id!)}>ملف الزبون</button>}{r.order_id&&<button onClick={()=>go('order',r.order_id!)}>ملف الطلب</button>}{r.gift_id&&<button onClick={()=>go('gift',r.gift_id!)}>ملف الهدية</button>}</div>
  </section>
  {r.items&&<section className="pw-card"><h3>تفاصيل السعر المجمد</h3><table><thead><tr><th>البند</th><th>العدد</th><th>سعر الوحدة</th><th>القيمة</th></tr></thead><tbody>{r.items.map((i,n)=><tr key={n}><td>{i.label}</td><td>{number(i.quantity)}</td><td>{money(i.unit_iqd)}</td><td>{money(i.line_iqd)}</td></tr>)}</tbody></table></section>}
  {r.payments&&<section className="pw-card"><h3>سجل مراجعات الدفع</h3>{r.payments.length?r.payments.map((p,i)=><div key={i}><p>{money(p.amount_iqd)} · {p.outcome==='confirmed'?'قبض مؤكد':p.outcome==='rejected'?'مرفوض':'نتيجة موثقة'} · {p.method?channelLabel('payment',p.method):'وسيلة موثقة'} · {date(p.at)}</p></div>):<p>لا توجد حركة قبض فعلية موثقة لهذا الطلب.</p>}</section>}
  {detail.actions.link_customer&&<CustomerPicker area={area} onPick={p=>{if(modern||area==='agent')setCustomerLink({id:p.id,name:p.name??'الزبون المختار'});else ask('ربط هذا الطلب بالزبون المختار دون تغيير بياناته المالية المجمدة؟',()=>void act('link_customer',{customer_id:p.id}));}}/>}
  {customerLink&&<section className="pw-card" aria-label="تأكيد ربط الزبون">
    <p>ربط الطلب بملف {customerLink.name} مع إبقاء بيانات البيع المجمدة.</p>
    <div className="record-actions"><button disabled={busy} onClick={()=>{const id=customerLink.id;setCustomerLink(undefined);void act('link_customer',{customer_id:id});}}>تأكيد الربط</button>
    <button onClick={()=>setCustomerLink(undefined)}>إلغاء</button></div>
  </section>}
  {kind==='customer'&&<><section className="pw-card"><h3>الطلبات والتعاملات</h3>{(r.orders??[]).slice(0,50).map(o=><div key={o.id}><p>{o.theme_name??'طلب'} · {o.plan_label} · {o.operator} · {channelLabel('source',o.source)} · {date(o.created_at)} · {label(o.status)}{o.total_iqd!=null?' · '+money(o.total_iqd):''}</p><button onClick={()=>go(o.record_kind??'order',o.id)}>ملف الطلب</button></div>)}<Link to={recordPath(area,'order')+'?customer='+r.id}>جميع الطلبات المرتبطة</Link></section><section className="pw-card"><h3>الهدايا المرتبطة</h3>{(r.gifts??[]).slice(0,50).map(g=><div key={g.id}><p>{g.theme_name} · {label(g.state)}</p><button onClick={()=>go('gift',g.id)}>ملف الهدية</button></div>)}<Link to={recordPath(area,'gift')+'?customer='+r.id}>جميع الهدايا المرتبطة</Link></section>{detail.actions.edit&&<><button onClick={()=>setEdit(v=>!v)}>تصحيح بيانات الزبون</button>{edit&&<CustomerForm area={area} profile={r} done={()=>{setEdit(false);reload();}}/>}<form className="pw-card" onSubmit={addNote}><label>ملاحظة داخلية<textarea name="customer_note" value={note} required maxLength={2000} onChange={e=>setNote(e.target.value)}/></label><button disabled={busy}>إضافة ملاحظة</button></form></>}<section className="pw-card"><h3>الملاحظات الداخلية</h3>{r.notes?.slice(0,50).map(n=><article key={n.id}><p className="record-message">{n.body}</p><small>{n.actor_name} · {date(n.created_at)}</small></article>)}</section></>}
  {kind==='order'&&r.financial&&r.account_id&&<OrderFinance area={area} account={r.account_id} order={r.id} onChanged={reload}/>}
  {kind==='reservation'&&r.financial&&r.account_id&&<section className="pw-card"><h3>مراجعة تمويل الحجز وسجله</h3><WalletContext.Provider value={wallet}>{area!=='agent'&&(a.owner||a.permissions.some(p=>['finance.cash.manage','finance.treasury.read','finance.wallets.manage'].includes(p.permission)))&&<WalletSelect required={false} value={wallet} onChange={setWallet}/>}<FillFinancePanel key={r.id} account={r.account_id} workspace={area==='agent'} initialFill={r.id} recordReference={r.reference??'الحجز المحدد'} onChanged={async()=>reload()}/></WalletContext.Provider></section>}
  {r.later_orders&&<section className="pw-card"><h3>عمليات التعديل والتجديد المدفوعة</h3>{r.later_orders.map(o=><div key={o.id}><p>{o.kind==='edit'?'تعديل مدفوع':'تجديد'} · {money(o.total_iqd)} · {date(o.created_at)}</p><button onClick={()=>go('order',o.id)}>ملف العملية</button></div>)}</section>}
  {r.versions&&<section className="pw-card"><h3>نسخ المحتوى</h3>{r.versions.map(v=><p key={v.version}>نسخة {number(v.version)} · {v.actor_name} · {date(v.created_at)}</p>)}</section>}
  {r.periods&&<section className="pw-card"><h3>سجل مدد التجديد</h3>{r.periods.map((p,i)=><div key={i}><p>{p.actor_name} · {date(p.created_at)}</p><p>النهاية السابقة: {p.old_period.expires_at?date(String(p.old_period.expires_at)):'غير محددة'} · الجديدة: {p.new_period.expires_at?date(String(p.new_period.expires_at)):'غير محددة'}</p></div>)}</section>}
  <section className="pw-card"><h3>سجل العمليات</h3><ol className="record-events">{detail.history.slice(0,50).map(e=><li key={e.id}><strong>{auditKinds[e.event]??(e.event.startsWith('customer.')?'تحديث ملف الزبون':'إجراء موثق')}</strong><p>{e.actor_name}</p><time>{date(e.occurred_at)}</time></li>)}</ol>{!detail.history.length&&<p>لا توجد أحداث إضافية متاحة.</p>}<div className="record-actions"><button disabled={historyOffset===0} onClick={()=>historyPage(Math.max(0,historyOffset-50))}>الأحدث</button><button disabled={!detail.history_more} onClick={()=>historyPage(historyOffset+50)}>أحداث وملاحظات أقدم</button></div></section>
 </article>;
}
export function AgentRecordsRoute(){const {recordSection}=useParams();return <RecordsWorkspace area="agent" section={['orders','gifts','customers'].includes(recordSection??'')?recordSection as Section:'orders'}/>;}
