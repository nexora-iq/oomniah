import {useEffect,useRef,useState} from 'react';
import {supabase} from '../supabase';
import type {DirectPhoto} from '../operations/DirectPhotos';

export type DraftRow={id:string;name:string;version:number;created_at:string;updated_at:string;theme_id?:string};
export type Draft<T>=DraftRow&{content:T;photo_ids:string[]};
type Media={photo_batch?:string;photo_ids?:string[]};
function draftJson(content:unknown,media:Media){
 return JSON.stringify({content,batch:media.photo_batch,photos:media.photo_ids??[]},(_key,value:unknown)=>{
  if(value===null||typeof value!=='object'||Array.isArray(value))return value;
  const fields=value as Record<string,unknown>;
  return Object.fromEntries(Object.keys(fields).sort().map(key=>[key,fields[key]]));
 });
}
export type DraftAccess={revision:string;account?:string};
const messages:Record<string,string>={
 DRAFT_CONFLICT:'تم تعديل المسودة من جلسة أخرى. افتحها من القائمة لتحميل التعديلات الأخيرة.',
 DRAFT_MEDIA_UNAVAILABLE:'بعض الصور لم تعد متاحة. راجع الصور ثم أعد الحفظ.',
 DRAFT_MEDIA_LIMIT:'تعذّر تجهيز صور المسودة. وصل الحساب إلى حد الصور المؤقتة.',
 DRAFT_LIMIT:'وصلت إلى حد 50 مسودة. احذف مسودة غير لازمة أولاً.',
 DRAFT_NOT_FOUND:'هذه المسودة لم تعد متاحة لحسابك.',
};

export async function workingDraft<T>(access:DraftAccess,action:string,input:Record<string,unknown>={},signal?:AbortSignal):Promise<T>{
 const query=supabase.rpc('oomniah_gift_working_drafts_v1',{p_revision:access.revision,p_account:access.account??null,p_action:action,p_input:input});
 const {data,error}=await (signal?query.abortSignal(signal):query);
 if(error)throw Object.assign(Error(messages[error.message]??'تعذّر إكمال إجراء المسودة. تحقق من اتصالك وصلاحية الحساب.'),{code:error.message});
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

export function useWorkingDraft<T>(access:DraftAccess,content:T,media:Media,paused=false){
 const [active,setActive]=useState<DraftRow>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const current=useRef<DraftRow|undefined>(undefined),last=useRef(''),inFlight=useRef<Promise<void>|null>(null),conflict=useRef(false);
 const createId=useRef('');
 const value=draftJson(content,media);
 const latest=useRef(value);latest.current=value;
 const allowed=useRef(!paused);allowed.current=!paused;
 const opened=useRef(0);

 useEffect(()=>()=>{opened.current++;},[]);
 async function save(name?:string){
  const running=inFlight.current;
  if(running){await running;if(inFlight.current&&inFlight.current!==running)return;}
  if(inFlight.current===running)inFlight.current=null;
  if(conflict.current||!allowed.current)return;
  const previous=current.current;
  if(!previous&&!name)return;
  const snapshot=latest.current;
  if(!name&&last.current===snapshot)return;
  const generation=opened.current;
  const operation=(async()=>{
   setBusy(true);setError('');
   try{
    const id=previous?.id??(createId.current||=crypto.randomUUID());
    const row=await workingDraft<DraftRow>(access,'save',{...JSON.parse(snapshot),id,name:name??previous?.name,version:previous?.version});
    if(generation!==opened.current)return;
    last.current=snapshot;current.current=row;setActive(row);
   }catch(failure){
    if(generation!==opened.current)return;
    conflict.current=(failure as {code?:string}).code==='DRAFT_CONFLICT';
    setError((failure as Error).message);
   }finally{if(generation===opened.current)setBusy(false);}
  })();
  inFlight.current=operation;
  try{await operation;}finally{if(inFlight.current===operation)inFlight.current=null;}
 }
 useEffect(()=>{
  if(!active||paused||value===last.current||conflict.current)return;
  const timer=setTimeout(()=>void save(),850);
  return()=>clearTimeout(timer);
  // Save uses the latest snapshot and server version at the time it runs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[value,active?.version,paused]);
 function bind(row:DraftRow,snapshot:T,initialMedia:Media){
  opened.current++;conflict.current=false;createId.current='';current.current=row;
  last.current=draftJson(snapshot,initialMedia);
  setActive(row);setBusy(false);setError('');
 }
 function detach(){
  opened.current++;conflict.current=false;createId.current='';current.current=undefined;last.current='';
  setActive(undefined);setError('');setBusy(false);
 }
 async function finish(){
  allowed.current=false;
  await inFlight.current;
  const draft=current.current;
  detach();
  if(draft)await workingDraft(access,'delete',{id:draft.id,version:draft.version}).catch(()=>{});
 }
 return {active,busy,error,save,bind,detach,finish};
}
