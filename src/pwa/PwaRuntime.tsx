import PwaIdentity from './PwaIdentity';
import {isShortGiftToken} from '../issuance/giftToken';
import{useEffect,useRef,useState,type ReactNode}from'react';import{useLocation,useNavigate}from'react-router-dom';import{clearPushLocally}from'../notifications/push';
import{supabase}from'../supabase';import{agentWorkspacePath,managedPath,manifestKind}from'./policy';import{ensureWorker}from'./worker';import'./pwa.css';
export default function PwaRuntime({children}:{children:ReactNode}){
 const location=useLocation(),navigate=useNavigate(),managed=managedPath(location.pathname),kind=manifestKind(location.pathname),path=useRef(location.pathname),returnTo=useRef(location.pathname+location.search),user=useRef<string|null|undefined>(undefined),lastUpdate=useRef(0);
 const giftPage=isShortGiftToken(location.pathname.slice(1))||/^\/(?:g|p|preview|vip|them-[a-z0-9-]+)\/[^/]+\/?$/.test(location.pathname);
 const drafting=location.pathname==='/gift-fill'||location.pathname==='/agent/join';
 const registerWorker=Boolean(kind)||managed||giftPage||drafting;
 const [online,setOnline]=useState(navigator.onLine);
 const [waiting,setWaiting]=useState<ServiceWorker>();
 const [dismissedUpdate,setDismissedUpdate]=useState<ServiceWorker>();
 path.current=location.pathname;returnTo.current=location.pathname+location.search;
 useEffect(()=>{
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(event!=='INITIAL_SESSION'&&event!=='SIGNED_OUT'&&!session)return;
   const next=session?.user.id??null,changed=user.current!==undefined&&user.current!==next;
   user.current=next;
   if(event==='INITIAL_SESSION'||event==='SIGNED_OUT'||changed)
    navigator.serviceWorker?.controller?.postMessage({type:'OOMNIAH_PWA_SESSION',account:next});
   if(event==='SIGNED_OUT'||changed)void clearPushLocally().catch(()=>{});
   if(path.current==='/auth/security'&&(event==='SIGNED_OUT'||changed&&event!=='INITIAL_SESSION'))
    navigate('/auth/sign-in',{replace:true,state:{returnTo:returnTo.current}});
  });
  return()=>subscription.unsubscribe();
 },[navigate]);
 useEffect(()=>{
  if(!registerWorker)return;
  let live=true,reg:ServiceWorkerRegistration|undefined,installing:ServiceWorker|null=null;
  const updated=()=>{if(live&&reg?.waiting)setWaiting(reg.waiting);};
  const found=()=>{installing?.removeEventListener('statechange',updated);installing=reg?.installing??null;installing?.addEventListener('statechange',updated);};
  const changed=()=>{if(user.current!==undefined)navigator.serviceWorker?.controller?.postMessage({type:'OOMNIAH_PWA_SESSION',account:user.current});setWaiting(undefined);};
  const update=()=>{if(document.hidden||!navigator.onLine||Date.now()-lastUpdate.current<300000)return;lastUpdate.current=Date.now();void reg?.update().catch(()=>{});};
  navigator.serviceWorker?.addEventListener('controllerchange',changed);document.addEventListener('visibilitychange',update);
  void ensureWorker().then(r=>{if(!live)return;reg=r;lastUpdate.current=Date.now();if(user.current!==undefined)r.active?.postMessage({type:'OOMNIAH_PWA_SESSION',account:user.current});updated();r.addEventListener('updatefound',found);found();}).catch(()=>{});
  return()=>{live=false;installing?.removeEventListener('statechange',updated);reg?.removeEventListener('updatefound',found);navigator.serviceWorker?.removeEventListener('controllerchange',changed);document.removeEventListener('visibilitychange',update);};
 },[registerWorker]);
 useEffect(()=>{
  const connectionChanged=()=>setOnline(navigator.onLine);
  window.addEventListener('online',connectionChanged);window.addEventListener('offline',connectionChanged);
  return()=>{window.removeEventListener('online',connectionChanged);window.removeEventListener('offline',connectionChanged);};
 },[]);
 useEffect(()=>{if(!managed)return;const viewport=window.visualViewport;const resize=()=>{document.documentElement.style.setProperty('--oomniah-pwa-height',(viewport?.height??innerHeight)+'px');const active=document.activeElement;if(active instanceof HTMLElement&&/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))requestAnimationFrame(()=>active.scrollIntoView({block:'nearest'}));};document.body.classList.add('oomniah-pwa-running');resize();viewport?.addEventListener('resize',resize);window.addEventListener('resize',resize);return()=>{document.body.classList.remove('oomniah-pwa-running');document.documentElement.style.removeProperty('--oomniah-pwa-height');viewport?.removeEventListener('resize',resize);window.removeEventListener('resize',resize);};},[managed]);
 const admin=location.pathname==='/control/platform'||location.pathname.startsWith('/control/platform/');
 const agent=agentWorkspacePath(location.pathname),signIn=location.pathname==='/auth/sign-in';

 return <>
 {kind==='manifest'&&<PwaIdentity kind="manifest"/>}
 <div className={managed?(admin?'pwa-managed pwa-managed-admin':agent?'pwa-managed pwa-managed-agent':signIn?'pwa-managed pwa-managed-signin':'pwa-managed'):undefined}>{children}</div>
 {registerWorker&&!online&&<aside className="pwa-update-notice" role="status" dir="rtl">
  انقطع الاتصال. تبقى مدخلات الصفحة كما هي إلى أن يعود الاتصال.
 </aside>}
 {(managed||drafting)&&online&&waiting&&dismissedUpdate!==waiting&&<aside className="pwa-update-notice" dir="rtl" aria-label="تحديث التطبيق">
  <span>يتوفر تحديث يُطبّق بعد إغلاق تبويبات التطبيق.</span>
  <button type="button" onClick={()=>setDismissedUpdate(waiting)}>حسناً</button>
 </aside>}
 </>;
}
