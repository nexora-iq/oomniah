import {useEffect,useRef,useState} from 'react';
import {prepareDocument} from '../agent-onboarding/api';
import {linkMediaEndpoint} from '../issuance/linkMediaUrl';
import {supabase} from '../supabase';
import type {DirectPhoto} from '../operations/DirectPhotos';
import {salesRpc,type SalesKind} from './api';
export function useSalesMedia(user:string,revision:string,kind:SalesKind){
 const state=useRef({batch:crypto.randomUUID() as string,photos:[] as DirectPhoto[],busy:false,generation:0});
 const [photos,setPhotos]=useState<DirectPhoto[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState(0);
 const clear=()=>{const s=state.current;s.generation++;s.photos.forEach(x=>URL.revokeObjectURL(x.preview));s.photos=[];s.batch=crypto.randomUUID();setPhotos([]);setError('');};
 useEffect(()=>{const s=state.current;s.generation++;clear();return()=>{s.generation++;s.photos.forEach(x=>URL.revokeObjectURL(x.preview));s.photos=[];};},[user]);
 async function upload(body:Blob,id:string,batch=state.current.batch){const {data}=await supabase.auth.getSession();if(data.session?.user.id!==user)throw Error('سجل الدخول مجدداً.');const r=await fetch(linkMediaEndpoint()+'/sales-media',{method:'POST',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000),headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'image/png','x-link-id':batch,'x-media-id':id,'x-media-kind':'photo','x-authority-revision':revision,'x-sales-kind':kind},body});const out=await r.json();if(!r.ok||out.id!==id)throw Error('تعذّر رفع الملف بأمان. أعد اختياره.');}
 async function run(job:()=>Promise<void>){if(state.current.busy)return;state.current.busy=true;setBusy(true);setError('');try{await align();await job();}catch(e){setError((e as Error).message);}finally{state.current.busy=false;setBusy(false);}}
 const removeId=(id:string)=>salesRpc<void>('oomniah_sales_media_remove_v1',{p_revision:revision,p_kind:kind,p_id:id});
 async function align(){const {batch,photos}=state.current;if(photos.length) await salesRpc('oomniah_sales_photo_category_v1',{p_revision:revision,p_kind:kind,p_batch:batch,p_photos:photos.map(photo=>photo.id)});}
 const select=(files:File[],limit:number)=>run(async()=>{if(state.current.photos.length+files.length>limit)throw Error('تجاوزت عدد الصور المسموح.');const generation=state.current.generation;for(const file of files){const png=await prepareDocument(file),id=crypto.randomUUID();if(generation!==state.current.generation)return;await upload(png,id);if(generation!==state.current.generation)return;state.current.photos=[...state.current.photos,{id,name:file.name,preview:URL.createObjectURL(png),body:png}];setPhotos(state.current.photos);}});
 const remove=(photo:DirectPhoto)=>run(async()=>{await removeId(photo.id);state.current.photos=state.current.photos.filter(x=>x.id!==photo.id);URL.revokeObjectURL(photo.preview);setPhotos(state.current.photos);});
 function restore(batch:string,photos:DirectPhoto[]){clear();state.current.batch=batch;state.current.photos=photos;setPhotos(photos);}
 function move(id:string,delta:number){const next=[...state.current.photos],from=next.findIndex(photo=>photo.id===id),to=from+delta;if(from<0||to<0||to>=next.length)return;[next[from],next[to]]=[next[to],next[from]];state.current.photos=next;setPhotos(next);}
 async function apply(next: (DirectPhoto & {file?: File})[]) {
  const s=state.current;
  if(s.busy)throw Error('انتظر اكتمال رفع الصور.');
  s.busy=true;setBusy(true);setProgress(0);
  const {batch,generation}=s;
  const created: DirectPhoto[]=[];
  const attempted: string[]=[];
  const verifyDraft=()=>{if(s.batch!==batch||s.generation!==generation)throw Error('تغيرت جلسة المسودة. أعد فتح الصور.');};
  try {
   await align();
   const files=next.filter(photo=>photo.file).length;
   for(const photo of next) {
    if(!photo.file)continue;
    try {
     const body=await prepareDocument(photo.file);
     verifyDraft();
     attempted.push(photo.id);
     await upload(body,photo.id,batch);
     verifyDraft();
     created.push({id:photo.id,name:photo.name,preview:URL.createObjectURL(body),body});
     setProgress(Math.round(created.length*100/files));
    } catch {throw Error('تعذّر رفع '+photo.name+'. أعد المحاولة أو أزل هذه الصورة.');}
   }
   verifyDraft();
   const retained=new Set(next.map(photo=>photo.id));
   const removed=s.photos.filter(photo=>!retained.has(photo.id));
   const updated=next.map(photo=>created.find(item=>item.id===photo.id)??s.photos.find(item=>item.id===photo.id)??photo);
   s.photos=updated;setPhotos(updated);
   for(const photo of removed)URL.revokeObjectURL(photo.preview);
   await Promise.allSettled(removed.map(photo=>removeId(photo.id)));
  } catch (failure) {
   for(const photo of created)URL.revokeObjectURL(photo.preview);
   await Promise.allSettled(attempted.map(removeId));
   throw failure;
  } finally {s.busy=false;setBusy(false);}
 }
 return{photos,busy,error,progress,select,remove,clear,restore,move,align,apply,payload:()=>({photo_batch:state.current.batch,photo_ids:state.current.photos.map(x=>x.id)})};
}
