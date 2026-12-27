import DateField from '../admin-experience/DateField';
import AdminSelect from '../admin-experience/AdminSelect';
import {supabase} from '../supabase';
import {assetUrl} from '../website-cms/assets';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {useAuthoritySession} from '../authority/client';
import {CampaignCard} from './CampaignCard';
import {adminRead,campaignCommand,kinds,pages,safeUrl,states,uploadImage,
 type Action,type Campaign,type Counts,type Detail,type History,type Input,type ListRow,type Mode,type Page,type Target} from './api';

const actions:Record<Action,string>={create:'إنشاء مسودة',edit:'تعديل المسودة',publish:'اعتماد النشر',stop:'إيقاف النشر',archive:'أرشفة الحملة'};
const format=new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad',dateStyle:'medium',timeStyle:'short'});
const wallTime=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Baghdad',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const editTime=(value:Date)=>wallTime.format(value).replace(' ','T');
const initial=():Input=>{
 const now=Date.now();
 return {title:'',body:'',kind:'notice',alt:'',button:'',url:'',placement:'modal',frequency:'once',delay_hours:24,prominent:false,
  starts_at:editTime(new Date(now)),ends_at:editTime(new Date(now+86400000)),priority:50,
  agent_mode:'off',agent_ids:[],gift_mode:'off',gift_ids:[],site_pages:[],image_id:null};
};
function fromCampaign(c:Campaign):Input{
 return {...c.content,starts_at:editTime(new Date(c.starts_at)),ends_at:editTime(new Date(c.ends_at)),priority:c.priority,
  agent_mode:c.agent_mode,agent_ids:c.agent_ids,gift_mode:c.gift_mode,gift_ids:c.gift_ids,site_pages:c.site_pages,image_id:c.image_id};
}
const wire=(input:Input):Input=>({...input,starts_at:input.starts_at+':00+03:00',ends_at:input.ends_at+':00+03:00',
 agent_ids:input.agent_mode==='selected'?input.agent_ids:[],gift_ids:input.gift_mode==='selected'?input.gift_ids:[]});
