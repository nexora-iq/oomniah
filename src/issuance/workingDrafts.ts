import {useEffect,useRef,useState} from 'react';
import {supabase,supabaseRpcRequest} from '../supabase';
import type {DirectPhoto} from '../operations/DirectPhotos';

export type DraftRow={id:string;name:string;version:number;created_at:string;updated_at:string;theme_id?:string;theme_name?:string;customer?:string;quoted_total_iqd?:number;kind?:string;can_confirm_payment?:boolean;issued_request_id?:string|null};
export type Draft<T>=DraftRow&{content:T;photo_ids:string[]};
type Media={photo_batch?:string;photo_ids?:string[]};
function draftJson(content:unknown,media:Media){
 return JSON.stringify({content,batch:media.photo_batch,photos:media.photo_ids??[]},(_key,value:unknown)=>{
  if(value===null||typeof value!=='object'||Array.isArray(value))return value;
  const fields=value as Record<string,unknown>;
  return Object.fromEntries(Object.keys(fields).sort().map(key=>[key,fields[key]]));
 });
}
export type DraftAccess={revision:string;account?:string;accessToken?:string};
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

// Only the opaque draft ID stays on the device. All content is protected by the draft RPC.
export function recentWorkingDraft(scope:string){
 try{
  const key='oomniah:working-draft:'+scope;
  const id=sessionStorage.getItem(key)??localStorage.getItem(key);
  return id&&uuid.test(id)?id:undefined;
 }catch{return undefined;}
}

function rememberDraft(scope:string,id:string){
 const key='oomniah:working-draft:'+scope;
 try{sessionStorage.setItem(key,id);localStorage.setItem(key,id);}catch{/* The draft still appears in the account's draft list. */}
}

export function forgetWorkingDraft(scope:string,id:string){
 const key='oomniah:working-draft:'+scope;
 try{for(const storage of [sessionStorage,localStorage])if(storage.getItem(key)===id)storage.removeItem(key);}catch{/* The next authorized lookup validates the ID. */}
}
const messages:Record<string,string>={
 DRAFT_CONFLICT:'تم تعديل المسودة من جلسة أخرى. افتحها من القائمة لتحميل التعديلات الأخيرة.',
 DRAFT_MEDIA_UNAVAILABLE:'بعض الصور لم تعد متاحة. راجع الصور ثم أعد الحفظ.',
 DRAFT_MEDIA_LIMIT:'تعذّر تجهيز صور المسودة. وصل الحساب إلى حد الصور المؤقتة.',
 DRAFT_LIMIT:'وصلت إلى حد 50 مسودة. احذف مسودة غير لازمة أولاً.',
 DRAFT_NOT_FOUND:'هذه المسودة لم تعد متاحة لحسابك.',
 DRAFT_ALREADY_ISSUED:'صدرت هدية لهذه المسودة. افتحها من القائمة لاستعادة الرابط.',
 DRAFT_SALES_RETAINED:'مسودات المبيعات محفوظة في سجل المسودات.',
 DRAFT_ARCHIVE_PROTECTED:'احتُفظ بالمسودة لأنها قديمة أو مرتبطة بإصدار سابق.',
};

function draftFailure(code:string,status?:number){
 return Object.assign(Error(messages[code]??'تعذّر إكمال إجراء المسودة. تحقق من اتصالك وصلاحية الحساب.'),{code,status});
}

export async function workingDraft<T>(access:DraftAccess,action:string,input:Record<string,unknown>={},signal?:AbortSignal,keepalive=false):Promise<T>{
 const args={p_revision:access.revision,p_account:access.account??null,p_action:action,p_input:input};
 if(access.accessToken){
  const response=await supabaseRpcRequest('oomniah_gift_working_drafts_v1',args,access.accessToken,{signal,keepalive});
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw draftFailure(data?.message??data?.code??'DRAFT_REQUEST_FAILED',response.status);
  return data as T;
 }
 const query=supabase.rpc('oomniah_gift_working_drafts_v1',args);
 const {data,error,status}=await (signal?query.abortSignal(signal):query);
 if(error)throw draftFailure(error.message,status);
 return data as T;
}

export async function loadDraftPhotos(access:DraftAccess,id:string,kind?:string){
 const batch=crypto.randomUUID();
 const staged=await workingDraft<{id:string;source:string}[]>(access,'stage',{id,batch,kind});
 const photos:DirectPhoto[]=[];
 try{
  for(const [index,item] of staged.entries()){
   const {bytes}=await workingDraft<{bytes:string}>(access,'photo',{id,photo:item.source});
   const body=Uint8Array.from(atob(bytes),c=>c.charCodeAt(0));
   photos.push({id:item.id,name:'صورة '+(index+1),preview:URL.createObjectURL(new Blob([body],{type:'image/png'}))});
  }
  return {batch,photos};
 }catch(error){photos.forEach(photo=>URL.revokeObjectURL(photo.preview));throw error;}
}

const saveRetryDelays=[500,1400];
const temporarySaveError=(failure:unknown)=>{
 const {name,status,code}=failure as {name?:string;status?:number;code?:string};
 return name==='TypeError'||name==='TimeoutError'||status===0||status===408||status===429||(status!==undefined&&status>=500)||
  ['PGRST000','PGRST001','PGRST002','PGRST003'].includes(code??'');
};

type Autosave={scope:string;edited:boolean;name:string;remember?:boolean;manual?:boolean};

