import {useEffect,useRef,useState} from 'react';
import {ArrowDownToLine,Copy,Link2,Share2,X} from 'lucide-react';
import {archiveImages,downloadKeepsake,type ShareSelection} from '../giftKeepsake';
import {personalSelection,renderStoryPage,renderStoryPages,storyPageCount,type StoryCardGift} from './storyCard';

const privateSelection={names:false,message:false,photos:false};

function useStoryPicture(gift:StoryCardGift,selection:ShareSelection,index:number){
 const [render,setRender]=useState<{gift:StoryCardGift;selection:ShareSelection;index:number;picture?:{url:string;blob:Blob};error?:string}>();
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  const task=new AbortController();
  let url:string|undefined;
  void renderStoryPage(gift,selection,index,task.signal).then(blob=>{
   if(task.signal.aborted)return;
   url=URL.createObjectURL(blob);
   setRender({gift,selection,index,picture:{url,blob}});
  },()=>{
   if(!task.signal.aborted)setRender({gift,selection,index,error:'ما قدرنا نجهّز البطاقة. أعد المحاولة.'});
  });
  return ()=>{task.abort();if(url)URL.revokeObjectURL(url);};
 },[gift,selection,index,retry]);
 const result=render?.gift===gift&&render?.selection===selection&&render?.index===index?render:undefined;
 return {picture:result?.picture,error:result?.error,retry:()=>{setRender(undefined);setRetry(value=>value+1);}};
}

function useStoryArchive(gift:StoryCardGift,selection:ShareSelection,filename:string){
 const exporting=useRef<AbortController>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>()=>{exporting.current?.abort();},[]);
 async function save(){
  const task=new AbortController();
  if(exporting.current)return;
  exporting.current=task;
  setBusy(true);setError('');
  try{
   const blob=await archiveImages(renderStoryPages(gift,selection,task.signal),filename);
   if(!task.signal.aborted)downloadKeepsake(blob,filename+'.zip');
  }catch{if(!task.signal.aborted)setError('ما قدرنا نحفظ كل البطاقات. جرّب مرة ثانية.');}
  finally{
   exporting.current=null;
   if(!task.signal.aborted)setBusy(false);
  }
 }
 return {busy,error,save};
}

function PageNav({index,total,onChange,disabled}:{index:number;total:number;onChange:(page:number)=>void;disabled?:boolean}){
 if(total<=1)return null;
 return <div className="kv-page-nav">
  <button type="button" disabled={index===0||disabled} onClick={()=>onChange(index-1)}>البطاقة السابقة</button>
  <span dir="ltr" aria-live="polite">{index+1} / {total}</span>
  <button type="button" disabled={index+1>=total||disabled} onClick={()=>onChange(index+1)}>البطاقة التالية</button>
 </div>;
}

export function PersonalStory({gift}:{gift:StoryCardGift}){
 const [index,setIndex]=useState(0);
 const {picture,error,retry}=useStoryPicture(gift,personalSelection,index);
 const archive=useStoryArchive(gift,personalSelection,'oomnia-keepsake');
 const total=storyPageCount(gift,personalSelection);
 return <div className="kv-personal-story" aria-label="معاينة التذكار الشخصي">
  {picture&&<img className="kv-story-preview" src={picture.url} alt={'معاينة التذكار '+(index+1)+' من '+total}/>}
  {!picture&&!error&&<p role="status">نجهّز تذكارك…</p>}
  {error&&<button className="kv-text" type="button" onClick={retry}>أعد تجهيز التذكار</button>}
  <PageNav index={index} total={total} onChange={setIndex} disabled={archive.busy}/>
  <button type="button" className="kv-action" disabled={!picture||archive.busy}
   onClick={()=>{if(picture)downloadKeepsake(picture.blob,'oomnia-keepsake-'+(index+1)+'.png');}}>
   <ArrowDownToLine size={18}/> حفظ التذكار كصورة
  </button>
  {total>1&&<button type="button" className="kv-text" disabled={archive.busy} onClick={()=>void archive.save()}>
   {archive.busy?'نجهّز كل البطاقات…':'حفظ كل البطاقات'}
  </button>}
  {archive.error&&<p role="alert">{archive.error}</p>}
 </div>;
}

