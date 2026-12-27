import AdminSelect from '../admin-experience/AdminSelect';
import {websiteAppearance} from './appearance';
import VersionHistory from './VersionHistory';
import {TestimonialsFields,MaintenanceFields} from './SiteControls';
import {siteMetadataRoutes} from './metadata';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {supabase} from '../supabase';
import Home from '../pages/oomniah/Home';
import Footer from '../pages/oomniah/Footer';
import {defaultSite,sectionLabels,type SiteContent,type TextBlock} from './content';
import {isSocialPlatform,siteAnchors,sitePages,socialHref,socialPlatforms,type SocialAccount,type SocialPlatform} from './social';
import {SocialIcon,SocialLink} from './SocialLinks';
import {WebsitePage} from './presentation';
import {assetEndpoint} from './assets';
import {WebsiteDraft} from './WebsiteDraft';
import EditorialFields from './EditorialFields';
import OccasionFields from './OccasionFields';
import CollectionFields,{type InventoryTheme} from './CollectionFields';
import {defaultCollections} from './collections';
import {CollectionPreview} from '../pages/oomniah/CollectionPages';
import {websiteSections} from './layout';
import {BrowseThemes} from '../pages/oomniah/storefront';
import {AgentGuide,AgentsPublic,AgentLegal} from '../pages/oomniah/AgentsPublic';
import './editor.css';

type Asset={id:string;label:string;mime?:string;draft_used?:boolean;versions?:number};
type Snapshot={
 permissions:Record<string,boolean>;maintenance:{enabled:boolean;message:string};actor_label?:string;revision:string;draft:SiteContent|null;published:string|null;actor:string|null;edited_at:string|null;
 assets:Asset[];accounts:SocialAccount[];versions:{id:string;created_at:string;actor:string}[];
};
type CategoryInventory={keys:string[];themeCategories:Record<string,string[]>;themes?:InventoryTheme[]};
type AccountForm={id?:string;platform:SocialPlatform;label:string;href:string;visible:boolean};
const newAccount:AccountForm={platform:'instagram',label:'',href:'',visible:true};
const pageLabels={about:'عن أمنية',terms:'شروط الاستخدام',privacy:'سياسة الخصوصية'} as const;
const errors:Record<string,string>={
 WEBSITE_LEGAL_APPROVAL_REQUIRED:'يلزم أن يطابق إصدار الوثيقة عقداً معتمداً قبل النشر.',
 WEBSITE_LEGAL_VERSION_IMMUTABLE:'هذه النسخة القانونية منشورة. استخدم معرّف إصدار معتمداً جديداً عند تغيير النص.',
 WEBSITE_LAYOUT_FIXED:'ترتيب أقسام الرئيسية ثابت. حدّث المسودة قبل الحفظ.',
 WEBSITE_REAL_REVIEW_REQUIRED:'يلزم رأي حقيقي وتصريح بالنشر؛ راجع بيانات الرأي.',
 WEBSITE_OWNER_LEGAL_REQUIRED:'نشر تغييرات الشروط والخصوصية يحتاج اعتماد المالك.',
 WEBSITE_MEDIA_RETAINED:'تحتفظ المكتبة بالملفات والإصدارات السابقة.',
 WEBSITE_STALE:'حُفظ تعديل في جلسة أخرى. أعد تحميل النسخة الحالية قبل المتابعة.',
 WEBSITE_INVALID:'تحقق من الحقول والحدود والروابط المسموحة.',
 WEBSITE_UNCHANGED:'لا توجد تغييرات جديدة لهذه العملية.',
 WEBSITE_ASSET_IN_USE:'الصورة مرتبطة بمسودة أو إصدار محفوظ.',
 '23505':'هذا العنوان مسجّل بالفعل.',
};
const rpc=async<T,>(name:string,args:Record<string,unknown>)=>{
 const {data,error}=await supabase.rpc(name,args);
 if(error)throw Error(errors[error.message]?error.message:error.code);
 return data as T;
};
const move=<T,>(items:T[],index:number,delta:number)=>{
 const copy=[...items];[copy[index],copy[index+delta]]=[copy[index+delta],copy[index]];return copy;
};
function TextBlocks({items,onChange,label,max}:{items:TextBlock[];onChange(next:TextBlock[]):void;label:string;max:number}){
 return <div className="cms-blocks">
  {items.map((block,index)=><div className="cms-row" key={index}>
   <label>{label} {index+1}<input value={block.title} maxLength={200} onChange={e=>onChange(items.map((b,i)=>i===index?{...b,title:e.target.value}:b))}/></label>
   <label><input type="checkbox" checked={block.visible!==false} onChange={e=>onChange(items.map((b,i)=>i===index?{...b,visible:e.target.checked}:b))}/> ظاهر بعد النشر</label>
   <label>النص<textarea value={block.body} maxLength={8000} onChange={e=>onChange(items.map((b,i)=>i===index?{...b,body:e.target.value}:b))}/></label>
   <button type="button" disabled={!index} onClick={()=>onChange(move(items,index,-1))}>تقديم</button>
   <button type="button" disabled={index===items.length-1} onClick={()=>onChange(move(items,index,1))}>تأخير</button>
   <button type="button" onClick={()=>{if(confirm('حذف هذا البند من المسودة؟'))onChange(items.filter((_,i)=>i!==index));}}>حذف البند</button>
  </div>)}
  <button type="button" disabled={items.length>=max} onClick={()=>onChange([...items,{title:'',body:''}])}>إضافة بند</button>
 </div>;
}

