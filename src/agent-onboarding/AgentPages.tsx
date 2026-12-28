import AdminSelect from '../admin-experience/AdminSelect';
import {iraqiPhoneFields,latinDigits} from '../shared/contactValidation';
import {storeSocialHandle} from '../website-cms/social';
import PreaccountJoin,{PreaccountSetup,PreaccountResume}from'./PreaccountJoin';
import GuardianConsent from './GuardianConsent';
import {lazy,Suspense,useCallback,useEffect,useState,type ReactNode} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {agentApi,documentLabels,prepareDocument,type AgentApi} from './api';
import Turnstile from './Turnstile';
const logo='/brand/v1/wordmark-red.svg';
import './agent.css';
import {agentFinancePath,agentNotificationsPath,agentOverviewPath,agentPosPath,signInPath} from '../routing/paths';
import {communicationsEnabled} from '../communications/api';
const AgentNotifications=lazy(()=>import('../communications/AgentNotifications'));

export function AgentShell({children,title,subtitle}:{children:ReactNode;title:string;subtitle?:string}){
 return <main className="agent-app" dir="rtl"><div className="agent-container"><header className="agent-brand"><Link to="/"><img src={logo} alt="أمنية"/></Link><span>أمنية <small>مساحة الوكلاء</small></span></header><h1>{title}</h1>{subtitle&&<p className="agent-lead">{subtitle}</p>}{children}<footer><Link to="/privacy-policy">سياسة الخصوصية</Link><Link to="/terms">شروط الاستخدام</Link><Link to={signInPath}>تسجيل الدخول</Link></footer></div></main>;
}
function Notice({text}:{text:string}){return text?<p role="status" className="agent-notice">{text}</p>:null;}
const fullName=(name:string)=>name.trim().split(/\s+/).length>=3;
const steps=['أهلاً بك','المحاسبة','بياناتك','ولي الأمر','المستمسكات','الأمان والموافقة'];
export function AgentJoin({api=agentApi}:{api?:AgentApi}){const[params,setParams]=useState(()=>new URLSearchParams(location.hash.slice(1))),[invite,setInvite]=useState<any>(),[error,setError]=useState('');const token=params.get('invite')||'',setup=params.get('setup'),resume=params.get('continue'),guardian=params.get('guardian');useEffect(()=>{const changed=()=>{setParams(new URLSearchParams(location.hash.slice(1)));};window.addEventListener('hashchange',changed);window.addEventListener('popstate',changed);return()=>{window.removeEventListener('hashchange',changed);window.removeEventListener('popstate',changed);};},[]);useEffect(()=>{if(guardian||setup||resume||!token)return;let live=true;setInvite(undefined);setError('');void api.call('/invite/open',{token}).then(r=>{if(live)setInvite(r);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[api,token,setup,resume,guardian]);if(guardian)return <AgentShell title="موافقة ولي الأمر"><GuardianConsent key={guardian} token={guardian} api={api}/></AgentShell>;if(resume)return <AgentShell title="استكمال المستمسكات"><PreaccountResume key={resume} token={resume} api={api}/></AgentShell>;if(setup)return <AgentShell title="إعداد الحساب"><PreaccountSetup key={setup} token={setup} api={api}/></AgentShell>;if(!token)return <AgentShell title="تقديم طلب الانضمام"><section className="agent-card"><h2>ابدأ بدعوة أمنية</h2><p>اطلب رابط التقديم من قنوات أمنية الرسمية. إذا وصلتك دعوة، افتح رابطها الخاص لمتابعة النموذج.</p><div className="agent-actions"><Link className="agent-button" to="/contact">اطلب دعوة للانضمام</Link><Link to="/agents">العودة إلى برنامج الوكلاء</Link></div><p><Link to="/agents/terms">شروط الوكلاء</Link> · <Link to="/agents/privacy">خصوصية الوكلاء</Link></p></section></AgentShell>;if(invite?.flow==='legacy')return <LegacyAgentJoin key={token} api={api}/>;return <AgentShell title="طلب الانضمام">{error?<p role="alert">{error}</p>:invite?<PreaccountJoin key={token} token={token} invite={invite} api={api}/>:<p role="status">جارٍ التحقق من الدعوة…</p>}</AgentShell>;}
function LegacyAgentJoin({api=agentApi}:{api?:AgentApi}){
 const [secret]=useState(()=>new URLSearchParams(location.hash.slice(1)).get('invite')||'');
 const [requestId,setRequestId]=useState(()=>crypto.randomUUID());const [invite,setInvite]=useState<any>(null),[step,setStep]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[done,setDone]=useState(false),[challenge,setChallenge]=useState('');
 const [form,setForm]=useState({full_name:'',dob:'',email:'',phone:'',second_phone:'',plan:'B',guardian_name:'',guardian_phone:'',guardian_relationship:'',guardian_declared:false,password:'',confirm_password:'',consent:false});
 const [selected,setSelected]=useState<Record<string,string>>({});
 useEffect(()=>{history.replaceState(history.state,'',location.pathname);},[]);
 const minor=!!form.dob&&new Date(form.dob+'T00:00:00Z')>new Date(new Date().getFullYear()-18,new Date().getMonth(),new Date().getDate());
 const kinds=['agent_identity_front','agent_identity_back',...(form.plan==='A'?['agent_additional_proof']:[]),...(minor?['guardian_identity_front','guardian_identity_back']:[])];
 const change=(key:string,value:string|boolean)=>setForm(f=>({...f,[key]:value}));
 const field=(key:keyof typeof form,label:string,type='text',required=true)=><label>{label}<input type={type} value={String(form[key])} required={required} autoComplete={key.includes('password')?'new-password':undefined} onChange={e=>change(key,e.target.value)}/></label>;
 async function requestKey(){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret));return 'agent-registration-request:'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');}
 const recoveredNotice='وجدنا حسابك قيد المراجعة. راجع رسالة تأكيد البريد، أو تواصل مع الإدارة إن لم تصلك.';
 const [registrationUncertain,setRegistrationUncertain]=useState(false);
 async function recoverRegistration(key:string){
  const result=await api.call('/registration/outcome',{token:secret,request_id:key});
  if(result?.completed!==true)return false;
  setDone(true);setRegistrationUncertain(false);
  setForm(f=>({...f,password:'',confirm_password:''}));setNotice(recoveredNotice);
  return true;
 }
 async function inspectRegistration(){
  setBusy(true);
  try{if(!await recoverRegistration(requestId))setNotice('لم نجد اكتمالاً للتسجيل بهذه الدعوة. راجع البيانات قبل إعادة المحاولة.');}
  catch{setNotice('تعذّر التحقق من حالة التسجيل. تحقق من الاتصال ثم أعد التحقق.');}
  finally{setBusy(false);}
 }
 async function open(){setBusy(true);setNotice('');try{
  // Only a random idempotency UUID keyed by a capability hash; no form, password,
  // raw invitation or identity document enters browser storage.
  try{const key=await requestKey(),previous=sessionStorage.getItem(key);if(previous&&/^[a-f0-9-]{36}$/.test(previous)){
   setRequestId(previous as typeof requestId);
   if(await recoverRegistration(previous).catch(()=>false))return;
  }else sessionStorage.setItem(key,requestId);}catch{/* Storage disabled: same-page retry still works. */}
  setInvite(await api.call('/invite/open',{token:secret}));
 }catch(e){setNotice((e as Error).message);}finally{setBusy(false);}}
 async function submit(){
  if(!fullName(form.full_name)||!form.dob||!form.phone||!form.email){setNotice('أكمل الاسم الثلاثي وتاريخ الميلاد والبريد والهاتف.');return;}
  if(minor&&(!fullName(form.guardian_name)||!form.guardian_phone||!form.guardian_relationship||!form.guardian_declared)){setNotice('بيانات ولي الأمر وإقراره إلزامية. الإقرار ليس تحققاً مستقلاً.');return;}
  if(!form.consent||form.password.length<12||form.password!==form.confirm_password){setNotice('وافق صراحة على النسخ المحددة، واختر كلمة مرور من 12 حرفاً على الأقل مع تأكيد مطابق.');return;}
  setBusy(true);setNotice('');try{
   const result=await api.call('/register',{...iraqiPhoneFields(form,true),token:secret,request_id:requestId,captcha:challenge,
    policy_version:invite.policy.version,terms_version:invite.policy.terms_version,privacy_version:invite.policy.privacy_version});
   setDone(true);setForm(f=>({...f,password:'',confirm_password:''}));
   try{sessionStorage.removeItem(await requestKey());}catch{/* No PII was persisted. */}
   setNotice(result.recovered?recoveredNotice:result.confirmation_sent?'أُنشئ الحساب قيد المراجعة وأُرسل طلب تأكيد البريد. افتح بريدك ثم سجّل الدخول لإكمال الرفع الخاص.':'أُنشئ الحساب قيد المراجعة، لكن لم يتأكد إرسال رسالة التأكيد. تواصل مع الإدارة؛ لا تكرر إنشاء الحساب.');
  }catch(e){setRegistrationUncertain(true);setNotice((e as Error).message);}finally{setBusy(false);}
 }
 return <AgentShell title="ابدأ رحلتك مع أمنية" subtitle="دعوة خاصة، مراجعة هوية، وخطوات واضحة حتى تفعيل حسابك.">
  {done?<section className="agent-card"><h2>حسابك قيد المراجعة</h2><Notice text={notice}/><Link className="agent-button" to={agentOverviewPath}>متابعة حالة الحساب</Link><p>الملفات المختارة لم تُخزن على جهازك أو تُرفع قبل تأكيد البريد. أعد اختيارها في لوحة حسابك عند الحاجة.</p></section>:
   !invite?<section className="agent-card agent-hero"><span className="agent-kicker">دعوة شخصية وآمنة</span><h2>حوّل الهدايا إلى تجربة تستحق المشاركة</h2><p>عرّف زبائنك بهدايا أمنية، وأنشئ روابطهم بعد استيفاء التحقق وموافقة الإدارة. لا يتيح الرابط وحده أي صلاحية مالية.</p><button disabled={busy||!secret} onClick={open}>{busy?'جارٍ فحص الدعوة…':'ابدأ بالدعوة'}</button>{!secret&&<p>افتح رابط الدعوة الذي وصلك من إدارة أمنية، أو <Link to="/agents">راجع شروط الانضمام واطلب دعوة</Link>.</p>}<Notice text={notice}/></section>:
   <><ol className="agent-steps" aria-label="مراحل التسجيل">{steps.map((s,i)=><li key={s} aria-current={step===i?'step':undefined}><span>{i+1}</span>{s}</li>)}</ol>
    <form className="agent-card" onSubmit={e=>{e.preventDefault();if(step<5)setStep(step+1);else void submit();}}>
     <p className="agent-kicker">{invite.email_hint} · دعوة مؤقتة ولمرة واحدة</p>
     {step===0&&<><h2>منصة هدايا يعمل الوكيل بثقة معها</h2><p>تستقبل طلب الزبون وتشرح الباقة المناسبة، وتحفظ محتواه بسرية، وتلتزم بالنظام والاتفاقية المختارين. حسابك يبدأ قيد المراجعة؛ لا بيع أو سحب قبل استكمال الفحوص.</p><p className="agent-warning">مراجعة المستمسكات والهوية تسبق الموافقة الإدارية.</p></>}
     {step===1&&<><h2>اختر نظام المحاسبة</h2><div className="agent-plan-grid">{(['A','B']as const).map(plan=><label className={'agent-plan '+(form.plan===plan?'selected':'')} key={plan}><input type="radio" name="plan" value={plan} checked={form.plan===plan} onChange={()=>change('plan',plan)}/><strong>{plan==='A'?'الوكيل يستلم — A':'أمنية تستلم — B'}</strong><p>{plan==='A'?'تستلم كامل مبلغ الزبون، وتحتفظ بحصتك، وتسدد حصة أمنية أسبوعياً. يتطلب مستمسكاً إضافياً.':'يحوّل الزبون مباشرة إلى أمنية؛ لا تصبح حصتك قابلة للسحب إلا بعد إثبات قبض المنصة.'}</p><b>حصتك: {invite[plan==='A'?'percent_a':'percent_b']}% · أمنية: {100-Number(invite[plan==='A'?'percent_a':'percent_b'])}%</b></label>)}</div><p>يُحفظ اختيارك في الاتفاقية. إتاحة الطلبات والمحاسبة تتطلب مراجعة الهوية والربط المالي والصلاحية.</p></>}
     {step===2&&<><h2>بياناتك الحقيقية</h2><div className="agent-grid">{field('full_name','الاسم الثلاثي الحقيقي')}{field('dob','تاريخ الميلاد','date')}{field('email','البريد المرتبط بالدعوة','email')}{field('phone','رقم الهاتف الأساسي','tel')}{field('second_phone','هاتف ثانٍ — اختياري','tel',false)}</div><p>يحسب الخادم العمر من تاريخ الميلاد، ولا يعتمد على ساعة الجهاز أو عمر مرسل من الصفحة.</p></>}
     {step===3&&<><h2>ولي الأمر</h2>{minor?<><div className="agent-grid">{field('guardian_name','الاسم الثلاثي الحقيقي لولي الأمر')}{field('guardian_phone','هاتف ولي الأمر الإجباري','tel')}{field('guardian_relationship','صلة القرابة')}</div><label className="agent-check"><input type="checkbox" required checked={form.guardian_declared} onChange={e=>change('guardian_declared',e.target.checked)}/>أقر بموافقة ولي أمري على الطلب.</label><p className="agent-warning">هذا الإقرار والهوية المرفوعة لا يثبتان موافقة مستقلة. لا صلاحيات مالية قبل تحقق ولي الأمر واستيفاء المتطلبات القانونية.</p></>:<p>لا تتطلب البيانات المدخلة ولي أمر. يعيد الخادم احتساب العمر عند المراجعة.</p>}</>}
     {step===4&&<><h2>المستمسكات المطلوبة</h2><p>صور واضحة للوجه الكامل، دون تغطية أو تعديل للمعلومات. JPEG أو PNG، بحد 5 MiB للصورة. لا نطلب صور الهويات في المحادثات.</p>{kinds.map(kind=><label className="agent-upload" key={kind}>{documentLabels[kind]}<input type="file" accept="image/png,image/jpeg" onChange={e=>setSelected(s=>({...s,[kind]:e.target.files?.length?'تم الاختيار في الذاكرة فقط':''}))}/><small>{selected[kind]||'لم تُختر صورة بعد'}</small></label>)}<p className="agent-warning">حمايةً للمستمسكات، الرفع الفعلي يكون بعد إنشاء الحساب وتأكيد البريد والدخول. لا نخزن الصور أو بيانات النموذج في localStorage.</p></>}
     {step===5&&<><h2>الأمان والموافقات</h2><div className="agent-grid">{field('password','كلمة مرور — 12 حرفاً على الأقل','password')}{field('confirm_password','تأكيد كلمة المرور','password')}</div><details><summary>اتفاقية الوكيل — {invite.policy.version}</summary><p>{invite.policy.draft_text}</p>{!invite.policy.approved&&<p className="agent-warning">نسخة اتفاقية بانتظار الاعتماد.</p>}</details><p><Link to={'/agents/terms?version='+encodeURIComponent(invite.policy.terms_version)} target="_blank" rel="noopener noreferrer">شروط الوكلاء المعروضة</Link> · <Link to={'/agents/privacy?version='+encodeURIComponent(invite.policy.privacy_version)} target="_blank" rel="noopener noreferrer">خصوصية الوكلاء</Link></p><label className="agent-check"><input type="checkbox" required checked={form.consent} onChange={e=>change('consent',e.target.checked)}/>أوافق صراحة على اتفاقية الوكلاء {invite.policy.version} ونسختي الخصوصية {invite.policy.privacy_version} والشروط {invite.policy.terms_version}.</label><Turnstile action="agent_registration" onToken={setChallenge}/></>}
     <Notice text={notice}/>{step===5&&registrationUncertain&&<button type="button" className="secondary" disabled={busy} onClick={()=>void inspectRegistration()}>التحقق من التسجيل السابق</button>}<div className="agent-actions">{step>0&&<button type="button" className="secondary" disabled={busy} onClick={()=>setStep(step-1)}>السابق</button>}<button disabled={busy}>{busy?'جارٍ الإرسال…':step===5?'إنشاء الحساب قيد المراجعة':'متابعة'}</button></div>
    </form></>}
 </AgentShell>;
}

export function AgentAccount({api=agentApi,notifications=false,documentsOnly=false}:{api?:AgentApi;notifications?:boolean;documentsOnly?:boolean}){
 const [data,setData]=useState<any>(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const navigate=useNavigate();
 const pos=agentPosPath(data?.issuance_branch_slug);
 const reload=useCallback(async()=>{try{setData(await api.call('/me'));}catch(e){setNotice((e as Error).message);}},[api]);
 useEffect(()=>{void reload();},[reload]);
 async function upload(kind:string,file?:File){if(!file)return;setBusy(true);try{const video=kind==='guardian_consent_video';if(video&&(!['video/mp4','video/webm'].includes(file.type)||file.size>20*1024*1024))throw Error('فيديو MP4 أو WebM حتى 20 MiB.');const blob=video?file:await prepareDocument(file);await api.call('/documents',undefined,{body:blob,kind,mime:video?file.type:'image/png'});setNotice('رُفعت الصورة إلى مخزن خاص. الرفع ليس تحقق هوية.');await reload();}catch(e){setNotice((e as Error).message);}finally{setBusy(false);}}
 const documentsSection=data?<>  <section className="agent-card"><h2>استكمال المستمسكات</h2>{[...(data.required_documents??[]),...(data.required_documents?.includes('guardian_identity_front')?['guardian_consent_video']:[])].map((kind:string)=><label className="agent-upload" key={kind}>{documentLabels[kind]}<small>{data.documents?.find((d:any)=>d.kind===kind)?.replacement_required?'مطلوب استبدال هذه النسخة':data.documents?.find((d:any)=>d.kind===kind)?.review_state||'لم يُرفع'}</small>{data.documents?.find((d:any)=>d.kind===kind)?.review_reason&&<small>السبب: {data.documents.find((d:any)=>d.kind===kind).review_reason}</small>}<input disabled={busy||!data.email_verified_at||!(['pending_admin_approval','reupload_requested'].includes(data.state)||data.state==='active'&&data.documents?.some((d:any)=>d.kind===kind&&d.replacement_required))} type="file" accept={kind==='guardian_consent_video'?'video/mp4,video/webm':'image/png,image/jpeg'} onChange={e=>void upload(kind,e.target.files?.[0])}/></label>)}<button disabled={busy} onClick={async()=>{setBusy(true);try{const r=await api.call('/manual-review/submit',{});setNotice(r.status==='manual_review_pending'?'طلبك بانتظار مراجعة المستمسكات يدوياً من الإدارة.':'حُدّثت حالة المراجعة.');await reload();}catch(e){setNotice((e as Error).message);}finally{setBusy(false);}}}>متابعة المراجعة اليدوية</button><button className="secondary" onClick={()=>void reload()}>تحديث الحالة</button></section></>:<p role="status">جارٍ تحميل المستمسكات…</p>;
 if(documentsOnly)return <section dir="rtl" aria-label="استكمال مستمسكات الوكيل"><Notice text={notice}/>{documentsSection}</section>;
 return <AgentShell title={notifications?'إشعارات الوكيل':'حساب الوكيل'} subtitle={notifications?undefined:'متابعة حالة المراجعة اليدوية والمستمسكات.'}><Notice text={notice}/>{data?<>
  {communicationsEnabled&&['active','suspended'].includes(data.state)&&<Suspense fallback={null}><AgentNotifications open={notifications} suspended={data.state==='suspended'} posSlug={data.issuance_branch_slug} onToggle={()=>navigate(notifications?agentOverviewPath:agentNotificationsPath)}/></Suspense>}
  {notifications&&!['active','suspended'].includes(data.state)&&<p role="alert">لا تملك صلاحية فتح الإشعارات.</p>}
  {!notifications&&<>
  <section className="agent-card"><span className="agent-kicker">{data.state==='rejected'?'الطلب مرفوض':data.state==='reupload_requested'?'مطلوب إعادة رفع المستمسكات':data.state==='suspended'?'الحساب موقوف':data.state==='active'?(data.financial_ready?'الربط المالي مكتمل':'نشط إدارياً — ينتظر الربط المالي'):'بانتظار استكمال المراجعة'}</span><h2>{data.full_name}</h2>{data.own_review_reason&&<p className="agent-notice">سبب القرار: {data.own_review_reason}</p>}<p>{data.state==='rejected'?'رُفض الطلب. راجع السبب وتواصل مع الإدارة عند الحاجة.':data.state==='suspended'?'الحساب موقوف والعمليات مقفلة حتى مراجعة الإدارة.':data.state==='active'?'الحساب نشط إدارياً. أي مراجعة هوية غير مكتملة تمنع المبيعات الجديدة وفق الخادم. العمليات المالية تحتاج عقداً معتمداً وربطاً صريحاً، والعمولة مرتبطة بتأكيد الدفع وفق نظامك.':'حسابك قيد المراجعة. سيتم تفعيل صلاحياتك بعد موافقة إدارة أمنية على المستمسكات'}</p><dl><div><dt>النظام المختار</dt><dd>{data.plan}</dd></div><div><dt>مراجعة الهوية اليدوية</dt><dd>{data.manual_identity_state==='approved'?'مكتملة':data.manual_identity_state==='rejected'?'مرفوضة':'بانتظار مراجعة الإدارة'}</dd></div><div><dt>تأكيد البريد</dt><dd>{data.email_verified_at?'مؤكد':'افتح رسالة التأكيد ثم أعد تحميل الحالة'}</dd></div></dl></section>
  {data.state==='active'&&import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true'&&<Link className="agent-button" to={agentFinancePath}>المحاسبة والتسويات والسحوبات</Link>}
  <section className="agent-capabilities" aria-label="صلاحيات الحساب">{['إنشاء الروابط','الأرباح والسحوبات','إدارة الروابط','العمليات الحساسة'].map(label=>(['إنشاء الروابط','إدارة الروابط'].includes(label)&&data.can_issue_gift&&pos&&import.meta.env.VITE_ORDER_ISSUANCE_V1==='true')?<Link key={label} className="agent-button" to={pos}>{label}</Link>:label==='الأرباح والسحوبات'&&data.financial_ready&&import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true'?<Link key={label} className="agent-button" to={agentFinancePath}>{label}</Link>:<button key={label} disabled title="المنع مطبق في الخادم أيضاً">🔒 {label}</button>)}</section>
  {documentsSection}
  </>}
 </>:<section className="agent-card"><p>سجّل الدخول بحساب الدعوة بعد تأكيد البريد، ثم تابع هذه الصفحة.</p><Link className="agent-button" to={signInPath}>تسجيل الدخول</Link></section>}</AgentShell>;
}

export function AccountRecovery({api=agentApi,reset=false}:{api?:AgentApi;reset?:boolean}){
 const [secret]=useState(()=>new URLSearchParams(location.hash.slice(1)).get('recovery')||'');
 const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[challenge,setChallenge]=useState('');
 useEffect(()=>{if(reset)history.replaceState(history.state,'',location.pathname);},[reset]);
 async function send(event:React.FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setNotice('');const values=Object.fromEntries(new FormData(event.currentTarget));try{
  const social=values.social==='instagram'||values.social==='tiktok'?values.social:undefined;
  const handle=social?storeSocialHandle(social,String(values.handle??'')):null;
  if(!reset&&!handle)throw Error('أدخل اسم مستخدم أو رابط حساب صحيحاً للمنصة المحددة.');
  const result=await api.call(reset?'/recovery/reset':'/recovery/request',{...values,...(reset?{token:secret}:{captcha:challenge,handle,phone:latinDigits(String(values.phone??'')).replace(/[\s()-]/g,'')})});setDone(true);setNotice(reset?'تغيرت كلمة السر. يمكنك تسجيل الدخول بكلمة السر الجديدة.':result.message);
 }catch(e){setNotice((e as Error).message);}finally{setBusy(false);}}
 return <AgentShell title={reset?'تغيير كلمة السر':'استرجاع الحساب'} subtitle={reset?'رابط خاص، قصير الصلاحية ولمرة واحدة.':'استخدم رقم الهاتف وحساب التواصل المسجلين. بعد مراجعة الطلب، يصلك رابط مؤقت عبر وسيلة التواصل المسجلة إذا اعتمدت الإدارة الاستعادة.'}><form className="agent-card" onSubmit={send}>{!done&&<>{reset?<><label>كلمة السر الجديدة<input name="password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required/></label><label>تأكيد كلمة السر<input name="confirm_password" type="password" minLength={12} autoComplete="new-password" required/></label></>:<><label>اسم الحساب<input name="account_name" maxLength={200} required/></label><label>رقم الهاتف المسجل<input name="phone" type="tel" inputMode="tel" required/></label><div className="agent-grid"><label>وسيلة التواصل المسجلة<AdminSelect name="social"><option value="instagram">Instagram</option><option value="tiktok">TikTok</option></AdminSelect></label><label>اسم المستخدم أو رابط الحساب<input name="handle" dir="ltr" maxLength={160} required/></label></div><Turnstile action="agent_recovery" onToken={setChallenge}/><p>لا تعرض الخدمة هل الحساب موجود. لا ترسل كلمة سر أو مستمسكاً في هذا النموذج.</p></>}<button disabled={busy||(reset&&!secret)}>{busy?'جارٍ الطلب…':reset?'تغيير كلمة السر':'إرسال الطلب'}</button></>}<Notice text={notice}/>{done&&<Link to={signInPath}>الانتقال لتسجيل الدخول</Link>}</form></AgentShell>;
}
