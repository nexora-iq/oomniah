import {createContext,useContext,useEffect,useState,useSyncExternalStore} from 'react';
import {supabase} from '../supabase';
import {defaultSite,socialDefaults,type PublicSite,type SectionId} from './content';
import {isSocialPlatform,socialHref,type SocialAccount} from './social';

export const officialInstagram=socialDefaults[0].id;
const fallback={version:'',content:defaultSite,linked_accounts:socialDefaults};
type Site=PublicSite & {linked_accounts:SocialAccount[];assets?:Record<string,string>;publicationStatus?:'ready'|'failed'};
const cacheKey='oomniah:published-website:v2';
const changeKey='oomniah:website-publication-change';
export function notifyWebsitePublication(){
 try{localStorage.setItem(changeKey,crypto.randomUUID());}catch{/* The same-tab signal still works. */}
 window.dispatchEvent(new Event('oomniah-website-saved'));
}
let serverAnchor:{time:number;tick:number}|undefined;
export const websiteServerNow=()=>serverAnchor?serverAnchor.time+performance.now()-serverAnchor.tick:Date.now();
const isSite=(value:unknown):value is Site=>{
 if(!value||typeof value!=='object')return false;
 const s=value as Site;
 return typeof s.version==='string'&&!!s.version&&Array.isArray(s.content?.sections)&&
  Array.isArray(s.content?.faq)&&!!s.content?.about&&!!s.content?.terms&&!!s.content?.privacy&&
  !!s.content?.seo&&Array.isArray(s.linked_accounts);
};
function publishedDocument():Site|undefined{
 if(typeof document==='undefined')return;
 try{
  const element=document.getElementById('oomniah-published-website');
  if(!element)return;
  const site:unknown=JSON.parse(element.textContent??'');
  if(isSite(site))return {...site,publicationStatus:'ready'} as const;
  if(site&&typeof site==='object'&&'server_time' in site&&typeof site.server_time==='string'&&
   'maintenance' in site&&site.maintenance&&typeof site.maintenance==='object'&&
   'enabled' in site.maintenance&&site.maintenance.enabled===true){
   const message='message' in site.maintenance&&typeof site.maintenance.message==='string'?site.maintenance.message:'';
   return {...fallback,server_time:site.server_time,maintenance:{enabled:true,message},publicationStatus:'ready'};
  }
 }catch{/* Keep the existing RPC fallback if the document has no usable publication. */}
}
export const initialWebsitePublication=publishedDocument();
let current:Site=initialWebsitePublication??fallback;
try{
 if(!initialWebsitePublication){
  const stored=JSON.parse(sessionStorage.getItem(cacheKey)||'null');
  if(isSite(stored))current={...stored,website_music:null,publicationStatus:undefined};
 }
}catch{/* Fall back to shipped copy. */}
if(current.server_time&&Number.isFinite(Date.parse(current.server_time))){
 serverAnchor={time:Date.parse(current.server_time),tick:performance.now()};
}
let pending:Promise<void>|undefined,checkedAt=initialWebsitePublication?Date.now():0,pendingRefresh=false;
const listeners=new Set<()=>void>();
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);};};
const getSite=()=>current;
function refresh(force=false){
 if(pending){pendingRefresh ||= force;return;}
 if(!force&&Date.now()-checkedAt<15000)return;
 checkedAt=Date.now();
 pending=(async()=>{
  let {data,error}=await supabase.rpc('oomniah_website_public_v2').abortSignal(AbortSignal.timeout(4500));
  if(error?.code==='PGRST202')({data,error}=await supabase.rpc('oomniah_website_public_v1').abortSignal(AbortSignal.timeout(4500)));
  if(data?.server_time&&Number.isFinite(Date.parse(data.server_time))){serverAnchor={time:Date.parse(data.server_time),tick:performance.now()};}
  if(data&&!data.version&&data.server_time)data={...fallback,...data};
  if(error||data!==null&&!isSite(data)&&!data?.server_time){
   if(current.publicationStatus===undefined){current={...fallback,publicationStatus:'failed'};listeners.forEach(listener=>listener());}
   return;
  }
  if(data===null){
   current={...fallback,publicationStatus:'ready'};
   try{sessionStorage.removeItem(cacheKey);}catch{/* Optional cache. */}
  }else if(isSite(data)||data?.server_time){
   current={...data,publicationStatus:'ready'};
   try{sessionStorage.setItem(cacheKey,JSON.stringify(data));}catch{/* Optional cache. */}
  }
  listeners.forEach(listener=>listener());
 })().catch(()=>{}).finally(()=>{pending=undefined;if(pendingRefresh){pendingRefresh=false;refresh(true);}});
}
export const retryWebsitePublication=()=>refresh(true);
export function safeAccounts(list:SocialAccount[]):SocialAccount[]{
 return list.filter(a=>a&&a.visible===true&&isSocialPlatform(a.platform)&&typeof a.label==='string'&&
  typeof a.href==='string'&&!!socialHref(a.platform,a.href));
}
export async function readAccountPage(version:string,after=0){
 const {data,error}=await supabase.rpc('oomniah_website_accounts_v1',{p_version:version,p_after:after}).abortSignal(AbortSignal.timeout(4500));
 if(error||!Array.isArray(data))throw Error('WEBSITE_READ_FAILED');
 const rows=data.slice(0,100);
 return {rows:safeAccounts(rows),next:data.length>100?Number(rows.at(-1)?.sort):0};
}
const accountCache=new Map<string,Awaited<ReturnType<typeof readAccountPage>>>();
const accountRequests=new Map<string,Promise<Awaited<ReturnType<typeof readAccountPage>>>>();
function lastAccounts(version:string){
 try{
  const value=JSON.parse(sessionStorage.getItem(cacheKey+':accounts')||'null');
  if(value?.version===version&&Array.isArray(value.page?.rows))return {rows:safeAccounts(value.page.rows),next:Number(value.page.next)||0};
 }catch{/* Optional cache. */}
 return undefined;
}
function accountPage(version:string,after:number){
 const key=version+'/'+after;
 const cached=accountCache.get(key);
 if(cached)return Promise.resolve(cached);
 const pending=accountRequests.get(key);
 if(pending)return pending;
 const request=readAccountPage(version,after).then(data=>{
  if(accountCache.size>=30)accountCache.delete(accountCache.keys().next().value!);
  accountCache.set(key,data);
  if(after===0)try{sessionStorage.setItem(cacheKey+':accounts',JSON.stringify({version,page:data}));}catch{/* Optional cache. */}
  return data;
 }).finally(()=>accountRequests.delete(key));
 accountRequests.set(key,request);return request;
}
export const DraftContext=createContext<(Site&{assets:Record<string,string>;themeCategories?:Record<string,string[]>})|null>(null);
export const useDraftAssets=()=>useContext(DraftContext)?.assets;
let syncConsumers=0;
const focusSite=()=>refresh(true);
const syncSite=(event:StorageEvent)=>{if(event.key===changeKey)refresh(true);};
let timer:ReturnType<typeof setInterval>|undefined;
export function usePublicSite(){
 const draft=useContext(DraftContext);
 const site=useSyncExternalStore(subscribe,getSite);
 useEffect(()=>{
  if(draft)return;
  refresh();
  syncConsumers++;
  if(syncConsumers===1){
   window.addEventListener('focus',focusSite);window.addEventListener('oomniah-website-saved',focusSite);
   window.addEventListener('storage',syncSite);
   timer=setInterval(()=>{if(!document.hidden)refresh();},30000);
  }
  return()=>{if(--syncConsumers===0){window.removeEventListener('focus',focusSite);window.removeEventListener('oomniah-website-saved',focusSite);window.removeEventListener('storage',syncSite);clearInterval(timer);}};
 },[draft]);
 return draft??site;
}
export function useSiteSection(id:SectionId){
 const site=usePublicSite();
 return site.content.sections.find(section=>section.id===id);
}
export function useOfficialAccount(id:string){
 const site=usePublicSite();
 return safeAccounts(site.linked_accounts).find(account=>account.id===id);
}
export function useOfficialAccounts({publishedOnly=false}:{publishedOnly?:boolean}={}){
 const site=usePublicSite();
 const [state,setState]=useState<{version:string;rows:SocialAccount[];next:number}>();
 const [cursor,setCursor]=useState(0);
 const [error,setError]=useState(false);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  if(!site.version||site.version==='draft')return;
  let alive=true;
  accountPage(site.version,cursor).then(page=>{
   if(alive){
    setError(false);
    setState(prev=>({version:site.version,next:page.next,rows:cursor&&prev?.version===site.version?
     [...prev.rows,...page.rows.filter(account=>!prev.rows.some(old=>old.id===account.id))]:page.rows}));
   }
  }).catch(()=>{if(alive)setError(true);});
  return()=>{alive=false;};
 },[site.version,cursor,retry]);
 useEffect(()=>{setCursor(0);},[site.version]);
 const found=state?.version===site.version?state:site.version&&site.version!=='draft'?lastAccounts(site.version):undefined;
 return {
  rows:found?.rows??(publishedOnly&&site.publicationStatus!=='ready'?[]:safeAccounts(site.linked_accounts)),more:!!found?.next,error,loadingMore:!!cursor&&state?.next===cursor,
  loading:!error&&site.publicationStatus!=='failed'&&site.version!=='draft'&&!found,
  load:()=>{if(found?.next)setCursor(found.next);},retry:()=>setRetry(n=>n+1),
 };
}
