import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {Check,Eye,EyeOff,FileUp,Mail,ShieldCheck} from 'lucide-react';
import {Link} from 'react-router-dom';
import {validAccountPassword} from '../authentication/passwordPolicy';
import {signInPath} from '../routing/paths';
import {latinDigits} from '../shared/contactValidation';
import {AgentApiError,documentLabels,prepareDocument,type AgentApi} from './api';
import GuardianConsent from './GuardianConsent';
import Turnstile from './Turnstile';
import './enrollment.css';

type Edition={version:string;text:string;terms_version:string;privacy_version:string};
type Challenge={hint:string;minor:boolean;resend_at?:string};
type Invite={registered:boolean;fixed_plan:'A'|'B'|null;percent_a:number;percent_b:number;agreement:Edition|null;challenge?:Challenge;draft?:Fields;saved?:string[]};
type Status={
 state:'review'|'agreement'|'documents'|'legal'|'guardian'|'correction'|'password'|'complete'|'existing_account'|'locked';
 name:string;reason?:string;fields?:string[];basic?:Record<string,string>;saved?:string[];required?:string[];agreement?:Edition;
};
type Fields=Record<string,string|boolean>;
const basicLabels:Record<string,string>={full_name:'الاسم الثلاثي',phone:'رقم الهاتف'};
const browserSecret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
const stored=(key:string)=>{try{return sessionStorage.getItem(key)||'';}catch{return '';}};
function remember(key:string,value:string){try{if(value)sessionStorage.setItem(key,value);else sessionStorage.removeItem(key);}catch{/* session remains in memory */}}

export function EnrollmentShell({children,narrow=false}:{children:ReactNode;narrow?:boolean}){
 return <main dir="rtl" className="enrollment">
  <aside className="enrollment-brand"><div><img src="/brand/v1/wordmark-white.svg" alt="أمنية"/><p>من أمنية إلى ذكرى</p></div></aside>
  <div className={'enrollment-content'+(narrow?' enrollment-narrow':'')}>{children}</div>
 </main>;
}

export function EnrollmentCode({code,onChange}:{code:string;onChange:(value:string)=>void}){
 return <label className="enrollment-code-label">رمز التحقق
  <span className="enrollment-code" dir="ltr">
   <input type="text" inputMode="numeric" autoComplete="one-time-code" value={code} required
    onChange={e=>onChange(latinDigits(e.target.value).replace(/\D/g,'').slice(0,6))}/>
   {Array.from({length:6},(_,i)=><span key={i} aria-hidden="true" className={i===code.length?'current':undefined}>{code[i]||''}</span>)}
  </span>
 </label>;
}
function Agreement({edition,checked,onChange}:{edition:Edition;checked:boolean;onChange:(value:boolean)=>void}){
 return <>
  <details><summary>اتفاقية الوكالة <bdi>{edition.version}</bdi></summary><p className="enrollment-agreement">{edition.text}</p></details>
  <p className="enrollment-policy"><Link to={'/agents/terms?version='+encodeURIComponent(edition.terms_version)} target="_blank" rel="noopener">الشروط والأحكام</Link>
   <Link to={'/agents/privacy?version='+encodeURIComponent(edition.privacy_version)} target="_blank" rel="noopener">سياسة الخصوصية</Link></p>
  <label className="enrollment-check"><input type="checkbox" required checked={checked} onChange={e=>onChange(e.target.checked)}/>
   اطّلعت على اتفاقية الوكالة والشروط وسياسة الخصوصية وأوافق عليها.</label>
 </>;
}
function Upload({kind,file,saved,required,onFile}:{kind:string;file?:File;saved?:boolean;required?:boolean;onFile:(file:File|undefined)=>void}){
 return <label className="enrollment-upload"><FileUp size={22} aria-hidden="true"/><strong>{documentLabels[kind]}</strong>
  <small>{file?.name||(saved?'حُفظ المستمسك':'صورة JPEG أو PNG حتى 5 MiB')}</small>
  <input aria-label={documentLabels[kind]} type="file" accept="image/jpeg,image/png" required={required&&!saved}
   onChange={e=>onFile(e.target.files?.[0])}/>
 </label>;
}

