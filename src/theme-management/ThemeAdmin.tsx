import {useInlineDecision} from '../admin-experience/useInlineDecision';
import AdminSelect from '../admin-experience/AdminSelect';
import {themeDisplayName} from './displayNames';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../supabase';
import {activeThemeDefinitions,themeDefinitions,themeCapabilityLabels} from './definitions';
import {uploadThemeAsset} from './assets';
import ThemeRuntimeEditor from './ThemeRuntimeEditor';
import './theme-admin.css';

type Theme={id:string;slug:string;name:string;description:string|null;img_url:string|null;active:boolean;hidden:boolean;
 sort:number;categories:string[];cover_id:string|null;revision:string;links:number|null;orderable:boolean;priced:boolean;published?:boolean;visible?:boolean;issuable?:boolean};
type Asset={id:string;kind:string;mime:string;label:string;archived:boolean;bytes:number};
type Page={rows:Theme[];has_more:boolean;visibility_version?:number};
const kinds={cover:'غلاف',preview:'صورة معاينة',background:'خلفية',audio:'ملف صوت MP3',video:'ملف فيديو MP4',decoration:'زينة'};
const errors:Record<string,string>={
 THEME_PUBLISH_REQUIRED:'انشر الثيم قبل السماح بالإصدار.',
 THEME_DRAFT_REQUIRED:'احفظ الثيم كمسودة أولاً.',
 THEME_STALE:'عُدّل الثيم في جلسة أخرى. حدّث القائمة قبل الحفظ.',
 THEME_RENDERER_REQUIRED:'اختر عارضاً معتمداً ومثبتاً في التطبيق. ابدأ بإضافة الثيم دون تفعيله.',
 THEME_PRICING_REQUIRED:'اضبط إتاحة الثيم من قسم الباقات والأسعار قبل تفعيله.',
 THEME_ASSET_IN_USE:'هذا الأصل مرتبط بغلاف أو مسودة أو نسخة محفوظة من إعدادات الثيم.',
 THEME_ASSET_INVALID:'الملف غير صالح أو يتجاوز الحد المسموح.',
 THEME_ASSET_LIMIT:'وصل الثيم إلى الحد المسموح للأصول.',
 THEME_COVER_INVALID:'اختر غلافاً صالحاً من أصول هذا الثيم.',
 THEME_FORBIDDEN:'لا تملك صلاحية تنفيذ العملية.',
 '23505':'معرّف الثيم موجود بالفعل.',
 '42501':'لا تملك صلاحية تنفيذ العملية.',
};
async function rpc<T>(name:string,args:Record<string,unknown>):Promise<T>{
 const {data,error}=await supabase.rpc(name,args);
 if(error)throw Error(errors[error.message]?error.message:error.code);
 return data as T;
}

