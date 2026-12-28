import AdminSelect from '../admin-experience/AdminSelect';
import BrandLogo from '../brand/BrandLogo';
import {themeDisplayName} from '../theme-management/displayNames';
import GiftDelivery from './GiftDelivery';
import {FINAL_ISSUE_WARNING} from '../agent-workspace/api';
import {Link} from 'react-router-dom';
import {giftThemeCapabilities} from '../theme-management/definitions';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {prepareDocument} from '../agent-onboarding/api';
import {captureFillCapability,hasFillRecovery,retireFillCapability,durationNames,fillRequest,fillReviewEnabled,fillState,giftHref,type Draft,type FillReply,type Quote} from './protocol';
import './fill.css';
import '../agent-workspace/fonts.css';import '../agent-workspace/workspace.css';import '../agent-workspace/operational.css';import '../agent-workspace/experience.css';
import {Gift,Music2,Images,CheckCircle2,Copy,Eye,Upload,RefreshCw} from 'lucide-react';
import {SectionHeading,WorkspaceSkeleton} from '../agent-workspace/Motion';
import {money,number} from '../agent-workspace/format';
import GiftDraftPreview from '../theme-runtime/GiftDraftPreview';
import {previewBlob,supportsGiftDraft} from '../theme-runtime/draftMedia';
import CustomerFillMusic,{type CustomerTrack} from './CustomerFillMusic';

const stateMessages:Record<string,string>={maintenance:'خدمة التعبئة متوقفة مؤقتاً للصيانة. يمكنك استعادة نتيجة إصدار سابق ضمن مهلته، ولا يمكن تعديل الطلب أو إصدار هدية جديدة الآن.',
 disabled:'رابط التعبئة غير متاح حالياً. معلوماتك المحفوظة باقية؛ تواصل مع الجهة التي أرسلته.',
 used:'استُخدم رابط التعبئة وانتهت صلاحيته. لا يمكن إصدار هدية أخرى أو تعديل الهدية من خلاله.',
 expired:'انتهت صلاحية رابط التعبئة. تواصل مع من أرسله إذا احتجت إلى المساعدة.',
 cancelled:'أُلغي طلب التعبئة. تواصل مع الجهة التي أرسلته.',
 read_only:'صدر رابط الهدية بالفعل. يمكنك التحقق من رابطها النهائي خلال مهلة الاستعادة.',
 missing:'رابط التعبئة غير صالح. افتح الرابط كاملاً من الرسالة.',
 invalid:'راجع الحقول ونوع الملفات وحدودها.',
 limited:'كثرت المحاولات. أعد المحاولة لاحقاً.',
 full:'وصلت إلى الحد المسموح للملفات. أزل ملفاً قبل إضافة آخر.',
 unavailable:'أصبح الطلب غير متاح. تواصل مع من أرسل الرابط.',
 quote_changed:'تغير اعتماد الطلب. تواصل مع من أرسل الرابط لإصدار طلب بديل.',
 conflict:'صدر الرابط سابقاً بهذه التعبئة. استعد الرابط الصادر من التحقق من الحالة.',
 retry:'تعذر تأكيد النتيجة. تحقق من اتصالك ثم أعد المحاولة.',
};
const lockedStates=['expired','cancelled','read_only','missing','unavailable','quote_changed','used','disabled'];
const initial={sender_name:'',recipient_name:'',recipient_gender:'female',message:'',song_url:'',song_start_seconds:0};

