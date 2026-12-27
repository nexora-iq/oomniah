import MusicPicker from '../music/MusicPicker';
import {giftMusicUrl,musicInput,previewMusic,type MusicSelection} from '../music/api';
import AdminSelect from '../admin-experience/AdminSelect';
import {lazy,Suspense,useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {authorityApi} from '../authority/client';
import {prepareDocument} from '../agent-onboarding/api';
import {supabase} from '../supabase';
import {intentStore} from './intentStore';
import {linkMediaEndpoint} from './linkMediaUrl';
import {giftThemeCapabilities} from '../theme-management/definitions';
import GiftDraftPreview from '../theme-runtime/GiftDraftPreview';
import {previewBlob,supportsGiftDraft} from '../theme-runtime/draftMedia';
import type {GiftImage} from '../theme-runtime/media/types';
import {runtimeExtension,slotDefinitions,type RuntimeAssets,type RuntimeSlot} from '../theme-management/runtimeSlots';
import {A_WARNING,B_WARNING} from '../agent-workspace/api';
import {payments} from '../operations/channels';
import {Images,Music2,SquarePen,RefreshCw,Eye,CheckCircle2,Gift} from 'lucide-react';
import SalesPhotoDialog,{type DraftPhoto} from '../sales/SalesPhotoDialog';
import {agentCopy,date,money} from '../agent-workspace/format';
import {SectionHeading,WorkspaceSkeleton} from '../agent-workspace/Motion';
import {Button,Loading} from '../admin-experience/ui';
import {WalletSelect} from '../admin-finance/WalletContext';

type Operation='edit'|'renew';
type Content={sender_name:string;recipient_name:string;recipient_gender:string;message:string;song_url:string;song_start_seconds:number;photo_ids:string[];song_id:string|null};
type EditQuote={amount_iqd:string;theme_iqd:string;photo_iqd:string;qr_iqd:string;photo_new:number;qr_added:boolean;may_confirm:boolean;requires_wallet:boolean};
type Quote={library_music?:string;music_short_id?:string;theme_slug?:string;available:boolean;content:Content|null;mode:string;version:number;renewal_version:number;quote_revision:string;edit_iqd:string;expires_at:string|null;plans:{duration:string;amount_iqd:string;label?:string}[];activity?:{id:string;kind:string;at:string}[];preview_slots?:RuntimeSlot[];current_theme_id?:string;qr_owned?:boolean;delivery_path?:string;choices?:{id:string;slug:string;name:string}[]};
const EditQrAsset=lazy(()=>import('../qr/EditQrAsset'));
const plans:Record<string,string>={daily:'يوم',weekly:'أسبوع',monthly:'شهر',two_months:'شهران',three_months:'ثلاثة أشهر',permanent:'دائم'};
const errors:Record<string,string>={LINK_OWNER_RECEIPT_REQUIRED:'تحتاج رسوم الإضافات إلى تأكيد قبض إدارة أمنية.',LINK_WALLET_REQUIRED:'اختر المحفظة التي استلمت المبلغ فعلياً.',ISSUANCE_THEME_UNAVAILABLE:'هذا الثيم غير متاح للتعديل.',LINK_THEME_PHOTOS_UNSUPPORTED:'الثيم المختار لا يدعم الصور المضافة.',LINK_PHOTO_INVALID:'راجع الصور المضافة وحدها الأقصى.',GIFT_MAINTENANCE_ACTIVE:'تعديل وتجديد الهدايا متوقف مؤقتاً أثناء صيانة الروابط. لم تُنشأ عملية جديدة؛ أعد المحاولة بعد انتهائها.',PLATFORM_MAINTENANCE_BUSY:'يجري تغيير حالة الصيانة. أعد المحاولة نفسها.',LINK_VERSION_CHANGED:'تغير الرابط. أغلق النموذج وافتحه مجدداً.',LINK_QUOTE_CHANGED:'تغير السعر. أعد تحميل عرض السعر.',LINK_NO_CHANGE:'لم تتغير بيانات الهدية.',LINK_SONG_SOURCE_DENIED:'اختر أغنية من مكتبة أمنية.',LINK_EDIT_EXPIRED:'انتهت صلاحية الرابط. جدده أولاً.',LINK_MEDIA_DRAFT_LIMIT:'احفظ دفعة الصور الحالية قبل متابعة الرفع.'};

async function rpc<T>(name:string,args:Record<string,unknown>):Promise<T>{
 const response=await supabase.rpc(name,args);
 if(response.error){
  const message=errors[response.error.message]||'تعذّر إكمال العملية بالصلاحيات أو حالة الرابط الحالية.';
  throw Object.assign(Error(message),{definitive:/^[A-Z0-9]{5}$/.test(response.error.code||'')&&!response.error.code.startsWith('08')});
 }
 return response.data as T;
}

export default function LinkMaintenance({gift,kind,previewOnly=false,onChanged,onClose,adminDialog=false,workspace=location.pathname.startsWith('/workspace/agent')}:{gift:string;kind:Operation;previewOnly?:boolean;onChanged:()=>void;onClose:()=>void;adminDialog?:boolean;workspace?:boolean}){
 const [music,setMusic]=useState<MusicSelection>(),[removeMusic,setRemoveMusic]=useState(false);
 const [quote,setQuote]=useState<Quote|null>(null),[content,setContent]=useState<Content|null>(null);
 const [duration,setDuration]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState('');
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[done,setDone]=useState(false);
 const [snapshot,setSnapshot]=useState<{images:GiftImage[];assets:RuntimeAssets;audio?:Blob}>();
 const [theme,setTheme]=useState(''),[addQr,setAddQr]=useState(false),[qrPng,setQrPng]=useState<string>(),[wallet,setWallet]=useState('');
 const [quoted,setQuoted]=useState<{key:string;value:EditQuote}>(),[reviewError,setReviewError]=useState(''),[reviewRetry,setReviewRetry]=useState(0);
 const [photoDialog,setPhotoDialog]=useState<DraftPhoto[]>(),[photoProgress,setPhotoProgress]=useState(0);
 const newMedia=useRef(new Map<string,Blob>()),previewUrls=useRef(new Set<string>());
 const slug=quote?.choices?.find(option=>option.id===theme)?.slug??quote?.theme_slug;
 const capabilities=giftThemeCapabilities(slug);
 const photoCount=content?.photo_ids.length??0;
 const quoteKey=JSON.stringify([gift,theme,addQr,photoCount,reviewRetry]);
 const review=quoted?.key===quoteKey?quoted.value:undefined;
 const lock=useRef(false),identity=useRef<{user:string;revision:string}|null>(null);
 const discardPreview=useCallback(()=>{
  for(const url of previewUrls.current)URL.revokeObjectURL(url);
  previewUrls.current.clear();
 },[]);
 useEffect(()=>discardPreview,[discardPreview]);
 const key=(user:string)=>`oomniah:link-change:${user}:${gift}:${kind}`;

 useEffect(()=>{
  let alive=true;
  const load=async()=>{
   try{
    const actor=await authorityApi.context();
    if(!actor.revision)throw Error('تعذر التحقق من صلاحية الحساب.');
    const args={p_gift:gift,p_kind:kind,p_revision:actor.revision};
    const store=intentStore(sessionStorage,key(actor.user_id));
    const pending=store.read();
    if(pending&&!previewOnly){
     const result=await rpc<{state:string}>('oomniah_link_change_status_v1',{...args,p_request:pending.id});
     if(['applied','awaiting_payment','payment_rejected'].includes(result.state)){
      store.clear();
      if(alive){setDone(true);setMessage(result.state==='payment_rejected'?'تعذر تأكيد دفع التجديد. تواصل مع إدارة أمنية.':result.state==='awaiting_payment'?'طلب التجديد بانتظار تأكيد الدفع؛ لم تكتمل إضافته بعد.':kind==='renew'?'تم تجديد الهدية بنجاح وإضافة المدة الجديدة.':'استعدنا نتيجة التعديل بنجاح.');setLoading(false);}
      return;
     }
    }
    const current=await rpc<Quote>('oomniah_link_maintenance_v1',args);
    if(!alive)return;
    identity.current={user:actor.user_id,revision:actor.revision};setQuote(current);setContent(current.content);setDuration(current.plans[0]?.duration||'');
    if(pending&&!previewOnly)setMessage('أعد إرسال نفس المدخلات لاستكمال المحاولة السابقة.');
   }catch(e){if(alive)setError((e as Error).message);}
   finally{if(alive)setLoading(false);}
  };
  void load();return()=>{alive=false;};
  // The dialog is keyed by gift and operation.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[gift,kind,previewOnly]);

 useEffect(()=>{
  const actor=identity.current;
  if(kind!=='edit'||!quote?.current_theme_id||!quote.available||!actor||done||previewOnly)return;
  const controller=new AbortController();
  setQuoted(undefined);setReviewError('');
  const timer=setTimeout(()=>{
   const request=supabase.rpc('oomniah_gift_edit_quote_v1',{p_gift:gift,p_revision:actor.revision,p_theme:theme||null,p_qr:addQr,p_photos:photoCount});
   void request.abortSignal(controller.signal).then(({data,error})=>{
    if(controller.signal.aborted)return;
    if(error){setReviewError(errors[error.message]??'تعذّر احتساب رسوم الإضافات.');return;}
    setQuoted({key:quoteKey,value:data as EditQuote});
   });
  },200);
  return()=>{clearTimeout(timer);controller.abort();};
 },[gift,kind,quote,theme,addQr,photoCount,quoteKey,done,previewOnly]);

 function update<K extends keyof Content>(field:K,value:Content[K]){setContent(previous=>previous&&({...previous,[field]:value}));}
 async function openPhotos(){
  if(!content||!identity.current||lock.current)return;
  const {revision}=identity.current;
  lock.current=true;setBusy(true);setError('');
  try{
   const photos=await Promise.all(content.photo_ids.map(async(id,index)=>{
    let stored=newMedia.current.get(id);
    if(!stored){
     const result=await rpc<{base64:string}|null>('oomniah_gift_edit_preview_v1',{p_gift:gift,p_revision:revision,p_id:id,p_slot:null});
     if(!result)throw Error('تعذّر استعادة إحدى صور الهدية.');
     stored=previewBlob(result.base64,'image/png');
    }
    if(!stored)throw Error('تعذّر فتح إحدى صور الهدية.');
    const preview=URL.createObjectURL(stored);previewUrls.current.add(preview);
    return{id,name:'الصورة '+(index+1),preview};
   }));
   setPhotoProgress(0);setPhotoDialog(photos);
  }catch(failure){setError((failure as Error).message);}
  finally{lock.current=false;setBusy(false);}
 }
 function closePhotos(){
  for(const photo of photoDialog??[]){URL.revokeObjectURL(photo.preview);previewUrls.current.delete(photo.preview);}
  setPhotoDialog(undefined);
 }
 async function applyEditedPhotos(next:DraftPhoto[]){
  if(!identity.current||lock.current)throw Error('انتظر اكتمال العملية الحالية.');
  const actor=identity.current,pending=next.filter(photo=>photo.file);
  if(next.length>20)throw Error('يمكن إضافة 20 صورة كحد أقصى.');
  lock.current=true;setPhotoProgress(0);
  try{
   const {data:{session}}=await supabase.auth.getSession();
   if(session?.user.id!==actor.user)throw Error('تغير الحساب. أعد فتح النموذج.');
   for(const [index,photo] of pending.entries()){
    if(!newMedia.current.has(photo.id)){
     const body=await prepareDocument(photo.file!);
     const response=await fetch(linkMediaEndpoint()+'/upload',{method:'POST',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000),body,
      headers:{Authorization:`Bearer ${session.access_token}`,'Content-Type':'image/png','x-link-id':gift,'x-media-id':photo.id,'x-media-kind':'photo','x-authority-revision':actor.revision}});
     if(!response.ok||(await response.json()).id!==photo.id)throw Error('تعذّر رفع '+photo.name+'. أعد المحاولة.');
     newMedia.current.set(photo.id,body);
    }
    setPhotoProgress(Math.round((index+1)*100/pending.length));
   }
   update('photo_ids',next.map(photo=>photo.id));
  }finally{lock.current=false;}
 }
 const imageEditor=photoDialog&&<SalesPhotoDialog media={{photos:photoDialog,progress:photoProgress,apply:applyEditedPhotos}} limit={20} onClose={closePhotos}/>;
 const openPreview=useCallback(async()=>{
  if(!content||!quote?.available||!identity.current||lock.current)return;
  lock.current=true;setBusy(true);setError('');
  const revision=identity.current.revision;
  const load=async(id:string|null,slot:RuntimeSlot|null)=>rpc<{base64:string}|null>('oomniah_gift_edit_preview_v1',{
   p_gift:gift,p_revision:revision,p_id:id,p_slot:slot
  });
  const makeUrl=(body:Blob,suffix:string)=>{
   const url=URL.createObjectURL(body);previewUrls.current.add(url);return url+'#preview.'+suffix;
  };
  try{
   const images:GiftImage[]=[],assets:RuntimeAssets={};
   let audio:Blob|undefined;
   for(const id of content.photo_ids){
    const local=newMedia.current.get(id),stored=local?null:await load(id,null);
    if(!local&&!stored)throw Error('تعذّر استعادة صورة للمعاينة. أعد فتح النموذج.');
    images.push({id,order:images.length,url:makeUrl(local??previewBlob(stored!.base64,'image/png'),'png')});
   }
   if(music)audio=await previewMusic(music.track);
   else if(!removeMusic&&quote?.music_short_id){const response=await fetch(giftMusicUrl(quote.music_short_id),{cache:'no-store'});if(response.ok)audio=await response.blob();}
   else if(content.song_id){
    audio=newMedia.current.get(content.song_id);
    if(!audio){const stored=await load(content.song_id,null);if(!stored)throw Error('تعذّر استعادة الأغنية للمعاينة.');audio=previewBlob(stored.base64,'audio/mpeg');}
   }
   for(const slot of theme?[]:quote.preview_slots??[]){
    const stored=await load(null,slot);
    if(!stored)throw Error('تعذّر تحميل أحد أصول الثيم المثبتة. أعد فتح النموذج.');
    assets[slot]=makeUrl(previewBlob(stored.base64,slotDefinitions[slot].mime),runtimeExtension(slot));
   }
   setSnapshot({images,assets,audio});
  }catch(e){discardPreview();setError((e as Error).message);}
  finally{lock.current=false;setBusy(false);}
 },[content,quote,gift,discardPreview,music,removeMusic,theme]);
 useEffect(()=>{
  if(previewOnly&&quote?.available&&supportsGiftDraft(quote.theme_slug))void openPreview();
 },[openPreview,previewOnly,quote]);
 const fee=kind==='edit'?(quote?.current_theme_id?review?.amount_iqd:quote?.edit_iqd):quote?.plans.find(p=>p.duration===duration)?.amount_iqd;
 const paid=fee!==undefined&&fee!=='0';
 const updateTheme=(value:string)=>{setQuoted(undefined);setTheme(value);};
 const updateQr=(value:boolean)=>{setQuoted(undefined);setQrPng(undefined);setAddQr(value);};
 const maySave=fee!==undefined&&(!paid||!review||review.may_confirm)&&(!paid||!review?.requires_wallet||!!wallet)&&(!review?.qr_added||!!qrPng);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!quote||!identity.current||lock.current||fee===undefined||!maySave)return;
  lock.current=true;setBusy(true);setError('');
  const actor=identity.current,form=new FormData(event.currentTarget);
  const billing={expected_iqd:fee,acknowledged:form.has('acknowledged')||!paid,...(paid?{payment_method:form.get('payment_method')}: {})};
  const input=kind==='edit'?{...billing,version:quote.version,content:music||removeMusic?{...content,song_url:'',song_id:null,...musicInput(music)}:content,
   ...(quote.current_theme_id?{theme_id:theme||null,add_qr:addQr,...(review?.qr_added?{qr_png:qrPng}:{}),...(wallet?{wallet}:{})}:{})}:{...billing,duration,renewal_version:quote.renewal_version,quote_revision:quote.quote_revision};
  const store=intentStore(sessionStorage,key(actor.user));
  try{
   const id=await store.save(crypto.randomUUID(),input);
   const result=await rpc<{payment_status:string;state?:string}>('oomniah_link_change_v1',{p_gift:gift,p_kind:kind,p_revision:actor.revision,p_request:id,p_input:input});
   store.clear();setDone(true);setMessage(result.state==='awaiting_payment'?'حُفظ طلب التجديد قيد مراجعة الدفع. لم تتغير المدة المدفوعة الحالية.':result.payment_status==='pending'?'حُفظت العملية والدفع بانتظار التأكيد.':kind==='renew'?'تم تجديد الهدية بنجاح وإضافة المدة الجديدة.':'تم حفظ تعديلات الهدية بنجاح.');onChanged();
  }catch(e){if((e as {definitive?:boolean}).definitive)store.clear();setError((e as Error).message);}
  finally{lock.current=false;setBusy(false);}
 }
 const editChoices=quote?.current_theme_id&&<>
  <label>الثيم<AdminSelect value={theme} onChange={event=>updateTheme(event.target.value)}><option value="">الإبقاء على الثيم الحالي</option>{quote.choices?.filter(option=>option.id!==quote.current_theme_id).map(option=><option key={option.id} value={option.id}>{option.name}</option>)}</AdminSelect></label>
  {!quote.qr_owned&&<label className="ap-check"><input type="checkbox" checked={addQr} onChange={event=>updateQr(event.target.checked)}/>إضافة باركود مميز</label>}
  {addQr&&quote.delivery_path&&<Suspense fallback={null}><EditQrAsset path={quote.delivery_path} onReady={setQrPng}/></Suspense>}
  {addQr&&qrPng===''&&<p role="alert">تعذّر تجهيز الباركود. ألغِ الاختيار وأعد تفعيله للمحاولة مجدداً.</p>}
  {reviewError&&<p role="alert">{reviewError} <Button kind="quiet" onClick={()=>setReviewRetry(n=>n+1)}>إعادة حساب الرسوم</Button></p>}
  {review&&<dl className="om-record-fields">
   <div><dt>فرق رسوم الثيم</dt><dd>{money(review.theme_iqd)}</dd></div>
   <div><dt>الصور الجديدة غير المدفوعة · {review.photo_new}</dt><dd>{money(review.photo_iqd)}</dd></div>
   <div><dt>الباركود المميز</dt><dd>{money(review.qr_iqd)}</dd></div>
   <div><dt>المبلغ الإضافي المستحق</dt><dd>{money(review.amount_iqd)}</dd></div>
  </dl>}
  {paid&&review?.requires_wallet&&review.may_confirm&&<WalletSelect value={wallet} onChange={setWallet}/>}
  {paid&&review&&!review.may_confirm&&<p role="status">تتولى إدارة أمنية تأكيد قبض الإضافات لهذا الطلب. يمكنك حفظ التعديلات المجانية من هنا.</p>}
 </>;
 if(workspace)return <section className="aw-maintenance-workspace" dir="rtl" aria-label={kind==='edit'?'تعديل الهدية':'تجديد الهدية'}>
  {loading?<WorkspaceSkeleton/>:<><SectionHeading icon={kind==='edit'?<SquarePen/>:<RefreshCw/>} title={kind==='edit'?'تفاصيل جديدة، نفس الحكاية':'خلّي الحكاية تستمر'} detail="نفس رابط الهدية والباركود، دون تغيير الهوية." tone={kind==='edit'?'blue':'purple'}/>
  {error&&<p className="aw-alert" role="alert">{agentCopy(error)}</p>}{message&&<p className="aw-feedback" role="status"><CheckCircle2/>{agentCopy(message)}</p>}
  {quote&&!quote.available&&<div className="aw-note">هذه العملية غير متاحة لحالة الهدية الحالية. تبقى معلوماتها محفوظة.</div>}
  {quote?.activity?.length?<details className="aw-editor-section"><summary>آخر عمليات الهدية</summary>{quote.activity.map(event=><p key={event.id}>{event.kind==='link_edit'?'تعديل':'تجديد'} · {date(event.at)}</p>)}</details>:null}
  {quote?.available&&!done&&!previewOnly&&<form onSubmit={submit}><fieldset disabled={busy}>
   {kind==='edit'&&content&&<><section className="aw-editor-section"><h3>الكلمات اللي تفرق</h3><div className="aw-fields"><label>اسم المرسل<input name="sender_name" maxLength={200} value={content.sender_name} onChange={e=>update('sender_name',e.target.value)}/></label><label>اسم المستلم<input name="recipient_name" required maxLength={200} value={content.recipient_name} onChange={e=>update('recipient_name',e.target.value)}/></label></div><label>جنس المستلم<AdminSelect value={content.recipient_gender} onChange={e=>update('recipient_gender',e.target.value)}><option value="female">أنثى</option><option value="male">ذكر</option></AdminSelect></label><label>رسالة الهدية<textarea name="message" rows={5} maxLength={50000} value={content.message} onChange={e=>update('message',e.target.value)}/></label></section>
    {(capabilities?.song!==false||capabilities?.mp3!==false)&&<section className="aw-editor-section">
     <SectionHeading icon={<Music2/>} title="أغنية الهدية" tone="purple"/>
     <MusicPicker agent={workspace} value={music} onChange={value=>{setMusic(value);setRemoveMusic(!value);}}/>
     {!music&&!removeMusic&&(quote.library_music||content.song_id||content.song_url)&&<p>{quote.library_music||'الأغنية الحالية'} <button type="button" className="aw-text-button" onClick={()=>setRemoveMusic(true)}>إزالة الأغنية الحالية</button></p>}
     {removeMusic&&!music&&<button type="button" className="aw-text-button" onClick={()=>setRemoveMusic(false)}>الاحتفاظ بالأغنية السابقة</button>}
    </section>}
    {capabilities?.photos!==false&&<section className="aw-editor-section"><SectionHeading icon={<Images/>} title="صور الهدية" tone="blue"/><p>{photoCount} من 20 صورة</p><button className="aw-button aw-secondary" type="button" disabled={busy} onClick={()=>void openPhotos()}>إدارة الصور</button></section>}</>}
   {kind==='renew'&&<section className="aw-editor-section"><SectionHeading icon={<Gift/>} title="اختار المدة الجديدة" tone="purple"/><div className="aw-plan-grid">{quote.plans.map(p=><button className={'aw-plan '+(p.duration===duration?'is-selected':'')} type="button" key={p.duration} onClick={()=>setDuration(p.duration)}><span>{p.label||plans[p.duration]||'باقة متاحة'}</span><b>{money(p.amount_iqd)}</b></button>)}</div><p className="aw-note">تُضاف مدة الباقة الجديدة مع الحفاظ على جميع المدد المدفوعة سابقاً، بعد تحقق شروط الدفع.</p></section>}
   {kind==='edit'&&editChoices}
   {(!quote.current_theme_id||kind==='renew')&&<div className="aw-editor-price"><span>{kind==='edit'?'رسوم التعديل':'رسوم التجديد'}</span><strong>{money(fee)}</strong></div>}
   {paid&&<><label>طريقة الدفع<AdminSelect name="payment_method" required defaultValue=""><option value="">اختر طريقة الدفع</option>{Object.entries(payments).map(([value,label])=><option key={value} value={value}>{label}</option>)}</AdminSelect></label><label className="aw-check"><input name="acknowledged" type="checkbox" required/>{kind==='edit'&&review?'أؤكد استلام رسوم الإضافات فعلياً.':quote.mode==='agent_collects'?'أؤكد استلام المبلغ وتسديد حصة أمنية وفق الاتفاق.':'أؤكد تفاصيل الطلب مع انتظار مراجعة الدفع من الإدارة.'}</label></>}
   {kind==='edit'&&supportsGiftDraft(slug)&&<button className="aw-button aw-secondary" type="button" onClick={()=>void openPreview()}><Eye/>معاينة التعديلات</button>}
   <button className="aw-button" type="submit" disabled={busy||!maySave}>{kind==='renew'?<RefreshCw/>:<SquarePen/>}{busy?'جارٍ حفظ التغييرات…':kind==='renew'?(quote.mode==='agent_collects'?'تأكيد الدفع وتجديد الهدية':'اعتماد طلب التجديد'):'حفظ التعديلات'}</button>
   {paid&&kind==='renew'&&<p className="aw-note">{quote.mode==='agent_collects'?'بتأكيد العملية، تؤكد استلام المبلغ كاملاً وتُسجل حصة أمنية وفق الاتفاق.':kind==='renew'?'ستراجع الإدارة دفع التجديد؛ لا تتغير المدة السابقة ولا تتعطل بسبب التجديد المعلق.':B_WARNING}</p>}
  </fieldset></form>}
  {previewOnly&&quote?.available&&supportsGiftDraft(quote.theme_slug)&&<button className="aw-button" onClick={()=>void openPreview()}><Eye/>فتح المعاينة</button>}
  {done&&<button type="button" className="aw-button aw-secondary" onClick={onClose}>العودة إلى الهدية</button>}
  {snapshot&&content&&quote&&slug&&<GiftDraftPreview slug={slug} draft={music||removeMusic?{...content,song_url:'',song_start_seconds:music?.start??0}:content} images={snapshot.images} assets={snapshot.assets} audio={snapshot.audio} storedSong={content.song_url===quote.content?.song_url} onClose={()=>{setSnapshot(undefined);discardPreview();if(previewOnly)onClose();}}/>}
  {imageEditor}
  </>}
 </section>;
 return <section className={adminDialog?'link-maintenance':'ac-card link-maintenance'} dir="rtl" aria-label={kind==='edit'?'تعديل الهدية':'تجديد الهدية'}>
  {!adminDialog&&<><h3>{kind==='edit'?'تعديل الهدية':'تجديد الهدية'}</h3>
  <button type="button" onClick={onClose} disabled={busy}>إغلاق</button></>}
  {loading&&(adminDialog?<Loading/>:<p role="status">جارٍ التحقق من الرابط والسعر…</p>)}
  {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  {quote&&!quote.available&&<p role="status">العملية غير متاحة لحالة هذا الرابط.</p>}
  {quote?.activity?.length?<details><summary>آخر عمليات التعديل والتجديد</summary><ul>{quote.activity.map(event=><li key={event.id}>{event.kind==='link_edit'?'تعديل':'تجديد'} · {new Date(event.at).toLocaleString('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad'})}</li>)}</ul></details>:null}
  {previewOnly&&quote?.available&&(!supportsGiftDraft(quote.theme_slug)?<p>المعاينة التفاعلية غير متاحة لهذا الثيم.</p>:<button type="button" disabled={busy} onClick={()=>void openPreview()}>فتح المعاينة</button>)}
  {snapshot&&content&&quote&&slug&&<GiftDraftPreview slug={slug} draft={music||removeMusic?{...content,song_url:'',song_start_seconds:music?.start??0}:content} images={snapshot.images} assets={snapshot.assets} audio={snapshot.audio} storedSong={content.song_url===quote.content?.song_url} onClose={()=>{setSnapshot(undefined);discardPreview();if(previewOnly)onClose();}}/>}
  {quote?.available&&!done&&!previewOnly&&<form onSubmit={submit}>
   <fieldset className={adminDialog?'ap-form ap-renew-fields':undefined} disabled={busy}>
    {kind==='edit'&&content&&<>
     <label>اسم المرسل<input name="sender_name" maxLength={200} value={content.sender_name} onChange={e=>update('sender_name',e.target.value)}/></label>
     <label>اسم المستلم<input name="recipient_name" required maxLength={200} value={content.recipient_name} onChange={e=>update('recipient_name',e.target.value)}/></label>
     <label>المخاطب<AdminSelect value={content.recipient_gender} onChange={e=>update('recipient_gender',e.target.value)}><option value="female">مؤنث</option><option value="male">مذكر</option></AdminSelect></label>
     <label>الرسالة<textarea name="message" maxLength={50000} value={content.message} onChange={e=>update('message',e.target.value)}/></label>
     {(capabilities?.song!==false||capabilities?.mp3!==false)&&<section className="aw-editor-section">
     <SectionHeading icon={<Music2/>} title="أغنية الهدية" tone="purple"/>
     <MusicPicker agent={workspace} value={music} onChange={value=>{setMusic(value);setRemoveMusic(!value);}}/>
     {!music&&!removeMusic&&(quote.library_music||content.song_id||content.song_url)&&<p>{quote.library_music||'الأغنية الحالية'} <button type="button" className="aw-text-button" onClick={()=>setRemoveMusic(true)}>إزالة الأغنية الحالية</button></p>}
     {removeMusic&&!music&&<button type="button" className="aw-text-button" onClick={()=>setRemoveMusic(false)}>الاحتفاظ بالأغنية السابقة</button>}
    </section>}
     {capabilities?.photos!==false&&<section className="aw-editor-section"><SectionHeading icon={<Images/>} title="صور الهدية" tone="blue"/><p>{photoCount} من 20 صورة</p><Button type="button" kind="quiet" disabled={busy} onClick={()=>void openPhotos()}>إدارة الصور</Button></section>}
    </>}
    {kind==='edit'&&supportsGiftDraft(slug)&&<button type="button" onClick={()=>void openPreview()}>معاينة قبل حفظ التعديل</button>}
    {kind==='renew'&&<><label>الباقة<AdminSelect name="duration" value={duration} onChange={e=>setDuration(e.target.value)}>{quote.plans.map(p=><option key={p.duration} value={p.duration}>{p.label || plans[p.duration] || p.duration}</option>)}</AdminSelect></label>
     <p>تُضاف مدة الباقة الجديدة مع الحفاظ على المدد المدفوعة سابقاً، بعد تحقق شروط الدفع. يبقى رابط الهدية والباركود والمحتوى كما هي.</p></>}
    {kind==='edit'&&editChoices}
    {(!quote.current_theme_id||kind==='renew')&&<p>الرسوم {adminDialog?money(fee):`${fee??'—'} د.ع`}</p>}
    {paid&&<><label>طريقة الدفع<AdminSelect name="payment_method" required defaultValue=""><option value="">اختر طريقة الدفع</option>{Object.entries(payments).map(([value,label])=><option key={value} value={value}>{label}</option>)}</AdminSelect></label>
     <label className={adminDialog?'ap-check':undefined}><input type="checkbox" name="acknowledged" required/>{kind==='edit'&&review?'أؤكد استلام رسوم الإضافات فعلياً.':quote.mode==='agent_collects'?'أقر باستلام الوكيل المبلغ وتسوية حصة المنصة':'أوافق على تطبيق العملية مع بقاء قبض المنصة قيد التأكيد'}</label></>}
    {adminDialog?<Button type="submit" busy={busy} disabled={!maySave}>{kind==='edit'?(paid?'تأكيد القبض وحفظ التعديلات':'حفظ التعديلات'):quote.mode==='agent_collects'?'تأكيد الدفع وتجديد الهدية':'اعتماد طلب التجديد'}</Button>:
    <button type="submit" disabled={busy||!maySave}>{busy?'جارٍ المعالجة…':kind==='renew'?(quote.mode==='agent_collects'?'تأكيد الدفع وتجديد الهدية':'اعتماد طلب التجديد'):'حفظ التعديلات'}</button>}
    {paid&&kind==='renew'&&<p className="aw-note">{quote.mode==='agent_collects'?A_WARNING:B_WARNING}{kind==='renew'&&quote.mode==='platform_collects'?' لا تتغير المدة الحالية قبل تأكيد دفع التجديد.':''}</p>}
   </fieldset>
  </form>}
  {imageEditor}
 </section>;
}