function CountDisplay({counts}:{counts:Counts}){
 return <ul className="campaign-counts">
  <li>الوكلاء <strong>{counts.agents}</strong></li><li>روابط الهدايا المؤهلة <strong>{counts.gifts}</strong></li>
  <li>الموقع <strong>{counts.site_pages.length?counts.site_pages.map(p=>pages[p]).join('، '):'دون استهداف'}</strong></li>
 </ul>;
}
function Pagination({offset,more,setOffset}:{offset:number;more?:boolean;setOffset:(n:number)=>void}){
 if(!offset&&!more)return null;
 return <nav className="campaign-controls" aria-label="صفحات النتائج">
  <button type="button" className="campaign-button" disabled={!offset} onClick={()=>setOffset(Math.max(0,offset-20))}>السابق</button>
  <button type="button" className="campaign-button" disabled={!more} onClick={()=>setOffset(offset+20)}>التالي</button>
 </nav>;
}
function useLookup<T>(revision:string,kind:string,query:string,filter:string,offset:number,refresh:number,id?:string){
 const [data,setData]=useState<Page<T>>(),[error,setError]=useState('');
 useEffect(()=>{
  const ctrl=new AbortController();setData(undefined);setError('');
  void adminRead<Page<T>>(revision,kind,{query,filter,offset,id},ctrl.signal)
   .then(page=>{if(!ctrl.signal.aborted)setData(page);}).catch(e=>{if(!ctrl.signal.aborted)setError((e as Error).message);});
  return()=>ctrl.abort();
 },[revision,kind,query,filter,offset,refresh,id]);
 return {data,error};
}
function TargetPicker({kind,revision,ids,onSelect}:{kind:'agents'|'gifts';revision:string;ids:string[];onSelect:(ids:string[])=>void}){
 const [term,setTerm]=useState(''),[filter,setFilter]=useState(''),[offset,setOffset]=useState(0);
 const [seen,setSeen]=useState<Record<string,string>>({});
 const {data,error}=useLookup<Target>(revision,kind,term,filter,offset,0);
 const labels=Object.fromEntries(data?.rows.map(row=>[row.id,row.label])??[]);
 const title=kind==='agents'?'اختيار الوكلاء':'اختيار روابط الهدايا';
 return <fieldset><legend>{title}</legend>
  <div className="campaign-search">
   <label>{kind==='agents'?'اسم الوكيل':'الثيم أو رمز الرابط الكامل'}<input name={kind+'Query'} maxLength={128} onKeyDown={e=>{
    if(e.key==='Enter'){e.preventDefault();setTerm(e.currentTarget.value.trim());setOffset(0);}
   }} onBlur={e=>{if(e.currentTarget.value.trim()!==term){setTerm(e.currentTarget.value.trim());setOffset(0);}}}/></label>
   {kind==='gifts'&&<label>نوع الرابط<AdminSelect value={filter} onChange={e=>{setFilter(e.target.value);setOffset(0);}}>
    <option value="">جميع الأنواع</option><option value="legacy">قديم</option><option value="first_open_v1">أول فتح</option>
   </AdminSelect></label>}
  </div>
  <p>{ids.length} مختار من 100</p>
  {!!ids.length&&<ul className="campaign-selection">{ids.map(id=><li key={id}>{seen[id]??labels[id]??('…'+id.slice(-8))}
   <button type="button" className="campaign-button" onClick={()=>onSelect(ids.filter(x=>x!==id))}>إزالة</button></li>)}</ul>}
  {error?<p role="alert">{error}</p>:!data?<p role="status">جارٍ البحث…</p>:!data.rows.length?<p>لا نتائج مؤهلة.</p>:null}
  <ul className="campaign-selection">{data?.rows.map(row=><li key={row.id}><label className="campaign-controls" style={{display:'flex',alignItems:'center'}}>
   <input type="checkbox" checked={ids.includes(row.id)} disabled={ids.length>=100&&!ids.includes(row.id)} onChange={e=>{
    setSeen({...seen,[row.id]:row.label});onSelect(e.target.checked?[...ids,row.id]:ids.filter(x=>x!==row.id));
   }}/>{row.label}{row.branch?' · '+row.branch:''}{row.pending_open?' · بانتظار أول فتح':''}
  </label></li>)}</ul>
  <Pagination offset={offset} more={data?.has_more} setOffset={setOffset}/>
 </fieldset>;
}

export default function CampaignAdmin({initialCampaign}:{initialCampaign?:string}){
 const actor=useAuthoritySession(),revision=String(actor?.revision??'');
 const has=(p:string)=>actor?.permissions.some(g=>g.permission===p&&g.scope_kind==='platform')===true;
 const manage=has('communications.manage'),publish=has('communications.publish');
 const [view,setView]=useState<string>(initialCampaign??'list');
 const [query,setQuery]=useState(''),[filter,setFilter]=useState(''),[offset,setOffset]=useState(0),[refresh,setRefresh]=useState(0);
 const [notice]=useState('');
 const {data,error}=useLookup<ListRow>(revision,'list',query,filter,offset,refresh);
 return <div className="campaign-admin" dir="rtl">
  <header><h1>الحملات والإعلانات</h1><p>لوحات الوكلاء، روابط الهدايا والموقع الرسمي · توقيت بغداد</p></header>
  {view==='list'?<>
   <div className="campaign-controls">
    {manage&&<><button className="campaign-button" onClick={()=>setView('new')}>إنشاء حملة</button>
</>}
   </div>
   {notice&&<p role="status">{notice}</p>}
   <form className="sa-surface campaign-search" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);
    setQuery(String(f.get('search')??'').trim());setFilter(String(f.get('state')??''));setOffset(0);}}>
    <label>عنوان الحملة<input name="search" maxLength={128} defaultValue={query}/></label>
    <label>الحالة<AdminSelect name="state" defaultValue={filter}><option value="">جميع الحالات</option>
     {Object.entries(states).map(([key,label])=><option key={key} value={key}>{label}</option>)}</AdminSelect></label>
    <button className="campaign-button">بحث</button>
   </form>
   {error?<p role="alert">{error} <button className="campaign-button" onClick={()=>setRefresh(n=>n+1)}>إعادة المحاولة</button></p>
    :!data?<p role="status">جارٍ تحميل الحملات…</p>:!data.rows.length?<p>لا توجد حملات في هذه القائمة.</p>:null}
   {data?.rows.map(row=><article className="sa-surface" key={row.id}>
    <h2>{row.title||kinds[row.kind]}</h2><p>{states[row.state]} · {format.format(new Date(row.starts_at))} — {format.format(new Date(row.ends_at))}</p>
    {row.counts&&<CountDisplay counts={row.counts}/>}
    <button className="campaign-button" onClick={()=>setView(row.id)}>فتح الحملة</button>
   </article>)}
   <Pagination offset={offset} more={data?.has_more} setOffset={setOffset}/>
  </>:<><button className="campaign-button" onClick={()=>{setView('list');setRefresh(n=>n+1);}}>العودة إلى الحملات</button>
   <CampaignEditor key={view} id={view==='new'?null:view} revision={revision} manage={manage} publish={publish}
    afterCreate={setView}/></>}
 </div>;
}

