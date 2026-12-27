import AdminSelect from '../admin-experience/AdminSelect';
import {useEffect,useRef,useState} from 'react';
import {supabase} from '../supabase';
import {draftAssetUrl} from './assets';
import {slotDefinitions,slotsForTheme,type RuntimeAssets} from './runtimeSlots';

type LibraryAsset={id:string;kind:string;label:string;archived:boolean};
type Settings={revision:string;draft:RuntimeAssets;published:string|null;versions:{id:string;created_at:string}[]};
type DraftPreview={channel:string;assets:RuntimeAssets;unavailable:boolean};

export default function ThemeRuntimeEditor({theme,slug,revision,library}:{
 theme:string;slug:string;revision:string;library:LibraryAsset[];
}){
 const [settings,setSettings]=useState<Settings>();
 const [slots,setSlots]=useState<RuntimeAssets>({});
 const [target,setTarget]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [preview,setPreview]=useState<DraftPreview>();
 const [width,setWidth]=useState(390);
 const frame=useRef<HTMLIFrameElement>(null);
 const live=useRef(false);
 const lock=useRef(false);
 const urls=useRef(new Set<string>());
 const supported=slotsForTheme(slug);
 const dirty=supported.some(slot=>slots[slot]!==settings?.draft[slot]);

 useEffect(()=>{
  let active=true;live.current=true;
  const previewUrls=urls.current;
  void Promise.resolve(supabase.rpc('oomniah_theme_runtime_admin_v1',{p_revision:revision,p_theme:theme})).then(({data,error})=>{
   if(!active)return;
   if(error)setError('تعذّر جلب إعدادات التشغيل.');
   else{setSettings(data);setSlots(data.draft);}
  }).catch(()=>{if(active)setError('تعذّر الاتصال بخدمة إعدادات الثيم.');});
  return()=>{active=false;live.current=false;for(const url of previewUrls)URL.revokeObjectURL(url.split('#')[0]);previewUrls.clear();};
 },[theme,revision]);
 useEffect(()=>{
  if(!preview)return;
  const receive=(event:MessageEvent)=>{
   if(event.source!==frame.current?.contentWindow||event.origin!==location.origin||
      event.data?.type!=='theme-draft-ready'||event.data.channel!==preview.channel)return;
   frame.current?.contentWindow?.postMessage({type:'theme-draft-assets',channel:preview.channel,assets:preview.assets},location.origin);
  };
  window.addEventListener('message',receive);
  return()=>window.removeEventListener('message',receive);
 },[preview]);

 async function run(action:()=>Promise<void>){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{await action();}
  catch(e){if(live.current)setError((e as Error).message==='THEME_STALE'?'عُدّلت الإعدادات في جلسة أخرى. أغلق محرر الثيم ثم افتحه لتحديث المسودة.':'تعذّر تنفيذ العملية. تحقق من الصلاحية والأصول المحددة.');}
  finally{lock.current=false;if(live.current)setBusy(false);}
 }

 async function command(action:'save'|'publish'|'rollback'){
  if(!settings)return;
  await run(async()=>{
   const {data,error}=await supabase.rpc('oomniah_theme_runtime_admin_v1',{
    p_revision:revision,p_theme:theme,p_action:action,p_expected:settings.revision,
    p_slots:action==='save'?slots:null,p_version:action==='rollback'?target:null,
   });
   if(error)throw Error(error.message);
   if(!live.current)return;
   setSettings(data);setSlots(data.draft);setTarget('');
   setNotice(action==='save'?'حُفظت المسودة.':action==='publish'?'أصبحت الإعدادات متاحة للإصدارات الجديدة.':'استُعيدت النسخة المحددة للإصدارات الجديدة.');
  });
 }
 function closePreview(){
  for(const url of urls.current)URL.revokeObjectURL(url.split('#')[0]);
  urls.current.clear();setPreview(undefined);
 }

 async function openPreview(){
  closePreview();
  await run(async()=>{
   const assets:RuntimeAssets={};
   const result=await Promise.allSettled(supported.map(async slot=>{
    if(!slots[slot])return;
    const {data,error}=await supabase.rpc('oomniah_theme_assets_v1',{
     p_revision:revision,p_theme:theme,p_action:'read',p_asset:slots[slot],
    });
    if(error||data?.mime!==slotDefinitions[slot].mime)throw Error('THEME_ASSET_INVALID');
    if(!live.current)return;
    const url=draftAssetUrl(slot,data.mime,data.content);
    urls.current.add(url);assets[slot]=url;
   }));
   if(live.current)setPreview({channel:crypto.randomUUID(),assets,unavailable:result.some(r=>r.status==='rejected')});
  });
 }

 if(!supported.length)return null;
 return <section className="theme-runtime-editor">
  <h3>إعدادات تشغيل الثيم</h3>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!settings&&!error&&<p role="status">جارٍ جلب الإعدادات…</p>}
  {settings&&<>
   <p>{settings.published?'توجد نسخة منشورة للطلبات الجديدة.':'تستخدم الطلبات التصميم الأصلي.'}</p>
   <div className="theme-runtime-slots">{supported.map(slot=>{
    const definition=slotDefinitions[slot];
    return <label key={slot}>{definition.label}<AdminSelect aria-label={definition.label} disabled={busy} value={slots[slot]??''}
     onChange={e=>{const value=e.target.value;setSlots(current=>{const next={...current};if(value)next[slot]=value;else delete next[slot];return next;});}}>
     <option value="">الأصل الافتراضي</option>
     {library.filter(asset=>asset.kind===slot&&!asset.archived).map(asset=><option key={asset.id} value={asset.id}>{asset.label}</option>)}
    </AdminSelect><small dir="ltr">{definition.mime} · {definition.maxMiB} MiB</small></label>;
   })}</div>
   <div className="theme-runtime-actions">
    <button type="button" disabled={busy} onClick={()=>void openPreview()}>معاينة إعدادات الثيم</button>
    <button type="button" disabled={busy||!dirty} onClick={()=>void command('save')}>حفظ مسودة التشغيل</button>
    <button type="button" disabled={busy||dirty} onClick={()=>{if(confirm('نشر إعدادات التشغيل للإصدارات الجديدة؟'))void command('publish');}}>نشر إعدادات الثيم</button>
    {!!settings.versions.length&&<><label>نسخة التراجع <AdminSelect value={target} onChange={e=>setTarget(e.target.value)}>
     <option value="">اختر نسخة</option>{settings.versions.map(v=><option key={v.id} value={v.id} disabled={v.id===settings.published}>{new Date(v.created_at).toLocaleString('ar-IQ-u-nu-latn')}</option>)}
    </AdminSelect></label><button type="button" disabled={!target||busy||dirty} onClick={()=>{if(confirm('استعادة النسخة للطلبات الجديدة؟'))void command('rollback');}}>تراجع عن الإعدادات المنشورة</button></>}
   </div>
  </>}
  {preview&&<div className="theme-runtime-preview">
   <label>عرض المعاينة <AdminSelect value={width} onChange={e=>setWidth(Number(e.target.value))}>
    {[360,390,768,1366].map(value=><option key={value}>{value}</option>)}
   </AdminSelect></label>
   <button type="button" onClick={closePreview}>إغلاق معاينة الإعدادات</button>
   {preview.unavailable&&<p role="alert">تعذّر جلب أصل. يُعرض التصميم الأصلي في موضعه.</p>}
   <iframe ref={frame} key={preview.channel} title="معاينة إعدادات الثيم" width={width} style={{width,minWidth:width,maxWidth:'none'}} allow="autoplay; fullscreen"
    src={'/preview/'+encodeURIComponent(slug)+'?'+new URLSearchParams({draft:preview.channel,...(slug==='voice-gift1'?{room:'prev_'+preview.channel}:{})})}
    referrerPolicy="no-referrer"/>
  </div>}
 </section>;
}
