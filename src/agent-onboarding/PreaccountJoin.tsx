import {iraqiPhoneFields} from '../shared/contactValidation';
import{validAccountPassword}from'../authentication/passwordPolicy';
import WebsiteChoice from '../pages/oomniah/WebsiteChoice';
import{useEffect,useState}from'react';import{Link}from'react-router-dom';import{agentApi,documentLabels,prepareDocument,type AgentApi}from'./api';import Turnstile from'./Turnstile';import{age}from'../admin-experience/people/api';
export default function PreaccountJoin({token,invite,api=agentApi}:{token:string;invite:any;api?:AgentApi}){const[form,setForm]=useState<Record<string,string|boolean>>({full_name:'',dob:'',email:'',phone:'',second_phone:'',plan:invite.fixed_plan??'B',guardian_name:'',guardian_phone:'',guardian_relationship:'',guardian_declared:false,consent:false}),[files,setFiles]=useState<Record<string,File>>({}),[cap,setCap]=useState(''),[uploaded,setUploaded]=useState<string[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false),[captcha,setCaptcha]=useState(''),[request,setRequest]=useState('');useEffect(()=>{history.replaceState(history.state,'',location.pathname);void crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)).then(hash=>{const key='oomniah:preaccount:'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join(''),id=sessionStorage.getItem(key)||crypto.randomUUID();sessionStorage.setItem(key,id);setRequest(id);});},[token]);const minor=typeof form.dob==='string'&&(age(form.dob)??100)<18,kinds=['agent_identity_front','agent_identity_back',...(form.plan==='A'?['agent_additional_proof']:[]),...(minor?['guardian_identity_front','guardian_identity_back','guardian_consent_video']:[])],field=(key:string,label:string,type='text',required=true)=><label>{label}<input name={key} type={type} required={required} disabled={!!cap} value={String(form[key])} maxLength={200} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))}/></label>;return done?<section className="agent-card"><h2>وصل طلبك للمراجعة</h2><p>لم يُنشأ حساب بعد. ستتواصل معك الإدارة لمراجعة البيانات والاتفاق، ثم ترسل لك رابط إعداد الحساب عند القبول.</p></section>:<form className="agent-card" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{let capability=cap;if(!capability){const r=await api.call('/preaccount/begin',{...iraqiPhoneFields(form,true),token,request_id:request,captcha,policy_version:invite.policy.version,terms_version:invite.policy.terms_version,privacy_version:invite.policy.privacy_version});capability=r.capability;setCap(capability);}for(const kind of kinds){if(uploaded.includes(kind))continue;const file=files[kind];if(!file)throw Error('أرفق جميع المستمسكات المطلوبة.');const video=kind==='guardian_consent_video';if(video&&(!['video/mp4','video/webm'].includes(file.type)||file.size>20*1024*1024))throw Error('فيديو MP4 أو WebM بحد 20 MiB.');const blob=video?file:await prepareDocument(file);await api.call('/preaccount/documents',undefined,{body:blob,kind,capability,mime:video?file.type:'image/png'});setUploaded(s=>[...s,kind]);}await api.call('/preaccount/submit',{capability});setFiles({});setDone(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>
<h2>طلب الانضمام إلى أمنية</h2><p>قدّم بياناتك ومستمسكاتك أولاً. لا كلمة مرور أو حساب عمل قبل مراجعة الإدارة وقبول الطلب.</p><div className="agent-grid">{field('full_name','الاسم الثلاثي')}{field('dob','تاريخ الميلاد','date')}{field('email','البريد المرتبط بالدعوة','email')}{field('phone','رقم الهاتف','tel')}{field('second_phone','الهاتف الاحتياطي','tel',false)}</div>{invite.fixed_plan?<p>{invite.fixed_plan==='A'?'الوكيل يستلم الأموال':'أمنية تستلم الأموال'} · حصة الوكيل {invite[invite.fixed_plan==='A'?'percent_a':'percent_b']}٪</p>:<WebsiteChoice label="النظام المتفق عليه" value={String(form.plan)} disabled={!!cap} onChange={plan=>setForm(f=>({...f,plan}))} options={[{value:'A',label:'الوكيل يستلم الأموال · حصة '+invite.percent_a+'%'},{value:'B',label:'أمنية تستلم الأموال · حصة '+invite.percent_b+'%'}]}/>}
{minor&&<><h3>بيانات ولي الأمر</h3><div className="agent-grid">{field('guardian_name','اسم ولي الأمر الثلاثي')}{field('guardian_phone','رقم ولي الأمر','tel')}{field('guardian_relationship','صلة القرابة')}</div><label className="agent-check"><input type="checkbox" required checked={!!form.guardian_declared} onChange={e=>setForm(f=>({...f,guardian_declared:e.target.checked}))}/>أقر بموافقة ولي أمري على الطلب.</label><p className="agent-warning">المستمسكات والفيديو لا تكفي وحدها لإثبات موافقة قانونية مستقلة. يبقى التفعيل مقفلاً ما لم تستوفَ الآلية المعتمدة.</p></>}
<h3>المستمسكات الخاصة</h3>{kinds.map(kind=><label className="agent-upload" key={kind}>{documentLabels[kind]}<input type="file" accept={kind==='guardian_consent_video'?'video/mp4,video/webm':'image/png,image/jpeg'} required={!uploaded.includes(kind)} disabled={busy||uploaded.includes(kind)} onChange={e=>{const f=e.target.files?.[0];if(f)setFiles(old=>({...old,[kind]:f}));}}/><small>{uploaded.includes(kind)?'تم رفع المستمسك':kind==='guardian_consent_video'?'MP4 أو WebM حتى 20 MiB':'JPEG أو PNG حتى 5 MiB'}</small></label>)}<details><summary>اتفاقية الوكالة</summary>{invite.policy.approved?<p>{invite.policy.draft_text}</p>:<p>نسخة الاتفاقية بانتظار الاعتماد.</p>}</details><p><Link to={'/agents/terms?version='+encodeURIComponent(invite.policy.terms_version)} target="_blank" rel="noopener noreferrer">شروط الوكالة</Link> · <Link to={'/agents/privacy?version='+encodeURIComponent(invite.policy.privacy_version)} target="_blank" rel="noopener noreferrer">الخصوصية</Link></p><label className="agent-check"><input type="checkbox" required checked={!!form.consent} onChange={e=>setForm(f=>({...f,consent:e.target.checked}))}/>أوافق على نسخ الاتفاقية والشروط والخصوصية المعروضة.</label>{!cap&&<Turnstile action="agent_registration" onToken={setCaptcha}/>} {error&&<p role="alert" className="agent-warning">{error}</p>}<button disabled={busy||!request}>{busy?'جارٍ حفظ الطلب والمستمسكات…':'تقديم طلب الانضمام'}</button></form>;}
export function PreaccountSetup({token,api=agentApi}:{token:string;api?:AgentApi}){const[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false),[recovered,setRecovered]=useState(false),[captcha,setCaptcha]=useState(''),[request]=useState(()=>crypto.randomUUID());useEffect(()=>{history.replaceState(history.state,'',location.pathname);},[]);return <section className="agent-card"><h2>إعداد حساب الوكيل المقبول مبدئياً</h2>{done?<><p>{recovered?'سبق إعداد الحساب بهذا الرابط. لم تتغير كلمة المرور؛ استخدم الكلمة الأولى أو استعادة الحساب.':'أُعد الحساب. أكّد بريدك ثم سجّل الدخول لاستكمال المصادقة والاعتماد النهائي. لا صلاحية بيع تلقائية.'}</p>{error&&<p role="alert">{error}</p>}<div className="agent-actions"><Link to="/auth/sign-in">تسجيل الدخول</Link>
 <button className="secondary" type="button" disabled={busy} onClick={async()=>{
  setBusy(true);setError('');
  try{await api.call('/preaccount/resend',{token,request_id:request});setError('تم طلب إعادة إرسال رسالة التأكيد.');}
  catch(failure){setError((failure as Error).message);}finally{setBusy(false);}
 }}>إعادة إرسال تأكيد البريد</button></div></>:<form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);try{if(!validAccountPassword(f.get('password'))||f.get('password')!==f.get('confirm_password'))throw Error('اختر كلمة مرور بين 12 و72 بايت وأعد تأكيدها.');const result=await api.call('/preaccount/setup',{token,request_id:request,password:f.get('password'),confirm_password:f.get('confirm_password'),captcha});if(result.confirmation_sent===false)setError('أُعد الحساب وتعذّر تأكيد إرسال البريد. استخدم إعادة إرسال التأكيد من صفحة تسجيل الدخول.');setRecovered(result.recovered===true);setDone(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}><label>كلمة المرور<input name="password" type="password" minLength={1} maxLength={72} required autoComplete="new-password"/></label><label>تأكيد كلمة المرور<input name="confirm_password" type="password" minLength={1} maxLength={72} required autoComplete="new-password"/></label><Turnstile action="agent_registration" onToken={setCaptcha}/>{error&&<p role="alert">{error}</p>}<button disabled={busy}>إنشاء الحساب واستكمال التأكيد</button></form>}</section>;}

type Agreement={version:string;terms_version:string;privacy_version:string;text:string;effective_date:string};
type ResumeDraft={required:string[];minor:boolean;documents:{kind:string;replacement_required:boolean}[];
 agreement?:Agreement|null;agreement_ready?:boolean};
export function PreaccountResume({token,api=agentApi}:{token:string;api?:AgentApi}){
 const [draft,setDraft]=useState<ResumeDraft>(),[error,setError]=useState(''),[busy,setBusy]=useState(false),[submitted,setSubmitted]=useState(false);
 useEffect(()=>{
  let live=true;
  history.replaceState(history.state,'',location.pathname);
  void api.call<ResumeDraft>('/preaccount/resume',{capability:token}).then(value=>{if(live)setDraft(value);},failure=>{if(live)setError(failure.message);});
  return()=>{live=false;};
 },[api,token]);
 async function upload(kind:string,file:File){
  setBusy(true);setError('');
  try{
   const video=kind==='guardian_consent_video';
   if(video&&(!['video/mp4','video/webm'].includes(file.type)||file.size>20*1024*1024))throw Error('MP4 أو WebM حتى 20 MiB.');
   await api.call('/preaccount/documents',undefined,{body:video?file:await prepareDocument(file),kind,capability:token,mime:video?file.type:'image/png'});
   setDraft(current=>current&&{...current,documents:[...current.documents.filter(doc=>doc.kind!==kind),{kind,replacement_required:false}]});
  }catch(failure){setError((failure as Error).message);}
  finally{setBusy(false);}
 }
 async function acceptAgreement(){
  if(!draft?.agreement)return;
  setBusy(true);setError('');
  try{
   await api.call('/preaccount/agreement',{capability:token,version:draft.agreement.version,accepted:true});
   setDraft(await api.call<ResumeDraft>('/preaccount/resume',{capability:token}));
  }catch(failure){setError((failure as Error).message);}
  finally{setBusy(false);}
 }
 async function submit(){
  setBusy(true);setError('');
  try{await api.call('/preaccount/submit',{capability:token});setSubmitted(true);}
  catch(failure){setError((failure as Error).message);}
  finally{setBusy(false);}
 }
 const kinds=draft?[...new Set([...draft.required,...(draft.minor?['guardian_consent_video']:[])])]:[];
 const missing=kinds.some(kind=>!draft?.documents.some(doc=>doc.kind===kind&&!doc.replacement_required));
 return <section className="agent-card">
  <h2>استكمال المستمسكات الخاصة</h2>
  {error&&<p role="alert">{error}</p>}
  {submitted?<p role="status">أُرسل الطلب الحالي للمراجعة.</p>:draft&&<>
   {draft.agreement&&<section className="agent-card">
    <h3>الاتفاقية المنشورة للطلب الحالي</h3>
    <p>{draft.agreement.text}</p>
    <p>تاريخ النفاذ {draft.agreement.effective_date}</p>
    <AgreementLinks terms={draft.agreement.terms_version} privacy={draft.agreement.privacy_version}/>
    <button type="button" disabled={busy} onClick={()=>void acceptAgreement()}>أوافق على هذه الاتفاقية وأتابع طلبي</button>
   </section>}
   {draft.agreement_ready===false&&!draft.agreement&&<p>ينتظر التفعيل اعتماد اتفاقية الوكالة.</p>}
   {kinds.map(kind=>{
    const existing=draft.documents.find(doc=>doc.kind===kind);
    const needsUpload=!existing||existing.replacement_required;
    return <label className="agent-upload" key={kind}>{documentLabels[kind]}
     <small>{existing?.replacement_required?'مطلوب استبدال النسخة':existing?'محفوظ في الطلب':'مطلوب رفع المستمسك'}</small>
     {needsUpload&&<input type="file" disabled={busy} accept={kind==='guardian_consent_video'?'video/mp4,video/webm':'image/png,image/jpeg'}
      onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void upload(kind,file);}}/>}
    </label>;
   })}
   <button disabled={busy||missing||!!draft.agreement} onClick={()=>void submit()}>إرسال الاستكمال للمراجعة</button>
  </>}
 </section>;
}

