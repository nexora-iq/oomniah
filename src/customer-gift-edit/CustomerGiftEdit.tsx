import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,Check,Gift,Image,Music2,Save,Trash2} from 'lucide-react';
import BrandLogo from '../brand/BrandLogo';
import {prepareDocument} from '../agent-onboarding/api';
import {giftPath} from '../issuance/giftToken';
import {giftMusicUrl} from '../music/api';
import {giftThemeCapabilities} from '../theme-management/definitions';
import {validateMp3} from '../theme-runtime/media/validateMp3';
import {captureEditToken,editMedia,editMessages,editRequest,type CustomerEditState,type GiftEditContent} from './api';
import './customer-edit.css';

type Upload={id:string;file:File;kind:'photo'|'song'};
type FormFields=Pick<GiftEditContent,'sender_name'|'recipient_name'|'recipient_gender'|'message'|'song_start_seconds'>;
type SongChoice='keep'|'clear'|'youtube'|'file';
const arabicNumber=new Intl.NumberFormat('ar-IQ-u-nu-arab');

function MediaPreview({token,id,file,song=false}:{token:string;id?:string;file?:File;song?:boolean}){
 const [url,setUrl]=useState(''),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  const abort=new AbortController();
  let preview='';
  setUrl('');setFailed(false);
  const source=file?Promise.resolve(file):id?editMedia(token,id,abort.signal):null;
  void source?.then(blob=>{
   if(!abort.signal.aborted){preview=URL.createObjectURL(blob);setUrl(preview);}
  }).catch(()=>{if(!abort.signal.aborted)setFailed(true);});
  return()=>{abort.abort();if(preview)URL.revokeObjectURL(preview);};
 },[token,id,file,retry]);
 if(failed)return <button type="button" className="ce-quiet" onClick={()=>setRetry(value=>value+1)}>إعادة تحميل المعاينة</button>;
 if(!url)return <span className="ce-preview-wait" role="status">جارٍ تجهيز المعاينة…</span>;
 return song?<audio controls preload="metadata" src={url} aria-label="معاينة الأغنية"/>:<img src={url} alt="معاينة صورة الهدية"/>;
}

function Balance({state}:{state:CustomerEditState}){
 return <section className="ce-balance">
  <div><strong>{arabicNumber.format(state.remaining)} من ٣</strong><span>تعديلات مجانية متبقية</span></div>
  {state.paid_ready&&<p><Check size={18}/> تعديل مدفوع واحد جاهز للحفظ</p>}
  <p>بعد استخدام التعديلات المجانية الثلاثة، كلفة كل تعديل كامل ٥٬٠٠٠ دينار</p>
 </section>;
}

