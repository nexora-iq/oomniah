import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react';
import {useLocation} from 'react-router-dom';
import {analyticsRoute} from './analyticsScope';
import {cloudflareAnalyticsOrigin,cloudflareSiteOrigin} from '../routing/production';

const consentKey='oomnia:public-analytics:v1';
const consentChange='oomnia-analytics-consent';
let sessionConsent='';
const makeId=(value:unknown)=>typeof value==='string'&&/^G-[A-Z0-9]+$/.test(value)?value:'';
function approvedId(){
 if(import.meta.env.DEV||import.meta.env.VITE_GA4_ENABLED!=='true')return '';
 try{
  const origin=new URL(import.meta.env.VITE_GA4_ORIGIN);
  if(origin.protocol!=='https:'||origin.origin!==location.origin)return '';
  return makeId(import.meta.env.VITE_GA4_MEASUREMENT_ID);
 }catch{return '';}
}
function consent(){
 try{return localStorage.getItem(consentKey)??sessionConsent;}catch{return sessionConsent;}
}
function subscribeConsent(notify:()=>void){
 window.addEventListener(consentChange,notify);
 window.addEventListener('storage',notify);
 return ()=>{window.removeEventListener(consentChange,notify);window.removeEventListener('storage',notify);};
}
function setConsent(value:'accepted'|'declined'){
 sessionConsent=value;
 try{localStorage.setItem(consentKey,value);}catch{/* Session choice remains in memory. */}
 window.dispatchEvent(new Event(consentChange));
}
export function AnalyticsPrivacyControls(){
 const {pathname}=useLocation(),choice=useSyncExternalStore(subscribeConsent,consent),[open,setOpen]=useState(false);
 if(!approvedId()||!analyticsRoute(pathname))return null;
 const decide=(value:'accepted'|'declined')=>{setConsent(value);setOpen(false);};
 return <div className="om-analytics-privacy">
  <button type="button" className="om-analytics-option" aria-expanded={open} aria-controls="oomnia-analytics-preferences" onClick={()=>setOpen(!open)}>خصوصية الإحصاءات</button>
  {open&&<section className="om-analytics-choice" id="oomnia-analytics-preferences" aria-label="خصوصية الإحصاءات">
   <p>إحصاءات الاستخدام اختيارية. {choice==='accepted'?'الإحصاءات مسموحة حالياً.':choice==='declined'?'الإحصاءات متوقفة حالياً.':''}</p>
   <div><button type="button" onClick={()=>decide('accepted')}>السماح بالإحصاءات</button>
    <button type="button" onClick={()=>decide('declined')}>رفض</button></div>
  </section>}
 </div>;
}
export default function WebsiteAnalytics(){
 const id=approvedId(),{pathname}=useLocation(),route=analyticsRoute(pathname);
 return id&&route?<PublicMeasurement id={id} route={route}/>:null;
}
function PublicMeasurement({id,route}:{id:string;route:NonNullable<ReturnType<typeof analyticsRoute>>}){
 const frame=useRef<HTMLIFrameElement>(null),last=useRef('');
 const isolated=location.origin===cloudflareSiteOrigin;
 const frameOrigin=isolated?cloudflareAnalyticsOrigin:'null';
 const targetOrigin=isolated?cloudflareAnalyticsOrigin:'*';
 const previewEvents=useRef(new Set<string>());
 const choice=useSyncExternalStore(subscribeConsent,consent),[ready,setReady]=useState(false);
 const allowed=choice==='accepted';
 useLayoutEffect(()=>{
  if(!allowed){setReady(false);last.current='';previewEvents.current.clear();return;}
  const receive=(event:MessageEvent)=>{
   if(event.origin===frameOrigin&&event.source===frame.current?.contentWindow&&event.data?.type==='oomnia-analytics-ready')setReady(true);
  };
  window.addEventListener('message',receive);
  return()=>window.removeEventListener('message',receive);
 },[allowed,frameOrigin]);
 useEffect(()=>{
  if(!allowed||!ready||last.current===route.key)return;
  last.current=route.key;
  previewEvents.current.clear();
  const events=['page_view'];
  if(route.path==='/themes')events.push('catalog_open');
  else if(route.preview)events.push('theme_preview_open');
  else if(route.theme)events.push('theme_explore');
  frame.current?.contentWindow?.postMessage({type:'measure',id,path:route.path,theme:route.theme,events},targetOrigin);
 },[allowed,id,ready,route.key,route.path,route.theme,route.preview,targetOrigin]);
 useEffect(()=>{
  if(!allowed||!ready)return;
  const click=(event:MouseEvent)=>{
   if(!event.isTrusted)return;
   const control=(event.target as Element|null)?.closest('[data-site-measure]');
   const action=control?.getAttribute('data-site-measure');
   if(action==='contact_open'||action==='order_contact'||action==='order_open'||action==='social_open')
    frame.current?.contentWindow?.postMessage({type:'measure',id,path:route.path,theme:route.theme,events:[action]},targetOrigin);
  };
  document.addEventListener('click',click,true);
  return()=>document.removeEventListener('click',click,true);
 },[allowed,id,ready,route.path,route.theme,targetOrigin]);
 useEffect(()=>{
  if(!allowed||!ready||!route.preview)return;
  const lifecycle=(event:Event)=>{
   const detail=(event as CustomEvent<{slug:string;action:string}>).detail;
   if(detail?.slug!==route.theme||!['theme_preview_start','theme_preview_complete'].includes(detail.action))return;
   if(previewEvents.current.has(detail.action))return;
   previewEvents.current.add(detail.action);
   frame.current?.contentWindow?.postMessage({type:'measure',id,path:route.path,theme:route.theme,events:[detail.action]},targetOrigin);
  };
  window.addEventListener('oomnia-public-preview',lifecycle);
  return()=>window.removeEventListener('oomnia-public-preview',lifecycle);
 },[allowed,id,ready,route.path,route.preview,route.theme,targetOrigin]);
 return allowed?<iframe ref={frame} src={(isolated?cloudflareAnalyticsOrigin:'')+'/website-analytics.html'} hidden
   sandbox={isolated?'allow-scripts allow-same-origin':'allow-scripts'} title="إحصاءات الموقع" referrerPolicy="no-referrer"/>:null;
}