export default function AgentEnrollment({token,api}:{token:string;api:AgentApi}){
 const [access,setAccess]=useState<{key:string;browser:string}>(),[invite,setInvite]=useState<Invite>();
 const [opened,setOpened]=useState(0),[session,setSession]=useState(''),[status,setStatus]=useState<Status>();
 const [form,setForm]=useState<Fields>({plan:'B',guardian_relationship:'الأب'}),[files,setFiles]=useState<Record<string,File|undefined>>({});
 const [stagedKinds,setStagedKinds]=useState<string[]>([]);
 const [age,setAge]=useState<{age:number;eligible:boolean}>(),[ageLoading,setAgeLoading]=useState(false);
 const [challenge,setChallenge]=useState<Challenge>(),[code,setCode]=useState(''),[consent,setConsent]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[guardian,setGuardian]=useState(false);
 const [captcha,setCaptcha]=useState(''),[captchaKey,setCaptchaKey]=useState(0),[now,setNow]=useState(Date.now);
 const [corrected,setCorrected]=useState<Record<string,string>>({});
 const running=useRef(false),prepared=useRef(false);
 const [show,setShow]=useState({password:false,confirm_password:false});

 useEffect(()=>{
  let active=true;
  void (async()=>{
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
   if(!active)return;
   const key='oomniah:enrollment:'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
   const browser=stored(key+':browser')||browserSecret();
   remember(key+':browser',browser);
   const info=await api.call<Invite>('/enrollment/open',{token,browser});
   if(!active)return;
   setAccess({key,browser});setInvite(info);setChallenge(info.challenge);
   if(info.draft){setForm(current=>({...current,...info.draft}));setConsent(info.draft.consent===true);}
   setStagedKinds(info.saved||[]);
   if(info.fixed_plan)setForm(value=>({...value,plan:info.fixed_plan!}));
   const proof=stored(key+':session');
   if(!proof)return;
   try{
    const state=await api.call<Status>('/enrollment/status',{session:proof});
    if(active){setSession(proof);setStatus(state);}
   }catch(failure){
    if(!active)return;
    if(failure instanceof AgentApiError&&failure.code==='ENROLLMENT_SESSION_REQUIRED')remember(key+':session','');
    else throw failure;
   }
  })().catch(failure=>{if(active)setError(failure.message);});
  return()=>{active=false;};
 },[api,opened,token]);
 const dob=String(form.dob||'');
 useEffect(()=>{
  setAge(undefined);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(dob)){setAgeLoading(false);return;}
  let active=true;
  setAgeLoading(true);
  const request=setTimeout(()=>{
   void api.call<{age:number;eligible:boolean}>('/enrollment/age',{token,dob}).then(value=>{
    if(active)setAge(value);
   }).catch(failure=>{if(active)setError(failure.message);}).finally(()=>{if(active)setAgeLoading(false);});
  },300);
  return()=>{active=false;clearTimeout(request);};
 },[api,dob,token]);
 useEffect(()=>{
  if(!challenge)return;
  setNow(Date.now());
  const timer=setInterval(()=>setNow(Date.now()),1000);
  return()=>clearInterval(timer);
 },[challenge]);
 useEffect(()=>{setCorrected(status?.basic||{});},[status]);

 async function run(action:()=>Promise<void>){
  if(running.current)return;
  running.current=true;setBusy(true);setError('');
  try{await action();}
  catch(failure){
   if(failure instanceof AgentApiError&&failure.code==='ENROLLMENT_SESSION_REQUIRED'&&session&&access){
    remember(access.key+':session','');setSession('');setStatus(undefined);setChallenge(undefined);
   }
   setError((failure as Error).message);
  }finally{running.current=false;setBusy(false);}
 }
 const update=(name:string,value:string)=>{prepared.current=false;setForm(current=>({...current,[name]:value}));};
 const checkedAge=age?.eligible===true;
 const minor=checkedAge&&age.age<18;
 const plan=minor?'B':invite?.fixed_plan||form.plan;
 const initialKinds=['agent_identity_front','agent_identity_back',...(plan==='A'?['agent_additional_proof']:[]),
  ...(minor?['guardian_identity_front','guardian_identity_back']:[])];
 const browserInput={token,browser:access?.browser};
 const remaining=Math.max(0,Math.ceil((Date.parse(challenge?.resend_at||'')-now)/1000))||0;
 const title=guardian?'موافقة ولي الأمر':status?.state==='correction'?'طلبك يحتاج إلى تصحيح':status?.state==='password'||status?.state==='complete'?'أهلاً بك في أمنية!':
  status?.state==='review'?'طلبك قيد المراجعة':challenge&&!status?'تأكيد البريد الإلكتروني':'انضم إلى أمنية';

 async function upload(kind:string,file:File,staged:boolean){
  const body=await prepareDocument(file);
  await api.call('/enrollment/'+(staged?'staged':'documents'),undefined,{body,kind,capability:staged?token+'.'+access!.browser:session,mime:body.type});
 }
 function start(event:FormEvent){
  event.preventDefault();
  if(!invite||!access)return;
  const entered=String(form.email||'').trim();
  void run(async()=>{
   if(!prepared.current){
    const edition=invite.agreement;
    if(!invite.registered&&(!edition||!checkedAge))return;
    const fields={...form,plan,consent,guardian_declared:minor,
     guardian_name:form.guardian_relationship==='الأب'?form.father_name:form.guardian_name,
     policy_version:edition?.version,terms_version:edition?.terms_version,privacy_version:edition?.privacy_version};
    let staged:{saved:string[]};
    try{staged=await api.call('/enrollment/prepare',{...browserInput,email:entered,captcha,form:invite.registered?undefined:fields});}
    finally{setCaptcha('');setCaptchaKey(key=>key+1);}
    if(!invite.registered)for(const kind of initialKinds){
     if(files[kind]){
      await upload(kind,files[kind]!,true);
      setStagedKinds(current=>current.includes(kind)?current:[...current,kind]);
     }
     else if(!staged.saved.includes(kind))throw Error('أرفق جميع المستمسكات المطلوبة.');
    }
    prepared.current=true;
   }
   const sent=await api.call<{resend_at?:string}>('/enrollment/challenge',browserInput);
   setChallenge({hint:entered.replace(/^(.{1,2})[^@]*@/,'$1…@'),minor,resend_at:sent.resend_at??new Date(Date.now()+60000).toISOString()});
  });
 }
 function verify(event:FormEvent){
  event.preventDefault();if(!access)return;
  void run(async()=>{
   const result=await api.call<Status&{session:string}>('/enrollment/verify',{...browserInput,code});
   remember(access.key+':session',result.session);
   setStatus(result);setSession(result.session);setCode('');setFiles({});setForm({plan:'B'});
  });
 }
 function respond(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  if(!status)return;
  void run(async()=>{
   if(status.state==='agreement'){
    setStatus(await api.call('/enrollment/agreement',{session,version:status.agreement?.version,accepted:consent}));return;
   }
   if(status.state==='password'){
    const password=String(data.get('password')||''),confirm_password=data.get('confirm_password');
    if(!validAccountPassword(password)||!/\p{L}/u.test(password)||!/\p{N}/u.test(password)||!/[^\p{L}\p{N}\s]/u.test(password)||password!==confirm_password)
     throw Error('استخدم 12 حرفاً على الأقل مع حرف ورقم ورمز، ثم أكّد كلمة المرور.');
    setStatus(await api.call('/enrollment/password',{session,password,confirm_password}));return;
   }
   const documents=(status.state==='correction'?status.fields:status.required)?.filter(key=>key in documentLabels)||[];
   for(const kind of documents)if(files[kind])await upload(kind,files[kind]!,false);
   setStatus(await api.call('/enrollment/submit',{session,fields:corrected}));setFiles({});
  });
 }
 const field=(key:string,label:string,type='text')=><label>{label}
  <input value={String(form[key]||'')} type={type} maxLength={key==='email'?254:200} required
   autoComplete={key==='email'?'email':key==='phone'?'tel':key==='full_name'?'name':undefined}
   dir={['tel','email','date'].includes(type)?'ltr':undefined} onChange={e=>update(key,e.target.value)}/>
 </label>;
 const fileField=(kind:string,saved=false)=><Upload key={kind} kind={kind} saved={saved} required file={files[kind]}
  onFile={file=>setFiles(current=>({...current,[kind]:file}))}/>;
 const refresh=()=>void run(async()=>{setStatus(await api.call('/enrollment/status',{session}));});

 return <EnrollmentShell narrow={!!(status||challenge)&&status?.state!=='correction'&&!guardian}>
  <div className={'enrollment-panel'+(guardian?' enrollment-guardian':'')}>
   <header className="enrollment-heading">
    {challenge&&!status&&!guardian&&<span className="enrollment-icon"><Mail aria-hidden="true"/></span>}
    {(status?.state==='password'||status?.state==='complete')&&!guardian&&<span className="enrollment-icon enrollment-success"><Check aria-hidden="true"/></span>}
    <h1>{title}</h1>
    {invite&&!invite.registered&&!guardian&&!challenge&&!status&&invite.percent_a===invite.percent_b&&
     <p className="enrollment-rate">نسبتك <bdi>{invite.percent_a}٪</bdi></p>}
   </header>
   {error&&<p className="enrollment-alert" role="alert">{error}</p>}
   {guardian?<><GuardianConsent token={token} sameLink api={api}/><button type="button" className="enrollment-quiet" onClick={()=>setGuardian(false)}>العودة لمسار الوكيل</button></>:
    !invite?error?<button type="button" className="enrollment-primary" onClick={()=>{setError('');setOpened(value=>value+1);}}>إعادة المحاولة</button>:<p role="status">جارٍ التحقق من الدعوة…</p>:
    status?<div className="enrollment-progress">
     {status.state==='review'&&<><p>وصل طلبك إلى إدارة أمنية. تابع حالته من هذا الرابط.</p><button className="enrollment-quiet" disabled={busy} onClick={refresh}>تحديث حالة الطلب</button></>}
     {status.state==='legal'&&<p>المعلومات والمستمسكات محفوظة. ينتظر استكمال هذا الطلب اعتماد آلية الأهلية وموافقة ولي الأمر.</p>}
     {status.state==='guardian'&&<><p>حُفظت معلوماتك. يكمل ولي الأمر موافقته من الرابط نفسه بعد تحقق إدارة أمنية من قناته المستقلة.</p><button className="enrollment-quiet" onClick={()=>setGuardian(true)}>المتابعة بصفة ولي الأمر</button><button className="enrollment-quiet" disabled={busy} onClick={refresh}>تحديث حالة الطلب</button></>}
     {status.state==='locked'&&<p>الطلب غير متاح للاستكمال. تواصل مع إدارة أمنية لمعرفة حالته.</p>}
     {['complete','existing_account'].includes(status.state)&&<><p>{status.state==='complete'?'حسابك جاهز. سجّل الدخول للمتابعة وإعداد التحقق الثنائي.':'يوجد حساب مرتبط بهذا الطلب.'}</p><Link className="enrollment-primary" to={signInPath}>تسجيل الدخول</Link></>}
     {['agreement','documents','correction','password'].includes(status.state)&&<form onSubmit={respond}>
      <fieldset disabled={busy}>
       {status.state==='agreement'&&status.agreement&&<Agreement edition={status.agreement} checked={consent} onChange={setConsent}/>}
       {status.state==='documents'&&<><p>أرفق المستمسكات المتبقية لإكمال طلبك.</p><div className="enrollment-grid">{status.required?.map(kind=>fileField(kind,status.saved?.includes(kind)))}</div></>}
       {status.state==='correction'&&<>
        <p>مرحباً {status.name}. راجع ملاحظة إدارة أمنية وأكمل العناصر المحددة.</p><p className="enrollment-reason">{status.reason}</p>
        <div className="enrollment-grid">{status.fields?.map(key=>key in documentLabels?fileField(key,status.saved?.includes(key)):
         <label key={key}>{basicLabels[key]}<input type={key==='phone'?'tel':'text'} value={corrected[key]||''} required maxLength={200}
          onChange={e=>setCorrected(current=>({...current,[key]:e.target.value}))}/></label>)}</div>
       </>}
       {status.state==='password'&&<>
        <p>تم اعتماد طلبك. اضبط كلمة مرور حساب الوكيل.</p>
        {(['password','confirm_password'] as const).map(key=><label key={key}>{key==='password'?'كلمة المرور':'تأكيد كلمة المرور'}
         <span className="enrollment-password"><input name={key} type={show[key]?'text':'password'} required dir="ltr" autoComplete="new-password" minLength={12} maxLength={72}/>
          <button type="button" aria-label={show[key]?'إخفاء كلمة المرور':'إظهار كلمة المرور'} onClick={()=>setShow(current=>({...current,[key]:!current[key]}))}>
           {show[key]?<EyeOff size={20}/>:<Eye size={20}/>}</button></span></label>)}
        <small>12 حرفاً على الأقل، تتضمن حرفاً ورقماً ورمزاً.</small>
       </>}
       <button className="enrollment-primary">{busy?'جارٍ الحفظ…':status.state==='password'?'إنشاء الحساب':status.state==='correction'?'إعادة إرسال الطلب':status.state==='agreement'?'قبول الاتفاقية':'إرسال الطلب'}</button>
      </fieldset>
     </form>}
    </div>:challenge?<form onSubmit={verify} className="enrollment-verification">
     <p>أدخل الرمز المرسل إلى <bdi>{challenge.hint}</bdi>. إذا تأخر وصوله، تحقّق من البريد غير المرغوب فيه أو أعد الإرسال بعد انتهاء المهلة.</p>
     <fieldset disabled={busy}><EnrollmentCode code={code} onChange={setCode}/>
      <button className="enrollment-primary" disabled={code.length!==6}>{busy?'جارٍ التحقق…':challenge.minor?'تأكيد البريد والمتابعة':'تأكيد البريد وإرسال الطلب'}</button>
     </fieldset>
     <button type="button" className="enrollment-quiet" disabled={busy||remaining>0} onClick={()=>void run(async()=>{
      const sent=await api.call<{resend_at?:string}>('/enrollment/challenge',browserInput);setCode('');setChallenge({...challenge,resend_at:sent.resend_at??new Date(Date.now()+60000).toISOString()});
     })}>{remaining?'إعادة إرسال الرمز خلال '+remaining+' ث':'إعادة إرسال الرمز'}</button>
     <button type="button" className="enrollment-quiet" disabled={busy} onClick={()=>{setChallenge(undefined);setCode('');setError('');prepared.current=false;}}>تعديل البريد</button>
    </form>:<form onSubmit={start}>
     <fieldset disabled={busy}>
      {invite.registered?<><p>أكّد بريدك لمتابعة الطلب والمستمسكات المحفوظة.</p>{field('email','البريد الإلكتروني','email')}</>:<>
       <section><h2>بيانات الوكيل</h2>{field('dob','تاريخ الميلاد','date')}
        {ageLoading&&<small role="status">جارٍ التحقق من الأهلية…</small>}
        {age&&<p className={checkedAge?'enrollment-muted':'enrollment-alert'}>{checkedAge?'العمر '+age.age+' سنة':age.age<15?'التسجيل غير متاح لمن هم دون 15 سنة.':'تسجيل من لم يكمل 18 سنة بانتظار اعتماد الأهلية.'}</p>}
        {checkedAge&&<div className="enrollment-grid">{field('full_name','الاسم الثلاثي')}{field('phone','رقم الهاتف','tel')}{field('email','البريد الإلكتروني','email')}</div>}
       </section>
       {checkedAge&&<>
        {minor&&<section><h2>بيانات ولي الأمر</h2><div className="enrollment-grid">
         {field('father_name','اسم الأب الثلاثي')}
         <label>صفة ولي الأمر<select value={String(form.guardian_relationship||'الأب')} onChange={e=>update('guardian_relationship',e.target.value)}>
          <option>الأب</option><option>الأم</option><option>وصي قانوني</option></select></label>
         {form.guardian_relationship!=='الأب'&&field('guardian_name','اسم ولي الأمر الثلاثي')}
         {field('guardian_phone','رقم هاتف ولي الأمر','tel')}{field('guardian_email','بريد ولي الأمر المستقل','email')}
        </div></section>}
        <section><h2>نظام العمل</h2>
         <div className="enrollment-plans">{(['A','B'] as const).filter(key=>minor||!invite.fixed_plan||key===invite.fixed_plan).map(key=>
          <label className="enrollment-plan" key={key}><input type="radio" name="plan" value={key} checked={plan===key} disabled={minor&&key==='A'} onChange={()=>update('plan',key)}/>
           <strong>{key==='A'?'A · الوكيل يستلم الأموال':'B · أمنية تستلم الأموال'}</strong><small>{key==='A'?
            (minor?'غير متاح للقاصر':'تسدد حصة أمنية وفق العقد.'):'تُحتسب حصتك للسحب وفق العقد.'}</small></label>)}
         </div>
         <div className="enrollment-share"><span>نسبة الوكيل <bdi>{plan==='A'?invite.percent_a:invite.percent_b}٪</bdi></span><span>نسبة أمنية <bdi>{100-(plan==='A'?invite.percent_a:invite.percent_b)}٪</bdi></span></div>
        </section>
        <section><h2>المستمسكات</h2><div className="enrollment-grid">{initialKinds.map(kind=>fileField(kind,stagedKinds.includes(kind)))}</div></section>
        <section><h2>الاتفاقية والموافقات</h2>{invite.agreement?<Agreement edition={invite.agreement} checked={consent} onChange={setConsent}/>:<p role="alert">الاتفاقية المعتمدة غير متاحة حالياً.</p>}</section>
       </>}
      </>}
      {(invite.registered||checkedAge)&&<>
       <Turnstile key={captchaKey} action="agent_registration" onToken={setCaptcha} compact/>
       <button className="enrollment-primary" disabled={!prepared.current&&!captcha||!invite.registered&&(!consent||!invite.agreement)}>{busy?'جارٍ الحفظ وإرسال الرمز…':'تحقق من البريد'}</button>
      </>}
     </fieldset>
    </form>}
   {!guardian&&invite?.registered&&!status&&<button type="button" className="enrollment-quiet" onClick={()=>{setError('');setGuardian(true);}}><ShieldCheck size={17}/> المتابعة بصفة ولي الأمر</button>}
  </div>
 </EnrollmentShell>;
}
