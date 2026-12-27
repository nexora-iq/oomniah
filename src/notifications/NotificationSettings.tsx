import {Bell, Laptop, Volume2} from 'lucide-react';
import{useEffect,useState}from'react';import{supabase}from'../supabase';import{useAuthoritySession}from'../authority/client';import{connectPush,disconnectPush}from'./push';import{salesAudio}from'./sound';
import {Button,Status} from '../admin-experience/ui';

type Device={id:string;label:string;enabled:boolean;current_session:boolean};
export default function NotificationSettings({expanded=false}:{expanded?:boolean}={}){const a=useAuthoritySession()!,[sound,setSound]=useState(false),[devices,setDevices]=useState<Device[]>(),[deviceError,setDeviceError]=useState(false),[reload,setReload]=useState(0),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[pushStatus,setPushStatus]=useState<{active_devices:number;worker_allowed:boolean;last_attempt:string|null;last_success:string|null;accepted_24h:number}>();const key='oomniah:sales-sound:'+a.user_id;useEffect(()=>{try{setSound(localStorage.getItem(key)==='true');}catch{}const blocked=()=>{setSound(false);setError('المتصفح منع الصوت. اضغط تفعيل الصوت للمحاولة من تفاعلك المباشر.');};window.addEventListener('oomniah-sound-blocked',blocked);void supabase.rpc('oomniah_push_status_v1').then(r=>{if(!r.error)setPushStatus(r.data);});let active=true;
setDeviceError(false);setDevices(undefined);
void supabase.rpc('oomniah_push_device_v1',{p_action:'list'}).then(r=>{
 if(!active)return;
 if(r.error||!Array.isArray(r.data?.devices)){setDeviceError(true);return;}
 setDevices(r.data.devices);
});return()=>{active=false;window.removeEventListener('oomniah-sound-blocked',blocked);};},[key,reload]);async function run(f:()=>Promise<void>){setBusy(true);setError('');setMessage('');try{await f();const s=await supabase.rpc('oomniah_push_status_v1');if(!s.error)setPushStatus(s.data);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}async function enable(){const audio=salesAudio();audio.currentTime=0;await audio.play();localStorage.setItem(key,'true');setSound(true);window.dispatchEvent(new Event('oomniah-sound-preference'));setMessage('فُعّل صوت المبيعات في هذا المتصفح.');}const notificationPermission=typeof Notification==='undefined'?'غير مدعوم':Notification.permission==='granted'?'مسموح':Notification.permission==='denied'?'مرفوض':'لم يُطلب بعد';
 const disableSound=()=>{
  salesAudio().pause();localStorage.setItem(key,'false');setSound(false);window.dispatchEvent(new Event('oomniah-sound-preference'));
 };
 const previewSound=async()=>{const audio=salesAudio();audio.currentTime=0;await audio.play();};
 const enableDevice=()=>run(async()=>{const data=await connectPush(a.user_id);setDevices(data.devices);setDeviceError(false);setMessage('رُبط اشتراك هذا المتصفح بحسابك.');});
 const testDevice=()=>run(async()=>{
  const {error}=await supabase.rpc('oomniah_test_push_v1');
  if(error)throw Error(error.message==='PUSH_TEST_RATE'?'انتظر دقيقتين قبل إرسال اختبار آخر.':'تعذّر تجهيز إشعار الاختبار. تحقق من ربط هذا المتصفح.');
  setMessage('أُضيف إشعار اختباري إلى طابور الإرسال لهذا الجهاز.');
 });
 const disableDevice=(device:Device)=>run(async()=>{
  const response=await supabase.rpc('oomniah_push_device_v1',{p_action:'disable',p_input:{id:device.id}});
  if(response.error)throw Error('تعذّر إيقاف الاشتراك.');
  setDevices(response.data.devices);
  if(device.current_session)await disconnectPush();
 });
 if(expanded)return <section className="om-notification-settings" aria-label="إعدادات الإشعارات والأجهزة">
  {a.owner&&<article className="ap-card">
   <h2><Volume2 size={20}/> نغمة المبيعات <Status tone={sound?'green':'neutral'}>{sound?'مفعّلة':'متوقفة'}</Status></h2>
   <p>تعمل في هذا المتصفح أثناء فتح التطبيق.</p>
   <div className="ap-actions"><Button disabled={busy} onClick={()=>sound?disableSound():void run(enable)}>{sound?'تعطيل الصوت':'تفعيل الصوت'}</Button>
    <Button kind="quiet" disabled={busy} onClick={()=>void run(previewSound)}>تجربة النغمة</Button></div>
  </article>}
  <article className="ap-card">
   <h2><Bell size={20}/> إشعارات الجهاز</h2>
   <dl className="om-notification-facts"><div><dt>إذن المتصفح</dt><dd>{notificationPermission}</dd></div><div><dt>اشتراكات مفعّلة</dt><dd>{pushStatus?.active_devices??'غير متاح'}</dd></div></dl>
   <p>صوت الإشعارات في الخلفية تابع لإعداد جهازك.</p>
   <Button disabled={busy||typeof Notification==='undefined'} onClick={()=>void enableDevice()}>ربط هذا المتصفح</Button>
   {a.owner&&pushStatus?.worker_allowed&&devices?.some(device=>device.enabled&&device.current_session)&&
    <Button kind="quiet" disabled={busy} onClick={()=>void testDevice()}>إرسال إشعار تجريبي</Button>}
  </article>
  <article className="ap-card om-notification-device-list">
   <h2><Laptop size={20}/> الأجهزة المسجّلة</h2>
   {deviceError?<p role="alert">تعذّر تحميل الأجهزة. <Button kind="quiet" onClick={()=>setReload(n=>n+1)}>إعادة المحاولة</Button></p>:
    !devices?<p role="status">جارٍ تحميل الأجهزة…</p>:
     devices.length?<ul>{devices.map(device=><li key={device.id}><span>{device.label}{device.current_session&&' · الجلسة الحالية'}</span><Status tone={device.enabled?'green':'neutral'}>{device.enabled?'مفعّل':'متوقف'}</Status>
      {device.enabled&&<Button kind="quiet" disabled={busy} onClick={()=>void disableDevice(device)}>إيقاف الاشتراك</Button>}</li>)}</ul>:<p>لا توجد اشتراكات محفوظة لهذا الحساب.</p>}
   {pushStatus&&<details><summary>حالة خدمة الإرسال</summary><p>{pushStatus.worker_allowed?'مسموح لها بالتشغيل':'متوقفة'} · {pushStatus.accepted_24h} رسالة قبلتها الخدمة خلال يوم.</p><p>آخر محاولة {pushStatus.last_attempt?new Date(pushStatus.last_attempt).toLocaleString('ar-IQ',{timeZone:'Asia/Baghdad'}):'لم تُسجل'}</p></details>}
  </article>
  {error&&<p role="alert" className="ap-error">{error}</p>}{message&&<p role="status">{message}</p>}
 </section>;
 return <details className="notification-settings ap-notification-preferences" aria-label="إعدادات الإشعارات والأجهزة"><summary>إعدادات الإشعارات والأجهزة</summary>{a.owner&&<fieldset disabled={busy}><legend>نغمة المبيعات الخاصة بالمؤسس</legend><p>{sound?'الصوت مفعّل':'الصوت متوقف'} · يعمل داخل التطبيق المفتوح.</p><button className="sa-button" onClick={()=>void run(enable)}>تفعيل وتجربة الصوت</button><button className="sa-button" onClick={()=>void run(previewSound)}>تجربة النغمة</button><button className="sa-button" onClick={disableSound}>تعطيل الصوت</button></fieldset>}<h2>إشعارات الجهاز</h2><p>إذن هذا المتصفح: {typeof Notification==='undefined'?'غير مدعوم':Notification.permission==='granted'?'مسموح':Notification.permission==='denied'?'مرفوض':'لم يُطلب بعد'}.</p>{pushStatus?<><p>اشتراكات الحساب المفعلة: {pushStatus.active_devices} · خدمة الإرسال: {pushStatus.worker_allowed?'مسموح لها بالتشغيل':'متوقفة'}.</p><p>آخر محاولة للعامل: {pushStatus.last_attempt?new Date(pushStatus.last_attempt).toLocaleString('ar-IQ',{timeZone:'Asia/Baghdad'}):'لم تُسجل'} · رسائل قبلتها الخدمة خلال يوم: {pushStatus.accepted_24h}.</p></>:<p>حالة خدمة الإرسال غير متاحة.</p>}<p>صوت الإشعارات في الخلفية تابع لإعداد جهازك.</p><button className="sa-button" disabled={busy} onClick={()=>void enableDevice()}>السماح بإشعارات هذا الجهاز</button><ul>{(devices??[]).map(d=><li key={d.id}>{d.label} · {d.enabled?'مفعّل':'متوقف'} {d.enabled&&<button className="sa-button" disabled={busy} onClick={()=>void disableDevice(d)}>إيقاف الاشتراك</button>}</li>)}</ul>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}</details>;}
