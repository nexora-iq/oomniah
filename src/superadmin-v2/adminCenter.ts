import {useCallback,useEffect,useState} from 'react';
import {supabase} from '../supabase';
import {boundedRequest,readFailureMessage,retryRead} from '../shared/requestReliability';
export const categories={payments:'تأكيد المدفوعات',fill_payments:'تأكيد المدفوعات',settlements:'تسديد مستحقات أمنية',withdrawals:'سحب أرباح الوكلاء',applications:'انضمام الوكلاء',documents:'مراجعة المستمسكات',recoveries:'استعادة الحسابات',followups:'روابط بانتظار التعبئة'} as const;
export type Category=keyof typeof categories;
export type CenterFilters={kind:string;state:string;search:string;offset:number;sort:string;from:string;to:string};
export const initialFilters:CenterFilters={kind:'',state:'pending',search:'',offset:0,sort:'oldest',from:'',to:''};
export type WorkItem={kind:Category;id:string;account_id:string|null;parent_id:string|null;title:string;state:string;pending:boolean;created_at:string;handled_by:string|null;handler_name:string|null;handled_at:string|null;result:string|null;amount_iqd:string|null;allowed_operations?:string[];link_type?:string;contact_phone?:string;account_name?:string;customer_contact?:string;user_id?:string;method?:string;source?:string;proof_id?:string;platform_due_iqd?:string;available_iqd?:string;reserved_iqd?:string;destination_name?:string;can_view_financial_proof?:boolean};
type Totals=Record<string,string|number|boolean|null>;
export type CenterData={name?:string;as_of:string;counts:Partial<Record<Category|'expirations',number>>;categories:Category[];rows?:WorkItem[];total?:number;has_more?:boolean;
 period?:{from:string;to:string};financial?:null|{totals:Totals;previous:Totals;issued_iqd:string;receipts_iqd:string;direct_iqd:string;agent_iqd:string};
 orders?:Record<string,number>|null;gifts?:{active:number;expired:number;waiting:number}|null;active_agents?:number|null;
 series?:{day:string;sales_iqd:string}[]|null;recent?:{id:string;at:string;kind:string;sales_iqd:string;name:string;direct:boolean}[]|null};
export type CenterResource={data?:CenterData;error:string;loading:boolean;refresh:()=>void};
export function useAdminCenter(revision:string,user:string,view:'home'|'queue'|'counts',filters:CenterFilters,from:string,to:string):CenterResource{
 const [result,setResult]=useState<{key:string;data?:CenterData;error:string;loading:boolean}>({key:'',error:'',loading:true});
 const [retry,setRetry]=useState(0);const refresh=useCallback(()=>setRetry(n=>n+1),[]);
 const key=JSON.stringify([user,revision,view,view==='queue'?filters:null,view==='home'?[from,to]:null]);
 useEffect(()=>{
  if(!revision||!user)return;
  let live=true,sequence=0,lastCompleted=0,controller:AbortController|undefined;
  const load=async()=>{
   if(controller)return;
   controller=new AbortController();const current=++sequence;
   setResult(previous=>previous.key===key?{...previous,loading:true}:{key,error:'',loading:true});
   try{
    const parent=controller.signal;
    const data=await retryRead(()=>boundedRequest(async signal=>{
     const r=await supabase.rpc('oomniah_admin_workfeed_v2',{p_revision:revision,p_view:view,
      ...(view==='queue'?{p_kind:filters.kind,p_state:filters.state,p_search:filters.search,p_offset:filters.offset,p_sort:filters.sort,p_from:filters.from||null,p_to:filters.to||null}:{}),
      ...(view==='home'?{p_from:from,p_to:to}:{})}).abortSignal(signal);
     if(r.error||!r.data||!Array.isArray(r.data.categories)||!r.data.counts)
      throw Object.assign(Error('CENTER_READ_FAILED'),{status:r.error?r.status:502,code:r.error?.code});
     return r.data as CenterData;
    },9000,parent),{signal:parent,delays:[600]});
    if(live&&sequence===current)setResult({key,data,error:'',loading:false});
   }catch(error){if(live&&sequence===current)setResult(previous=>({...previous,key,error:readFailureMessage(error)??'تعذر تحديث المهام. حاول مجدداً.',loading:false}));}
   finally{controller=undefined;lastCompleted=Date.now();}
  };
  void load();
  const changed=()=>{if(!document.hidden&&navigator.onLine)void load();};
  const focus=()=>{if(Date.now()-lastCompleted>=6000)changed();};
  const timer=setInterval(focus,60000);
  window.addEventListener('focus',focus);window.addEventListener('online',changed);window.addEventListener('oomniah-notification-arrived',focus);window.addEventListener('oomniah:records-changed',changed);document.addEventListener('visibilitychange',focus);
  return()=>{live=false;sequence++;controller?.abort();clearInterval(timer);window.removeEventListener('focus',focus);window.removeEventListener('online',changed);window.removeEventListener('oomniah-notification-arrived',focus);window.removeEventListener('oomniah:records-changed',changed);document.removeEventListener('visibilitychange',focus);};
 },[key,retry,user,revision,view,filters.kind,filters.state,filters.search,filters.offset,filters.sort,filters.from,filters.to,from,to]);
 return result.key===key?{...result,refresh}:{error:'',loading:true,refresh};
}
export function baghdadGreeting(at:Date){
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baghdad',hour:'numeric',hourCycle:'h23'}).format(at));
 return hour>=5&&hour<12?'صباح الخير':hour>=12&&hour<18?'طاب نهارك':'مساء الخير';
}
export function changePercent(current:string,previous:string){
 if(!/^-?\d+$/.test(current)||! /^-?\d+$/.test(previous))return null;
 const c=BigInt(current),p=BigInt(previous);if(p===0n)return c===0n?'0%':null;
 return (Number((c-p)*10000n/(p<0n?-p:p))/100).toLocaleString('ar-IQ-u-nu-latn')+'%';
}
