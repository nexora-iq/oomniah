import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {supabase} from '../supabase';
import './access.css';

type Account={id:string;label:string;path:string};
type Bootstrap={csrf:string;accounts:Account[]};
const base='/__local-access';
const messages:Record<string,string>={
 LOCAL_ACCESS_BUSY:'توجد محاولة دخول قيد التنفيذ. انتظر ثم أعد المحاولة.',
 LOCAL_ACCOUNT_NOT_READY:'بيانات الحساب المحلي أو عامل التحقق غير جاهزين. لم تتغير صلاحيات الحساب.',
 LOCAL_ACCESS_DENIED:'رُفض طلب الدخول المحلي. حدّث الصفحة ثم أعد المحاولة.',
};
async function request(path:string,init?:RequestInit){
 const response=await fetch(base+path,{...init,credentials:'same-origin',cache:'no-store',redirect:'error'});
 const data=await response.json();
 if(!response.ok)throw Error(messages[data.error]??'تعذّر تسجيل الدخول محلياً. تحقق من الخدمات ثم أعد المحاولة.');
 return data;
}
function DeveloperAccess(){
 const [bootstrap,setBootstrap]=useState<Bootstrap>(),[busy,setBusy]=useState(''),[error,setError]=useState(''),[current,setCurrent]=useState('');
 useEffect(()=>{
  let live=true;
  void request('/bootstrap').then(value=>{if(live)setBootstrap(value);}).catch(e=>{if(live)setError(e.message);});
  void supabase.auth.getUser().then(({data})=>{if(live)setCurrent(data.user?.email??'');});
  return()=>{live=false;};
 },[]);
 async function login(account:Account){
  if(busy)return;setBusy(account.id);setError('');
  const change=async()=>{
   const {error:signOutError}=await supabase.auth.signOut({scope:'local'});
   if(signOutError)throw Error('تعذّر إنهاء الجلسة السابقة. لم يبدأ تسجيل دخول حساب آخر.');
   setCurrent('');
   // Fetch a new single-use ticket for every attempt. Credentials stay on Node.
   const ticket=await request('/bootstrap');
   const result=await request('/sign-in',{method:'POST',headers:{'Content-Type':'application/json','x-oomniah-local-csrf':ticket.csrf},body:JSON.stringify({account:account.id})});
   try{
    const session=await supabase.auth.setSession(result.session);
    const user=await supabase.auth.getUser();
    const aal=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const verified=await supabase.rpc('oomniah_auth_session_v1');const completed=!verified.error&&(verified.data?.complete===true||account.id==='suspended'&&verified.data?.reason==='AUTH_ACCOUNT_BLOCKED');
    if(!completed||session.error||user.error||user.data.user?.id!==result.userId||(verified.data?.requires_mfa&&aal.data?.currentLevel!=='aal2')||result.destination!==account.path)
     throw Error('تعذّر التحقق من جلسة الحساب المحلي.');
    if(account.id==='owner'||account.id.startsWith('agent-')){
     const {markWorkspaceSignIn}=await import('../agent-workspace/welcome');markWorkspaceSignIn(result.userId);
    }
    // Full navigation discards the previous account's mounted views and caches.
    location.assign(account.path);
   }catch(e){await supabase.auth.signOut({scope:'local'});throw e;}
  };
  try{
   if(navigator.locks)await navigator.locks.request('oomniah-developer-account-switch',{ifAvailable:true},async lock=>{
    if(!lock)throw Error('يجري تبديل الحساب في نافذة أخرى. حاول بعد انتهائها.');await change();
   });else await change();
  }catch(e){setError(e instanceof Error?e.message:'تعذّر تسجيل الدخول المحلي.');setBusy('');}
 }
 async function manual(){
  if(busy)return;setBusy('manual');setError('');
  const result=await supabase.auth.signOut({scope:'local'});
  if(result.error){setError('تعذّر إنهاء الجلسة السابقة.');setBusy('');return;}
  location.assign('/auth/sign-in');
 }
 return <main className="dev-access" dir="rtl">
  <header><img src="/brand/v1/wordmark-red.png" alt="أمنية" width="110" height="70"/>
   <span className="dev-access__badge">معاينة محلية فقط</span>
   <h1 dir="ltr">OOMNIA — Developer Access</h1>
   <p>اختر حساباً لتجربة واجهته وصلاحياته الفعلية.</p>
   {current&&<p className="dev-access__current">الجلسة الحالية: <bdi>{current}</bdi></p>}
  </header>
  {error&&<div role="alert">{error} <button disabled={!!busy} onClick={()=>location.reload()}>إعادة المحاولة</button></div>}
  {!bootstrap&&!error&&<p role="status">نتحقق من جاهزية الدخول المحلي…</p>}
  <section className="dev-access__accounts" aria-label="الحسابات التجريبية">
   {bootstrap?.accounts.map(account=><button key={account.id} data-account={account.id} disabled={!!busy} onClick={()=>void login(account)}>
    <span aria-hidden="true">{account.id==='owner'?'♔':account.id==='suspended'?'⊘':'◈'}</span>
    <strong>{account.label}</strong><small>{busy===account.id?'جارٍ تسجيل الدخول والتحقق الثنائي…':account.id==='suspended'?'يبقى الحساب موقوفاً؛ اختبر المنع الفعلي':'جلسة Auth حقيقية · تحقق ثنائي آلي'}</small>
   </button>)}
  </section>
  <nav aria-label="روابط المعاينة"><a href="/">الموقع الرسمي</a><button disabled={!!busy} onClick={()=>void manual()}>تسجيل الدخول التقليدي</button>
   <a href="/control/platform/overview">لوحة الإدارة</a><a href="/workspace/agent/overview">حساب الوكيل</a>
   <a href="/workspace/agent/branches/local-agent-a/pos">POS الوكيل A</a><a href="/workspace/agent/branches/local-agent-b/pos">POS الوكيل B</a>
   <a href="/control/platform/finance/manual">المالية</a><a href="/control/platform/orders">الطلبات</a></nav>
  <footer>الروابط السريعة تستخدم الحساب الحالي وتخضع لصلاحيات الخادم. لتغيير الحساب استخدم أزرار الدخول أعلاه.<br/>لا تُعدّل هذه الأداة الأدوار أو حالة الحسابات أو بيانات الهدايا.</footer>
 </main>;
}

// This entry is injected by a serve-only plugin, never imported by App/main.
if(import.meta.env.DEV&&location.origin==='http://127.0.0.1:5173'){
 if(location.pathname==='/__developer'){
  document.title='OOMNIA — Developer Access';
  const robots=document.createElement('meta');robots.name='robots';robots.content='noindex,nofollow';document.head.append(robots);
  createRoot(document.getElementById('root')!).render(<DeveloperAccess/>);
 }
}
