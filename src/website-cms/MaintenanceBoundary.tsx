import BrandLogo from '../brand/BrandLogo';
import PageLoading from '../brand/PageLoading';
import {lazy,useEffect,useState,type ReactNode} from 'react';
import {useLocation} from 'react-router-dom';
import {supabase} from '../supabase';
import {siteMetadataRoutes} from './metadata';
import {isReservedTheme} from '../routing/paths';
import {ARROW_REVIEW_PATH,ARROW_V2_REVIEW_PATH,BIRTHDAY_V2_REVIEW_PATH,RAIN_V5_REVIEW_PATH,RED_SCARF_V3_REVIEW_PATH,STARS_V2_REVIEW_PATH} from '../theme-management/displayNames';
import {brandPreviewPath} from '../brand/assets';
import {isShortGiftToken} from '../issuance/giftToken';
import {initialWebsitePublication} from './publicSite';
import './maintenance.css';

const WebsiteStatus=lazy(()=>import('../pages/oomniah/WebsiteStatus'));
export type MaintenanceArea='site'|'agents'|'gifts'|'operations';
function maintenanceArea(path:string):MaintenanceArea|undefined{
 // This loopback-only route renders synthetic media and never reads a link or changes its state.
 if(import.meta.env.DEV&&[ARROW_REVIEW_PATH,ARROW_V2_REVIEW_PATH,BIRTHDAY_V2_REVIEW_PATH,RAIN_V5_REVIEW_PATH,RED_SCARF_V3_REVIEW_PATH,STARS_V2_REVIEW_PATH,brandPreviewPath,'/__preview/wedding','/__preview/hello-kitty-v4','/__preview/kitty-box-v6-1'].includes(path)&&['localhost','127.0.0.1','[::1]'].includes(location.hostname))return undefined;
 if(path==='/wedding/manage')return undefined;
 if(path.startsWith('/wedding/'))return 'gifts';
 if(/^\/(auth|control|account|staff)(?:\/|$)/.test(path)||path==='/agent/join'||path.startsWith('/certificate/')||path.startsWith('/verify/'))return undefined;
 if(siteMetadataRoutes.includes(path)||path.startsWith('/themes/')||path.startsWith('/preview/')||path.startsWith('/p/'))return 'site';
 if(path.startsWith('/workspace/agent')||path.startsWith('/agent/pos/')||path==='/agent/account'||path==='/agent/accounting'||path.startsWith('/branch/'))return 'agents';
 if(path.startsWith('/workspace/sales')||path==='/gift-fill'||path==='/vip-setup')return 'operations';
 if(path.startsWith('/vip/')||path.startsWith('/g/')||isShortGiftToken(path.slice(1).replace(/\/$/,'')))return 'gifts';
 const parts=path.split('/').filter(Boolean);
 if(parts.length===2&&!isReservedTheme(parts[0]))return 'gifts';
}
export function MaintenanceScreen({message,failed=false,retry}:{message:string;failed?:boolean;retry?:()=>void}){
 return <main className="om-maintenance" dir="rtl" data-testid="maintenance-screen"><article>
  <BrandLogo kind="mark"  alt="أمنية"/><span>أمنية · OOMNIA</span><h1>{failed?'تعذر الاتصال بالخدمة':'الخدمة تحت الصيانة'}</h1>
  <p>{message}</p>{!failed&&<small>نعود بعد إتمام العمل. لا يوجد موعد انتهاء مؤكد حالياً.</small>}
  {retry&&<button type="button" onClick={retry}>إعادة المحاولة</button>}<a className="om-maintenance-account" href="/auth/security">أمان الحساب</a>
 </article></main>;
}
export default function MaintenanceBoundary({children}:{children:ReactNode}){
 const {pathname}=useLocation(),area=maintenanceArea(pathname),key=area==='gifts'?area+':'+pathname:area??'';
 const [attempt,setAttempt]=useState(0),[state,setState]=useState<{key:string;blocked?:boolean;message?:string;error?:boolean}>(()=>
  area==='site'&&initialWebsitePublication?{key,blocked:initialWebsitePublication.maintenance?.enabled===true,message:initialWebsitePublication.maintenance?.message}:{key:''});
 useEffect(()=>{
  if(!area)return;
  let live=true,busy=false,active:AbortController|undefined;
  async function refresh(){
   if(busy)return;
   busy=true;
   active=new AbortController();
   const timeout=setTimeout(()=>active?.abort(),4500);
   try{
    const r=await supabase.rpc('oomniah_maintenance_public_v1',{p_area:area}).abortSignal(active.signal);
    if(r.error||typeof r.data?.blocked!=='boolean')throw Error();
    if(live)setState({key,blocked:r.data.blocked,message:r.data.message});
   }catch{
    // A transport failure cannot change a confirmed maintenance decision.
    if(live)setState(previous=>previous.key===key&&typeof previous.blocked==='boolean'?previous:
     // Recipient RPCs enforce actual gift maintenance and expiry. A preflight outage is not a maintenance decision.
     area==='gifts'?{key}:{key,error:true});
   }
   finally{clearTimeout(timeout);busy=false;}
  }
  void refresh();
  const timer=setInterval(()=>{if(!document.hidden)void refresh();},10000);
  const focus=()=>{if(!document.hidden)void refresh();};
  window.addEventListener('focus',focus);window.addEventListener('online',focus);document.addEventListener('visibilitychange',focus);
  return()=>{live=false;active?.abort();clearInterval(timer);window.removeEventListener('focus',focus);window.removeEventListener('online',focus);document.removeEventListener('visibilitychange',focus);};
 },[area,key,attempt]);
 if(!area)return children;
 if(state.key!==key)return <PageLoading/>;
 const retry=()=>setAttempt(n=>n+1);
 if(state.error){
  const message=navigator.onLine?'تعذّر التحقق من حالة الخدمة. أعد المحاولة.':'الجهاز غير متصل بالإنترنت. اتصل بالشبكة ثم أعد المحاولة.';
  return area==='site'||area==='gifts'?<WebsiteStatus issue="service" message={message} retry={retry} maintenance/>:
   <MaintenanceScreen failed message={message} retry={retry}/>;
 }
 if(!state.blocked)return children;
 const message=state.message||'نعمل على تحسين الخدمة. يرجى المحاولة لاحقاً.';
 if(area==='site'||area==='gifts')return <WebsiteStatus issue="service" title="الخدمة تحت الصيانة" message={message} retry={retry} maintenance/>;
 return <><MaintenanceScreen message={message} retry={retry}/>{pathname==='/gift-fill'&&children}</>;
}

