import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useLocation} from 'react-router-dom';
import {analyticsRoute} from './analyticsScope';
import {cloudflareAnalyticsOrigin,cloudflareSiteOrigin} from '../routing/production';

const consentKey='oomnia:public-analytics:v1';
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
 try{return localStorage.getItem(consentKey)??'';}catch{return '';}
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
 const [choice,choose]=useState(consent),[options,setOptions]=useState(false),[ready,setReady]=useState(false);
 const allowed=choice==='accepted';
 function decide(value:string){
  try{localStorage.setItem(consentKey,value);}catch{/* Session choice remains in memory. */}
  choose(value);setOptions(false);
  if(value!=='accepted'){setReady(false);last.current='';previewEvents.current.clear();}
 }
 useLayoutEffect(()=>{
  if(!allowed)return;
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
 return <>
  {allowed&&<iframe ref={frame} src={(isolated?cloudflareAnalyticsOrigin:'')+'/website-analytics.html'} hidden
   sandbox={isolated?'allow-scripts allow-same-origin':'allow-scripts'} title="إحصاءات الموقع" referrerPolicy="no-referrer"/>}
  {(!choice||options)?<aside className="om-analytics-choice" aria-label="خصوصية إحصاءات الموقع">
   <p>تساعدنا إحصاءات الاستخدام الاختيارية في تحسين الموقع. يمكنك تغيير اختيارك في أي وقت.</p>
   <div><button type="button" onClick={()=>decide('accepted')}>السماح بالإحصاءات</button>
    <button type="button" onClick={()=>decide('declined')}>رفض</button></div>
  </aside>:<button className="om-analytics-option" type="button" onClick={()=>setOptions(true)}>خيارات الإحصاءات</button>}
 </>;
}
