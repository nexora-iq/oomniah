import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Link,Navigate} from 'react-router-dom';
import {supabase} from '../supabase';
import {authRequest,destination,type AuthContext} from './api';
import {KeyRound,Monitor,ShieldCheck} from 'lucide-react';
import {Button,Card,Empty,ErrorState,Loading,Modal,Status} from '../admin-experience/ui';
import PageLoading from '../brand/PageLoading';
import './authentication.css';
type Device={id:string;current:boolean;created_at:string;last_activity:string;user_agent:string};
type SecurityData={sessions:Device[];events:{id:string;event:string;occurred_at:string;result:string;reason_code?:string}[]};
const titles:Record<string,string>={'auth.code_issued':'إصدار رمز بريد','auth.code_verified':'نجاح التحقق من البريد','auth.code_rejected':'رفض رمز تحقق','auth.delivery_failed':'تعذر إرسال البريد','auth.password_changed':'تغيير كلمة المرور','auth.sessions_revoked':'إلغاء جلسات','auth.mfa_enrolled':'إعداد Authenticator','auth.mfa_recovery_approved':'اعتماد استعادة المصادقة','auth.login_completed':'اكتمال تسجيل الدخول'};
const time=(value:string)=>new Intl.DateTimeFormat('ar-IQ',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Baghdad'}).format(new Date(value));
export function PasswordForm({onSuccess,onBusy}:{onSuccess?:()=>void;onBusy?:(busy:boolean)=>void}){
 const [current,setCurrent]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[code,setCode]=useState(''),[id,setId]=useState(''),[approved,setApproved]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[wait,setWait]=useState(0);const lock=useRef(false);
 useEffect(()=>{if(!wait)return;const t=setTimeout(()=>setWait(v=>v-1),1000);return()=>clearTimeout(t);},[wait]);
 async function send(){const c=await authRequest<{id:string;resend_after:number}>('request',{purpose:'password_change'});setId(c.id);setCode('');setApproved(false);setWait(c.resend_after);setMessage('أُرسل رمز تغيير كلمة المرور إلى بريد الحساب.');}
 async function submit(e:FormEvent){e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);onBusy?.(true);setMessage('');try{
  if(password!==confirm)throw Error('كلمتا المرور الجديدتان غير متطابقتين.');
  if(!id){await send();return;}
  if(!approved){await authRequest('verify',{id,purpose:'password_change',code});setApproved(true);}
  await authRequest('password',{id,current_password:current,password});setCurrent('');setPassword('');setConfirm('');setCode('');setId('');setMessage('تم تغيير كلمة المرور وإلغاء الجلسات. سجّل الدخول من جديد.');onSuccess?.();await supabase.auth.signOut({scope:'local'});location.assign('/auth/sign-in?passwordChanged=1');
 }catch(err){setMessage((err as Error).message);}finally{lock.current=false;setBusy(false);onBusy?.(false);}}
 return <form onSubmit={submit} className="auth-form"><label>كلمة المرور الحالية<input name="current-password" type="password" autoComplete="current-password" required value={current} onChange={e=>setCurrent(e.target.value)} maxLength={128}/></label><label>كلمة المرور الجديدة<input name="new-password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={password} onChange={e=>setPassword(e.target.value)}/></label><label>تأكيد كلمة المرور الجديدة<input name="confirm-password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>{id&&<label>رمز البريد لتغيير كلمة المرور<input name="password-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value)}/></label>}<button disabled={busy}>{busy?'جارٍ التحقق…':id?'تأكيد تغيير كلمة المرور':'إرسال رمز التحقق للتغيير'}</button>{id&&<button type="button" className="auth-secondary" disabled={busy||wait>0} onClick={async()=>{setBusy(true);try{await send();}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}}>{wait?`إعادة الإرسال بعد ${wait} ثانية`:'إعادة إرسال الرمز'}</button>}{message&&<p role="status">{message}</p>}</form>;
}
export function AccountSecurity({context}:{context:AuthContext}){
 const [data,setData]=useState<SecurityData>(),[error,setError]=useState(''),[busy,setBusy]=useState(false),[signedOut,setSignedOut]=useState(false);
 const [passwordOpen,setPasswordOpen]=useState(false),[passwordBusy,setPasswordBusy]=useState(false);
 const [decision,setDecision]=useState<{id:string|null;others:boolean}>();
 const lock=useRef(false);
 async function load(){
  const result=await supabase.rpc('oomniah_auth_devices_v1');
  if(result.error){setError('تعذّر قراءة الجلسات.');return;}
  setData(result.data);setError('');
 }
 useEffect(()=>{void load();},[]);
 async function revoke(){
  if(!decision||lock.current)return;
  lock.current=true;setBusy(true);setError('');
  try{
   const r=await supabase.rpc('oomniah_auth_revoke_v1',{p_session:decision.id,p_others:decision.others});
   if(r.error)throw Error('تعذّر إلغاء الجلسة.');
   setDecision(undefined);
   if(r.data.current_revoked){await supabase.auth.signOut({scope:'local'});setSignedOut(true);}
   else await load();
  }catch(e){setError((e as Error).message);}
  finally{lock.current=false;setBusy(false);}
 }
 if(signedOut)return <Navigate to="/auth/sign-in" replace/>;
 return <div className="om-account-security">
  <div className="om-security-top">
   <Card><h2><ShieldCheck size={19}/> المصادقة</h2><p>تحقق البريد مكتمل لهذه الجلسة.</p><Status tone="green">{context.requires_mfa?'المصادقة الثنائية مكتملة':'حماية البريد مفعّلة'}</Status>
    <p><Link to="/account/recovery">استعادة الوصول إلى الحساب</Link></p></Card>
   <Card><h2><KeyRound size={19}/> كلمة المرور</h2><p>يُطلب رمز تحقق من بريد الحساب عند التغيير.</p><Button onClick={()=>setPasswordOpen(true)}>تغيير كلمة المرور</Button></Card>
  </div>
  <Card><div className="ap-section-heading"><h2><Monitor size={19}/> الجلسات والأجهزة</h2><Button kind="quiet" disabled={busy||!data?.sessions.some(s=>!s.current)} onClick={()=>setDecision({id:null,others:true})}>تسجيل الخروج من الأجهزة الأخرى</Button></div>
   {error&&!decision&&<ErrorState message={error} retry={()=>void load()}/>}
   {!data&&!error&&<Loading/>}
   {data&&(!data.sessions.length?<Empty>لا توجد جلسات مسجّلة.</Empty>:<ul className="om-security-devices">{data.sessions.map(session=><li key={session.id}>
    <div><strong>{session.current?'الجلسة الحالية':'جلسة أخرى'}</strong>{session.user_agent&&<small>{session.user_agent}</small>}
     <small>الدخول {time(session.created_at)} · آخر نشاط {time(session.last_activity)}</small></div>
    <Button kind="quiet" disabled={busy} onClick={()=>setDecision({id:session.id,others:false})}>إلغاء الجلسة</Button>
   </li>)}</ul>)}
  </Card>
  {!!data?.events.length&&<Card><details><summary>النشاط الأمني</summary><ul className="om-security-devices">{data.events.map(event=><li key={event.id}><strong>{titles[event.event]??'حدث أمني مسجل'}</strong><time dateTime={event.occurred_at}>{time(event.occurred_at)}</time><Status tone={event.result==='success'?'green':'amber'}>{event.result==='success'?'نجاح':event.result==='denied'?'مرفوض':'تعذّر الإكمال'}</Status></li>)}</ul></details></Card>}
  {passwordOpen&&<Modal title="تغيير كلمة المرور" fitContent closeDisabled={passwordBusy} onClose={()=>setPasswordOpen(false)}><PasswordForm onBusy={setPasswordBusy}/></Modal>}
  {decision&&<Modal title="إلغاء الجلسة" fitContent closeDisabled={busy} onClose={()=>{setDecision(undefined);setError('');}}>
   <p>{decision.others?'هل تريد تسجيل الخروج من جميع الأجهزة الأخرى؟':'هل تريد تسجيل الخروج من هذه الجلسة؟'}</p>
   {error&&<p role="alert">{error}</p>}
   <div className="ap-actions"><Button kind="danger" busy={busy} onClick={()=>void revoke()}>إلغاء الجلسة</Button><Button kind="quiet" disabled={busy} onClick={()=>setDecision(undefined)}>رجوع</Button></div>
  </Modal>}
 </div>;
}

export default function SecurityCenter(){
 const [context,setContext]=useState<AuthContext>(),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setError('');void authRequest<AuthContext>('session').then(result=>{if(active)setContext(result);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[attempt]);
 if(error)return <main className="auth-security" dir="rtl"><ErrorState message={error} retry={()=>setAttempt(n=>n+1)}/><Link to="/auth/sign-in">تسجيل الدخول</Link></main>;
 if(!context)return <PageLoading/>;
 if(!context.complete)return <Navigate to="/auth/sign-in" replace/>;
 if(context.kind==='owner')return <Navigate to="/control/platform/settings?tab=security" replace/>;
 return <main className="auth-security admin-premium" dir="rtl"><header><Link to={destination(context)??'/'}>العودة إلى مساحتي</Link><h1>أمان الحساب</h1></header><AccountSecurity context={context}/></main>;
}