export default function ThemeAdmin({revision,initialSlug,onDone}:{revision:string;initialSlug?:string;onDone?:()=>void}){
 const [page,setPage]=useState<Page>();
 const [filter,setFilter]=useState({query:initialSlug??'',status:'all',offset:0});
 const [selected,setSelected]=useState<Theme>();
 const [publication,setPublication]=useState(false),[issuing,setIssuing]=useState(false);
 const [refresh,reload]=useState(0);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [assets,setAssets]=useState<Asset[]>([]);
 const [preview,setPreview]=useState<{url:string;mime:string}>();
 const [kind,setKind]=useState<keyof typeof kinds>('cover');
 const lock=useRef(false);
 const selectedId=selected?.id;
 const eligible=themeDefinitions.find(d=>d.slug===selected?.slug);

 function report(e:unknown){
  setError(errors[(e as Error).message]??'تعذّر تنفيذ العملية. حاول مرة أخرى.');
 }
 useEffect(()=>{
  let alive=true;
  setLoading(true);
  void rpc<Page>('oomniah_themes_admin_v1',{p_revision:revision,p_query:filter.query,p_status:filter.status,p_offset:filter.offset})
   .then(data=>{if(alive){setPage(data);setLoading(false);const matched=initialSlug&&data.rows.find(t=>t.slug===initialSlug);if(matched)open(matched);}}).catch(e=>{if(alive){report(e);setLoading(false);}});
  return()=>{alive=false;};
 },[revision,filter,refresh,initialSlug]);
 useEffect(()=>{
  let alive=true;
  setAssets([]);
  if(selectedId)void rpc<Asset[]>('oomniah_theme_assets_v1',{p_revision:revision,p_theme:selectedId})
   .then(data=>{if(alive)setAssets(data);}).catch(e=>{if(alive)report(e);});
  return()=>{alive=false;};
 },[selectedId,revision,refresh]);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.url);},[preview]);

 const {ask,confirmation}=useInlineDecision();
 async function run(action:()=>Promise<void>){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{await action();}catch(e){report(e);}
  finally{lock.current=false;setBusy(false);}
 }

 function open(theme:Theme){
  setSelected(theme);setPublication(theme.published??theme.active);setIssuing(theme.active);setPreview(undefined);setKind('cover');setError('');setNotice('');
 }

 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const currentSelection=selected;
  if(!currentSelection)return;
  const data=new FormData(event.currentTarget);
  const setActive=issuing;
  const hidden=data.get('hidden')==='on';
  const canSetPublication=!!selected.id&&selected.published!==undefined;
  const setPublicationState=canSetPublication&&(selected.published!==publication||selected.active&&!setActive&&publication);
  if(selected.id&&(selected.active!==setActive||selected.hidden!==hidden||canSetPublication&&selected.published!==publication)){
   const warning=selected.active&&!setActive
    ?'إيقاف الإصدار للطلبات الجديدة؟ تُستكمل الحجوزات المعتمدة سابقاً حسب شروطها، وتبقى الهدايا الصادرة وروابطها كما هي.'
    :'تأكيد تحديث ظهور الثيم أو إتاحة إصداره؟ تبقى الهدايا الصادرة وروابطها كما هي.';
   ask(warning,()=>void persist(currentSelection));
   return;
  }
  await persist(currentSelection);
  async function persist(selected:NonNullable<typeof currentSelection>){
    await run(async()=>{
     await rpc<{id:string;revision:string}>('oomniah_theme_save_v1',{
      p_revision:revision,p_id:selected.id||null,p_expected:selected.revision||null,p_input:{
       ...(!selected.id&&{slug:String(data.get('slug'))}),name:String(data.get('name')),description:String(data.get('description')),
       categories:String(data.get('categories')).split(/[,،]/).map(s=>s.trim()).filter(Boolean),
       sort:Number(data.get('sort')),active:setActive,hidden,...(setPublicationState&&{published:publication}),cover_id:String(data.get('cover')||'')||null,
      },
     });
     setSelected(undefined);setPreview(undefined);setNotice('حُفظ الثيم.');onDone?.();reload(n=>n+1);
     if(!selected.id)setFilter({query:'',status:'all',offset:0});
    });
  }
 }

 async function upload(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const form=event.currentTarget,data=new FormData(form),file=data.get('asset');
  if(!selectedId||!(file instanceof File))return;
  await run(async()=>{
   const {data:{session}}=await supabase.auth.getSession();
   if(!session)throw Error('THEME_FORBIDDEN');
   await uploadThemeAsset(session.access_token,revision,selectedId,kind,String(data.get('label')),file);
   form.reset();setNotice('حُفظ الأصل.');reload(n=>n+1);
  });
 }

 async function inspect(asset:Asset){
  if(!selectedId)return;
  await run(async()=>{
   const value=await rpc<{content:string;mime:string}>('oomniah_theme_assets_v1',
    {p_revision:revision,p_theme:selectedId,p_action:'read',p_asset:asset.id});
   const bytes=Uint8Array.from(atob(value.content),c=>c.charCodeAt(0));
   setPreview({url:URL.createObjectURL(new Blob([bytes],{type:value.mime})),mime:value.mime});
  });
 }

 return <section className="sa-theme-admin" aria-label="إدارة الثيمات" dir="rtl">{confirmation}
  <h1>إدارة الثيمات</h1>
  <form className="sa-surface sa-theme-filter" onSubmit={e=>{
   e.preventDefault();const d=new FormData(e.currentTarget);setError('');setFilter({query:String(d.get('query')),status:String(d.get('status')),offset:0});
   }}>
   <label>بحث بالاسم أو المسار<input name="query" maxLength={100} defaultValue={filter.query}/></label>
   <label>حالة الثيم<AdminSelect name="status" defaultValue={filter.status}><option value="all">الكل</option><option value="active">متاح للإصدار</option><option value="stopped">غير متاح للإصدار</option><option value="hidden">مخفي من الموقع</option>{page?.visibility_version===2&&<><option value="visible">ظاهر في الموقع</option><option value="draft">مسودة</option><option value="published">منشور</option></>}</AdminSelect></label>
   <button className="sa-button" disabled={busy}>تطبيق الفلاتر</button>
   <p>تضاف الثيمات الجديدة من ملفات المشروع وسجل العارض بواسطة المطور.</p>
  </form>
  {error&&<p role="alert">{error} <button type="button" className="sa-button" onClick={()=>{setError('');setSelected(undefined);reload(n=>n+1);}}>تحديث القائمة</button></p>}
  {notice&&<p role="status">{notice}</p>}
  {loading?<p role="status">جارٍ تحميل الثيمات…</p>:!page?.rows.length?<p>لا توجد ثيمات مطابقة.</p>:
   <ul className="sa-theme-list">{page.rows.slice(0,20).map(theme=><li className="sa-surface" key={theme.id}>
    <strong>{themeDisplayName(theme.slug,theme.name)}</strong><bdi>{theme.slug}</bdi>
    <span>{(theme.issuable??theme.active)?'متاح للإصدار':'غير متاح للإصدار'} · {(theme.visible??(!theme.hidden&&theme.active))?'ظاهر في الموقع':'مخفي من الموقع'}{theme.published!==undefined&&(theme.published?' · منشور':' · مسودة')} · {theme.sort}</span>
    {theme.links!==null&&<span>الروابط المرتبطة {theme.links}</span>}
    <button className="sa-button" type="button" disabled={busy} onClick={()=>open(theme)}>تعديل {themeDisplayName(theme.slug,theme.name)}</button>
   </li>)}</ul>}
  {(filter.offset>0||page?.has_more)&&<div className="sa-theme-filter">
   <button onClick={()=>setFilter(f=>({...f,offset:f.offset-20}))} disabled={filter.offset===0||loading}>السابق</button>
   <button onClick={()=>setFilter(f=>({...f,offset:f.offset+20}))} disabled={!page?.has_more||loading}>التالي</button>
  </div>}
  {selected&&<div className="sa-surface sa-theme-editor" key={selected.id||'new'}>
   <h2>{selected.id?'تعديل '+themeDisplayName(selected.slug,selected.name):'إضافة ثيم من عارض مدعوم'}</h2>
   <form className="sa-theme-form" onSubmit={save}>
    {!selected.id&&<label>العارض المثبّت<AdminSelect name="slug" required value={selected.slug} onChange={e=>setSelected({...selected,slug:e.target.value})}>
     <option value="" disabled>اختر مساراً</option>{activeThemeDefinitions.map(t=><option key={t.slug} value={t.slug}>{t.name} · {t.slug}</option>)}
    </AdminSelect></label>}
    <label>اسم العرض<input name="name" required maxLength={120} defaultValue={selected.name}/></label>
    <label>الوصف<textarea name="description" maxLength={1000} defaultValue={selected.description??''}/></label>
    <label>التصنيفات مفصولة بفواصل<input name="categories" maxLength={270} defaultValue={selected.categories.join('، ')}/></label>
    <label>ترتيب العرض<input name="sort" type="number" min={0} max={9999} required defaultValue={selected.sort}/></label>
    {selected.id&&<label>صورة الغلاف<AdminSelect name="cover" value={selected.cover_id??''}
      onChange={e=>setSelected({...selected,cover_id:e.target.value||null})}>
     <option value="">الغلاف السابق</option>{assets.filter(a=>a.kind==='cover'&&!a.archived).map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
    </AdminSelect></label>}
    {selected.id&&selected.published!==undefined&&<label>حالة النشر<AdminSelect name="publication" value={publication?'published':'draft'}
     onChange={e=>{const published=e.target.value==='published';setPublication(published);if(!published)setIssuing(false);}}>
     <option value="draft">مسودة</option><option value="published" disabled={!selected.orderable}>منشور</option></AdminSelect></label>}
    <label><input name="active" type="checkbox" checked={issuing} onChange={e=>setIssuing(e.target.checked)}
     disabled={!selected.id||(!selected.orderable&&!selected.active)||selected.published!==undefined&&!publication&&!selected.active}/> إتاحة الإصدار للطلبات الجديدة</label>
    <label><input name="hidden" type="checkbox" defaultChecked={selected.hidden}/> إخفاء من الموقع</label>
    {selected.id&&!selected.priced&&selected.orderable&&<p>اضبط إتاحة التسعير قبل تفعيل طلبات الثيم.</p>}
    {eligible&&<section><h3>خيارات التخصيص التي يدعمها العارض</h3>
     <ul>{Object.entries(eligible.capabilities).map(([key,supported])=><li key={key}>{themeCapabilityLabels[key as keyof typeof themeCapabilityLabels]} · {supported?'مدعوم':'غير مدعوم'}</li>)}</ul>
     <Link to={'/preview/'+eligible.slug}>معاينة الثيم</Link>
    </section>}
    <div className="sa-theme-filter"><button className="sa-button sa-primary" disabled={busy}>حفظ الثيم</button>
     <button className="sa-button" type="button" disabled={busy} onClick={()=>{setSelected(undefined);setPreview(undefined);onDone?.();}}>إغلاق</button></div>
   </form>
   {selected.id&&eligible&&<ThemeRuntimeEditor key={selected.id+revision} theme={selected.id} slug={eligible.slug} revision={revision} library={assets}/>}
   {selected.id&&<section>
    <h3>الأصول</h3><p>PNG للأصول المرئية حتى 2 MiB، وMP3 حتى 3 MiB، وMP4 حتى 5 MiB.</p>
    <form className="sa-theme-filter" onSubmit={upload}>
     <label>نوع الأصل<AdminSelect value={kind} onChange={e=>setKind(e.target.value as keyof typeof kinds)}>{Object.entries(kinds).map(([value,label])=><option key={value} value={value}>{label}</option>)}</AdminSelect></label>
     <label>اسم الأصل<input name="label" required maxLength={100}/></label>
     <label>الملف<input name="asset" type="file" accept={kind==='audio'?'audio/mpeg':kind==='video'?'video/mp4':'image/png'} required/></label>
     <button className="sa-button" disabled={busy}>رفع الأصل</button>
    </form>
    <ul className="sa-theme-list">{assets.map(asset=><li key={asset.id}>
     <span>{asset.label} · {kinds[asset.kind as keyof typeof kinds]}{asset.archived?' · مؤرشف':''}</span>
     {!asset.archived&&<><button className="sa-button" type="button" disabled={busy} onClick={()=>void inspect(asset)}>معاينة الأصل</button>
     <button className="sa-button" type="button" disabled={busy} onClick={()=>void run(async()=>{
      await rpc('oomniah_theme_assets_v1',{p_revision:revision,p_theme:selected.id,p_action:'archive',p_asset:asset.id});
      setPreview(undefined);reload(n=>n+1);setNotice('أُرشف الأصل.');
     })}>أرشفة الأصل</button></>}
    </li>)}</ul>
    {preview&&(preview.mime==='image/png'?<img src={preview.url} alt="معاينة الأصل"/>:preview.mime==='audio/mpeg'?
     <audio src={preview.url} controls/>:<video src={preview.url} controls playsInline/>)}
   </section>}
  </div>}
 </section>;
}
