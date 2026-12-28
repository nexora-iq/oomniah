import PwaIdentity from './PwaIdentity';
import AccessIssue from '../authority/AccessIssue';
import {isShortGiftToken} from '../issuance/giftToken';
import {cloudflareAdminOrigin,cloudflareAgentOrigin} from '../routing/production';
import{useEffect,useRef,useState,type ReactNode}from'react';import{useLocation,useNavigate}from'react-router-dom';import{clearPushLocally}from'../notifications/push';
import{supabase}from'../supabase';import{accountPath,agentWorkspacePath,authorityPath,managedPath,manifestKind}from'./policy';import{ensureWorker}from'./worker';import'./pwa.css';
export default function PwaRuntime({children}:{children:ReactNode}){
 const location=useLocation(),navigate=useNavigate(),managed=managedPath(location.pathname),kind=manifestKind(location.pathname),path=useRef(location.pathname),returnTo=useRef(location.pathname+location.search),user=useRef<string|null|undefined>(undefined),lastUpdate=useRef(0);
 const giftPage=isShortGiftToken(location.pathname.slice(1))||/^\/(?:g|p|preview|vip|them-[a-z0-9-]+)\/[^/]+\/?$/.test(location.pathname);
 const registerWorker=Boolean(kind)||managed||giftPage;
 const[connection,setConnection]=useState<'online'|'offline'|'checking'|'failed'>(navigator.onLine?'online':'offline'),[epoch,setEpoch]=useState(0);
 // Keep optional worker updates user-initiated without a second navigation header.
 const [waiting,setWaiting]=useState<ServiceWorker>();
 const [dismissedUpdate,setDismissedUpdate]=useState<ServiceWorker>();
 path.current=location.pathname;returnTo.current=location.pathname+location.search;
 useEffect(()=>{const{data:{subscription}}=supabase.auth.onAuthStateChange((event,s)=>{const id=s?.user.id??null;navigator.serviceWorker?.controller?.postMessage({type:'OOMNIAH_PWA_SESSION',account:id});if(event==='SIGNED_OUT'||user.current!==undefined&&user.current!==id)void clearPushLocally().catch(()=>{});if(event!=='INITIAL_SESSION'&&accountPath(path.current)&&(event==='SIGNED_OUT'||user.current!==undefined&&user.current!==id)){setEpoch(n=>n+1);navigate(event==='SIGNED_OUT'?'/auth/sign-in':'/app',{replace:true,state:{returnTo:returnTo.current}});}user.current=id;});return()=>subscription.unsubscribe();},[navigate]);
 useEffect(()=>{
  if(!registerWorker)return;
  let live=true,reg:ServiceWorkerRegistration|undefined,installing:ServiceWorker|null=null;
  const updated=()=>{if(live&&reg?.waiting)setWaiting(reg.waiting);};
  const found=()=>{installing?.removeEventListener('statechange',updated);installing=reg?.installing??null;installing?.addEventListener('statechange',updated);};
  const changed=()=>{if(user.current!==undefined)navigator.serviceWorker?.controller?.postMessage({type:'OOMNIAH_PWA_SESSION',account:user.current});setWaiting(undefined);};
  const update=()=>{if(document.hidden||!navigator.onLine||Date.now()-lastUpdate.current<60000)return;lastUpdate.current=Date.now();void reg?.update().catch(()=>{});};
  navigator.serviceWorker?.addEventListener('controllerchange',changed);document.addEventListener('visibilitychange',update);
  void ensureWorker().then(r=>{if(!live)return;reg=r;if(user.current!==undefined)r.active?.postMessage({type:'OOMNIAH_PWA_SESSION',account:user.current});updated();r.addEventListener('updatefound',found);found();update();}).catch(()=>{});
  return()=>{live=false;installing?.removeEventListener('statechange',updated);reg?.removeEventListener('updatefound',found);navigator.serviceWorker?.removeEventListener('controllerchange',changed);document.removeEventListener('visibilitychange',update);};
 },[registerWorker]);
 useEffect(()=>{
  if(!managed)return;let live=true,timer:ReturnType<typeof setTimeout>|undefined;
  const checked=()=>{clearTimeout(timer);if(live&&navigator.onLine)setConnection('online');};
  const manifest=window.location.origin===cloudflareAdminOrigin?'admin':window.location.origin===cloudflareAgentOrigin?'agent':'manifest';
  const online=async()=>{setConnection('checking');try{const r=await fetch(`/pwa/${manifest}.webmanifest`,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error();if(!live)return;if(authorityPath(path.current)){timer=setTimeout(()=>{if(live)setConnection('failed');},12000);window.dispatchEvent(new Event('oomniah-pwa-recheck'));}else setConnection('online');}catch{if(live)setConnection('failed');}};
  const offline=()=>{clearTimeout(timer);setConnection('offline');};setConnection(navigator.onLine?'online':'offline');
  window.addEventListener('online',online);window.addEventListener('offline',offline);window.addEventListener('oomniah-pwa-retry',online);window.addEventListener('oomniah-pwa-checked',checked);
  return()=>{live=false;clearTimeout(timer);window.removeEventListener('online',online);window.removeEventListener('offline',offline);window.removeEventListener('oomniah-pwa-retry',online);window.removeEventListener('oomniah-pwa-checked',checked);};
 },[managed,location.pathname]);
 useEffect(()=>{if(!managed)return;const viewport=window.visualViewport;const resize=()=>{document.documentElement.style.setProperty('--oomniah-pwa-height',(viewport?.height??innerHeight)+'px');const active=document.activeElement;if(active instanceof HTMLElement&&/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))requestAnimationFrame(()=>active.scrollIntoView({block:'nearest'}));};document.body.classList.add('oomniah-pwa-running');resize();viewport?.addEventListener('resize',resize);window.addEventListener('resize',resize);return()=>{document.body.classList.remove('oomniah-pwa-running');document.documentElement.style.removeProperty('--oomniah-pwa-height');viewport?.removeEventListener('resize',resize);window.removeEventListener('resize',resize);};},[managed]);
 const admin=location.pathname==='/control/platform'||location.pathname.startsWith('/control/platform/');
 const agent=agentWorkspacePath(location.pathname),signIn=location.pathname==='/auth/sign-in';
 const blocked=managed&&connection!=='online';

 return <>
 {kind==='manifest'&&<PwaIdentity kind="manifest"/>}
 <div className={managed?(admin?'pwa-managed pwa-managed-admin':agent?'pwa-managed pwa-managed-agent':signIn?'pwa-managed pwa-managed-signin':'pwa-managed'):undefined} key={epoch} inert={blocked} aria-hidden={blocked||undefined} onSubmitCapture={e=>{if(blocked){e.preventDefault();e.stopPropagation();}}}>{children}</div>
 {managed&&!blocked&&waiting&&dismissedUpdate!==waiting&&<aside className="pwa-update-notice" dir="rtl" aria-label="تحديث التطبيق">
  <span>يتوفر تحديث لأمنية.</span><button type="button" onClick={()=>{if(!confirm('احفظ عملك أولاً. هل تريد إعادة تحميل التطبيق للتحديث؟'))return;window.location.reload();}}>تحديث</button>
  <button type="button" onClick={()=>setDismissedUpdate(waiting)}>لاحقاً</button>
 </aside>}
 {blocked&&<div className="pwa-connection" role="alert"><AccessIssue kind="connection" title={connection==='checking'?'نتحقق من الاتصال والحساب…':connection==='failed'?'تعذّر التحقق من الاتصال':'انقطع الاتصال'} description="تبقى مدخلات الصفحة محفوظة. إذا انقطع الاتصال أثناء الإرسال، تحقّق من نتيجة الطلب قبل إنشاء طلب جديد." retryDisabled={connection==='checking'} retry={()=>window.dispatchEvent(new Event('oomniah-pwa-retry'))}/></div>}</>;
}
