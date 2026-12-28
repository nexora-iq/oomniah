import {useEffect,useRef,useState} from 'react';
import {Eye,Images} from 'lucide-react';
import {Button,Modal} from '../admin-experience/ui';
import {themeCover,type Theme} from '../admin-experience/catalog/api';
import {prepareDocument} from '../agent-onboarding/api';
import {useAuthoritySession} from '../authority/client';
import MusicPicker from '../music/MusicPicker';
import {musicEndpoint,previewMusic,type MusicSelection,type Track} from '../music/api';
import SalesPhotoDialog,{type DraftPhoto} from '../sales/SalesPhotoDialog';
import {supabase} from '../supabase';
import GiftDraftPreview from '../theme-runtime/GiftDraftPreview';
import type {PreviewSettings} from './previewMediaSettings';

type SettingsRead={revision:string;draft:PreviewSettings;published:PreviewSettings|null;track?:Track};
type Photo={id:string;name:string;preview:string};
const refs=/^[a-f0-9]{64}$/;
const messages:Record<string,string>={
 THEME_PREVIEW_STALE:'سبق تحديث هذه الإعدادات. أغلق النافذة وافتحها مجدداً للتحقق من النسخة الأحدث.',
 THEME_PREVIEW_INVALID_TRACK:'اختر أغنية متاحة وحدد ثانية بداية تقع ضمن مدتها.',
 THEME_PREVIEW_INVALID_PHOTOS_OR_RIGHTS:'راجع الصور الخمس وإذن الاستخدام العام للأغنية قبل النشر.',
};

async function mediaHeaders(theme:string,revision:string){
 const {data}=await supabase.auth.getSession();
 if(!data.session)throw Error('أعد تسجيل الدخول لإدارة المعاينة.');
 return {Authorization:'Bearer '+data.session.access_token,'x-theme-id':theme,'x-authority-revision':revision};
}

