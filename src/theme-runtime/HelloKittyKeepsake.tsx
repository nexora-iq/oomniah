import {useEffect,useRef,useState} from 'react';
import {archiveKeepsakePages,downloadKeepsake,renderKeepsakePages,renderStoryCard,type Keepsake,type ShareSelection} from './giftKeepsake';

const initialSelection={names:false,message:false,photos:false};

export default function HelloKittyKeepsake({kind,gift,onClose}:{kind:'keep'|'share';gift:Keepsake;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [selection,setSelection]=useState<ShareSelection>(initialSelection);
 const [story,setStory]=useState<{url:string;blob:Blob}>();
 const [page,setPage]=useState<{url:string;blob:Blob;index:number;total:number}>();
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false),[archiving,setArchiving]=useState(false);
 const iterator=useRef<ReturnType<typeof renderKeepsakePages>>(null);
 const revision=useRef(0);
 useEffect(()=>{
  const modal=dialog.current;
  modal?.showModal();
  return ()=>modal?.close();
 },[]);
 useEffect(()=>{
  if(kind!=='share')return;
  let active=true;
  let objectUrl:string|undefined;
  setStory(undefined);setError('');
  void renderStoryCard(gift,selection).then(blob=>{
   if(!active)return;objectUrl=URL.createObjectURL(blob);setStory({blob,url:objectUrl});
  },()=>{if(active)setError('تعذّر تجهيز البطاقة. جرّب إخفاء الصورة وأعد المحاولة.');});
  return ()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[gift,kind,selection]);
 useEffect(()=>{
  if(kind!=='keep')return;
  iterator.current=renderKeepsakePages(gift);
  void nextPage();
  return ()=>{revision.current++;void iterator.current?.return(undefined);iterator.current=null;};
 },[gift,kind]);
 useEffect(()=>()=>{if(page)URL.revokeObjectURL(page.url);},[page]);
 async function nextPage(){
  if(!iterator.current)return;
  const current=++revision.current;setBusy(true);setError('');
  try{
   const result=await iterator.current.next();
   if(current===revision.current&&!result.done){const card=result.value;setPage({...card,url:URL.createObjectURL(card.blob)});}
  }catch{if(current===revision.current)setError('تعذّر تجهيز الرسالة للحفظ.');}
  finally{if(current===revision.current)setBusy(false);}
 }
 async function saveAll(){
  const current=revision.current;setArchiving(true);setError('');
  try{
   const archive=await archiveKeepsakePages(gift);
   if(current===revision.current)downloadKeepsake(archive,'oomnia-letter.zip');
  }catch{if(current===revision.current)setError('تعذّر حفظ كل صفحات الرسالة.');}
  finally{if(current===revision.current)setArchiving(false);}
 }
 async function share(){
  if(!story)return;
  const file=new File([story.blob],'oomnia-story.png',{type:'image/png'});
  if(typeof navigator.share==='function'&&navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file]});return;}
   catch(reason){if(reason instanceof DOMException&&reason.name==='AbortError')return;}
  }
  downloadKeepsake(story.blob,file.name);
 }
 const shareable=!!story&&typeof navigator.share==='function'&&!!navigator.canShare?.({files:[new File([story.blob],'oomnia-story.png',{type:'image/png'})]});
 return <dialog className="hk-dialog" ref={dialog} onCancel={event=>{event.preventDefault();onClose();}} aria-label={kind==='share'?'معاينة بطاقة المشاركة':'حفظ الرسالة'}>
  <header><h2>{kind==='share'?'شارك لحظتك':'احتفظ برسالتك'}</h2><button type="button" onClick={onClose} aria-label="إغلاق">×</button></header>
  {kind==='share'?<>
   <div className="hk-choices">
    <label><input type="checkbox" checked={selection.names} onChange={event=>{setStory(undefined);setSelection({...selection,names:event.target.checked});}}/>الأسماء</label>
    {!!gift.message&&<label><input type="checkbox" checked={selection.message} onChange={event=>{setStory(undefined);setSelection({...selection,message:event.target.checked});}}/>مقتطف الرسالة</label>}
    {!!gift.photos.length&&<label><input type="checkbox" checked={selection.photos} onChange={event=>{setStory(undefined);setSelection({...selection,photos:event.target.checked});}}/>الصورة الأولى</label>}
   </div>
   {story&&<><img alt="معاينة بطاقة الستوري" src={story.url}/><button type="button" className="hk-pill" onClick={()=>void share()}>{shareable?'مشاركة الصورة':'تنزيل الصورة'}</button>
    {shareable&&<button type="button" className="hk-text-button" onClick={()=>downloadKeepsake(story.blob,'oomnia-story.png')}>تنزيل الصورة أيضاً</button>}</>}
   {!story&&!error&&<p role="status">نجهّز بطاقتك…</p>}
  </>:<>
   {page&&<><img alt={'صفحة الرسالة '+page.index+' من '+page.total} src={page.url}/>
    <p>{page.index} / {page.total}</p>
    <button type="button" className="hk-pill" onClick={()=>downloadKeepsake(page.blob,'oomnia-letter-'+page.index+'.png')}>حفظ هذه الصفحة</button>
    {page.total>1&&<button type="button" className="hk-text-button" disabled={archiving||busy} onClick={()=>void saveAll()}>{archiving?'نجهّز الصفحات…':'حفظ الرسالة كاملة'}</button>}
    {page.index<page.total&&<button type="button" disabled={busy||archiving} className="hk-text-button" onClick={()=>void nextPage()}>الصفحة التالية</button>}</>}
   {busy&&<p role="status">نجهّز رسالتك…</p>}
  </>}
  {error&&<p role="alert">{error}</p>}
 </dialog>;
}