function EditForm({initial,token,onReload}:{initial:CustomerEditState;token:string;onReload:()=>void}){
 const current=initial.content,cap=giftThemeCapabilities(initial.slug);
 const [state,setState]=useState(initial),[form,setForm]=useState<FormFields>(current);
 const [photos,setPhotos]=useState(current.photo_ids),[newPhotos,setNewPhotos]=useState<Upload[]>([]);
 const [songChoice,setSongChoice]=useState<SongChoice>('keep'),[song,setSong]=useState<Upload>();
 const [youtube,setYoutube]=useState(current.song_url),[error,setError]=useState(''),[progress,setProgress]=useState('');
 const [saved,setSaved]=useState(false),[stale,setStale]=useState(false),[waiting,setWaiting]=useState(false);
 const pending=useRef<Record<string,unknown>>(undefined),uploaded=useRef(new Set<string>()),lock=useRef(false);
 const canSave=state.remaining>0||state.paid_ready;
 const href=giftPath(initial.delivery_slug,initial.short_id);
 const set=<K extends keyof FormFields>(key:K,value:FormFields[K])=>setForm(old=>({...old,[key]:value}));
 const editPhoto=(index:number,file?:File)=>{
  if(file&&!['image/png','image/jpeg'].includes(file.type)){setError('اختر صورة بصيغة PNG أو JPEG.');return;}
  const id=file?crypto.randomUUID():undefined;
  if(file&&id)setNewPhotos(old=>[...old,{id,file,kind:'photo'}]);
  setPhotos(old=>index===old.length&&id?[...old,id]:old.flatMap((item,i)=>i===index?(id?[id]:[]):[item]));
  setError('');
 };
 function move(index:number,delta:number){
  setPhotos(old=>{
   const next=[...old],target=index+delta;
   if(target<0||target>=old.length)return old;
   [next[index],next[target]]=[next[target],next[index]];
   return next;
  });
 }
 async function refreshBalance(){
  if(lock.current)return;
  lock.current=true;setProgress('جارٍ التحقق من رصيد التعديلات…');setError('');
  try{
   const result=await editRequest(token,'open');
   if(result.state!=='ok'){setError(editMessages[result.state]);return;}
   if(result.version!==initial.version){setStale(true);setError(editMessages.stale);return;}
   setState(result);
  }catch{setError(editMessages.unavailable);}
  finally{lock.current=false;setProgress('');}
 }
 async function save(event:FormEvent){
  event.preventDefault();
  if(lock.current||stale||!canSave&&!pending.current)return;
  lock.current=true;setError('');
  try{
   if(!pending.current){
    if(songChoice==='youtube'&&!/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?|shorts\/|embed\/)|youtu\.be\/)/.test(youtube.trim()))throw Error(editMessages.invalid_song);
    if(songChoice==='file'&&(!song||song.file.size>3*1024*1024||!(await validateMp3(song.file)).valid))throw Error(editMessages.invalid_song);
    const files=[...newPhotos.filter(item=>photos.includes(item.id)),...(songChoice==='file'&&song?[song]:[])];
    for(let i=0;i<files.length;i++){
     const file=files[i];
     if(uploaded.current.has(file.id))continue;
     setProgress('جارٍ رفع الملف '+arabicNumber.format(i+1)+' من '+arabicNumber.format(files.length)+'…');
     const body=file.kind==='photo'?await prepareDocument(file.file):new Blob([file.file],{type:'audio/mpeg'});
     const result=await editRequest(token,'upload',{}, {...file,body});
     if(result.state!=='ok')throw Error(editMessages[result.state]??editMessages.unavailable);
     uploaded.current.add(file.id);
    }
    const content:Partial<GiftEditContent>={
     sender_name:form.sender_name,recipient_name:form.recipient_name,recipient_gender:form.recipient_gender,
     message:form.message,song_start_seconds:form.song_start_seconds,
     ...(cap?.photos?{photo_ids:photos}:{}),
     ...(songChoice==='clear'?{song_url:'',song_id:null,song_start_seconds:0}:songChoice==='youtube'?{song_url:youtube.trim(),song_id:null}:
       songChoice==='file'?{song_id:song!.id,song_url:''}:{}),
    };
    pending.current={request:crypto.randomUUID(),version:initial.version,content};
   }
   setProgress('جارٍ حفظ التعديلات…');setWaiting(true);
   const result=await editRequest(token,'save',pending.current);
   pending.current=undefined;setWaiting(false);
   if(result.remaining!==undefined)setState(old=>({...old,...result}));
   if(result.state==='saved'){setSaved(true);return;}
   if(result.state==='stale')setStale(true);
   if(result.state==='media_missing')uploaded.current.clear();
   setError(editMessages[result.state]??editMessages.unavailable);
  }catch(failure){
   setWaiting(!!pending.current);
   setError(pending.current?'تعذّر تأكيد نتيجة الحفظ. اضغط «التحقق وإعادة المحاولة» لاسترجاعها بأمان.':(failure as Error).message||editMessages.unavailable);
  }finally{setProgress('');lock.current=false;}
 }
 if(saved)return <>
  <Balance state={state}/>
  <section className="ce-success" role="status"><Check size={32}/><h2>تم حفظ تعديلات هديتك</h2>
   <p>تقدر تشوف هديتك من رابطها نفسه.</p>
   {href&&<a className="ce-primary" href={href}>مشاهدة الهدية</a>}
   <button className="ce-quiet" type="button" onClick={onReload}>العودة إلى تفاصيل التعديل</button>
  </section>
 </>;
 return <>
  <Balance state={state}/>
  {!canSave&&<section className="ce-payment"><h2>فعّل تعديلك القادم</h2><p>{editMessages.payment_required}</p>
   <a className="ce-quiet" href="/contact" target="_blank" rel="noopener noreferrer">تواصل مع أمنية</a>
   <button type="button" className="ce-quiet" disabled={!!progress} onClick={()=>void refreshBalance()}>{progress||'تحقّق من التفعيل'}</button>
  </section>}
  <form className="ce-form" onSubmit={save}>
   <fieldset disabled={!!progress||waiting||stale}>
    <section className="ce-card"><h2><Gift size={20}/> تفاصيل الهدية</h2>
     <div className="ce-fields">
      {cap?.sender&&<label>اسم المهدي<input value={form.sender_name} maxLength={200} onChange={event=>set('sender_name',event.target.value)}/></label>}
      {cap?.recipient&&<label>اسم المستلم<input required value={form.recipient_name} maxLength={200} onChange={event=>set('recipient_name',event.target.value)}/></label>}
      {cap?.recipient&&<label>جنس المستلم<select value={form.recipient_gender} onChange={event=>set('recipient_gender',event.target.value)}>
       <option value="female">أنثى</option><option value="male">ذكر</option></select></label>}
     </div>
     {cap?.message&&<label>رسالة الهدية<textarea rows={6} maxLength={50000} value={form.message} onChange={event=>set('message',event.target.value)}/></label>}
    </section>
    {(cap?.song||cap?.mp3)&&<section className="ce-card"><h2><Music2 size={20}/> أغنية الهدية</h2>
     <label>اختيار الأغنية<select value={songChoice} onChange={event=>setSongChoice(event.target.value as SongChoice)}>
      <option value="keep">الإبقاء على الأغنية الحالية</option>{cap.song&&<option value="youtube">استبدال برابط YouTube</option>}
      {cap.mp3&&<option value="file">استبدال بملف MP3</option>}<option value="clear">إزالة الأغنية</option>
     </select></label>
     {songChoice==='keep'&&(current.song_id?<MediaPreview token={token} id={current.song_id} song/>:
       initial.library_song?<><p>{initial.library_song}</p><audio controls preload="none" src={giftMusicUrl(initial.short_id)} aria-label="الأغنية الحالية"/></>:
       current.song_url?<p>{/^https:\/\/(?:www\.)?(?:youtube\.com\/|youtu\.be\/)/.test(current.song_url)?
        <a href={current.song_url} target="_blank" rel="noopener noreferrer">استمع إلى الأغنية الحالية على YouTube</a>:'الأغنية الحالية محفوظة'}</p>:<p>لا توجد أغنية مضافة.</p>)}
     {songChoice==='youtube'&&<label>رابط YouTube<input type="url" required dir="ltr" value={youtube} onChange={event=>setYoutube(event.target.value)}/></label>}
     {songChoice==='file'&&<><label>ملف MP3<input type="file" accept=".mp3,audio/mpeg" onChange={event=>{
      const file=event.target.files?.[0];if(file)setSong({id:crypto.randomUUID(),file,kind:'song'});
     }}/></label>{song&&<MediaPreview token={token} file={song.file} song/>}<small>الحجم الأقصى ٣ ميغابايت</small></>}
     {songChoice!=='clear'&&<label>ثانية بداية التشغيل<input type="number" min={0} max={86400} step={1} value={form.song_start_seconds} onChange={event=>set('song_start_seconds',Number(event.target.value))}/></label>}
    </section>}
    {cap?.photos&&<section className="ce-card"><h2><Image size={20}/> صور الهدية</h2>
     <small>{arabicNumber.format(photos.length)} من {arabicNumber.format(initial.photo_limit)} ضمن خيارات الهدية</small>
     {photos.length>0&&<ol className="ce-photos">{photos.map((id,index)=>{
      const file=newPhotos.find(photo=>photo.id===id)?.file;
      return <li key={id}><MediaPreview token={token} id={id} file={file}/>
       <span>الصورة {arabicNumber.format(index+1)}</span>
       <label className="ce-file">استبدال الصورة<input type="file" accept="image/png,image/jpeg" onChange={event=>{
        const replacement=event.target.files?.[0];
        if(replacement)editPhoto(index,replacement);
       }}/></label>
       <div className="ce-photo-actions">
        <button type="button" aria-label="تقديم الصورة" disabled={index===0} onClick={()=>move(index,-1)}><ArrowUp size={17}/></button>
        <button type="button" aria-label="تأخير الصورة" disabled={index===photos.length-1} onClick={()=>move(index,1)}><ArrowDown size={17}/></button>
        <button type="button" aria-label="حذف الصورة" onClick={()=>editPhoto(index)}><Trash2 size={17}/></button>
       </div>
      </li>;
     })}</ol>}
     {photos.length<initial.photo_limit&&<label className="ce-file">إضافة صورة<input type="file" accept="image/png,image/jpeg"
       onChange={event=>{const file=event.target.files?.[0];if(file)editPhoto(photos.length,file);event.target.value='';}}/></label>}
    </section>}
   </fieldset>
   <div className="ce-footer">
    {error&&<p role="alert">{error}</p>}
    {progress&&<p role="status">{progress}</p>}
    {stale?<button type="button" className="ce-quiet" onClick={onReload}>فتح النسخة الأحدث من الهدية</button>:
     <button type="submit" className="ce-primary" disabled={!!progress||!canSave&&!waiting}><Save size={18}/>
      {progress|| (waiting?'التحقق وإعادة المحاولة':'حفظ التعديلات')}</button>}
   </div>
  </form>
 </>;
}

