import AdminSelect from '../admin-experience/AdminSelect';
import BrandLogo from '../brand/BrandLogo';
import {themeDisplayName} from '../theme-management/displayNames';
import GiftDelivery from './GiftDelivery';
import {FINAL_ISSUE_WARNING} from '../agent-workspace/api';
import {Link} from 'react-router-dom';
import {giftThemeCapabilities} from '../theme-management/definitions';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {prepareDocument} from '../agent-onboarding/api';
import {captureFillCapability,hasFillRecovery,retireFillCapability,durationNames,fillFailureState,fillRequest,fillReviewEnabled,fillState,giftHref,loadFillTrack,type Draft,type FillReply,type Quote,type Receipt} from './protocol';
import './fill.css';
import '../agent-workspace/fonts.css';import '../agent-workspace/workspace.css';import '../agent-workspace/operational.css';import '../agent-workspace/experience.css';
import {Gift,Music2,Images,CheckCircle2,Eye,Upload,RefreshCw} from 'lucide-react';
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
 payment_required:'لم يُخوّل تسليم هذه الهدية تلقائياً بعد. احتُفظ بمعلوماتك. تحقق من حالة الطلب أو تواصل مع من أرسل الرابط.',
 music_unavailable:'الأغنية المحفوظة غير متاحة حالياً. بقيت تفاصيل تعبئتك محفوظة.',
 invalid:'راجع الحقول ونوع الملفات وحدودها.',
 limited:'كثرت المحاولات. أعد المحاولة لاحقاً.',
 access:'تعذّر الوصول إلى التعبئة. افتح رابط الزبون نفسه ثم أعد المحاولة.',
 full:'وصلت إلى الحد المسموح للملفات. أزل ملفاً قبل إضافة آخر.',
 unavailable:'أصبح الطلب غير متاح. تواصل مع من أرسل الرابط.',
 quote_changed:'تغير اعتماد الطلب. تواصل مع من أرسل الرابط لإصدار طلب بديل.',
 conflict:'صدر الرابط سابقاً بهذه التعبئة. استعد الرابط الصادر من التحقق من الحالة.',
 retry:'تعذر تأكيد النتيجة. تحقق من اتصالك ثم أعد المحاولة.',
};
const lockedStates=['expired','cancelled','read_only','missing','unavailable','quote_changed','used','disabled'];
const initial={sender_name:'',recipient_name:'',recipient_gender:'female',message:'',song_url:'',song_start_seconds:0};
function draftContent(fields:typeof initial,photos:Draft[],music:CustomerTrack|null|undefined,review:boolean){
 return {fields,...(review?{photo_ids:photos.map(photo=>photo.id),...(music!==undefined?{music_track_id:music?.id??null}:{})}:{})};
}
function orderedDrafts(drafts:Draft[],ids?:string[]){
 if(!Array.isArray(ids))return drafts;
 const byId=new Map(drafts.map(draft=>[draft.id,draft]));
 return [...ids.flatMap(id=>{const draft=byId.get(id);return draft?.kind==='photo'?[draft]:[];}),...drafts.filter(draft=>!ids.includes(draft.id))];
}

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
 const [receipt,setReceipt]=useState<Receipt>(),[autoDelivery,setAutoDelivery]=useState(false),[savedComplete,setSavedComplete]=useState(false);
 const [quote,setQuote]=useState<Quote>(),[fields,setFields]=useState(initial);
 const loadedDraft=useRef(false),draftVersion=useRef(0),lastSavedDraft=useRef(''),savingDraft=useRef(false);
 const [draftProblem,setDraftProblem]=useState<'network'|'conflict'>();
 const [draftNote,setDraftNote]=useState(''),[draftTick,setDraftTick]=useState(0);
 const messageField=useRef<HTMLTextAreaElement>(null);
 const capabilities=giftThemeCapabilities(quote?.theme_slug);
 const [drafts,setDrafts]=useState<Draft[]>([]),[preview,setPreview]=useState(false),[themePreview,setThemePreview]=useState(false);
 const [audioDraft,setAudioDraft]=useState<{id:string;body:Blob}>();
 const [previewMusic,setPreviewMusic]=useState<Blob>();
 const [music,setMusic]=useState<CustomerTrack|null>();
 const [busy,setBusy]=useState(false),[submitting,setSubmitting]=useState(false),[error,setError]=useState(''),[note,setNote]=useState(''),[href,setHref]=useState('');
 const [uploadProgress,setUploadProgress]=useState<{completed:number;total:number}>();
 const [pendingUploads,setPendingUploads]=useState<{draft:Draft;file:File}[]>([]);
 const [publishPending,setPublishPending]=useState(false);
 const draggedPhoto=useRef<string|undefined>(undefined);
 const previews=useRef(new Map<string,string>()),pending=useRef(false),mounted=useRef(true);
 const photos=drafts.filter(d=>d.kind==='photo'),song=drafts.find(d=>d.kind==='song');
 function clearDraft(){
  for(const url of previews.current.values())URL.revokeObjectURL(url);
  previews.current.clear();loadedDraft.current=false;setSavedComplete(false);setAutoDelivery(false);setFields(initial);setDrafts([]);setPendingUploads([]);setPublishPending(false);setPreview(false);setThemePreview(false);setAudioDraft(undefined);setPreviewMusic(undefined);setMusic(undefined);setQuote(undefined);
 }
 function apply(reply:FillReply){
  const url=giftHref(reply);
  if(url){retireFillCapability(token);clearDraft();setReceipt(reply as Receipt);setHref(url);setState('issued');setError('');return;}
  if(reply.state==='processing'||reply.state==='publication_busy'){
   setPublishPending(true);setError('');
   setNote(reply.state==='processing'?'يجري تجهيز الهدية. سيظهر الرابط النهائي فور اكتمال الإصدار.':'يجري التحقق من محاولة الاعتماد. تبقى تفاصيل التعبئة محفوظة.');
   if(!quote)setState('processing');
   return;
  }
  if(reply.state==='saved'&&'submitted' in reply&&reply.submitted){clearDraft();setError('');setState('submitted');return;}
  if(reply.state==='ready'&&'quote' in reply&&reply.quote){
   setQuote(reply.quote);setState('ready');
   setAutoDelivery(reply.auto_delivery===true);setSavedComplete(reply.saved_complete===true);
   if(!loadedDraft.current||(reply.saved_complete&&!savedComplete)){
    const {music_track_id,photo_ids,...values}=reply.fields??{};
    const restored={...initial,...values};
    const chosen=typeof music_track_id==='string'?{id:music_track_id,start:restored.song_start_seconds}:music_track_id;
    const media=orderedDrafts(reply.drafts??[],photo_ids);
    setFields(restored);setMusic(chosen);setDrafts(media);
    lastSavedDraft.current=JSON.stringify(draftContent(restored,media.filter(draft=>draft.kind==='photo'),chosen,reviewMode));
    draftVersion.current=reply.version??0;loadedDraft.current=true;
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
  try{await action();}catch(failure){setError(stateMessages[fillFailureState(failure)]);if(!quote)setState('retry');}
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
 const savedContent=JSON.stringify(draftContent(fields,photos,music,reviewMode));
 useEffect(()=>{
  if(state!=='ready'||savedComplete||publishPending||!loadedDraft.current||draftProblem||busy||savedContent===lastSavedDraft.current||savingDraft.current)return;
  setDraftNote('جارٍ حفظ المعلومات…');
  const timer=setTimeout(()=>{
   if(pending.current||savingDraft.current)return;
   savingDraft.current=true;
   void fillRequest(token,'save',{...JSON.parse(savedContent),version:draftVersion.current}).then(reply=>{
    if(!mounted.current)return;
    if(reply.state==='saved'){
     if('submitted' in reply&&reply.submitted){apply(reply);return;}
     draftVersion.current='version' in reply?reply.version??draftVersion.current:draftVersion.current;
     lastSavedDraft.current=savedContent;
     setDraftNote('music_saved' in reply&&reply.music_saved===false?'حُفظت التفاصيل الأخرى. اختر أغنية متاحة من جديد.':'حُفظت المعلومات في مسودة الطلب.');
    }else if(reply.state==='draft_conflict'){
     setDraftProblem('conflict');setDraftNote('عُدلت المسودة من صفحة أخرى. بقيت كتابتك هنا.');
    }else if(reply.state==='disabled'||reply.state==='used')apply(reply);
    else throw Error('Customer draft unavailable');
   }).catch(()=>{if(mounted.current){setDraftProblem('network');setDraftNote('تعذّر حفظ آخر تعديلاتك. بقيت المعلومات في الصفحة.');}})
    .finally(()=>{savingDraft.current=false;if(mounted.current)setDraftTick(n=>n+1);});
  },650);
  return()=>clearTimeout(timer);
 // The saved payload and version advance only after an acknowledgement.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[savedContent,state,token,draftTick,draftProblem,busy,savedComplete,publishPending]);
 useEffect(()=>{
  if(!['ready','disabled','submitted','retry','processing'].includes(state)||!token)return;
  let live=true,checking=false,lastCheck=0;
  const check=(resume=false)=>{
   if(document.hidden||!navigator.onLine||pending.current||savingDraft.current||checking||
     (!resume&&Date.now()-lastCheck<(publishPending?3000:15000)))return;
   checking=true;lastCheck=Date.now();
   const lookup=state==='ready'&&!publishPending?fillRequest(token,'status'):fillState(token);
   void lookup.then(result=>{
    if(!live||pending.current||savingDraft.current||['retry','limited'].includes(result.state))return;
    if(publishPending&&result.state==='ready'){
     setPublishPending(false);
     setNote('لم يكتمل الإصدار. محفوظاتك جاهزة، ويمكنك إعادة اعتماد الطلب نفسه.');
    }else if(publishPending&&!['processing','publication_busy'].includes(result.state)){
     setPublishPending(false);
    }
    setError('');apply(result);
   }).catch(()=>{}).finally(()=>{checking=false;});
  };
  const focus=()=>check(),online=()=>check(true);
  const timer=setInterval(focus,publishPending?4000:45000);
  window.addEventListener('focus',focus);window.addEventListener('online',online);
  return()=>{live=false;clearInterval(timer);window.removeEventListener('focus',focus);window.removeEventListener('online',online);};
 // Check the existing capability without discarding in-progress edits.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[state,token,publishPending]);
 useEffect(()=>{
  if(draftProblem!=='network')return;
  const resume=()=>setDraftProblem(current=>current==='network'?undefined:current);
  window.addEventListener('online',resume);
  return()=>window.removeEventListener('online',resume);
 },[draftProblem]);
 async function upload(files:File[],kind:Draft['kind']){
  if(!files.length||pendingUploads.length)return;
  await perform(async()=>{
   if((kind==='photo'&&files.length+photos.length>(quote?.photo_limit||0))||(kind==='song'&&song)){setError(stateMessages.full);return;}
   if(kind==='song'&&files.some(file=>!/\.mp3$/i.test(file.name)||file.size>3*1024*1024)){
    setError('اختر MP3 بحجم أقصاه 3 MiB.');return;
   }
   await sendUploads(files.map(file=>({draft:{id:crypto.randomUUID(),kind},file})));
  });
 }
 async function sendUploads(queue:{draft:Draft;file:File}[],reconcile=false){
  setPendingUploads(queue);setUploadProgress({completed:0,total:queue.length});
  try{
   const remote=reconcile?await fillRequest(token,'status'):undefined;
   if(remote&&remote.state!=='ready'){apply(remote);return;}
   for(const [index,{draft,file}] of queue.entries()){
    const alreadySaved=remote&&'drafts' in remote&&remote.drafts?.some(item=>item.id===draft.id);
    let body:Blob;
    try{body=draft.kind==='photo'?await prepareDocument(file):file;}
    catch(failure){setPendingUploads(queue.slice(index+1));setError((failure as Error).message);return;}
    const result=alreadySaved?{state:'uploaded'}:await fillRequest(token,'upload',undefined,{draft,body});
    if(result.state!=='uploaded'){apply(result);return;}
    const previous=previews.current.get(draft.id);
    if(previous)URL.revokeObjectURL(previous);
    previews.current.set(draft.id,URL.createObjectURL(body));
    if(draft.kind==='song')setAudioDraft({id:draft.id,body});
    setDrafts(current=>current.some(item=>item.id===draft.id)?current:[...current,draft]);
    setPendingUploads(queue.slice(index+1));setUploadProgress({completed:index+1,total:queue.length});
   }
  }finally{setUploadProgress(undefined);}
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
   setPreviewMusic(undefined);
   if(music){
    try{setPreviewMusic(await loadFillTrack(token,music.id,AbortSignal.timeout(7000)));}
    catch{if(mounted.current)setNote('تعذّر تشغيل الأغنية في المعاينة. يمكنك إعادة المحاولة من نافذة الأغنية.');}
   }
   if(mounted.current)setThemePreview(true);
  });
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(publishPending||pendingUploads.length)return;
  await perform(async()=>{
   setSubmitting(true);
   if(autoDelivery)setNote('يجري تجهيز صور الهدية. سيظهر الرابط هنا عند اكتمال الإصدار.');
   try{
   const input={...fields,photo_ids:photos.map(d=>d.id),song_id:music?null:song?.id??null,
    ...(autoDelivery?{_auto_delivery:true}:{_submit_for_review:true}),
    ...(reviewMode&&music!==undefined?{music_track_id:music?.id??null,song_start_seconds:music?.start??0}:{})};
   const reply=await fillRequest(token,'publish',savedComplete?{_auto_delivery:true}:input)
    .catch(failure=>({state:fillFailureState(failure)}));
   if(reply.state==='retry'){
    setPublishPending(true);setNote('يجري التحقق من نتيجة الاعتماد على الطلب نفسه.');
    await recoverPublish();
   }else{
    setNote('');apply(reply);
   }
   }finally{setSubmitting(false);}
  });
 }
 async function recoverPublish(){
  const result=await fillState(token);
  if(result.state==='ready'){
   setPublishPending(false);setError('');setNote('لم يكتمل الإصدار. محفوظاتك جاهزة، ويمكنك إعادة اعتماد الطلب نفسه.');
  }else if(!['retry','limited','processing','publication_busy'].includes(result.state)){
   setPublishPending(false);
  }
  apply(result);
 }
 async function shareOrCopy(share=false){
  await perform(async()=>{
   const url=href;
   if(!url)return;
   try{
    if(share&&navigator.share){
     if(navigator.userActivation?.isActive!==false){await navigator.share({title:'هدية من أمنية',url});return;}
     }
    await navigator.clipboard.writeText(url);setNote(share?'نُسخ رابط الهدية. ألصقه في المحادثة لمشاركته.':'نُسخ رابط الهدية.');
   }catch(error){if((error as Error).name!=='AbortError')setNote('حدد الرابط وانسخه يدوياً.');}
  });
 }
 if(href&&receipt)return <GiftDelivery href={href} receipt={receipt} note={note} busy={busy} copy={()=>void shareOrCopy()} share={()=>void shareOrCopy(true)}/>;
 return <main dir="rtl" className="aw-preview aw-operational aw-customer-fill"><div className="aw-customer-container">
  <header className="aw-customer-heading"><BrandLogo  alt="أمنية"/><span className="aw-kicker">اللمسة الأخيرة منك</span><h1>خلّي الهدية تحكي شعورك</h1><p>الأسماء والكلمات والصور… التفاصيل اللي تجعلها هديتك.</p></header>
  {error&&<p role="alert" className="aw-alert">{error}</p>}{note&&<p role="status" className="aw-feedback">{note}</p>}
  {['ready','processing'].includes(state)&&publishPending&&<button className="aw-button aw-secondary" type="button" disabled={busy}
   onClick={()=>void perform(recoverPublish)}><RefreshCw/>التحقق من نتيجة الإرسال</button>}
  {state==='loading'&&<WorkspaceSkeleton/>}{!href&&hasFillRecovery(token)&&<button className="aw-button aw-secondary" disabled={busy} onClick={()=>void perform(async()=>apply(await fillRequest(token,'recover')))}>استعادة نتيجة محاولتك السابقة</button>}
  {state==='submitted'&&<section className="aw-card aw-fill-result" role="status"><CheckCircle2/><h2>تم إرسال تفاصيل الهدية</h2><p>وصلت معلوماتك إلى الجهة التي أرسلت الرابط لمراجعتها وإصدار الهدية.</p><button className="aw-button aw-secondary" type="button" disabled={busy} onClick={()=>void perform(async()=>apply(await fillState(token)))}><RefreshCw/>التحقق من حالة الطلب</button></section>}
  {lockedStates.includes(state)&&!error&&<p role="alert" className="aw-note">{stateMessages[state]}</p>}
  {lockedStates.includes(state)&&state!=='read_only'&&<Link className="aw-button aw-secondary" to="/contact">تواصل مع أمنية للمساعدة</Link>}
  {(state==='retry'||state==='read_only'||state==='disabled'||state==='maintenance')&&<button className="aw-button" disabled={busy} onClick={()=>void perform(async()=>apply(await fillState(token)))}><RefreshCw/>التحقق من حالة الطلب</button>}
  {themePreview&&quote&&<GiftDraftPreview slug={quote.theme_slug} runtimeVersion={quote.runtime_version??undefined} runtimeRelease={quote.runtime_release??undefined} draft={fields} audio={previewMusic??(song?.id===audioDraft?.id?audioDraft?.body:undefined)} images={photos.flatMap((photo,order)=>{const url=previews.current.get(photo.id);return url?[{id:photo.id,url:url+'#preview.png',order}]:[];})} onClose={()=>setThemePreview(false)}/>}
  {state==='ready'&&draftNote&&<div className="aw-note"><p role="status">{draftNote}</p>{draftProblem==='network'&&<button className="aw-button aw-secondary" type="button" disabled={busy} onClick={()=>setDraftProblem(undefined)}>إعادة حفظ المسودة</button>}{draftProblem==='conflict'&&<button className="aw-button aw-secondary" type="button" disabled={busy} onClick={()=>void perform(async()=>{const result=await fillState(token);if(result.state==='ready'){loadedDraft.current=false;setDraftProblem(undefined);setDraftNote('');}apply(result);})}>استعادة أحدث مسودة محفوظة</button>}</div>}
  {state==='ready'&&quote&&<><section className="aw-card aw-customer-terms" aria-label="الطلب المعتمد"><span className="aw-icon-tile" data-tone="blue"><Gift/></span><div><h2>{themeDisplayName(quote.theme_slug,quote.theme_name)}</h2><p>{quote.plan_label||durationNames[quote.duration_type]||'الباقة المتفق عليها'} · حتى {number(quote.photo_limit)} صورة{quote.with_barcode?' · باركود مضاف':''}</p><span>السعر المتفق عليه <b>{money(quote.total_iqd)}</b></span></div></section>
  <form data-testid="fill-form" onSubmit={submit}><fieldset disabled={submitting||savedComplete}>
   <section className="aw-card"><SectionHeading icon={<Gift/>} title="لمن تحمل هذه الهدية؟" detail="أسماء بسيطة، ومعنى كبير."/><div className="aw-fields"><label>اسم المرسل<input name="sender_name" value={fields.sender_name} maxLength={200} onChange={e=>setFields({...fields,sender_name:e.target.value})}/></label><label>اسم المستلم<input name="recipient_name" required value={fields.recipient_name} maxLength={200} onChange={e=>setFields({...fields,recipient_name:e.target.value})}/></label></div><label>جنس المستلم<AdminSelect value={fields.recipient_gender} onChange={e=>setFields({...fields,recipient_gender:e.target.value})}><option value="female">أنثى</option><option value="male">ذكر</option></AdminSelect></label><div className="aw-fill-message"><div><label htmlFor="fill-message">رسالة الهدية</label><button className="aw-text-button" type="button" aria-controls="fill-message" onClick={()=>messageField.current?.focus()}>{fields.message?'تعديل الرسالة':'كتابة الرسالة'}</button></div><textarea id="fill-message" ref={messageField} name="message" rows={5} maxLength={50000} value={fields.message} onChange={e=>setFields({...fields,message:e.target.value})}/></div></section>
   {reviewMode&&capabilities?.song!==false&&<section className="aw-card">
    <SectionHeading icon={<Music2/>} title="أغنية الهدية" detail="اختياري"/>
    <CustomerFillMusic token={token} value={music} disabled={submitting} onChange={selection=>{
     setMusic(selection);setFields(current=>({...current,song_start_seconds:selection?.start??0,song_url:selection?'':current.song_url}));
    }}/>
   </section>}
   {capabilities?.photos!==false&&quote.photo_limit>0&&<section className="aw-card">
    <SectionHeading icon={<Images/>} title="صور تحمل الذكريات" detail={number(photos.length)+' / '+number(quote.photo_limit)} tone="blue"/>
    <label className="aw-upload"><Upload/><b>اختيار الصور</b><input name="photos" type="file" accept="image/png,image/jpeg" multiple disabled={busy||pendingUploads.length>0||photos.length>=quote.photo_limit} onChange={event=>{
     const files=Array.from(event.target.files||[]);event.target.value='';void upload(files,'photo');
    }}/></label>
    {uploadProgress&&<label role="status">جارٍ رفع الصور <progress max={uploadProgress.total} value={uploadProgress.completed}/></label>}
    {!busy&&pendingUploads.length>0&&<div className="aw-note">
     <p>بقيت الملفات المختارة في هذه الصفحة.</p>
     <button type="button" className="aw-button aw-secondary" onClick={()=>void perform(()=>sendUploads(pendingUploads,true))}>استكمال رفع الملفات</button>
     <button type="button" className="aw-text-button" onClick={()=>setPendingUploads([])}>اختيار ملفات أخرى</button>
    </div>}
    <ol className="aw-customer-photos">{photos.map((draft,index)=><li key={draft.id} data-fill-photo={draft.id}>
     {previews.current.has(draft.id)&&<img src={previews.current.get(draft.id)} alt={'الصورة '+(index+1)}/>}
     <span>الصورة {index+1}</span>
     {photos.length>1&&<button type="button" className="aw-text-button aw-fill-photo-drag" disabled={busy} aria-label={'اسحب لترتيب الصورة '+(index+1)}
      onPointerDown={event=>{draggedPhoto.current=draft.id;event.currentTarget.setPointerCapture(event.pointerId);}}
      onPointerCancel={()=>{draggedPhoto.current=undefined;}}
      onPointerUp={event=>{
       const source=draggedPhoto.current;
       draggedPhoto.current=undefined;
       const target=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-fill-photo]')?.dataset.fillPhoto;
       if(source&&target)movePhoto(source,target);
      }}>سحب</button>}
     <button className="aw-text-button" type="button" disabled={busy} onClick={()=>void remove(draft)}>إزالة</button>
     {index>0&&<button className="aw-text-button" type="button" disabled={busy} onClick={()=>movePhoto(draft.id,photos[index-1].id)}>تقديم</button>}
    </li>)}</ol>
   </section>}
   </fieldset><section className="aw-card"><SectionHeading icon={<CheckCircle2/>} title="نظرة أخيرة، قبل اللحظة" tone="green"/>{supportsGiftDraft(quote.theme_slug)&&<button className="aw-button aw-secondary" type="button" disabled={busy} onClick={()=>void openThemePreview()}><Eye/>معاينة الهدية قبل الإصدار</button>}<button className="aw-text-button" type="button" onClick={()=>setPreview(value=>!value)}>{preview?'إخفاء ملخص التفاصيل':'عرض ملخص التفاصيل'}</button>{preview&&<article className="aw-customer-preview" data-testid="fill-preview"><h3>{themeDisplayName(quote.theme_slug,quote.theme_name)}</h3><strong>{fields.recipient_name||'اسم المستلم'}</strong><p>{fields.message||'رسالتك'}</p><small>من {fields.sender_name||'اسم المرسل'}</small><div className="fill-thumbnails">{photos.map(d=>previews.current.has(d.id)?<img key={d.id} src={previews.current.get(d.id)} alt="صورة الهدية"/>:<span key={d.id}>صورة محفوظة في المسودة</span>)}</div>{song&&previews.current.has(song.id)&&<audio src={previews.current.get(song.id)} controls preload="none"/>}</article>}{!reviewMode&&<><p className="aw-alert">{FINAL_ISSUE_WARNING}</p><label className="aw-check"><input type="checkbox" name="confirm" required/>راجعت التفاصيل وأؤكد إصدار الهدية.</label></>}<button className="aw-button" type="submit" disabled={busy||publishPending||pendingUploads.length>0||(autoDelivery&&savingDraft.current)}><CheckCircle2/>{submitting?'جارٍ تأكيد الطلب…':autoDelivery?'اعتماد هديتي':'إرسال التفاصيل للمراجعة'}</button></section>
  {busy&&<p role="status">جارٍ تنفيذ العملية…</p>}</form></>}
 </div></main>;
}
