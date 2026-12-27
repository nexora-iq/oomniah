import {useContext,useEffect,useState} from 'react';
import type {Catalog} from '../../pricing/catalog';
import {publicGiftThemes} from './websiteCatalogModel';
import {supabase} from '../../supabase';
import {DraftContext,usePublicSite} from '../../website-cms/publicSite';
import {occasionOptions} from '../../website-cms/occasions';

type WebsiteCatalog=Catalog&{categories:string[];recent?:string[];popular?:string[]};
let pending:Promise<WebsiteCatalog>|undefined;
let snapshot:WebsiteCatalog|undefined, snapshotAt=0;
async function readWebsiteCatalog():Promise<WebsiteCatalog>{
 let {data,error}=await supabase.rpc('oomniah_website_showcase_v1').abortSignal(AbortSignal.timeout(4500));
 if(error?.code==='PGRST202')({data,error}=await supabase.rpc('oomniah_website_theme_catalog_v1').abortSignal(AbortSignal.timeout(4500)));
 if(error||!Array.isArray(data?.themes)||!Array.isArray(data?.plans)||!Array.isArray(data?.categories))throw Error('CATALOG_UNAVAILABLE');
 const themes=publicGiftThemes(data.themes);
 const categories=new Set(themes.flatMap(theme=>theme.categories??[]));
 return {...data,themes,categories:data.categories.filter((category:string)=>categories.has(category))};
}

export function useOfficialCatalog(enabled=true){
 const {version}=usePublicSite(),draft=useContext(DraftContext);
 const [catalog,setCatalog]=useState<WebsiteCatalog|undefined>(snapshot),[attempt,setAttempt]=useState(0);
 const [error,setError]=useState(false),[loading,setLoading]=useState(true);
 useEffect(()=>{
  if(!enabled)return;
  let live=true;
  async function refresh(fresh=false){
   if(!fresh&&snapshot&&Date.now()-snapshotAt<5000){setCatalog(snapshot);setLoading(false);return;}
   pending??=readWebsiteCatalog().then(data=>{snapshot=data;snapshotAt=Date.now();return data;}).finally(()=>{pending=undefined;});
   try{const data=await pending;if(live){setCatalog(data);setError(false);}}
   catch{if(live){setCatalog(undefined);setError(true);}}
   finally{if(live)setLoading(false);}
  }
  const onFocus=()=>void refresh(true);
  const onWebsiteSave=()=>{snapshotAt=0;void refresh(true);};
  const timer=setInterval(()=>{if(!document.hidden)void refresh();},30000);
  setLoading(!snapshot);setError(false);void refresh(attempt>0);
  window.addEventListener('focus',onFocus);
  window.addEventListener('oomniah-website-saved',onWebsiteSave);
  return()=>{live=false;clearInterval(timer);window.removeEventListener('focus',onFocus);window.removeEventListener('oomniah-website-saved',onWebsiteSave);};
 },[attempt,version,enabled]);
 let shown=catalog;
 if(catalog&&draft?.themeCategories){
  const all=draft.themeCategories;
  const keys=[...new Set(catalog.themes.filter(t=>t.available).flatMap(t=>all[t.id]??[]))].filter(key=>key.trim().length>0&&key.length<=100).sort();
  const categories=occasionOptions(keys,draft.content.editorial?.occasions).filter(p=>p.visible).map(p=>p.key);
  shown={...catalog,categories,themes:catalog.themes.map(t=>({...t,categories:categories.filter(key=>all[t.id]?.includes(key))}))};
 }
 return {catalog:shown,error,loading,retry:()=>setAttempt(n=>n+1)};
}
export type OfficialCatalogState=ReturnType<typeof useOfficialCatalog>;