function Frame({children}:{children:ReactNode}){
 return <main className="ce-page" dir="rtl">
  <div className="ce-shell">
   <header className="ce-heading"><BrandLogo kind="mark" width={104} height={57}/><h1>تعديل الهدية</h1></header>
   {children}
  </div>
 </main>;
}

export default function CustomerGiftEdit(){
 const [token,setToken]=useState(captureEditToken),[state,setState]=useState<CustomerEditState>(),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{
  const receive=()=>{
   const next=captureEditToken();
   if(next!==token){setState(undefined);setError('');setToken(next);}
  };
  window.addEventListener('hashchange',receive);
  return()=>window.removeEventListener('hashchange',receive);
 },[token]);
 useEffect(()=>{
  if(!token)return;
  let live=true;
  setState(undefined);setError('');
  void editRequest(token,'open').then(value=>{
   if(!live)return;
   if(value.state==='ok')setState(value);
   else setError(editMessages[value.state]??editMessages.unavailable);
  }).catch(()=>{if(live)setError(editMessages.unavailable);});
  return()=>{live=false;};
 },[token,retry]);
 const reload=()=>setRetry(n=>n+1);
 return <Frame>{state?<EditForm key={retry} initial={state} token={token} onReload={reload}/>:
  <section className="ce-card">
   {!token?<p role="alert">{editMessages.missing}</p>:error?<><p role="alert">{error}</p><button className="ce-quiet" onClick={reload}>إعادة المحاولة</button></>:
    <p role="status">جارٍ فتح تفاصيل الهدية…</p>}
  </section>}</Frame>;
}
