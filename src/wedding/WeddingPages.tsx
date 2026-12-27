import {useInlineDecision} from '../admin-experience/useInlineDecision';
import {useEffect,useRef,useState} from 'react';
import {Link,useLocation,useParams} from 'react-router-dom';
import {controlKey,copyLink,customer,dashboardLink,dateFormatter,loadInvitation,newControlKey,operator,publicLink,sampleDetails,sendRsvp,shareLink,uuid,viewInvitation,weddingReview,type Dashboard,type Delivery,type Details,type GuestInvitation,type GuestReply,type WeddingRow} from './api';
import {useAuthoritySession} from '../authority/client';
import DetailsFields from './DetailsFields';
import InvitationScene from './InvitationScene';
import './wedding.css';

export function WeddingPreview(){
  return weddingReview?<InvitationScene details={sampleDetails} accepting={false} preview/>:<Unavailable/>;
}
function Unavailable({message='هذه الدعوة غير متاحة حالياً.'}:{message?:string}){
  return <main className="oi-workspace" dir="rtl"><div className="oi-paper"><h1>{message}</h1><Link to="/invitations">الدعوات</Link></div></main>;
}
function usePrivacy(title:string){
  useEffect(()=>{
    const old=document.title;
    document.title=title+' | أمنية';
    const meta=document.createElement('meta');
    meta.name='referrer';meta.content='no-referrer';document.head.append(meta);
    return ()=>{document.title=old;meta.remove();};
  },[title]);
}
export function WeddingGuest(){
  const {id=''}=useParams();
  usePrivacy('دعوة زفاف');
  // A new document load counts as a view. React remounts and retries reuse the same visit.
  const visit=useRef(crypto.randomUUID());
  const attempts=useRef(new Map<string,string>());
  const [value,setValue]=useState<GuestInvitation>(),[error,setError]=useState(''),[retry,setRetry]=useState(0);
  useEffect(()=>{
    let live=true;
    if(!uuid.test(id))return;
    void loadInvitation(id).then(result=>{
      if(!live)return;
      setValue(result);setError('');void viewInvitation(id,visit.current).catch(()=>{});
    }).catch(cause=>{if(live)setError(cause.message);});
    return ()=>{live=false;};
  },[id,retry]);
  async function respond(payload:GuestReply){
    const encoded=new TextEncoder().encode(JSON.stringify(payload));
    const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoded)),byte=>byte.toString(16).padStart(2,'0')).join('');
    const storageKey='oomniah:wedding:rsvp:'+id;
    let saved:{fingerprint?:string;attempt?:string}={};
    try{saved=JSON.parse(sessionStorage.getItem(storageKey)??'{}')??{};}
    catch{/* Fall back to the current document's attempts. */}
    const attempt=attempts.current.get(fingerprint)??(saved.fingerprint===fingerprint&&uuid.test(saved.attempt??'')?saved.attempt!:crypto.randomUUID());
    attempts.current.set(fingerprint,attempt);
    try{sessionStorage.setItem(storageKey,JSON.stringify({fingerprint,attempt}));}
    catch{/* Duplicate submissions in this document still reuse the attempt. */}
    return (await sendRsvp(id,attempt,payload)).attending;
  }
  if(!uuid.test(id))return <Unavailable/>;
  if(error)return <main className="oi-workspace" dir="rtl"><div className="oi-paper"><h1>{error}</h1><button className="oi-action" onClick={()=>{setError('');setRetry(x=>x+1);}}>إعادة المحاولة</button></div></main>;
  if(!value)return <main className="oi-workspace" role="status" dir="rtl">جارٍ تجهيز الدعوة…</main>;
  return <InvitationScene details={value.details} accepting={value.accepting} onRespond={respond}/>;
}

