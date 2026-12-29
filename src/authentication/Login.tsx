import BrandLogo from '../brand/BrandLogo';
import {Eye,EyeOff} from 'lucide-react';
import BlockedMessage from './BlockedMessage';
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {supabase} from '../supabase';
import AdminMfa from '../agent-onboarding/AdminMfa';
import {authMessages,authRequest,destination,type AuthContext} from './api';
import {markWorkspaceSignIn} from '../agent-workspace/welcome';
import './authentication.css';
type Challenge={id:string;expires_in:number;resend_after:number};
export default function Login(){
 const navigate=useNavigate(),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[code,setCode]=useState(''),[context,setContext]=useState<AuthContext>(),[challenge,setChallenge]=useState<Challenge>(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[wait,setWait]=useState(0);
 const next=useLocation().state?.returnTo;
 const gate=useRef(false),explicit=useRef(false);
 const [showPassword,setShowPassword]=useState(false),[restoring,setRestoring]=useState(true);
 const finish=useCallback((c:AuthContext)=>{
  setContext(c);
  const path=destination(c);
  if(!path)return;
  if(explicit.current&&c.user_id&&(c.kind==='owner'||c.kind==='agent'))markWorkspaceSignIn(c.user_id);
  const returnToSales=c.surfaces?.includes('sales')&&typeof next==='string'&&/^\/workspace\/sales\/(drafts|(?:create|paid|free|studio)(?:\?draft=[a-f0-9-]{36})?)$/i.test(next);
  navigate(returnToSales?next:path,{replace:true});
 },[navigate,next]);
 const [restoreAttempt,setRestoreAttempt]=useState(0),[restoreFailed,setRestoreFailed]=useState(false);
 useEffect(()=>{const controller=new AbortController();const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]);setRestoreFailed(false);setRestoring(true);void supabase.auth.getSession().then(async({data,error:sessionError})=>{if(sessionError)throw sessionError;if(!data.session)return;const c=await authRequest('session',undefined,signal,data.session.access_token);if(!controller.signal.aborted)finish(c);}).catch(()=>{if(!controller.signal.aborted)setRestoreFailed(true);}).finally(()=>{if(!controller.signal.aborted)setRestoring(false);});return()=>controller.abort();},[finish,restoreAttempt]);
 useEffect(()=>{if(!wait)return;const t=setTimeout(()=>setWait(v=>Math.max(0,v-1)),1000);return()=>clearTimeout(t);},[wait]);
 async function send(){const r=await authRequest<Challenge>('request',{purpose:'login'});setChallenge(r);setCode('');setWait(r.resend_after);}
 async function signIn(e:FormEvent){e.preventDefault();if(gate.current)return;gate.current=true;setBusy(true);setError('');try{
  const prior=(await supabase.auth.getSession()).data.session;
  if(prior){const cleared=await supabase.auth.signOut({scope:'local'});if(cleared.error)throw Error('تعذر إنهاء الجلسة السابقة. أعد المحاولة.');}
  setContext(undefined);setChallenge(undefined);
  const r=await supabase.auth.signInWithPassword({email:email.trim(),password});setPassword('');
  if(r.error||!r.data.user)throw Error('تعذر تسجيل الدخول. تحقق من بياناتك وحالة الحساب.');
  const c=await authRequest('session');explicit.current=true;finish(c);
  if(!c.complete&&c.reason==='AUTH_EMAIL_REQUIRED')await send();
  else if(!c.complete&&c.reason!=='AUTH_MFA_REQUIRED')setError(authMessages[c.reason??'']??'الحساب غير متاح.');
 }catch(err){setError((err as Error).message);}finally{gate.current=false;setBusy(false);}}
 async function verify(e:FormEvent){e.preventDefault();if(gate.current||!challenge)return;gate.current=true;setBusy(true);setError('');try{
  await authRequest('verify',{id:challenge.id,purpose:'login',code});setCode('');finish(await authRequest('session'));
 }catch(err){setError((err as Error).message);}finally{gate.current=false;setBusy(false);}}
 async function switchAccount(){
  setError('');
  const cleared=await supabase.auth.signOut({scope:'local'});
  if(cleared.error){setError('تعذر إنهاء الجلسة السابقة. أعد المحاولة.');return;}
  explicit.current=false;setContext(undefined);setChallenge(undefined);setCode('');setWait(0);
 }
 const blocked=context?.reason==='AUTH_ACCOUNT_BLOCKED'||context?.reason==='AUTH_ACCOUNT_UNAVAILABLE'||context?.reason==='AUTH_SESSION_REVOKED';
 return <main className="auth-shell auth-login" dir="rtl">
  <div className="auth-brand-scene" aria-hidden="true"><div className="auth-brand-device"><BrandLogo kind="mark" tone="white" alt=""/></div><span>من أمنية إلى ذكرى</span></div>
  <section className="auth-panel"><div className="auth-brand"><BrandLogo width="152" height="64" alt="أمنية"/></div><h1>تسجيل الدخول</h1><p>ادخل إلى مساحة عملك في أمنية.</p>
  {new URLSearchParams(location.search).get('passwordChanged')==='1'&&<p role="status">تم تغيير كلمة المرور وإلغاء الجلسات السابقة. سجّل الدخول بكلمة المرور الجديدة.</p>}{error&&<p role="alert" className="auth-error">{error}</p>}
  {restoring?<p role="status">جارٍ التحقق من الجلسة…</p>:restoreFailed?<div role="alert"><p>تعذّر استعادة الجلسة. تحقق من الاتصال ثم أعد المحاولة.</p><button type="button" onClick={()=>setRestoreAttempt(x=>x+1)}>إعادة التحقق</button></div>:!context||context.reason==='AUTH_PASSWORD_LOGIN_REQUIRED'?<form onSubmit={signIn}><label>البريد الإلكتروني<input name="email" type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required maxLength={254} dir="ltr"/></label><div className="auth-password"><label htmlFor="login-password">كلمة المرور</label><div><input id="login-password" name="password" type={showPassword?'text':'password'} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required maxLength={128} dir="ltr"/><button type="button" className="auth-eye" aria-label={showPassword?'إخفاء كلمة المرور':'إظهار كلمة المرور'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={20}/>:<Eye size={20}/>}</button></div></div><button disabled={busy}>{busy?'جارٍ التحقق…':'متابعة تسجيل الدخول'}</button></form>:
   blocked?<><BlockedMessage/><p role="alert">{authMessages[context.reason??'']}</p><button onClick={()=>void switchAccount()}>العودة لتسجيل الدخول</button></>:
   !context.email_verified?<><h2>تأكيد بريدك الإلكتروني</h2><p>رمز من 6 أرقام، صالح لخمس دقائق. تحقق من البريد غير المرغوب فيه أيضاً.</p><form onSubmit={verify}><label>رمز التحقق<input name="email-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(e.target.value)} required/></label><button disabled={busy||!challenge}>{busy?'جارٍ التحقق…':'تأكيد الرمز'}</button></form><button className="auth-secondary" disabled={busy||wait>0} onClick={async()=>{setBusy(true);setError('');try{await send();}catch(e){setError((e as Error).message);setWait((e as {retryAfter?:number}).retryAfter??0);}finally{setBusy(false);}}}>{wait?`إعادة الإرسال بعد ${wait} ثانية`:challenge?'إعادة إرسال الرمز':'إرسال رمز التحقق'}</button></>:
   context.requires_mfa&&!context.complete?<AdminMfa onVerified={()=>{void authRequest('session').then(finish).catch(e=>setError(e.message));}}/>:
   <p>اكتمل التحقق؛ لا توجد مساحة تشغيل مخوّلة لهذا الحساب بعد.</p>}
  {context&&!blocked&&<button className="auth-secondary" disabled={busy} onClick={()=>void switchAccount()}>استخدام حساب آخر</button>}
  <footer><Link to="/account/recovery">تعذر الوصول إلى حسابك؟</Link></footer>
 </section></main>;
}