function CampaignEditor({id,revision,manage,publish,afterCreate}:{id:string|null;revision:string;manage:boolean;publish:boolean;afterCreate:(id:string)=>void}){
 const [links,setLinks]=useState<{coupons:{code:string;active:boolean;expires_at:string|null}[];banners:{id:string;title:string;asset:string;mime:string}[]}>();
 useEffect(()=>{let active=true;void supabase.rpc('oomniah_campaign_links_v1',{p_revision:revision}).then(({data,error})=>{if(active&&!error)setLinks(data);});return()=>{active=false;};},[revision]);
 const [saved,setSaved]=useState<Detail>(),[draft,setDraft]=useState<Input>(initial),[preview,setPreview]=useState<Detail>();
 const [refresh,setRefresh]=useState(0),[busy,setBusy]=useState(false),[imageBusy,setImageBusy]=useState(false);
 const [error,setError]=useState(''),[message,setMessage]=useState(''),[history,setHistory]=useState(false);
 const [confirm,setConfirm]=useState<Action>(),[verified,setVerified]=useState(false);
 const receipt=useRef<{signature:string;id:string}|undefined>(undefined);
 const actor=useAuthoritySession();
 const receiptKey='oomniah:campaign-receipt:'+actor?.user_id+':'+(id??'new');
 const request=useRef(false);
 useEffect(()=>{
  if(!id)return;
  const ctrl=new AbortController();setError('');
  void adminRead<Detail>(revision,'detail',{id},ctrl.signal).then(v=>{
   if(!ctrl.signal.aborted){setSaved(v);setDraft(fromCampaign(v.campaign));setPreview(undefined);}
  }).catch(e=>{if(!ctrl.signal.aborted)setError((e as Error).message);});
  return()=>ctrl.abort();
 },[id,revision,refresh]);
 const editable=manage&&(!id||saved?.state==='draft');
 function edit<K extends keyof Input>(key:K,value:Input[K]){setDraft(prev=>({...prev,[key]:value}));setPreview(undefined);setConfirm(undefined);setVerified(false);}
 async function showPreview(){
  setError('');setPreview(undefined);setConfirm(undefined);setVerified(false);setBusy(true);
  try{
   if(draft.url&&!safeUrl(draft.url))throw Error('استخدم رابط HTTPS مباشراً.');
   const result=await adminRead<Detail>(revision,'preview',{input:wire(draft)});
   setPreview(result);
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 async function command(action:Action){
  if(request.current)return;
  request.current=true;setBusy(true);setError('');setMessage('');
  try{
   const input=action==='create'||action==='edit'?wire(draft):null;
   const signature=JSON.stringify([action,id,saved?.campaign.version,input]);
   if(receipt.current?.signature!==signature){
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(signature));
    const fingerprint=Array.from(new Uint8Array(hash),value=>value.toString(16).padStart(2,'0')).join('');
    let previous:{fingerprint:string;id:string}|undefined;
    try{previous=JSON.parse(sessionStorage.getItem(receiptKey)||'null')??undefined;}catch{/* Continue in memory. */}
    receipt.current={signature,id:previous?.fingerprint===fingerprint?previous.id:crypto.randomUUID()};
    try{sessionStorage.setItem(receiptKey,JSON.stringify({fingerprint,id:receipt.current.id}));}catch{/* Continue in memory. */}
   }
   const result=await campaignCommand(revision,receipt.current.id,action,id,saved?.campaign.version??null,input);
   receipt.current=undefined;
   try{sessionStorage.removeItem(receiptKey);}catch{/* Optional storage. */}
   setConfirm(undefined);setVerified(false);
   setMessage(action==='publish'?'اعتُمد النشر حسب الجدول.':'تم حفظ التغيير.');
   if(!id)afterCreate(result.id);
   else setRefresh(n=>n+1);
  }catch(e){setError((e as Error).message);}
  finally{request.current=false;setBusy(false);}
 }
 async function upload(file:File|undefined){
  if(!file)return;
  setImageBusy(true);setError('');
  try{

   edit('image_id',await uploadImage(file,revision));

  }catch(e){setError((e as Error).message);}finally{setImageBusy(false);}
 }
 function removeImage(){

  edit('image_id',null);

 }
 function save(e:FormEvent){e.preventDefault();void command(id?'edit':'create');}
 const savedActions:Action[]=saved&&publish?[
  ...(saved.state==='draft'?['publish' as const]:[]),
  ...(['active','scheduled'].includes(saved.state)?['stop' as const]:[]),
  ...(['draft','stopped','ended'].includes(saved.state)?['archive' as const]:[]),
 ]:[];
 return <section className="campaign-admin">
  <h2>{id?'تفاصيل الحملة':'حملة جديدة'}</h2>
  {id&&!saved&&!error&&<p role="status">جارٍ تحميل الحملة…</p>}
  {saved&&<p>{states[saved.state]} · الإصدار {saved.campaign.version}</p>}
  {editable&&<form className="sa-surface campaign-form" onSubmit={save}>
   <p className="campaign-wide">إحصائيات الظهور والنقرات والمبيعات المنسوبة للحملة غير متوفرة. الأعداد المعروضة هي أهلية الجهات المستهدفة فقط.</p>
   <label>كوبون مرتبط<AdminSelect value={draft.coupon_code??''} onChange={e=>edit('coupon_code',e.target.value)}><option value="">بلا كوبون</option>{links?.coupons.map(c=><option key={c.code} value={c.code}>{c.code}{c.active?'':' · موقوف'}</option>)}</AdminSelect></label>
   <label>بنر موقع منشور<AdminSelect value={draft.banner_id??''} onChange={e=>edit('banner_id',e.target.value)}><option value="">حملة مستقلة دون بنر موقع</option>{links?.banners.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</AdminSelect></label>
   {draft.banner_id&&<p className="campaign-wide">الحملة تتحكم في توقيت البنر ضمن موضعه الأصلي. لن تظهر بطاقة موقع ثانية. نشر أو إيقاف الحملة لا يغير سعر الكوبون أو أهليته.</p>}
   {links?.banners.find(b=>b.id===draft.banner_id)?.mime==='image'&&<img className="campaign-image" alt="معاينة البنر المرتبط" src={assetUrl(links.banners.find(b=>b.id===draft.banner_id)!.asset)??undefined}/>}
   <label>التصنيف<AdminSelect value={draft.kind} onChange={e=>edit('kind',e.target.value as Input['kind'])}>
    {Object.entries(kinds).map(([v,l])=><option key={v} value={v}>{l}</option>)}</AdminSelect></label>
   <label>الأولوية <input type="number" min={0} max={100} required value={draft.priority} onChange={e=>edit('priority',Number(e.target.value))}/></label>
   <label>العنوان<input name="title" maxLength={150} value={draft.title} onChange={e=>edit('title',e.target.value)}/></label>
   <label>نص زر الإجراء<input maxLength={60} value={draft.button} onChange={e=>edit('button',e.target.value)}/></label>
   <label className="campaign-wide">النص<textarea name="body" maxLength={4000} value={draft.body} onChange={e=>edit('body',e.target.value)}/></label>
   <label className="campaign-wide">رابط الزر · HTTPS<input type="url" dir="ltr" maxLength={1024} value={draft.url} onChange={e=>edit('url',e.target.value)}/></label>
   <label>بداية العرض · بغداد<DateField type="datetime-local" name="starts" required value={draft.starts_at} onChange={e=>edit('starts_at',e.target.value)}/></label>
   <label>نهاية العرض · بغداد<DateField type="datetime-local" name="ends" required value={draft.ends_at} onChange={e=>edit('ends_at',e.target.value)}/></label>
   <label>صورة الحملة<input type="file" accept="image/png,image/jpeg" disabled={busy||imageBusy} onChange={e=>void upload(e.target.files?.[0])}/></label>
   {draft.image_id&&<><label>وصف الصورة لقارئ الشاشة<input name="imageAlt" maxLength={150} required value={draft.alt} onChange={e=>edit('alt',e.target.value)}/></label>
    <button className="campaign-button" type="button" onClick={removeImage}>إزالة الصورة</button></>}
   {imageBusy&&<p role="status">جارٍ رفع الصورة…</p>}
   <label>الوكلاء<AdminSelect name="agentMode" value={draft.agent_mode} onChange={e=>edit('agent_mode',e.target.value as Mode)}>
    <option value="off">دون استهداف</option><option value="all">جميع الوكلاء النشطين أثناء العرض</option><option value="selected">اختيار وكلاء</option></AdminSelect></label>
   <label>روابط الهدايا<AdminSelect name="giftMode" value={draft.gift_mode} onChange={e=>edit('gift_mode',e.target.value as Mode)}>
    <option value="off">دون استهداف</option><option value="all">جميع الروابط المؤهلة أثناء العرض</option><option value="selected">اختيار روابط</option></AdminSelect></label>
   {draft.agent_mode!=='off'&&<label className="campaign-wide" style={{display:'flex'}}><input name="prominent" type="checkbox" checked={draft.prominent} onChange={e=>edit('prominent',e.target.checked)}/> إظهار بارز عند دخول الوكيل</label>}
   {draft.agent_mode==='selected'&&<TargetPicker kind="agents" revision={revision} ids={draft.agent_ids} onSelect={v=>edit('agent_ids',v)}/>}
   {draft.gift_mode==='selected'&&<TargetPicker kind="gifts" revision={revision} ids={draft.gift_ids} onSelect={v=>edit('gift_ids',v)}/>}
   <fieldset><legend>الموقع الرسمي</legend><div className="campaign-controls">
    {Object.entries(pages).map(([key,label])=>{const page=key as keyof typeof pages;return <label key={key} style={{display:'flex'}}>
     <input name={'site-'+page} type="checkbox" checked={draft.site_pages.includes(page)} disabled={page!=='*'&&draft.site_pages.includes('*')}
      onChange={e=>edit('site_pages',e.target.checked?(page==='*'?['*']:[...draft.site_pages,page]):draft.site_pages.filter(v=>v!==page))}/>{label}
    </label>;})}
   </div></fieldset>
   {!!draft.site_pages.length&&<>
    <label>طريقة العرض<AdminSelect value={draft.placement} onChange={e=>edit('placement',e.target.value as Input['placement'])}>
     <option value="modal">نافذة تلقائية</option><option value="inline">داخل الصفحة</option></AdminSelect></label>
    <label>التكرار<AdminSelect name="frequency" value={draft.frequency} onChange={e=>edit('frequency',e.target.value as Input['frequency'])}>
     <option value="once">مرة واحدة خلال الحملة</option><option value="repeat">إعادة العرض بعد مدة</option><option value="visit">كل زيارة جديدة</option></AdminSelect></label>
    {draft.frequency==='repeat'&&<label>إعادة العرض بعد (ساعة)<input type="number" min={1} max={720} required value={draft.delay_hours} onChange={e=>edit('delay_hours',Number(e.target.value))}/></label>}
    {draft.frequency==='visit'&&<p className="sa-error">قد يزعج تكرار الإعلان عند كل زيارة بعض الزوار.</p>}
   </>}
   <div className="campaign-controls campaign-wide">
    <button type="button" className="campaign-button" disabled={busy||imageBusy} onClick={()=>void showPreview()}>معاينة التغييرات وحساب المستهدفين</button>
    <button type="submit" className="campaign-button" disabled={busy||imageBusy}>حفظ المسودة</button>
   </div>
  </form>}
  {preview&&<section className="sa-surface" aria-label="معاينة تغييرات المسودة" data-testid="campaign-draft-preview"><h3>معاينة التغييرات</h3><CountDisplay counts={preview.counts}/>
   <div className="campaign-preview-card"><CampaignCard card={{...preview.campaign.content,image_id:preview.campaign.image_id}} scope={{surface:'admin',revision}} preview/></div>
  </section>}
  {saved&&<section className="sa-surface" aria-label="معاينة النسخة المحفوظة" data-testid="campaign-saved-preview">
   <h3>معاينة النسخة المحفوظة</h3><CountDisplay counts={saved.counts}/>
   {saved.campaign.published_counts&&<><p>عدد الجهات وقت اعتماد النشر</p><CountDisplay counts={saved.campaign.published_counts}/></>}
   <p>العداد الحالي يشمل الروابط الجاهزة للفتح. يظهر إعلانها بعد فتح الهدية. اجعل محتوى الموقع وروابط الهدايا خالياً من بيانات العملاء.</p>
   <div className="campaign-preview-card"><CampaignCard card={{...saved.campaign.content,image_id:saved.campaign.image_id}} scope={{surface:'admin',revision}} preview/></div>
   <div className="campaign-controls">
    {savedActions.map(action=><button key={action} className="campaign-button" disabled={busy||imageBusy} onClick={()=>{setConfirm(action);setVerified(false);}}>{actions[action]}</button>)}
    <button className="campaign-button" onClick={()=>setHistory(v=>!v)}>{history?'إخفاء السجل':'عرض سجل الحملة'}</button>
   </div>
   {confirm&&<div className="campaign-controls">
    <label><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/> أؤكد {actions[confirm]} للنسخة المحفوظة بعد مراجعة المعاينة.</label>
    <button className="campaign-button" disabled={!verified||busy} onClick={()=>void command(confirm)}>تأكيد الإجراء</button>
    <button className="campaign-button" disabled={busy} onClick={()=>setConfirm(undefined)}>إلغاء</button>
   </div>}
  </section>}
  {history&&id&&<CampaignHistory id={id} revision={revision} refresh={refresh}/>}
  {error&&<p role="alert" className="sa-error">{error}{id&&!saved&&<button className="campaign-button" onClick={()=>setRefresh(n=>n+1)}>إعادة المحاولة</button>}</p>}
  {message&&<p role="status">{message}</p>}
 </section>;
}

function CampaignHistory({id,revision,refresh}:{id:string;revision:string;refresh:number}){
 const [offset,setOffset]=useState(0),{data,error}=useLookup<History>(revision,'history','','',offset,refresh,id);
 return <section className="sa-surface campaign-history"><h3>سجل الحملة</h3>
  {error?<p role="alert">{error}</p>:!data?<p role="status">جارٍ تحميل السجل…</p>:null}
  {data?.rows.map(row=><details key={row.id}>
   <summary>{actions[row.action]} · الإصدار {row.version} · {format.format(new Date(row.at))}</summary>
   <p>المنفذ: {row.actor_label??'حساب مخوّل'} {row.changes.target_changed?'· تغيّر الاستهداف':''}</p>
   {row.changes.before&&<p>قبل: {row.changes.before.content.title} · {row.changes.before.content.body} · الإصدار {row.changes.before.version}</p>}
   <p>بعد: {row.changes.after.content.title} · {row.changes.after.content.body} · الإصدار {row.changes.after.version}</p>
  </details>)}
  <Pagination offset={offset} more={data?.has_more} setOffset={setOffset}/>
 </section>;
}