export default function ThemePreviewSettings({theme,onClose}:{theme:Theme;onClose:()=>void}){
 const authority=useAuthoritySession()!,revision=authority.revision??'';
 const [settings,setSettings]=useState<SettingsRead>(),[music,setMusic]=useState<MusicSelection>();
 const [authorized,setAuthorized]=useState(false),[photos,setPhotos]=useState<Photo[]>([]);
 const [loading,setLoading]=useState(true),[pictureDialog,setPictureDialog]=useState(false),[progress,setProgress]=useState(0);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [stage,setStage]=useState<{audio?:Blob;start:number}>();
 const urls=useRef(new Set<string>()),working=useRef(false);
 const endpoint=musicEndpoint()+'/theme-preview.png';
 const cover=themeCover(theme);

 useEffect(()=>{
  const abort=new AbortController(),objects=urls.current;
  async function load(){
   try{
    const result=await supabase.rpc('oomniah_theme_preview_admin_v1',{p_theme:theme.id,p_revision:revision,p_action:'read'}).abortSignal(abort.signal);
    if(result.error)throw Error('تعذّر تحميل إعدادات المعاينة.');
    const loaded=result.data as SettingsRead;
    const headers=await mediaHeaders(theme.id,revision);
    const list=await Promise.all(loaded.draft.photos.map(async(id,index)=>{
     const response=await fetch(endpoint+'?draft=1&photo='+encodeURIComponent(id),{headers,cache:'no-store',signal:abort.signal});
     if(!response.ok)throw Error('تعذّر تحميل صور المسودة.');
     const blob=await response.blob();
     if(abort.signal.aborted)throw abort.signal.reason;
     const preview=URL.createObjectURL(blob);objects.add(preview);
     return {id,name:'الصورة '+(index+1),preview};
    }));
    if(abort.signal.aborted)return;
    setSettings(loaded);setPhotos(list);setAuthorized(loaded.draft.music_authorized);
    if(loaded.track)setMusic({track:loaded.track,start:loaded.draft.start});
   }catch(failure){if(!abort.signal.aborted)setError((failure as Error).message);}
   finally{if(!abort.signal.aborted)setLoading(false);}
  }
  void load();
  return ()=>{abort.abort();objects.forEach(URL.revokeObjectURL);objects.clear();};
 },[endpoint,revision,theme.id]);

 async function applyPhotos(next:DraftPhoto[]){
  const headers=await mediaHeaders(theme.id,revision);
  const uploaded:Photo[]=[];
  setProgress(0);
  for(const [index,photo] of next.entries()){
   if(photo.file){
    const body=await prepareDocument(photo.file);
    const response=await fetch(endpoint,{method:'POST',headers:{...headers,'Content-Type':'image/png'},body,
     cache:'no-store',signal:AbortSignal.timeout(30000)});
    const result=await response.json();
    if(!response.ok||!refs.test(result.ref??''))throw Error('تعذّر رفع الصورة '+(index+1)+'. حاول مرة أخرى.');
    const preview=URL.createObjectURL(body);urls.current.add(preview);
    uploaded.push({id:result.ref,preview,name:photo.name});
   }else uploaded.push({id:photo.id,preview:photo.preview,name:photo.name});
   setProgress(Math.round((index+1)*100/next.length));
  }
  setPhotos(uploaded);setNotice('');
 }

 function selection(value?:MusicSelection){
  if(music?.track.id!==value?.track.id)setAuthorized(false);
  setMusic(value);setNotice('');
 }
 async function perform(task:()=>Promise<void>){
  if(working.current)return;
  working.current=true;setBusy(true);setError('');setNotice('');
  try{await task();}
  catch(failure){setError((failure as Error).message);}
  finally{working.current=false;setBusy(false);}
 }
 async function save(publish:boolean){
  if(!settings)return;
  await perform(async()=>{
   const config:PreviewSettings={track:music?.track.id??null,start:music?.start??0,photos:photos.map(photo=>photo.id),music_authorized:authorized};
   const result=await supabase.rpc('oomniah_theme_preview_admin_v1',{p_theme:theme.id,p_revision:revision,
    p_action:publish?'publish':'save',p_version:settings.revision,p_config:config});
   if(result.error)throw Error(messages[result.error.message]??'تعذّر حفظ إعدادات المعاينة.');
   setSettings(result.data);
   setNotice(publish?'نُشرت الإعدادات على رابط المعاينة.':'حُفظت المسودة.');
  });
 }
 async function preview(){
  await perform(async()=>{
   let audio:Blob|undefined;
   if(music){
    try{audio=await previewMusic(music.track,AbortSignal.timeout(5500));}
    catch{setNotice('تعذّر تجهيز الأغنية. يمكنك مراجعة المشاهد والصور.');}
   }
   setStage({audio,start:music?.start??0});
  });
 }

 return <>
  <Modal title="إعدادات المعاينة" wide center closeDisabled={busy||pictureDialog} onClose={onClose}>
   <div className="ap-form">
    <header className="aw-chosen">{cover&&<img src={cover} alt="" width={100} height={95}/>}<h3>{theme.name}</h3></header>
    {loading&&<p role="status">جارٍ تحميل الإعدادات…</p>}
    {error&&<p role="alert">{error}</p>}
    {notice&&<p role="status">{notice}</p>}
    {settings&&<>
     <section className="ap-card"><h3>أغنية المعاينة</h3>
      <MusicPicker owner value={music} onChange={selection} card/>
      {music&&<label className="ap-check"><input type="checkbox" checked={authorized} onChange={event=>setAuthorized(event.target.checked)}/>هذه الأغنية مخولة للاستخدام في المعاينة العامة.</label>}
     </section>
     <section className="ap-card"><h3>صور المعاينة — 5 صور</h3>
      <p>استخدم صوراً مخصصة للعرض العام.</p>
      <Button kind="quiet" disabled={busy} onClick={()=>setPictureDialog(true)}><Images/> رفع الصور وترتيبها · {photos.length} من 5</Button>
     </section>
     <div className="ap-actions">
      <Button kind="quiet" disabled={busy} onClick={()=>void preview()}><Eye/>معاينة الإعدادات</Button>
      <Button kind="quiet" disabled={busy} onClick={()=>void save(false)}>حفظ المسودة</Button>
      <Button disabled={busy||photos.length!==5||!!music&&!authorized} onClick={()=>void save(true)}>حفظ ونشر المعاينة</Button>
     </div>
    </>}
   </div>
  </Modal>
  {pictureDialog&&<SalesPhotoDialog purpose="preview" limit={5} media={{photos,progress,apply:applyPhotos}} onClose={()=>setPictureDialog(false)}/>}
  {stage&&<GiftDraftPreview slug={theme.slug} newOrder draft={{
   sender_name:'نور',recipient_name:'سارة',recipient_gender:'female',message:'بعض اللحظات تبقى بذاكرتنا، مهما صار بيناتنا وقت.',
   song_url:'',song_start_seconds:stage.start,
  }} images={photos.map((photo,order)=>({id:photo.id,order,url:photo.preview+'#preview.png'}))} audio={stage.audio} onClose={()=>setStage(undefined)}/>}
 </>;
}
