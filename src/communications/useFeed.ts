import {useEffect,useState} from 'react';
import {readFeed,type Feed} from './api';

export function useCampaignFeed(surface:'site'|'gift'|'agent',key:string,offset=0,archive=false,refresh=0,enabled=true){
 const [result,setResult]=useState<{key:string;feed:Feed}>();
 const [error,setError]=useState(false);
 const identity=JSON.stringify([surface,key,offset,archive,refresh]);
 useEffect(()=>{
  if(!enabled)return;
  let dead=false,request:AbortController|undefined,next:ReturnType<typeof setTimeout>|undefined;
  let expiry:ReturnType<typeof setTimeout>|undefined;
  const schedule=()=>{
   clearTimeout(next);
   next=setTimeout(()=>{if(document.visibilityState==='visible')void load();else schedule();},30000);
  };
  async function load(){
   if(dead||request)return;
   const current=new AbortController();request=current;
   const timeout=setTimeout(()=>current.abort(),6500);
   try{
    const feed=await readFeed(surface,key,current.signal,offset,archive);
    if(dead||current.signal.aborted)return;
    setResult({key:identity,feed});setError(false);
    clearTimeout(expiry);
    if(!archive&&feed.rows.length){
     const t=Date.parse(feed.now);
     const earliest=Math.min(...feed.rows.map(row=>Date.parse(row.valid_until)-t));
     if(Number.isFinite(earliest)&&earliest<=30000){
      expiry=setTimeout(()=>{
       setResult(value=>value?.key===identity?{key:identity,feed:{...value.feed,rows:value.feed.rows.filter(row=>Date.parse(row.valid_until)-t>earliest),
        prominent:value.feed.prominent&&Date.parse(value.feed.prominent.valid_until)-t>earliest?value.feed.prominent:null}}:value);
       void load();
      },Math.max(20,earliest));
     }
    }
   }catch{if(!dead){setError(true);setResult(undefined);}}
   finally{clearTimeout(timeout);request=undefined;if(!dead)schedule();}
  }
  const restore=()=>{if(document.visibilityState==='visible')void load();};
  void Promise.resolve().then(load);
  document.addEventListener('visibilitychange',restore);window.addEventListener('pageshow',restore);
  return()=>{dead=true;request?.abort();clearTimeout(next);clearTimeout(expiry);
   document.removeEventListener('visibilitychange',restore);window.removeEventListener('pageshow',restore);};
 },[surface,key,offset,archive,identity,enabled]);
 return {feed:enabled&&result?.key===identity?result.feed:undefined,error:enabled&&error};
}