export function StoryDialog({gift,onClose}:{gift:StoryCardGift;onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [selection,setSelection]=useState<ShareSelection>(privateSelection),[index,setIndex]=useState(0);
 const {picture,error,retry}=useStoryPicture(gift,selection,index);
 const archive=useStoryArchive(gift,selection,'oomnia-story');
 const total=storyPageCount(gift,selection);
 useEffect(()=>{
  const dialog=ref.current;
  dialog?.showModal();
  return ()=>dialog?.close();
 },[]);
 function toggle(key:keyof ShareSelection){
  setIndex(0);
  setSelection(value=>({...value,[key]:!value[key]}));
 }
 function filename(){return 'oomnia-story-'+(index+1)+'.png';}
 async function share(){
  if(!picture)return;
  const file=new File([picture.blob],filename(),{type:'image/png'});
  if(navigator.share&&navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file]});return;}
   catch(error){if(error instanceof DOMException&&error.name==='AbortError')return;}
  }
  downloadKeepsake(picture.blob,file.name);
 }
 return <dialog ref={ref} className="kv-dialog kv-story-dialog" aria-labelledby="kv-story-title"
  onCancel={event=>{event.preventDefault();onClose();}}>
  <header><h2 id="kv-story-title">بطاقة المشاركة</h2><button type="button" autoFocus aria-label="إغلاق المعاينة" onClick={onClose}><X/></button></header>
  <fieldset disabled={archive.busy}>
   <legend>شنو تحب يظهر بالبطاقة؟</legend>
   <label><input type="checkbox" checked={selection.names} onChange={()=>toggle('names')}/> الأسماء</label>
   {gift.message&&<label><input type="checkbox" checked={selection.message} onChange={()=>toggle('message')}/> مقتطف من الرسالة</label>}
   {gift.photos.length>0&&<label><input type="checkbox" checked={selection.photos} onChange={()=>toggle('photos')}/> الصور</label>}
  </fieldset>
  {picture&&<img className="kv-story-preview" src={picture.url} alt={'بطاقة الذكرى '+(index+1)+' من '+total}/>}
  {!picture&&!error&&<p role="status">نجهّز بطاقتك…</p>}
  {error&&<><p role="alert">{error}</p><button type="button" className="kv-text" onClick={retry}>إعادة المحاولة</button></>}
  <PageNav index={index} total={total} onChange={setIndex} disabled={archive.busy}/>
  {picture&&<div className="kv-dialog-actions">
   <button type="button" className="kv-action" disabled={archive.busy} onClick={()=>downloadKeepsake(picture.blob,filename())}><ArrowDownToLine size={17}/> حفظ الصورة</button>
   <button type="button" className="kv-action kv-secondary" disabled={archive.busy} onClick={()=>void share()}><Share2 size={17}/> مشاركة الصورة</button>
  </div>}
  {total>1&&<button type="button" className="kv-text" disabled={archive.busy} onClick={()=>void archive.save()}>
   {archive.busy?'نجهّز كل البطاقات…':'حفظ كل البطاقات'}
  </button>}
  {archive.error&&<p role="alert">{archive.error}</p>}
 </dialog>;
}

export function LinkDialog({url,isSample,copyFirst,onClose}:{url:string;isSample:boolean;copyFirst:boolean;onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),field=useRef<HTMLInputElement>(null);
 const [copied,setCopied]=useState(false);
 useEffect(()=>{
  const dialog=ref.current;
  dialog?.showModal();
  return ()=>dialog?.close();
 },[]);
 async function copy(){
  try{await navigator.clipboard.writeText(url);setCopied(true);}
  catch{field.current?.focus();field.current?.select();}
 }
 async function share(){
  if(navigator.share){
   try{await navigator.share({url});return;}
   catch(error){if(error instanceof DOMException&&error.name==='AbortError')return;}
  }
  await copy();
 }
 return <dialog ref={ref} className="kv-dialog kv-link-dialog" aria-labelledby="kv-link-title" onCancel={event=>{event.preventDefault();onClose();}}>
  <header><h2 id="kv-link-title">{isSample?'رابط المعاينة':'رابط الهدية'}</h2><button type="button" aria-label="إغلاق الرابط" onClick={onClose}><X/></button></header>
  <p><Link2 size={18} aria-hidden="true"/> {isSample?'هذا رابط معاينة محلية.':'اللي يحصل على رابط الهدية يقدر يفتحها.'}</p>
  <input ref={field} dir="ltr" aria-label={isSample?'رابط المعاينة':'رابط الهدية'} value={url} readOnly onFocus={event=>event.currentTarget.select()}/>
  <div className="kv-dialog-actions">
   <button type="button" autoFocus={copyFirst} className="kv-action" onClick={()=>void copy()}><Copy size={17}/> نسخ الرابط</button>
   <button type="button" autoFocus={!copyFirst} className="kv-action kv-secondary" onClick={()=>void share()}><Share2 size={17}/> مشاركة الرابط</button>
  </div>
  {copied&&<p role="status">تم نسخ الرابط.</p>}
 </dialog>;
}
