import {useEffect,useId,useRef,useState} from 'react';
import {Button,Modal} from '../admin-experience/ui';
import {MAX_MP3_BYTES} from '../theme-runtime/media/validateMp3';
import {uploadMusic} from './api';

export default function MusicUpload({onDone,onClose}:{onDone:(id:string)=>void;onClose:()=>void}){
 const form=useRef<HTMLFormElement>(null),fileId=useId();
 const [file,setFile]=useState<File>(),[preview,setPreview]=useState(''),[progress,setProgress]=useState<number>(),[error,setError]=useState('');
 const locked=useRef(false);
 useEffect(()=>{if(!file){setPreview('');return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);
 async function upload(){
  if(!file||!form.current||locked.current||!form.current.reportValidity())return;
  locked.current=true;setProgress(0);setError('');
  const input=new FormData(form.current);
  try{
   const result=await uploadMusic(file,{name:input.get('name'),artist:input.get('artist'),category:input.get('category'),tags:String(input.get('tags')??'').split(/[،,]/).map(s=>s.trim()).filter(Boolean)},setProgress);
   if(result.duplicate)setError('هذا الملف موجود بالفعل في المكتبة. ابحث عنه بالاسم لاختياره.');else onDone(result.id);
  }catch(failure){setError((failure as Error).message);}
  finally{locked.current=false;setProgress(undefined);}
 }
 return <Modal title="إضافة أغنية للمكتبة" onClose={onClose} closeDisabled={progress!==undefined} dismissOnBackdrop={false}>
  <form ref={form} id={fileId} className="om-music-form" onSubmit={event=>{event.preventDefault();event.stopPropagation();void upload();}}>
   <label>ملف MP3<input type="file" accept=".mp3,audio/mpeg" required disabled={progress!==undefined} onChange={event=>{
    const selected=event.target.files?.[0];const oversized=!!selected&&selected.size>MAX_MP3_BYTES;
    setFile(oversized?undefined:selected);setError(oversized?'حجم الأغنية يتجاوز 15 ميغابايت.':'');
   }}/></label>
   <label>اسم الأغنية<input name="name" maxLength={160} placeholder="من بيانات الملف إن توفرت"/></label>
   <label>اسم الفنان<input name="artist" maxLength={160}/></label>
   <label>التصنيف<input name="category" maxLength={80}/></label>
   <label>الوسوم (اختياري)<input name="tags" maxLength={480}/></label>
   {preview&&<audio controls preload="metadata" src={preview} aria-label="معاينة الملف قبل الحفظ"/>}
   {progress!==undefined&&<label role="status">{progress===100?'جارٍ التحقق والحفظ…':'الرفع · '+progress+'%'}<progress max={100} value={progress}/></label>}
   {error&&<p role="alert">{error}</p>}
   <Button type="submit" disabled={!file} busy={progress!==undefined}>{error?'إعادة محاولة الرفع':'رفع وحفظ'}</Button>
  </form>
 </Modal>;
}