export function WeddingCustomer(){
  const {hash}=useLocation(),token=hash.slice(1);
  usePrivacy('لوحة دعوة الزفاف');
  return controlKey.test(token)?<Customer key={token} token={token}/>:<Unavailable message="استخدم رابط التحكم الذي استلمته من أمنية."/>;
}
function Customer({token}:{token:string}){
  const [value,setValue]=useState<Dashboard>(),[draft,setDraft]=useState<Details>(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[page,setPage]=useState(0),[retry,setRetry]=useState(0),[tab,setTab]=useState<'summary'|'edit'|'responses'|'greetings'>('summary'),[preview,setPreview]=useState(false);
  const pending=useRef(false);
  useEffect(()=>{
    let live=true;
    void customer(token,'read',{p_page:page,p_greetings:tab==='greetings'}).then(result=>{
      if(!live)return;
      setValue(result);setDraft(old=>old??result.details);setError('');
    }).catch(cause=>{if(live){setError(cause.message);setValue(undefined);setDraft(undefined);}});
    return ()=>{live=false;};
  },[token,page,retry,tab]);
  async function command(action:'save'|'publish'|'accept',enabled?:boolean){
    if(!value||pending.current)return;
    pending.current=true;setBusy(true);setError('');setMessage('');
    try{
      const data=await customer(token,action,{p_revision:value.revision,p_page:page,p_greetings:tab==='greetings',...(action==='save'?{p_details:draft}:{p_enabled:enabled})});
      setValue(data);if(action==='save')setDraft(data.details);
      setMessage(action==='save'?'تم حفظ التفاصيل. تظهر التغييرات على الرابط نفسه.':'تم تحديث حالة الدعوة.');
    }catch(cause){setError((cause as Error).message);}
    finally{pending.current=false;setBusy(false);}
  }
  if(preview&&value)return <><button type="button" className="oi-preview-back oi-action" onClick={()=>setPreview(false)}>الرجوع للوحة</button><InvitationScene details={value.details} accepting={false} preview/></>;
  if(!value||!draft)return <main className="oi-workspace" dir="rtl"><div className="oi-paper">{error?<><p role="alert">{error}</p><button className="oi-action" onClick={()=>setRetry(x=>x+1)}>إعادة المحاولة</button></>:<p role="status">جارٍ فتح لوحة الدعوة…</p>}</div></main>;
  const link=publicLink(value.public_id);
  return <main className="oi-workspace" dir="rtl">
    <header className="oi-dashboard-head"><img src="/brand/v1/wordmark-red.png" alt="أمنية"/><div><h1>لوحة دعوة الزفاف</h1><p>{value.details.groom} و{value.details.bride}</p></div><span className="oi-state">{value.published?'الدعوة منشورة':'الدعوة مسودة'}</span></header>
    <nav className="oi-tabs" aria-label="أقسام الدعوة">{(['summary','edit','responses','greetings'] as const).map((id,index)=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>{setTab(id);if(page)setPage(0);}}>{['الرئيسية','تخصيص الدعوة','الحضور','التهاني'][index]}</button>)}</nav>
    {error&&<p role="alert" className="oi-feedback">{error} <button type="button" onClick={()=>{setDraft(undefined);setRetry(x=>x+1);}}>تحديث من الخادم</button></p>}
    {message&&<p role="status" className="oi-feedback">{message}</p>}
    {tab==='summary'&&<>
      <section className="oi-metrics" aria-label="إحصائيات الدعوة">{[['المشاهدات الإجمالية',value.totals.views],['أكدوا الحضور',value.totals.yes],['اعتذروا',value.totals.no],['الحضور مع المرافقين',value.totals.expected],['التهاني المستلمة',value.totals.greetings]].map(([label,count])=><article key={label} className="oi-paper"><strong>{Number(count).toLocaleString('ar-IQ')}</strong><span>{label}</span></article>)}</section>
      <section className="oi-paper"><h2>رابط الدعوة الموحد</h2>
        <p>{value.published?'أرسل هذا الرابط للمدعوين.':'انشر الدعوة حتى يتمكّن المدعوون من فتح الرابط.'}</p>
        <input aria-label="رابط الدعوة الموحد" value={link} readOnly dir="ltr"/>
        <div className="oi-actions"><button className="oi-action" disabled={busy} onClick={()=>void command('publish',!value.published)}>{value.published?'إيقاف عرض الدعوة':'نشر الدعوة للمدعوين'}</button>
          <button type="button" className="oi-action oi-alt" onClick={()=>setPreview(true)}>معاينة</button>
          <button type="button" className="oi-action oi-alt" disabled={!value.published} onClick={()=>void copyLink(link).then(setMessage)}>نسخ الرابط</button>
          <button type="button" className="oi-action oi-alt" disabled={!value.published} onClick={()=>void shareLink(link).then(setMessage)}>مشاركة</button>
        </div>
      </section>
    </>}
    {tab==='edit'&&<form className="oi-paper" onSubmit={event=>{event.preventDefault();void command('save');}}><h2>تفاصيل العرس</h2><DetailsFields value={draft} onChange={setDraft}/><button className="oi-action" disabled={busy}>حفظ التعديلات</button></form>}
    {(tab==='responses'||tab==='greetings')&&<section className="oi-paper">
      <div className="oi-row"><h2>{tab==='responses'?'ردود المدعوين':'تهاني المدعوين'}</h2>{tab==='responses'&&<button className="oi-action oi-alt" disabled={busy} onClick={()=>void command('accept',!value.accepting)}>{value.accepting?'إيقاف استقبال الردود':'تشغيل استقبال الردود'}</button>}</div>
      {tab==='responses'&&<p>الحضور المتوقع مع المرافقين: {value.totals.expected.toLocaleString('ar-IQ')}</p>}
      <ul className="oi-responses">{value.responses.slice(0,25).filter(row=>tab==='responses'||row.greeting).map(row=><li key={row.attempt}><strong dir="auto">{row.name}</strong><time dateTime={row.received_at}>{dateFormatter.format(new Date(row.received_at))}</time>
        {tab==='responses'?<span>{row.attending?'حضور · '+row.companions+' مرافق':'اعتذار'}</span>:<p dir="auto">{row.greeting}</p>}</li>)}</ul>
      {!value.responses.slice(0,25).some(row=>tab==='responses'||row.greeting)&&<p>{tab==='responses'?'لا توجد ردود في هذه الصفحة.':'لا توجد تهانٍ في هذه الصفحة.'}</p>}
      <div className="oi-actions"><button type="button" disabled={!page} onClick={()=>setPage(page-1)}>السابق</button><button type="button" disabled={value.responses.length<=25} onClick={()=>setPage(page+1)}>التالي</button></div>
    </section>}
    <footer className="oi-security-note">رابط هذه اللوحة خاص. شارك رابط الدعوة الموحد فقط.</footer>
  </main>;
}

