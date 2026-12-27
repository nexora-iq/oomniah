import {Bell, ChevronLeft, ShieldCheck, Activity} from 'lucide-react';
import {useEffect,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {AccountSecurity} from '../authentication/SecurityCenter';
import {authRequest,type AuthContext} from '../authentication/api';
import {Button,Card} from '../admin-experience/ui';
import {supabase} from '../supabase';
import {useAuthoritySession} from '../authority/client';
import {systemTime} from './api';
import './system.css';

const sectionNames={website:'إدارة الموقع',themes:'إدارة الثيمات',catalog:'الباقات والأسعار'};

export default function SystemSettings({revision,canEdit,sections}:{revision:string;canEdit:boolean;sections:(keyof typeof sectionNames)[]}){
 const a=useAuthoritySession()!;
 const [params,setParams]=useSearchParams();
 const security=params.get('tab')==='security';
 const [session,setSession]=useState<AuthContext>(),[securityError,setSecurityError]=useState(false),[securityRetry,setSecurityRetry]=useState(0);
 useEffect(()=>{
  if(!security)return;
  let active=true;setSecurityError(false);setSession(undefined);
  void authRequest<AuthContext>('session').then(result=>{
   if(!result.complete)throw Error();
   if(active)setSession(result);
  }).catch(()=>{if(active)setSecurityError(true);});
  return()=>{active=false;};
 },[security,revision,securityRetry]);
 const [account,setAccount]=useState<{name:string;email:string;last:string|null}>();
 const [error,setError]=useState(false),[retry,setRetry]=useState(0);
 const canRead=canEdit||a.owner||a.permissions.some(p=>p.permission==='system.settings.read'&&p.scope_kind==='platform');
 const canDiagnostics=a.owner||a.permissions.some(p=>p.permission==='system.diagnostics.read'&&p.scope_kind==='platform');
 const canNotifications=a.owner||a.permissions.some(p=>['audit.system.read','notifications.view','notifications.manage','notifications.send','notifications.cancel'].includes(p.permission)&&p.scope_kind==='platform');
 useEffect(()=>{
  if(!canRead)return;
  const controller=new AbortController();
  setError(false);setAccount(undefined);
  void supabase.auth.getUser().then(async ({data,error})=>{
   const user=data.user;
   if(error||!user)throw Error();
   const profile=await supabase.from('profiles').select('full_name,fullname').eq('id',user.id).abortSignal(controller.signal).maybeSingle();
   if(controller.signal.aborted)return;
   setAccount({name:String(profile.data?.full_name??profile.data?.fullname??user.user_metadata?.full_name??user.user_metadata?.name??'حساب أمنية'),email:user.email??'',last:user.last_sign_in_at??null});
  }).catch(()=>{if(!controller.signal.aborted)setError(true);});
  return()=>controller.abort();
 },[revision,canRead,retry]);
 return <section className="system-workspace om-founder-settings" dir="rtl">
  <header className="ap-page-heading"><div><h1>الإعدادات</h1><p>إدارة الحساب والأمان وتفضيلات الإشعارات.</p></div></header>
  <nav className="ap-profile-tabs" aria-label="أقسام الإعدادات">
   <button type="button" aria-current={!security?'page':undefined} onClick={()=>setParams({})}>الحساب</button>
   <button type="button" aria-current={security?'page':undefined} onClick={()=>setParams({tab:'security'})}>الأمان والجلسات</button>
  </nav>
  {security?(session?<AccountSecurity context={session}/>:securityError?<p role="alert">تعذّر التحقق من الحساب. <Button kind="quiet" onClick={()=>setSecurityRetry(n=>n+1)}>إعادة المحاولة</Button></p>:<p role="status">جارٍ التحقق من الحساب…</p>):<>
  {canRead&&<Card className="om-settings-account">
   <h2><ShieldCheck size={20}/> الحساب والأمان</h2>
   {error?<p role="alert">تعذّر تحميل معلومات الحساب. <Button kind="quiet" onClick={()=>setRetry(n=>n+1)}>إعادة المحاولة</Button></p>:
    account?<dl className="system-details">
     <div><dt>الحساب</dt><dd>{account.name} · {a.owner?'المؤسس':'حساب مخول'}</dd></div>
     <div><dt>البريد الإلكتروني</dt><dd><bdi>{account.email||'غير مسجل'}</bdi></dd></div>
     <div><dt>آخر تسجيل دخول</dt><dd>{account.last?systemTime(account.last):'غير مسجل'}</dd></div>
    </dl>:<p role="status">جارٍ تحميل معلومات الحساب…</p>}
   <Link className="ap-button ap-primary" to="/control/platform/settings?tab=security">إدارة كلمة المرور والمصادقة والجلسات <ChevronLeft size={17}/></Link>
  </Card>}
  {(canNotifications||canDiagnostics)&&<div className="om-settings-links">
   {canNotifications&&<Link className="ap-card om-setting-link" to="/control/platform/notifications?settings=1"><Bell size={20}/><span><strong>الإشعارات والأجهزة</strong><small>نغمة المبيعات وإشعارات الجهاز والاشتراكات</small></span><ChevronLeft size={17}/></Link>}
   {canDiagnostics&&<Link className="ap-card om-setting-link" to="/control/platform/diagnostics"><Activity size={20}/><span><strong>تشخيص النظام</strong><small>الفحوص ومعلومات الإصدار</small></span><ChevronLeft size={17}/></Link>}
  </div>}
  {!!sections.length&&<Card className="om-settings-shortcuts"><h2>إدارة المنصة</h2><nav className="ap-actions">{sections.map(section=><Link className="ap-button ap-quiet" key={section} to={'/control/platform/'+section}>{sectionNames[section]}</Link>)}</nav></Card>}
  </>}
 </section>;
}
