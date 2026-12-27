import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../supabase';
import {adminPath} from '../routing/paths';

type Value={enabled:boolean|null;message:string};
export default function PlatformSettings({revision,canEdit,sections}:{revision:string;canEdit:boolean;sections:('website'|'themes'|'catalog')[]}){
 const [stored,setStored]=useState<Value>(),[draft,setDraft]=useState<Value>();
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[reload,setReload]=useState(0),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{
  if(!canEdit)return;
  const controller=new AbortController();
  setStored(undefined);setDraft(undefined);setError('');
  const load=async()=>{
   try{
    const {data,error}=await supabase.rpc('oomniah_admin_platform_settings_v1',{p_revision:revision}).abortSignal(controller.signal);
    if(error)throw error;
    if(!controller.signal.aborted){setStored(data);setDraft(data);}
   }catch{if(!controller.signal.aborted)setError('تعذّر تحميل إعدادات المنصة.');}
  };
  void load();
  return()=>controller.abort();
 },[revision,canEdit,reload]);
 async function save(event:FormEvent){
  event.preventDefault();
  if(!stored||!draft||lock.current)return;
  if(stored.enabled===true&&draft.enabled!==true&&!confirm('إيقاف إنشاء الرسائل المجانية الجديدة؟'))return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   const {data,error}=await supabase.rpc('oomniah_admin_platform_settings_v1',{p_revision:revision,p_expected:stored,p_input:{...draft,enabled:draft.enabled===true}});
   if(error){setError(error.message==='PLATFORM_SETTINGS_STALE'?'عدّلت جلسة أخرى الإعدادات. أعد تحميلها قبل الحفظ.':'تعذّر حفظ إعدادات المنصة.');return;}
   setStored(data);setDraft(data);setNotice('حُفظت إعدادات المنصة.');
  }catch{setError('تعذّر الاتصال لحفظ إعدادات المنصة.');}
  finally{lock.current=false;setBusy(false);}
 }
 const labels={website:'إدارة الموقع',themes:'إدارة الثيمات',catalog:'الباقات والأسعار'};
 return <section className="sa-surface sa-completion">
  <h2>الإعدادات العامة القابلة للتعديل</h2>
  {sections.length>0&&<nav className="sa-completion-controls" aria-label="إدارة المحتوى">{sections.map(section=><Link key={section} className="sa-button" to={adminPath(section)}>{labels[section]}</Link>)}</nav>}
  {canEdit&&<>
   <h2>خدمة الرسائل المجانية</h2>
   {error&&<p role="alert">{error} <button className="sa-button" disabled={busy} onClick={()=>setReload(n=>n+1)}>إعادة التحميل</button></p>}
   {notice&&<p role="status">{notice}</p>}
   {!error&&!draft&&<p role="status">جارٍ تحميل الإعدادات…</p>}
   {stored&&draft&&<form onSubmit={save}>
    <label><input type="checkbox" checked={draft.enabled===true} disabled={busy} onChange={e=>setDraft({...draft,enabled:e.target.checked})}/> إتاحة إنشاء الرسائل المجانية</label>
    <label>رسالة توقف الخدمة<textarea name="message" maxLength={500} value={draft.message} disabled={busy} onChange={e=>setDraft({...draft,message:e.target.value})}/></label>
    <button className="sa-button sa-primary" disabled={busy||draft.enabled===stored.enabled&&draft.message===stored.message}>{busy?'جارٍ الحفظ…':'حفظ إعدادات المنصة'}</button>
   </form>}
  </>}
 </section>;
}