function AgreementLinks({terms,privacy}:{terms:string;privacy:string}){
 return <p><Link to={'/agents/terms?version='+encodeURIComponent(terms)} target="_blank" rel="noopener noreferrer">شروط الوكالة</Link> · <Link to={'/agents/privacy?version='+encodeURIComponent(privacy)} target="_blank" rel="noopener noreferrer">سياسة الخصوصية</Link></p>;
}
type GuardianReview=Agreement&{plan:'A'|'B';percent:string;decision?:'accepted'|'declined'|null};
export function GuardianConsent({token,api=agentApi}:{token:string;api?:AgentApi}){
 const [review,setReview]=useState<GuardianReview>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [acknowledged,setAcknowledged]=useState(false);
 useEffect(()=>{
  let live=true;
  history.replaceState(history.state,'',location.pathname);
  void api.call<GuardianReview>('/guardian/open',{token}).then(value=>{if(live)setReview(value);},failure=>{if(live)setError(failure.message);});
  return()=>{live=false;};
 },[api,token]);
 async function respond(decision:'accepted'|'declined'){
  if(!review||busy)return;
  setBusy(true);setError('');
  try{
   await api.call('/guardian/respond',{token,version:review.version,decision});
   setReview({...review,decision});
  }catch(failure){setError((failure as Error).message);}
  finally{setBusy(false);}
 }
 return <section className="agent-card">
  {error&&<p role="alert">{error}</p>}
  {!review&&!error&&<p role="status">جارٍ التحقق من الرابط…</p>}
  {review?.decision?<p role="status">{review.decision==='accepted'?'حُفظت موافقتك للمراجعة.':'حُفظ قرار الرفض.'}</p>:review&&<>
   <p>{review.text}</p>
   <p>نسخة الاتفاقية {review.version}</p>
   <p>{review.plan==='A'?'يقبض الوكيل المبلغ ويسدد حصة أمنية أسبوعيًا.':'تقبض أمنية المبلغ وتصبح حصة الوكيل قابلة للسحب بعد الإصدار وتأكيد الدفع.'} حصة الوكيل {review.percent}٪.</p>
   <AgreementLinks terms={review.terms_version} privacy={review.privacy_version}/>
   <label className="agent-check"><input type="checkbox" checked={acknowledged} onChange={event=>setAcknowledged(event.target.checked)}/>راجعت الاتفاقية والتزاماتها، وأقر بأنني ولي الأمر القانوني للمتقدم.</label>
   <div className="agent-actions">
    <button type="button" disabled={busy||!acknowledged} onClick={()=>void respond('accepted')}>أوافق على هذه الاتفاقية</button>
    <button className="secondary" type="button" disabled={busy} onClick={()=>void respond('declined')}>أرفض الطلب</button>
   </div>
  </>}
 </section>;
}