export function useWorkingDraft<T>(access:DraftAccess,content:T,media:Media,paused:boolean,autosave:Autosave){
 const [active,setActive]=useState<DraftRow>(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[completed,setCompleted]=useState(0);
 const current=useRef<DraftRow|undefined>(undefined),last=useRef(''),inFlight=useRef<Promise<void>|null>(null),conflict=useRef(false);
 const createId=useRef(''),generation=useRef(0),finalized=useRef(false);
 const value=draftJson(content,media);
 const latest=useRef({value,access,paused,autosave});latest.current={value,access,paused,autosave};

 useEffect(()=>()=>{generation.current++;},[]);

 async function save(name?:string,leaving=false){
  const atStart=generation.current;
  const running=inFlight.current;
  if(running){
   if(leaving)return;
   await running;
   if(inFlight.current||atStart!==generation.current)return;
  }
  const {value:snapshot,access:authorized,paused:hold,autosave:mode}=latest.current;
  if(conflict.current||hold||finalized.current||!authorized.accessToken||(!current.current&&!name&&(mode.manual||!mode.edited)))return;
  if(!name&&last.current===snapshot)return current.current;
  if(leaving&&new TextEncoder().encode(snapshot).length>60000)return;
  const previous=current.current;
  const id=previous?.id??(createId.current||=crypto.randomUUID());
  const fields=JSON.parse(snapshot) as {content:T;batch?:string;photos:string[]};
  const draftName=name??previous?.name??mode.name;
  if(mode.remember!==false)rememberDraft(mode.scope,id);
  const operation=(async()=>{
   if(!leaving){setBusy(true);setError('');}
   for(let attempt=0;;attempt++){
    try{
     let row:DraftRow;
     try{
      row=await workingDraft<DraftRow>(authorized,'save',{...fields,id,name:draftName,version:previous?.version},
       leaving?undefined:AbortSignal.timeout(10000),leaving);
     }catch(failure){
      if((failure as {code?:string}).code!=='DRAFT_CONFLICT'||leaving)throw failure;
      // A lost save response may have already committed the exact snapshot.
      const saved=await workingDraft<Draft<T>>(authorized,'load',{id},AbortSignal.timeout(7000));
      if(saved.name!==draftName||draftJson(saved.content,{photo_batch:fields.batch,photo_ids:saved.photo_ids})!==snapshot)throw failure;
      row=saved;
     }
     if(atStart===generation.current){last.current=snapshot;current.current=row;setActive(row);setError('');}
     break;
    }catch(failure){
     if(atStart!==generation.current||leaving)break;
     if(!temporarySaveError(failure)||attempt>=saveRetryDelays.length){
      conflict.current=(failure as {code?:string}).code==='DRAFT_CONFLICT';
      setError((failure as Error).message);break;
     }
     await new Promise(resolve=>setTimeout(resolve,saveRetryDelays[attempt]));
     if(atStart!==generation.current||finalized.current)break;
    }
   }
  })();
  inFlight.current=operation;
  try{await operation;}finally{
   if(inFlight.current===operation)inFlight.current=null;
   if(atStart===generation.current&&!leaving){setBusy(false);if(last.current===snapshot)setCompleted(n=>n+1);}
  }
  return atStart===generation.current&&last.current===snapshot?current.current:undefined;
 }

 useEffect(()=>{
  if(autosave.manual||paused||!access.accessToken||(!active&&!autosave.edited)||value===last.current||conflict.current)return;
  const timer=setTimeout(()=>void save(),380);
  return()=>clearTimeout(timer);
 // The save callback reads the latest authorized snapshot and serialized server version.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[value,active?.version,paused,access.accessToken,autosave.edited,autosave.manual,completed]);
 useEffect(()=>{
  const online=()=>{if(!latest.current.autosave.manual)void save();};
  const leaving=()=>{if(document.hidden&&!latest.current.autosave.manual)void save(undefined,true);};
  window.addEventListener('online',online);window.addEventListener('pagehide',leaving);
  document.addEventListener('visibilitychange',leaving);
  return()=>{window.removeEventListener('online',online);window.removeEventListener('pagehide',leaving);document.removeEventListener('visibilitychange',leaving);};
  // The event callbacks read the current authorized snapshot from the ref.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);

 function bind(row:DraftRow,snapshot:T,initialMedia:Media){
  generation.current++;finalized.current=false;conflict.current=false;createId.current='';current.current=row;
  last.current=draftJson(snapshot,initialMedia);
  if(autosave.remember!==false)rememberDraft(autosave.scope,row.id);
  setActive(row);setBusy(false);setError('');
 }
 function detach(){
  const id=current.current?.id??createId.current;
  if(id&&autosave.remember!==false)forgetWorkingDraft(autosave.scope,id);
  latest.current={...latest.current,paused:true};
  generation.current++;finalized.current=false;conflict.current=false;createId.current='';current.current=undefined;last.current='';
  setActive(undefined);setError('');setBusy(false);
 }
 async function flush(){
  await save();
  return !conflict.current&&last.current===latest.current.value?current.current:undefined;
 }
 async function finish(){
  finalized.current=true;
  await inFlight.current;
  const draft=current.current;
  detach();finalized.current=true;
  if(draft)await workingDraft(latest.current.access,'delete',{id:draft.id,version:draft.version}).catch(()=>{});
 }
 return {active,busy,error,dirty:!finalized.current&&(autosave.edited||!!active)&&value!==last.current,save,flush,bind,detach,finish};
}
