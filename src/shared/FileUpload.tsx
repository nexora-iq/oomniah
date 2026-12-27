import {useEffect,useId,useRef,useState} from 'react';
import {Upload,RefreshCw,Trash2,Music2} from 'lucide-react';
import {validateMp3} from '../theme-runtime/media/validateMp3';
import './inputs.css';
type Props={title:string;description?:string;kind:'image'|'audio';maxBytes:number;multiple?:boolean;file?:File|null;busy?:boolean;name?:string;required?:boolean;buttonClassName?:string;clearClassName?:string;onFiles:(files:File[])=>void|Promise<void>;onClear?:()=>void};
export async function checkUpload(file:File,kind:'image'|'audio',maxBytes:number){
 if(!file.size||file.size>maxBytes)throw Error('حجم الملف يتجاوز الحد المسموح: '+(maxBytes/1048576)+' ميغابايت.');
 if(kind==='audio'){if(!(await validateMp3(file)).valid)throw Error('اختر ملف MP3 صالحاً.');return;}
 if(!['image/png','image/jpeg'].includes(file.type))throw Error('نوع الملف غير مدعوم. اختر صورة JPEG أو PNG.');
 const b=new Uint8Array(await file.slice(0,8).arrayBuffer());const valid=file.type==='image/png'?b.length===8&&[137,80,78,71,13,10,26,10].every((n,i)=>b[i]===n):b[0]===255&&b[1]===216&&b[2]===255;
 if(!valid)throw Error('محتوى الصورة غير صالح. اختر صورة أخرى.');
}
export default function FileUpload({title,description,kind,maxBytes,multiple=false,file,busy=false,name,required=false,buttonClassName='aw-button aw-secondary',clearClassName='aw-text-button',onFiles,onClear}:Props){
 const id=useId(),input=useRef<HTMLInputElement>(null),[error,setError]=useState(''),[working,setWorking]=useState(false),[preview,setPreview]=useState('');
 useEffect(()=>{if(!file){setPreview('');return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);
 return <div className="om-file-upload" aria-busy={busy||working}><span className="om-file-icon">{kind==='audio'?<Music2/>:<Upload/>}</span><div><label htmlFor={id} className="om-file-title">{title}</label>{description&&<p className="om-file-description">{description}</p>}</div>
  <input ref={input} id={id} className="om-file-native" type="file" tabIndex={-1} name={name} accept={kind==='image'?'image/png,image/jpeg':'.mp3,audio/mpeg'} multiple={multiple} disabled={busy||working} aria-label={title} aria-required={required&&!file} onChange={e=>{const files=Array.from(e.target.files??[]);e.currentTarget.value='';if(!files.length)return;setWorking(true);setError('');void(async()=>{try{for(const f of files)await checkUpload(f,kind,maxBytes);await onFiles(files);}catch(failure){setError((failure as Error).message||'تعذر اختيار الملف. حاول مجدداً.');}finally{setWorking(false);}})();}}/>
  {file&&<div className="om-file-selected">{kind==='image'&&preview?<img src={preview} alt="معاينة الصورة المختارة"/>:preview?<audio src={preview} controls preload="metadata"/>:null}<span dir="auto">{file.name}</span><small>{Math.ceil(file.size/1024).toLocaleString('en-US')} KB</small></div>}
  <div className="om-file-actions"><button type="button" className={buttonClassName} disabled={busy||working} onClick={()=>input.current?.click()}>{file?<RefreshCw/>:<Upload/>}{file?'استبدال الملف':kind==='image'?(multiple?'اختيار صور':'اختيار صورة'):'اختيار MP3'}</button>{file&&onClear&&<button type="button" className={clearClassName} disabled={busy||working} onClick={()=>{setError('');onClear();}}><Trash2/>حذف الملف</button>}</div>
  {(busy||working)&&<p role="status">{busy?'جارٍ رفع الملف وحفظه…':'جارٍ التحقق من الملف…'}</p>}{error&&<p className="aw-alert" role="alert">{error}</p>}
 </div>;
}