export function WeddingOperator(){
  const authority=useAuthoritySession();
  const revision=authority?.revision??'';
  const user=authority?.user_id??'';
  return weddingReview&&revision&&user?<Operator key={user} revision={revision} user={user}/>:<Unavailable message="طلبات الأعراس غير متاحة لهذا الحساب."/>;
}
type Operation={request:string;key:string;action:'create'|'rotate';details?:Details;order?:string;id?:string;revision?:number};
function Operator({revision,user}:{revision:string;user:string}){
  const {ask,confirmation}=useInlineDecision();
  const slot='oomniah:wedding:delivery:'+user;
  const [rows,setRows]=useState<WeddingRow[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[delivery,setDelivery]=useState<{url:string;data:Delivery}>(),[retry,setRetry]=useState(0),[older,setOlder]=useState<string>(),[rotation,setRotation]=useState<string>();
  const pending=useRef<Operation|null>(null),working=useRef(false);
  useEffect(()=>{
    try{const item=JSON.parse(sessionStorage.getItem(slot)??'null') as Operation|null;if(item&&controlKey.test(item.key)&&uuid.test(item.request))pending.current=item;}
    catch{/* A disabled or corrupt storage cannot grant access. */}
    setRetry(x=>x+1);
  },[slot]);
  useEffect(()=>{
    let live=true;
    void operator<WeddingRow[]>(revision,'list',older?{p_id:older}:{}).then(value=>{if(live)setRows(value);},cause=>{if(live)setError(cause.message);});
    return ()=>{live=false;};
  },[older,retry,revision]);
  async function deliver(task:Operation){
    if(working.current)return;
    working.current=true;setBusy(true);setError('');setMessage('');setDelivery(undefined);
    try{
      pending.current=task;
      sessionStorage.setItem(slot,JSON.stringify(task));
      const data=await operator<Delivery>(revision,task.action,{p_request:task.request,p_key:task.key,...(task.action==='rotate'?{p_id:task.id,p_details:{revision:task.revision}}:{p_details:task.details,p_order:task.order||null})});
      setDelivery({url:dashboardLink(task.key),data});setRotation(undefined);setRetry(x=>x+1);
    }catch(cause){setError((cause as Error).message);}
    finally{working.current=false;setBusy(false);}
  }
  async function rotate(id:string){
    if(working.current||pending.current)return;
    working.current=true;setBusy(true);setError('');
    let context:Delivery;
    try{context=await operator<Delivery>(revision,'rotation_context',{p_id:id,p_request:crypto.randomUUID(),p_key:newControlKey()});}
    catch(cause){setError((cause as Error).message);return;}
    finally{working.current=false;setBusy(false);}
    await deliver({request:crypto.randomUUID(),action:'rotate',key:newControlKey(),id,revision:context.revision});
  }
  function closeDelivery(){
    sessionStorage.removeItem(slot);pending.current=null;setDelivery(undefined);setError('');
  }
  return <main className="oi-workspace" dir="rtl">
    <header className="oi-dashboard-head"><img src="/brand/v1/wordmark-red.png" alt="أمنية"/><div><h1>طلبات الأعراس</h1><p>بداية العمر · OI-001</p></div></header>
    {error&&<p role="alert" className="oi-feedback">{error}</p>}
    {message&&<p role="status" className="oi-feedback">{message}</p>}
    {delivery?<section className="oi-paper"><h2>تسليم رابط التحكم للزبون</h2>
      <p>هذا رابط خاص. سلّمه لصاحب العرس فقط؛ سيجد رابط المدعوين داخل لوحته.</p>
      <input aria-label="رابط التحكم الخاص" dir="ltr" readOnly value={delivery.url}/>
      <div className="oi-actions"><button className="oi-action" onClick={()=>void copyLink(delivery.url).then(setMessage)}>نسخ رابط التحكم</button><a className="oi-action oi-alt" href={delivery.url} target="_blank" rel="noopener noreferrer">فتح اللوحة</a><button type="button" onClick={closeDelivery}>تم التسليم</button></div>
    </section>:pending.current?<section className="oi-paper"><p>يمكن استعادة نتيجة محاولة التسليم السابقة.</p><div className="oi-actions">
      <button type="button" className="oi-action" disabled={busy} onClick={()=>{if(pending.current)void deliver(pending.current);}}>استعادة الرابط</button>
      <button type="button" disabled={busy} onClick={()=>ask('ترك هذه المحاولة قد يتطلب استبدال رابط التحكم من سجل الطلبات. متابعة؟',()=>{closeDelivery();setRetry(x=>x+1);})}>ترك المحاولة</button>
    </div>{confirmation}</section>:<p className="oi-paper">طلبات الأعراس الجديدة مؤجّلة. يمكنك إدارة الدعوات القائمة أدناه.</p>}
    <section className="oi-paper"><h2>سجل طلبات الأعراس</h2>{!rows.length&&<p>لا توجد طلبات في هذه الصفحة.</p>}
      <ul className="oi-responses">{rows.slice(0,25).map(row=><li key={row.id}><strong>{row.groom} و{row.bride}</strong><span>{row.published?'منشورة':'مسودة'}</span>
        {row.linked_order_id&&<span>مرتبطة بطلب أمنية</span>}
        {rotation===row.id?<div className="oi-actions"><button disabled={busy||!!pending.current} onClick={()=>void rotate(row.id)}>إبطال الرابط السابق وتسليم بديل</button><button onClick={()=>setRotation(undefined)}>إلغاء</button></div>:<button disabled={busy||!!pending.current} onClick={()=>setRotation(row.id)}>استبدال رابط التحكم</button>}
      </li>)}</ul><div className="oi-actions">{older&&<button onClick={()=>setOlder(undefined)}>أحدث الطلبات</button>}{rows.length>25&&<button onClick={()=>setOlder(rows[24].id)}>طلبات أقدم</button>}</div>
    </section>
  </main>;
}