export default function WebsiteAdmin({revision}:{revision:string}){
 const [snapshot,setSnapshot]=useState<Snapshot>();
 const [content,setContent]=useState<SiteContent>(defaultSite),[offset,setOffset]=useState(0);
 const [account,setAccount]=useState<AccountForm>(newAccount),[screen,setScreen]=useState<'content'|'accounts'|'assets'|'editorial'|'collections'|'ads'|'reviews'|'faq'|'policies'|'seo'|'versions'|'maintenance'>('content');
 const [selectedVersion,setSelectedVersion]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [preview,setPreview]=useState<{assets:Record<string,string>;accounts:SocialAccount[];offset:number;more:boolean}>();
 const [previewWidth,setPreviewWidth]=useState('100%');
 const [previewPage,setPreviewPage]=useState<'home'|'catalog'|'collections'|'agents'|'guide'|'agentTerms'|'agentPrivacy'|keyof typeof pageLabels>('home');
 const [inventory,setInventory]=useState<CategoryInventory>();
 const [categoryError,setCategoryError]=useState(false),[categoryAttempt,setCategoryAttempt]=useState(0);
 const [uploadPreview,setUploadPreview]=useState<{url:string;video:boolean}>();
 useEffect(()=>()=>{if(uploadPreview)URL.revokeObjectURL(uploadPreview.url);},[uploadPreview]);
 const [mimeByAsset,setMimeByAsset]=useState<Record<string,string>>({});
 const library=snapshot?.assets.map(a=>({...a,mime:mimeByAsset[a.id]??'image/png'}))??[];
 const urls=useRef(new Set<string>());
 const lock=useRef(false),live=useRef(false);
 const saved=snapshot?.draft;
 const rights=snapshot?.permissions??{};
 const pageNames:Record<string,string>={'/':'الرئيسية','/about':'عن أمنية','/contact':'التواصل','/terms':'الشروط','/privacy-policy':'الخصوصية','/themes':'الثيمات','/prices':'الأسعار','/how-it-works':'طريقة الطلب','/faq':'الأسئلة','/agents':'الوكلاء','/agents/guide':'دليل الوكيل','/agents/terms':'شروط الوكلاء','/agents/privacy':'خصوصية الوكلاء'};
 const inventoryThemes=inventory?.themes;
 const collections=content.editorial?.collections??defaultCollections(inventoryThemes??[]);
 const sections=inventory?websiteSections(content,{initial:!saved&&content.sections.length===defaultSite.sections.length}):content.sections;
 const [dirty,setDirty]=useState(false);
 function editContent(next:SiteContent){if(!rights.edit)return;setContent(next);setDirty(true);}
 const accountDirty=!!(account.id||account.label||account.href);
 const accounts=snapshot?.accounts.slice(0,20)??[];
 const previewAccounts=previewAccountList();
 function previewAccountList():SocialAccount[]{
  if(!preview)return [];
  if(!account.label.trim()||!socialHref(account.platform,account.href))return preview.accounts;
  const edited={...account,id:account.id??'draft-preview'};
  return account.id?preview.accounts.map(a=>a.id===account.id?edited:a):[...preview.accounts,edited];
 }
 useEffect(()=>{
  let live=true;
  if(snapshot)void supabase.rpc('oomniah_website_asset_library_v1',{p_revision:revision}).then(({data,error})=>{
   if(live&&!error&&data)setMimeByAsset(data);
  });
  return()=>{live=false;};
 },[revision,snapshot]);
 useEffect(()=>{
  let active=true;
  setInventory(undefined);setCategoryError(false);
  void supabase.rpc('oomniah_website_category_admin_v1',{p_revision:revision}).then(({data,error})=>{
   if(!active)return;
   if(error||!Array.isArray(data?.keys))setCategoryError(true);else setInventory(data);
  });
  return()=>{active=false;};
 },[revision,categoryAttempt]);
 function report(e:unknown){setError(errors[(e as Error).message]??'تعذّر إكمال العملية. تحقق من الاتصال والصلاحية.');}
 function receive(next:Snapshot,replaceContent=false){
  setSnapshot(next);if(replaceContent){setContent(next.draft??defaultSite);setDirty(false);}
 }
 async function read(page=0){
  return rpc<Snapshot>('oomniah_website_admin_v1',{p_revision:revision,p_offset:page});
 }
 useEffect(()=>{
  live.current=true;
  const blobs=urls.current;
  let active=true;
  void rpc<Snapshot>('oomniah_website_admin_v1',{p_revision:revision}).then(data=>{
   if(active){setSnapshot(data);setContent(data.draft??defaultSite);}
  }).catch(e=>{if(active)report(e);});
  return()=>{active=false;live.current=false;blobs.forEach(url=>URL.revokeObjectURL(url));blobs.clear();};
 },[revision]);
 async function run(action:()=>Promise<void>){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{await action();}catch(e){if(live.current)report(e);}
  finally{lock.current=false;if(live.current)setBusy(false);}
 }
 async function mutate(action:string,payload:unknown={},message='حُفظ التعديل في المسودة.'){
  if(!snapshot)return;
  await run(async()=>{
   const data=await rpc<Snapshot>('oomniah_website_admin_v1',{
    p_revision:revision,p_action:action,p_expected:snapshot.revision,p_payload:payload,p_offset:offset,
   });
   if(!live.current)return;
   receive(data,action==='save'||action==='account_delete');setNotice(message);
   if(action==='account_save'||action==='account_delete')setAccount(newAccount);
   if(action==='account_delete'&&!data.accounts.length&&offset>0){setOffset(offset-20);receive(await read(offset-20),true);}
  });
 }
 function saveAccount(event:FormEvent){
  event.preventDefault();
  const href=socialHref(account.platform,account.href);
  if(!href||!account.label.trim()){report(Error('WEBSITE_INVALID'));return;}
  void mutate('account_save',{...account,href});
 }
 async function upload(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const form=event.currentTarget,data=new FormData(form),file=data.get('image');
  if(!(file instanceof File)||!['image/png','video/mp4'].includes(file.type)||file.size>(file.type==='video/mp4'?5:2)*1024*1024){report(Error('WEBSITE_INVALID'));return;}
  await run(async()=>{
   const endpoint=assetEndpoint();
   const {data:session}=await supabase.auth.getSession();
   if(!endpoint||!session.session)throw Error('WEBSITE_FORBIDDEN');
   const response=await fetch(endpoint+'/upload',{method:'POST',headers:{
    Authorization:'Bearer '+session.session.access_token,'Content-Type':file.type,
    'x-authority-revision':revision,'x-website-label':encodeURIComponent(String(data.get('label')??'')),
   },body:file,cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)});
   if(!response.ok)throw Error('WEBSITE_ASSET_INVALID');
   if(!live.current)return;
   const next=await read(offset);if(next.revision!==snapshot?.revision)throw Error('WEBSITE_STALE');receive(next);form.reset();setNotice(file.type==='image/png'?'حُفظت الصورة في المكتبة.':'حُفظ الفيديو في المكتبة.');
  });
 }
 function closePreview(){
  urls.current.forEach(url=>URL.revokeObjectURL(url));urls.current.clear();setPreview(undefined);
 }
 async function openPreview(){
  closePreview();
  await run(async()=>{
   const ids=[...new Set([content.seo.image,...Object.values(content.seo.pages??{}).map(p=>p.image),...content.sections.map(s=>s.image),...(content.editorial?.guide??[]).map(c=>c.image),
    ...collections.map(row=>row.image),...(content.editorial?.partners??[]).map(p=>p.image),...(content.editorial?.ads??[]).map(a=>a.asset)].filter(Boolean))];
   const media=await Promise.allSettled(ids.map(async id=>{
    const bytes=await rpc<string>('oomniah_website_asset_admin_v1',{p_revision:revision,p_asset:id});
    if(!bytes||!live.current)throw Error('WEBSITE_ASSET_INVALID');
    const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(bytes),char=>char.charCodeAt(0))],{type:mimeByAsset[id]??'image/png'}));
    urls.current.add(url);
    return [id,url] as const;
   }));
   if(!live.current)return;
   const first=await read(0);
   if(!live.current)return;
   if(first.revision!==snapshot?.revision)throw Error('WEBSITE_STALE');
   setPreview({accounts:first.accounts.slice(0,20),offset:0,more:first.accounts.length>20,
    assets:Object.fromEntries(media.flatMap(result=>result.status==='fulfilled'?[result.value]:[]))});
   if(media.some(result=>result.status==='rejected'))setNotice('تعذّر تحميل بعض صور المعاينة.');
  });
 }
 function assetSelect(value:string,change:(id:string)=>void){
  return <AdminSelect value={value} onChange={e=>change(e.target.value)}><option value="">بدون صورة مخصصة</option>
   {library.filter(asset=>asset.mime!=='video/mp4').map(asset=><option key={asset.id} value={asset.id}>{asset.label}</option>)}
  </AdminSelect>;
 }
 const previewAccount=account.href.trim()&&account.label.trim()&&socialHref(account.platform,account.href)?
  {...account,id:account.id??'draft-preview'}:null;
 return <section className="website-editor" dir="rtl" aria-label="إدارة الموقع">
  <h1>إدارة الموقع</h1>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!snapshot&&!error&&<p role="status">جارٍ تحميل مسودة الموقع…</p>}
  <button type="button" disabled={busy} onClick={()=>{if((dirty||accountDirty)&&!confirm('إهمال التغييرات غير المحفوظة؟'))return;
   closePreview();void run(async()=>{receive(await read(),true);setOffset(0);setAccount(newAccount);});}}>إعادة تحميل المسودة</button>
  {snapshot&&<>
   <p>{snapshot.edited_at?<>آخر تعديل <time dateTime={snapshot.edited_at}>{new Date(snapshot.edited_at).toLocaleString('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad'})}</time> · {snapshot.actor_label??'حساب مخوّل'}</>:'لم تُحفظ مسودة بعد.'}</p>
   <p>{snapshot.published?'يوجد إصدار منشور مستقل عن المسودة.':'الموقع يستخدم المحتوى الأصلي؛ لم يُنشر إصدار من المحرر بعد.'} · التوقيت: بغداد</p>
   <nav aria-label="أقسام إدارة الموقع">{([['content','الرئيسية'],['assets','الصور والوسائط'],['ads','البنرات والإعلانات'],['reviews','آراء الزبائن'],['faq','الأسئلة الشائعة'],['accounts','معلومات التواصل'],['policies','الشروط والخصوصية'],['seo','محركات البحث والمشاركة'],['versions','المسودات والإصدارات'],['maintenance','وضع الصيانة'],['editorial','دليل الوكلاء والشراكات'],['collections','مجموعات المناسبات']] as const).map(([id,label])=><button key={id} aria-pressed={screen===id} onClick={()=>setScreen(id)}>{label}</button>)}</nav>
   <fieldset disabled={busy}>
   {screen==='content'&&<>
    <h2>أقسام الصفحة الرئيسية</h2>
    {sections.map(section=>{
     const patch=(value:Partial<typeof section>)=>editContent({...content,sections:sections.map(s=>s.id===section.id?{...s,...value}:s)});
     return <details key={section.id} className="cms-row" data-section={section.id}>
      <summary>{sectionLabels[siteAnchors.indexOf(section.id)]} · {section.visible?'ظاهر':'مخفي'}</summary>
      <label><input type="checkbox" checked={section.visible} onChange={e=>patch({visible:e.target.checked})}/> ظاهر</label>
      <label>العنوان<input value={section.title} maxLength={200} onChange={e=>patch({title:e.target.value})}/></label>
      <label>الوصف<textarea value={section.description} maxLength={2500} onChange={e=>patch({description:e.target.value})}/></label>
      <label>الصورة أو البنر{assetSelect(section.image,image=>patch({image}))}</label>
      <label>النص البديل للصورة<input value={section.alt} maxLength={180} onChange={e=>patch({alt:e.target.value})}/></label>
      <label>نص الزر<input value={section.cta} maxLength={100} onChange={e=>patch({cta:e.target.value})}/></label>
      <label>وجهة الزر<AdminSelect value={section.target} onChange={e=>patch({target:e.target.value,...(!e.target.value&&{cta:''})})}>
       <option value="">بلا وجهة</option>
       {sitePages.map(path=><option key={path} value={path}>{pageNames[path]??'إنشاء رسالة'}</option>)}
       {sections.map(({id})=><option key={id} value={'/#'+id}>{sectionLabels[siteAnchors.indexOf(id)]}</option>)}
       {accounts.map(a=><option key={a.id} value={'account:'+a.id}>{a.label}</option>)}
       {section.target.startsWith('account:')&&!accounts.some(a=>'account:'+a.id===section.target)&&<option value={section.target}>الحساب المرتبط</option>}
      </AdminSelect></label>

     </details>;
    })}
    {inventory?<OccasionFields keys={inventory.keys} preferences={content.editorial?.occasions}
     onChange={occasions=>editContent({...content,editorial:{...content.editorial,occasions}})}/>:categoryError?
     <p role="status">تعذّر تحميل إعدادات المناسبات والأقسام الإضافية. <button type="button" onClick={()=>setCategoryAttempt(n=>n+1)}>إعادة تحميلها</button></p>:
     <p role="status">جارٍ تحميل التصنيفات والأقسام الإضافية…</p>}
   </>}
   {screen==='faq'&&<>
    <h2>الأسئلة الشائعة</h2><details open className="cms-row"><summary>الأسئلة الشائعة</summary><TextBlocks items={content.faq} max={80} label="السؤال" onChange={faq=>editContent({...content,faq})}/></details>
   </>}
   {screen==='policies'&&<><h2>الشروط والخصوصية</h2>
    <p>تغيير النصوص القانونية يحتاج موافقة المالك. الاتفاقيات المقبولة سابقاً مستقلة ومحفوظة.</p>
    {Object.entries(pageLabels).map(([key,label])=>{
     const id=key as keyof typeof pageLabels,page=content[id];
     const patch=(part:Partial<typeof page>)=>editContent({...content,[id]:{...page,...part}});
     return <details key={id} className="cms-row"><summary>{label}</summary>
      <label>عنوان الصفحة<input value={page.title} maxLength={200} onChange={e=>patch({title:e.target.value})}/></label>
      <label>الوصف<textarea value={page.description} maxLength={2500} onChange={e=>patch({description:e.target.value})}/></label>
      <label>تاريخ المراجعة<input value={page.date} maxLength={80} onChange={e=>patch({date:e.target.value})}/></label>
      <TextBlocks items={page.blocks} label="العنوان" max={60} onChange={blocks=>patch({blocks})}/>
     </details>;
    })}
   </>}
   {screen==='seo'&&<><h2>محركات البحث والمشاركة</h2>
    <details open className="cms-row"><summary>بيانات المشاركة ومحركات البحث</summary>
     <label>عنوان الموقع<input value={content.seo.title} maxLength={100} onChange={e=>editContent({...content,seo:{...content.seo,title:e.target.value}})}/></label>
     <label>وصف الموقع<textarea value={content.seo.description} maxLength={300} onChange={e=>editContent({...content,seo:{...content.seo,description:e.target.value}})}/></label>
     <label>صورة المشاركة{assetSelect(content.seo.image,image=>editContent({...content,seo:{...content.seo,image}}))}</label>
    </details>
    {siteMetadataRoutes.map(path=>{const page=content.seo.pages?.[path];return <details className="cms-row" key={path}><summary>{pageNames[path]??'صفحة عامة'}</summary>{!page?<button type="button" onClick={()=>editContent({...content,seo:{...content.seo,pages:{...content.seo.pages,[path]:{title:content.seo.title,description:content.seo.description,image:content.seo.image,indexable:true}}}})}>تخصيص بيانات الصفحة</button>:<>{(['title','description'] as const).map(key=><label key={key}>{key==='title'?'العنوان':'الوصف'}<input maxLength={key==='title'?100:300} value={page[key]} onChange={e=>editContent({...content,seo:{...content.seo,pages:{...content.seo.pages,[path]:{...page,[key]:e.target.value}}}})}/></label>)}<label>صورة المشاركة{assetSelect(page.image,image=>editContent({...content,seo:{...content.seo,pages:{...content.seo.pages,[path]:{...page,image}}}}))}</label><label><input type="checkbox" checked={page.indexable} onChange={e=>editContent({...content,seo:{...content.seo,pages:{...content.seo.pages,[path]:{...page,indexable:e.target.checked}}}})}/> السماح بالفهرسة</label></>}</details>;})}
   </>}
   {screen==='content'&&<>
    <label>نص التذييل<textarea value={content.footer} maxLength={700} onChange={e=>editContent({...content,footer:e.target.value})}/></label>
    <label>الشريط المتحرك<input value={content.marquee} maxLength={500} onChange={e=>editContent({...content,marquee:e.target.value})}/></label>
   </>}
   {screen==='accounts'&&<>
    <h2>حسابات التواصل الاجتماعي</h2>
    <form onSubmit={saveAccount} className="cms-row">
     <label>التطبيق<AdminSelect name="platform" value={account.platform} onChange={e=>{if(isSocialPlatform(e.target.value))setAccount({...account,platform:e.target.value as SocialPlatform});}}>
      {Object.entries(socialPlatforms).map(([key,[name]])=><option key={key} value={key}>{name}</option>)}
     </AdminSelect></label>
     <SocialIcon platform={account.platform}/>
     <label>الاسم الظاهر<input name="label" maxLength={100} required value={account.label} onChange={e=>setAccount({...account,label:e.target.value})}/></label>
     <label>رابط الحساب<input name="href" dir="ltr" maxLength={1000} required value={account.href} onChange={e=>setAccount({...account,href:e.target.value})}/></label>
     <label><input name="visible" type="checkbox" checked={account.visible} onChange={e=>setAccount({...account,visible:e.target.checked})}/> ظاهر بعد النشر</label>
     {previewAccount&&<div><span>المعاينة </span><SocialLink account={previewAccount}/></div>}
     <button disabled={!rights.edit}>{account.id?'حفظ تعديل الحساب':'إضافة الحساب'}</button>
     <button type="button" onClick={()=>setAccount(newAccount)}>إفراغ الحقول</button>
    </form>
    <ol className="cms-accounts">{accounts.map((a,index)=><li className="cms-row" key={a.id}>
     <SocialLink account={a}/> <span>{a.visible?'ظاهر':'مخفي'}</span>
     <button onClick={()=>setAccount(a)}>تعديل {a.label}</button>
     <button disabled={offset===0&&index===0} onClick={()=>void mutate('account_up',{id:a.id})}>تقديم {a.label}</button>
     <button disabled={snapshot.accounts.length<=20&&index===accounts.length-1} onClick={()=>void mutate('account_down',{id:a.id})}>تأخير {a.label}</button>
     <button disabled={dirty} onClick={()=>{if(confirm('حذف حساب '+a.label+' من المسودة؟'))void mutate('account_delete',{id:a.id});}}>حذف {a.label}</button>
    </li>)}</ol>
    <div className="cms-actions">
     {[offset-20,offset+20].map((page,i)=><button key={i} disabled={page<0||i===1&&snapshot.accounts.length<=20}
      onClick={()=>void run(async()=>{const next=await read(page);if(next.revision!==snapshot.revision)throw Error('WEBSITE_STALE');receive(next);setOffset(page);})}>{i===0?'الحسابات السابقة':'الحسابات التالية'}</button>)}
    </div>
   </>}
   {screen==='collections'&&inventoryThemes&&<CollectionFields collections={collections} previous={saved?.editorial?.collections??[]}
    themes={inventoryThemes} assets={library} onChange={rows=>editContent({...content,editorial:{...content.editorial,collections:rows}})}/>}
   {(screen==='editorial'||screen==='ads')&&<EditorialFields only={screen==='ads'?'ads':undefined} value={content.editorial??{}} assets={library} independentSections={Boolean(inventory)} change={editorial=>editContent({...content,editorial})}/>}
   {screen==='assets'&&<>
    <h2>مكتبة الصور</h2>
    <form className="cms-row" onSubmit={upload}>
     <label>اسم الملف<input name="label" maxLength={100} required/></label>
     <label>PNG حتى 2 MiB أو MP4 حتى 5 MiB<input name="image" type="file" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(!['image/png','video/mp4'].includes(file.type)||file.size>(file.type==='video/mp4'?5:2)*1024*1024){report(Error('WEBSITE_INVALID'));return;}setUploadPreview({url:URL.createObjectURL(file),video:file.type==='video/mp4'});}} accept="image/png,.png,video/mp4,.mp4" required/></label>
     {uploadPreview&&(uploadPreview.video?<video controls src={uploadPreview.url} style={{maxWidth:'100%',maxHeight:240}}/>:<img src={uploadPreview.url} alt="معاينة الملف قبل الرفع" style={{maxWidth:'100%',maxHeight:240}}/>)}
     <button disabled={!rights.media}>رفع الملف</button>
    </form>
    <p>استبدال صورة يتم برفع ملف جديد واختياره في المحتوى ثم حفظ المسودة ونشرها. الوسائط القديمة محفوظة للاستعادة.</p><p>الصورة الرئيسية الأصلية: <img src="/official/hero-gift.webp" alt="صورة الواجهة الأصلية" style={{maxWidth:160}}/></p>
    <ul>{snapshot.assets.map(asset=><li className="cms-row" key={asset.id}>{asset.label} · {asset.draft_used?'مستخدمة في المسودة':'غير مستخدمة في المسودة'} · {asset.versions??0} إصدارات محفوظة <MediaPreview asset={asset} revision={revision}/></li>)}</ul>
   </>}
   {screen==='reviews'&&<TestimonialsFields content={content} change={editContent} editable={rights.edit}/>}
   {screen==='maintenance'&&<MaintenanceFields key={snapshot.revision} value={snapshot.maintenance} allowed={rights.maintenance} save={value=>void mutate('maintenance',value,'حُفظ وضع الصيانة.')}/>}
   {screen==='versions'&&<><p>المعاينة تعرض المسودة الخاصة. النشر والاستعادة عمليتان مستقلتان بعد التأكيد.</p><VersionHistory revision={revision} current={snapshot.published} choose={setSelectedVersion}/></>}
   <div className="cms-actions">
    <button onClick={()=>void openPreview()}>معاينة المسودة</button>
    <button disabled={!rights.edit||!!saved&&!dirty} onClick={()=>void mutate('save',{...content,sections},'حُفظت مسودة الموقع.')}>حفظ مسودة الموقع</button>
    <button disabled={!rights.publish||!saved||dirty||accountDirty} onClick={()=>{if(confirm('نشر هذه المسودة للزوار؟'))void mutate('publish',{},'نُشرت نسخة الموقع.');}}>نشر الموقع</button>
    {snapshot.versions.length>0&&<><label>النسخ المنشورة<AdminSelect value={selectedVersion} onChange={e=>setSelectedVersion(e.target.value)}>
     <option value="">اختر نسخة سابقة</option>{selectedVersion&&!snapshot.versions.some(v=>v.id===selectedVersion)&&<option value={selectedVersion}>نسخة مختارة من سجل الإصدارات</option>}{snapshot.versions.map(v=><option value={v.id} key={v.id} disabled={v.id===snapshot.published}>{new Date(v.created_at).toLocaleString('ar-IQ-u-nu-latn')}</option>)}
    </AdminSelect></label><button disabled={!rights.restore||!selectedVersion||dirty||accountDirty} onClick={()=>{if(confirm('استعادة هذه النسخة للزوار؟'))
     void mutate('rollback',{id:selectedVersion},'استُعيدت النسخة المنشورة.');}}>استعادة النسخة</button></>}
   </div>
   </fieldset>
  </>}
  {preview&&<section className="cms-preview" aria-label="معاينة مسودة الموقع">
   <h2>معاينة مسودة الموقع</h2>
   <p>هذه معاينة تحريرية داخل اللوحة. يتغير عرض المحتوى داخل اللوحة، وتعمل أنماط الهاتف حسب عرض نافذة المتصفح.</p>
   <label>صفحة المعاينة<AdminSelect value={previewPage} onChange={e=>setPreviewPage(e.target.value as typeof previewPage)}>
    <option value="home">الرئيسية</option><option value="catalog">كتالوج الثيمات</option>{inventoryThemes&&<option value="collections">مجموعات المناسبات</option>}<option value="agents">بوابة الوكلاء</option><option value="guide">دليل الوكيل</option>
    <option value="agentTerms">شروط الوكلاء</option><option value="agentPrivacy">خصوصية الوكلاء</option>{Object.entries(pageLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
   </AdminSelect></label>
   <label>عرض المعاينة<AdminSelect value={previewWidth} onChange={e=>setPreviewWidth(e.target.value)}>
    <option value="100%">حسب مساحة اللوحة</option><option value="360px">360 بكسل</option>
    <option value="768px">768 بكسل</option><option value="1366px">1366 بكسل</option>
   </AdminSelect></label>
   <button onClick={closePreview}>إغلاق المعاينة</button>
   <details><summary>معاينة بيانات المشاركة</summary>
    <h3>{content.seo.title}</h3><p>{content.seo.description}</p>
    {preview.assets[content.seo.image]&&<img className="site-banner" src={preview.assets[content.seo.image]} alt="صورة المشاركة"/>}
   </details>
   {preview.more&&<button disabled={busy} onClick={()=>void run(async()=>{
    const next=await read(preview.offset+20);
    if(next.revision!==snapshot?.revision)throw Error('WEBSITE_STALE');
    setPreview({...preview,offset:preview.offset+20,more:next.accounts.length>20,accounts:[...preview.accounts,...next.accounts.slice(0,20)]});
   })}>حسابات إضافية في المعاينة</button>}
   <WebsiteDraft content={{...content,sections,editorial:{...content.editorial,collections}}} accounts={previewAccounts} assets={preview.assets} themeCategories={inventory?.themeCategories}>
    <div className="cms-preview-scroll"><div className="cms-preview-surface of-site of-cinematic" data-public-appearance data-website-theme={websiteAppearance(content.appearance)} style={{width:previewWidth}}>
     {previewPage==='home'?<><Home/><Footer/></>:previewPage==='catalog'?<BrowseThemes/>:previewPage==='collections'?<CollectionPreview/>:previewPage==='agents'?<AgentsPublic/>:previewPage==='guide'?<AgentGuide/>:
      previewPage==='agentTerms'||previewPage==='agentPrivacy'?<AgentLegal kind={previewPage==='agentTerms'?'terms':'privacy'}/>:
      <WebsitePage page={content[previewPage]} icon=""/>}
    </div></div>
   </WebsiteDraft>
  </section>}
 </section>;
}

function MediaPreview({asset,revision}:{asset:Asset;revision:string}){const [url,setUrl]=useState(''),[error,setError]=useState(false);useEffect(()=>()=>{if(url)URL.revokeObjectURL(url);},[url]);return <>{url?(asset.mime==='video/mp4'?<video controls src={url} style={{maxWidth:'100%',maxHeight:200}}/>:<img src={url} alt={asset.label} style={{maxWidth:200,maxHeight:200}}/>):<button type="button" onClick={()=>void rpc<string>('oomniah_website_asset_admin_v1',{p_revision:revision,p_asset:asset.id}).then(bytes=>setUrl(URL.createObjectURL(new Blob([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],{type:asset.mime??'image/png'})))).catch(()=>setError(true))}>معاينة {asset.label}</button>}{error&&<p role="alert">تعذّر تحميل الملف. أعد المحاولة.</p>}</>;}