export default function CustomerFill(){
 const [token,setToken]=useState(captureFillCapability);
 useEffect(()=>{
  const read=()=>{if(location.hash)setToken(captureFillCapability());};
  window.addEventListener('hashchange',read);
  return()=>window.removeEventListener('hashchange',read);
 },[]);
 return <FillForm key={token} token={token}/>;
}
function FillForm({token}:{token:string}){
 const reviewMode=fillReviewEnabled();
 const [state,setState]=useState(token?'loading':'missing');
 const [quote,setQuote]=useState<Quote>(),[fields,setFields]=useState(initial);
 const loadedDraft=useRef(false),draftVersion=useRef(0),lastSavedDraft=useRef(JSON.stringify(initial)),savingDraft=useRef(false),draftBlocked=useRef(false);const[draftNote,setDraftNote]=useState(''),[draftTick,setDraftTick]=useState(0);
 const capabilities=giftThemeCapabilities(quote?.theme_slug);
 const [drafts,setDrafts]=useState<Draft[]>([]),[preview,setPreview]=useState(false),[themePreview,setThemePreview]=useState(false);
 const [audioDraft,setAudioDraft]=useState<{id:string;body:Blob}>();
 const [music,setMusic]=useState<CustomerTrack|null>();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[note,setNote]=useState(''),[href,setHref]=useState('');
 const [uploadProgress,setUploadProgress]=useState<{completed:number;total:number}>();
 const draggedPhoto=useRef<string|undefined>(undefined);
 const previews=useRef(new Map<string,string>()),pending=useRef(false),mounted=useRef(true);
 const photos=drafts.filter(d=>d.kind==='photo'),song=drafts.find(d=>d.kind==='song');
 function clearDraft(){
  for(const url of previews.current.values())URL.revokeObjectURL(url);
  previews.current.clear();setFields(initial);setDrafts([]);setPreview(false);setThemePreview(false);setAudioDraft(undefined);setQuote(undefined);
 }
 function apply(reply:FillReply){
  const url=giftHref(reply);
  if(url){retireFillCapability(token);clearDraft();setHref(url);setState('issued');setError('');return;}
  if(reply.state==='saved'&&'submitted' in reply&&reply.submitted){clearDraft();setError('');setState('submitted');return;}
  if(reply.state==='ready'&&'quote' in reply&&reply.quote){
   setQuote(reply.quote);setState('ready');if(!loadedDraft.current){const restored={...initial,...reply.fields};setFields(restored);lastSavedDraft.current=JSON.stringify(restored);draftVersion.current=reply.version??0;loadedDraft.current=true;}
   if('drafts' in reply&&reply.drafts){
    const serverDrafts=reply.drafts;
    setDrafts(current=>[...current.filter(d=>serverDrafts.some(s=>s.id===d.id)),...serverDrafts.filter(s=>!current.some(d=>d.id===s.id))]);
   }
   return;
  }
  if(lockedStates.includes(reply.state)){if(reply.state!=='disabled')clearDraft();setHref('');setState(reply.state);}
  setError(stateMessages[reply.state]||stateMessages.retry);
  if(!quote&&!lockedStates.includes(reply.state))setState('retry');
 }
 async function perform(action:()=>Promise<void>){
  if(pending.current||!token)return;
  pending.current=true;setBusy(true);setError('');setNote('');
  try{await action();}catch{setError(stateMessages.retry);if(!quote)setState('retry');}
  finally{pending.current=false;setBusy(false);}
 }
 useEffect(()=>{
  mounted.current=true;
  const robots=document.createElement('meta');robots.name='robots';robots.content='noindex, nofollow, noarchive';document.head.append(robots);
  const referrer=document.createElement('meta');referrer.name='referrer';referrer.content='no-referrer';document.head.append(referrer);
  if(token)void perform(async()=>{const reply=await fillState(token);if(mounted.current)apply(reply);});
  const urls=previews.current;
  return()=>{mounted.current=false;robots.remove();referrer.remove();for(const url of urls.values())URL.revokeObjectURL(url);urls.clear();};
  // The capability stays fixed for the page instance.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[token]);
 useEffect(()=>{
  if(!href)return;
  let active=true;
  async function recheck(){
   if(document.hidden||pending.current)return;
   try{
    const reply=await fillRequest(token,'delivery');
    if(active&&['expired','disabled','maintenance','cancelled','missing'].includes(reply.state)){
     setHref('');setState(reply.state);setError(stateMessages[reply.state]||stateMessages.unavailable);setNote('');
    }
   }catch{/* Recheck on the next interval or when the tab is visible again. */}
  }
  const timer=window.setInterval(()=>void recheck(),30000);
  const refresh=()=>void recheck();
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('focus',refresh);
  return()=>{active=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('focus',refresh);};
 },[href,token]);
 useEffect(()=>{if(state!=='ready'||!loadedDraft.current||draftBlocked.current)return;const snapshot=JSON.stringify(fields);if(snapshot===lastSavedDraft.current)return;setDraftNote('جارٍ حفظ المعلومات…');const timer=setTimeout(()=>{if(savingDraft.current)return;savingDraft.current=true;void fillRequest(token,'save',{fields,version:draftVersion.current}).then(reply=>{if(!mounted.current)return;if(reply.state==='saved'){draftVersion.current='version'in reply?reply.version??draftVersion.current:draftVersion.current;lastSavedDraft.current=snapshot;setDraftNote('حُفظت المعلومات في مسودة الطلب.');}else if(reply.state==='draft_conflict'){draftBlocked.current=true;setDraftNote('عُدلت المسودة من صفحة أخرى. أعد التحقق من الحالة قبل المتابعة.');}else if(reply.state==='disabled'||reply.state==='used')apply(reply);else {draftBlocked.current=true;setDraftNote('تعذر حفظ المسودة. أعد التحقق من الحالة لإعادة المحاولة.');}}).catch(()=>{draftBlocked.current=true;setDraftNote('تعذر حفظ المسودة. تحقق من الاتصال وأعد التحقق من الحالة.');}).finally(()=>{savingDraft.current=false;if(mounted.current)setDraftTick(n=>n+1);});},800);return()=>clearTimeout(timer);
 // Save writes are serialized; a completed older request advances the server revision even after another keystroke.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[fields,state,token,draftTick]);
 useEffect(()=>{if(!['ready','disabled'].includes(state))return;let live=true;const check=()=>{if(!document.hidden&&!pending.current&&!savingDraft.current)void fillRequest(token,'status').then(r=>{if(live)apply(r);}).catch(()=>{});};const timer=setInterval(check,30000);window.addEventListener('focus',check);return()=>{live=false;clearInterval(timer);window.removeEventListener('focus',check);};
 // The authoritative capability and status are fixed for each page instance.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[state,token]);
 async function upload(files:File[],kind:Draft['kind']){
  if(!files.length)return;
  await perform(async()=>{
   if((kind==='photo'&&files.length+photos.length>(quote?.photo_limit||0))||(kind==='song'&&song)){setError(stateMessages.full);return;}
   setUploadProgress({completed:0,total:files.length});
   try{for(const [index,file] of files.entries()){
    const draft:Draft={id:crypto.randomUUID(),kind};
    if(kind==='song'&&(!/\.mp3$/i.test(file.name)||file.size>3*1024*1024)){setError('اختر MP3 بحجم أقصاه 3 MiB.');return;}
    const body=kind==='photo'?await prepareDocument(file):file;
    const result=await fillRequest(token,'upload',undefined,{draft,body});
    if(result.state!=='uploaded'){apply(result);return;}
    previews.current.set(draft.id,URL.createObjectURL(body));
    if(kind==='song')setAudioDraft({id:draft.id,body});
    setDrafts(current=>[...current,draft]);
    setUploadProgress({completed:index+1,total:files.length});
   }}finally{setUploadProgress(undefined);}
  });
 }
 function movePhoto(source:string,target:string){
  if(source===target)return;
  setDrafts(items=>{
   const from=items.findIndex(item=>item.id===source),to=items.findIndex(item=>item.id===target);
   if(from<0||to<0)return items;
   const next=[...items];
   next.splice(to,0,next.splice(from,1)[0]);
   return next;
  });
 }
 async function remove(draft:Draft){
  await perform(async()=>{
   const result=await fillRequest(token,'remove',draft);
   if(result.state!=='removed'){apply(result);return;}
   const url=previews.current.get(draft.id);if(url)URL.revokeObjectURL(url);
   previews.current.delete(draft.id);if(draft.kind==='song')setAudioDraft(undefined);setDrafts(items=>items.filter(d=>d.id!==draft.id));
  });
 }
 async function openThemePreview(){
  await perform(async()=>{
   let unavailable=false;
   const restore=async (draft:Draft)=>{
    if(previews.current.has(draft.id))return;
    const reply=await fillRequest(token,'preview-media',undefined,{draft});
    const base64=reply.state==='media'&&'base64' in reply&&reply.base64;
    if(!base64){unavailable=true;return;}
    if(!mounted.current)return;
    const body=previewBlob(base64,draft.kind==='song'?'audio/mpeg':'image/png');
    previews.current.set(draft.id,URL.createObjectURL(body));
    if(draft.kind==='song')setAudioDraft({id:draft.id,body});
   };
   for(const draft of drafts){
    try{await restore(draft);}catch{unavailable=true;}
   }
   if(!mounted.current)return;
   if(unavailable){setError('تعذّر استعادة بعض الوسائط من المسودة. تحقق من الرابط وأعد المعاينة.');return;}
   setThemePreview(true);
  });
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  await perform(async()=>{
   const input={...fields,photo_ids:photos.map(d=>d.id),song_id:song?.id||null,
    ...(reviewMode?{_submit_for_review:true}:{}),
    ...(reviewMode&&music!==undefined?{music_track_id:music?.track.id??null,song_start_seconds:music?.start??0}:{})};
   const reply=await fillRequest(token,'publish',input).catch(()=>({state:'retry'}));
   if(reviewMode){
    if(reply.state==='retry')apply(await fillState(token).catch(()=>reply));
    else apply(reply);
    return;
   }
   if(['retry','used','conflict'].includes(reply.state)){const delivered=await fillRequest(token,'delivery');if(delivered.state==='issued'){apply(delivered);return;}const recovered=await fillRequest(token,'recover').catch(()=>({state:'retry'}));if(recovered.state==='issued'){apply(recovered);return;}apply(await fillState(token));setNote('إذا انقطع الاتصال بعد التأكيد، استخدم استعادة نتيجة محاولتك. لا يُصدر ذلك هدية جديدة.');}else apply(reply);
  });
 }
 async function shareOrCopy(share=false){
  await perform(async()=>{
   const url=href;
   if(!url)return;
   try{
    if(share&&navigator.share){
     if(navigator.userActivation?.isActive!==false){await navigator.share({title:'هدية من أمنية',url});return;}
     await navigator.clipboard.writeText(url);setNote('نُسخ رابط الهدية. ألصقه في المحادثة لمشاركته.');return;
    }
    await navigator.clipboard.writeText(url);setNote('نُسخ رابط الهدية.');
   }catch(error){if((error as Error).name!=='AbortError')setNote('حدد الرابط وانسخه يدوياً.');}
  });
 }
 if(href)return <GiftDelivery href={href} note={note} busy={busy} copy={()=>void shareOrCopy()}/>;
 return <main dir="rtl" className="aw-preview aw-operational aw-customer-fill"><div className="aw-customer-container">
  <header className="aw-customer-heading"><BrandLogo  alt="أمنية"/><span className="aw-kicker">اللمسة الأخيرة منك</span><h1>{href?'هديتك جاهزة للمشاركة':'خلّي الهدية تحكي شعورك'}</h1><p>{href?'خذ رابط هديتك، واصنع لحظة جميلة.':'الأسماء والكلمات والصور… التفاصيل اللي تجعلها هديتك.'}</p></header>
  {error&&<p role="alert" className="aw-alert">{error}</p>}{note&&<p role="status" className="aw-feedback">{note}</p>}
  {state==='loading'&&<WorkspaceSkeleton/>}{!href&&hasFillRecovery(token)&&<button className="aw-button aw-secondary" disabled={busy} onClick={()=>void perform(async()=>apply(await fillRequest(token,'recover')))}>استعادة نتيجة محاولتك السابقة</button>}
  {state==='submitted'&&<section className="aw-card aw-fill-result" role="status"><CheckCircle2/><h2>تم إرسال تفاصيل الهدية</h2><p>وصلت معلوماتك إلى الجهة التي أرسلت الرابط لمراجعتها وإصدار الهدية.</p><button className="aw-button aw-secondary" type="button" disabled={busy} onClick={()=>void perform(async()=>apply(await fillState(token)))}><RefreshCw/>التحقق من حالة الطلب</button></section>}
  {lockedStates.includes(state)&&!error&&<p role="alert" className="aw-note">{stateMessages[state]}</p>}
  {lockedStates.includes(state)&&state!=='read_only'&&<Link className="aw-button aw-secondary" to="/contact">تواصل مع أمنية للمساعدة</Link>}
  {(state==='retry'||state==='read_only'||state==='disabled'||state==='maintenance')&&<button className="aw-button" disabled={busy} onClick={()=>void perform(async()=>apply(await fillState(token)))}><RefreshCw/>التحقق من حالة الطلب</button>}
  {href&&<section className="aw-card aw-fill-result" data-testid="fill-success"><span className="aw-result-icon" data-tone="green"><CheckCircle2/></span><h2>وصلت الحكاية لخطوتها الأجمل</h2><p>شارك الرابط مع المستلم. تبدأ مدة الهدية عند فتحها فعلياً.</p><p className="aw-muted">احتفظ برابط هديتك. صفحة التسليم تحفظ رابط الهدية نفسه.</p><label>رابط الهدية<input readOnly dir="ltr" value={href} onFocus={e=>e.currentTarget.select()}/></label><div className="aw-row-actions"><button className="aw-button" type="button" disabled={busy} onClick={()=>void shareOrCopy()}><Copy/>نسخ رابط الهدية</button>{typeof navigator.share==='function'&&<button className="aw-button aw-secondary" type="button" disabled={busy} onClick={()=>void shareOrCopy(true)}>مشاركة الهدية</button>}<a className="aw-button aw-secondary" href={href} rel="noreferrer"><Eye/>فتح رابط الهدية</a></div></section>}
  {themePreview&&quote&&<GiftDraftPreview slug={quote.theme_slug} runtimeVersion={quote.runtime_version??undefined} runtimeRelease={quote.runtime_release??undefined} draft={fields} audio={song?.id===audioDraft?.id?audioDraft?.body:undefined} images={photos.flatMap((photo,order)=>{const url=previews.current.get(photo.id);return url?[{id:photo.id,url:url+'#preview.png',order}]:[];})} onClose={()=>setThemePreview(false)}/>}
  {state==='ready'&&draftNote&&<div className="aw-note"><p role="status">{draftNote}</p>{draftBlocked.current&&<button className="aw-button aw-secondary" type="button" disabled={busy} onClick={()=>void perform(async()=>{loadedDraft.current=false;draftBlocked.current=false;setDraftNote('');apply(await fillState(token));})}>استعادة أحدث مسودة محفوظة</button>}</div>}
  {state==='ready'&&quote&&<><section className="aw-card aw-customer-terms" aria-label="الطلب المعتمد"><span className="aw-icon-tile" data-tone="blue"><Gift/></span><div><h2>{themeDisplayName(quote.theme_slug,quote.theme_name)}</h2><p>{quote.plan_label||durationNames[quote.duration_type]||'الباقة المتفق عليها'} · حتى {number(quote.photo_limit)} صورة{quote.with_barcode?' · باركود مضاف':''}</p><span>السعر المتفق عليه <b>{money(quote.total_iqd)}</b></span></div></section>
  <form data-testid="fill-form" onSubmit={submit}><fieldset disabled={busy}>
   <section className="aw-card"><SectionHeading icon={<Gift/>} title="لمن تحمل هذه الهدية؟" detail="أسماء بسيطة، ومعنى كبير."/><div className="aw-fields"><label>اسم المرسل<input name="sender_name" value={fields.sender_name} maxLength={200} onChange={e=>setFields({...fields,sender_name:e.target.value})}/></label><label>اسم المستلم<input name="recipient_name" required value={fields.recipient_name} maxLength={200} onChange={e=>setFields({...fields,recipient_name:e.target.value})}/></label></div><label>جنس المستلم<AdminSelect value={fields.recipient_gender} onChange={e=>setFields({...fields,recipient_gender:e.target.value})}><option value="female">أنثى</option><option value="male">ذكر</option></AdminSelect></label><label>رسالة الهدية<textarea name="message" rows={5} maxLength={50000} value={fields.message} onChange={e=>setFields({...fields,message:e.target.value})}/></label></section>
   {reviewMode&&capabilities?.song!==false&&<section className="aw-card">
    <SectionHeading icon={<Music2/>} title="أغنية الهدية" detail="اختياري"/>
    <CustomerFillMusic token={token} value={music} onChange={setMusic}/>
   </section>}
   {capabilities?.photos!==false&&quote.photo_limit>0&&<section className="aw-card">
    <SectionHeading icon={<Images/>} title="صور تحمل الذكريات" detail={number(photos.length)+' / '+number(quote.photo_limit)} tone="blue"/>
    <label className="aw-upload"><Upload/><b>اختيار الصور</b><input name="photos" type="file" accept="image/png,image/jpeg" multiple disabled={photos.length>=quote.photo_limit} onChange={event=>{
     const files=Array.from(event.target.files||[]);event.target.value='';void upload(files,'photo');
    }}/></label>
    {uploadProgress&&<label role="status">جارٍ رفع الصور <progress max={uploadProgress.total} value={uploadProgress.completed}/></label>}
    <ol className="aw-customer-photos">{photos.map((draft,index)=><li key={draft.id} data-fill-photo={draft.id}>
     {previews.current.has(draft.id)&&<img src={previews.current.get(draft.id)} alt={'الصورة '+(index+1)}/>}
     <span>الصورة {index+1}</span>
     {photos.length>1&&<button type="button" className="aw-text-button aw-fill-photo-drag" aria-label={'اسحب لترتيب الصورة '+(index+1)}
      onPointerDown={event=>{draggedPhoto.current=draft.id;event.currentTarget.setPointerCapture(event.pointerId);}}
      onPointerCancel={()=>{draggedPhoto.current=undefined;}}
      onPointerUp={event=>{
       const source=draggedPhoto.current;
       draggedPhoto.current=undefined;
       const target=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-fill-photo]')?.dataset.fillPhoto;
       if(source&&target)movePhoto(source,target);
      }}>سحب</button>}
     <button className="aw-text-button" type="button" onClick={()=>void remove(draft)}>إزالة</button>
     {index>0&&<button className="aw-text-button" type="button" onClick={()=>movePhoto(draft.id,photos[index-1].id)}>تقديم</button>}
    </li>)}</ol>
   </section>}
   <section className="aw-card"><SectionHeading icon={<CheckCircle2/>} title="نظرة أخيرة، قبل اللحظة" tone="green"/>{supportsGiftDraft(quote.theme_slug)&&<button className="aw-button aw-secondary" type="button" onClick={()=>void openThemePreview()}><Eye/>معاينة الهدية قبل الإصدار</button>}<button className="aw-text-button" type="button" onClick={()=>setPreview(value=>!value)}>{preview?'إخفاء ملخص التفاصيل':'عرض ملخص التفاصيل'}</button>{preview&&<article className="aw-customer-preview" data-testid="fill-preview"><h3>{themeDisplayName(quote.theme_slug,quote.theme_name)}</h3><strong>{fields.recipient_name||'اسم المستلم'}</strong><p>{fields.message||'رسالتك'}</p><small>من {fields.sender_name||'اسم المرسل'}</small><div className="fill-thumbnails">{photos.map(d=>previews.current.has(d.id)?<img key={d.id} src={previews.current.get(d.id)} alt="صورة الهدية"/>:<span key={d.id}>صورة محفوظة في المسودة</span>)}</div>{song&&previews.current.has(song.id)&&<audio src={previews.current.get(song.id)} controls preload="none"/>}</article>}{!reviewMode&&<><p className="aw-alert">{FINAL_ISSUE_WARNING}</p><label className="aw-check"><input type="checkbox" name="confirm" required/>راجعت التفاصيل وأؤكد إصدار الهدية.</label></>}<button className="aw-button" type="submit"><CheckCircle2/>{reviewMode?'إرسال التفاصيل للمراجعة':busy?'جارٍ إصدار هديتك…':'تأكيد وإصدار الهدية'}</button></section>
  </fieldset>{busy&&<p role="status">جارٍ تنفيذ العملية…</p>}</form></>}
 </div></main>;
}
