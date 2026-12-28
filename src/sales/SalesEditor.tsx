import {cloudflareOrigin,recipientSiteOrigin} from '../routing/production';
import {CheckCircle2,Eye,Gift,Image,Search,Wallet} from 'lucide-react';
import {Button,ErrorState,Loading,Modal} from '../admin-experience/ui';
import {ChoiceDialog,FloatingField,GenderChoice,GiftMessage,PackageChoice} from '../issuance/GiftFormControls';
import {DraftButton} from '../issuance/DraftWorkspace';
import {forgetWorkingDraft,loadDraftPhotos,recentWorkingDraft,useWorkingDraft,workingDraft,type Draft} from '../issuance/workingDrafts';
import {Art,WorkspaceThemeCard} from '../agent-workspace/components';
import MusicPicker from '../music/MusicPicker';
import {giftMusicUrl,musicInput,previewMusic,type MusicSelection} from '../music/api';
import {isCurrentGiftTheme,themeDisplayName} from '../theme-management/displayNames';
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {useAuthorityCredential,useAuthoritySession} from '../authority/client';
import {giftThemeCapabilities} from '../theme-management/definitions';
import {EMPTY_FORM,formErrors,giftUrl,type GiftForm} from '../pages/pos/workspaceModel';
import {Link} from 'react-router-dom';
import {number as money} from '../agent-workspace/format';
import GiftDraftPreview from '../theme-runtime/GiftDraftPreview';
import SalesPhotoDialog from './SalesPhotoDialog';
import './one-page.css';
import {channelsPayload,channelsValid,defaultChannels} from '../operations/channels';
import {issuanceQuote} from '../issuance/quote';
import {intentStore} from '../issuance/intentStore';
import {linkMediaUrl} from '../issuance/linkMediaUrl';
import QrEditor,{StoredGiftQr} from '../qr/QrEditor';
import {defaultQrDesign,type QrDesign} from '../qr/design';
import {isShortGiftToken} from '../issuance/giftToken';
import {normalizeCustomerHandle as normalizedContact,customerProfileUrl as contactProfile,salesSources} from '../operations/customerProfile';
import {useSalesMedia} from './useSalesMedia';
import {salesContext,salesRpc,type SalesContext,type SalesKind,type SalesReceipt,type SalesRow} from './api';
const kindName={paid:'هدية للبيع',free:'هدية مجانية',studio:'هدية للتصوير'};
const issueChoices=Object.entries(kindName).map(([value,label])=>({value,label,detail:value==='studio'?'خمس دقائق من وقت الإنشاء':value==='free'?'دون تسجيل بيع':undefined}));
type SalesDraft={kind:SalesKind;form:GiftForm;music?:MusicSelection;qr:boolean;qrDesign?:QrDesign;couponCode:string;couponApplied?:boolean;customer?:{name:string;contact:string};channels:typeof defaultChannels;wallet:string;paidPlan:string};
const salesMethods=['zaincash','mastercard','asia_balance','atheer_balance','cash'];
export default function SalesEditor({kind:initialKind,editing,draftId,onChanged,onClose}:{kind:SalesKind;editing?:SalesRow;draftId?:string;onChanged:()=>void;onClose?:()=>void}){
 const [kind,setKind]=useState(initialKind);
 const paidPlan=useRef('daily');
 const authority=useAuthoritySession()!,revision=authority.revision??'',user=authority.user_id;
 const accessToken=useAuthorityCredential(),draftAccess={revision,accessToken},scope=user+':sales';
 const [resumeId]=useState(()=>draftId??(!editing?recentWorkingDraft(scope):undefined));
 const [storedAudio,setStoredAudio]=useState<Blob>(),[music,setMusic]=useState<MusicSelection>(),[removeMusic,setRemoveMusic]=useState(false);
 const [themeSearch,setThemeSearch]=useState(''),[category,setCategory]=useState('الكل'),[photosOpen,setPhotosOpen]=useState(false);
 const currentLibrary=editing?.library_music??'';
 const [context,setContext]=useState<SalesContext>(),[error,setError]=useState(''),[boot,setBoot]=useState(0),[busy,setBusy]=useState(false),[preview,setPreview]=useState(false),[previewBusy,setPreviewBusy]=useState(false),[success,setSuccess]=useState<SalesReceipt>();
 const [form,setForm]=useState<GiftForm>(editing?{...EMPTY_FORM,sender_name:editing.sender_name,recipient_name:editing.recipient_name,recipient_gender:editing.recipient_gender,message:editing.message,song_url:editing.song_url,song_start_seconds:editing.song_start_seconds,duration_type:editing.duration_type}:{...EMPTY_FORM});
 const [channels,setChannels]=useState({...defaultChannels,source:''}),[qr,setQr]=useState(false),[couponCode,setCouponCode]=useState(''),[coupon,setCoupon]=useState<{discount_type:string;discount_value:number}|null>(null),[couponBusy,setCouponBusy]=useState(false);
 const [customer,setCustomer]=useState({name:'',contact:''});
 const [qrEditor,setQrEditor]=useState(false),[qrDesign,setQrDesign]=useState<QrDesign>(defaultQrDesign);
 const [qrSaved,setQrSaved]=useState(false);
 const [wallet,setWallet]=useState(''),[pending,setPending]=useState(false),[notice,setNotice]=useState(''),[definitiveFailure,setDefinitiveFailure]=useState(false);
 const media=useSalesMedia(user,revision,kind),lock=useRef(false);
 const [restoring,setRestoring]=useState(!!resumeId),[restoreError,setRestoreError]=useState(''),[restoreRetry,setRestoreRetry]=useState(0);
 const content=(editing as SalesRow&{content?:{photo_ids?:string[];song_id?:string}}|undefined)?.content;
 const [oldPhotos,setOldPhotos]=useState<string[]>(content?.photo_ids??[]),[keepOldSong,setKeepOldSong]=useState(!!content?.song_id);
 const store=useCallback(()=>intentStore(sessionStorage,'oomniah:sales:'+user+':'+kind+(editing?':edit:'+editing.id:'')),[user,kind,editing]);
 const markQrSaved=useCallback(()=>{setQrSaved(true);store().markDelivered();setPending(false);},[store]);
 const appliedWallets=(context?.wallets??[]).filter(wallet=>salesMethods.includes(wallet.method)).toSorted((a,b)=>salesMethods.indexOf(a.method)-salesMethods.indexOf(b.method));
 const selectedWallet=appliedWallets.find(item=>item.id===wallet);
 const selected=context?.themes.find(x=>x.id===form.theme_id),cap=giftThemeCapabilities(selected?.slug??editing?.theme_slug);
 const snapshot:SalesDraft={kind,form,music,qr,qrDesign,couponCode,couponApplied:!!coupon,customer,channels,wallet,paidPlan:kind==='studio'?paidPlan.current:form.duration_type};
 const edited=Boolean(form.theme_id||form.sender_name||form.recipient_name||form.message||form.song_url||music||qr||couponCode||customer.contact||channels.source||wallet||media.photos.length);
 const draft=useWorkingDraft(draftAccess,snapshot,media.payload(),!authority.owner||restoring||!!restoreError||!!editing||busy||media.busy||!!success||pending,
  {scope,edited,name:'مسودة بيع تلقائية'});
 useEffect(()=>{
  if(!resumeId)return;
  let live=true;setRestoring(true);setRestoreError('');
  void workingDraft<Draft<SalesDraft>>(draftAccess,'load',{id:resumeId}).then(async record=>{
   const value=record.content;
   if(!['paid','free','studio'].includes(value.kind))throw Error('تعذّر قراءة نوع المسودة.');
   const restoredCoupon=value.couponCode&&value.couponApplied&&value.kind==='paid'?await salesContext(revision,value.kind).then(c=>
    salesRpc<{discount_type:string;discount_value:number}>('oomniah_issuance_discount_v2',{p_account:c.accountId,p_revision:revision,p_code:value.couponCode,p_theme:value.form.theme_id}))
    .catch(()=>null):null;
   const restored=await loadDraftPhotos(draftAccess,record.id,value.kind);
   if(!live){restored.photos.forEach(photo=>URL.revokeObjectURL(photo.preview));return;}
   paidPlan.current=value.paidPlan??'daily';
   setKind(value.kind);setForm({...EMPTY_FORM,...value.form});setMusic(value.music);setRemoveMusic(false);
   setQr(value.qr);setQrDesign(value.qrDesign??defaultQrDesign);setCouponCode(value.couponCode??'');setCoupon(restoredCoupon);
   if(value.couponApplied&&!restoredCoupon)setNotice('أُعيد كود الخصم المحفوظ. تحقق من صلاحيته قبل إصدار الهدية.');
   setCustomer(value.customer??{name:'',contact:''});setChannels(value.channels??{...defaultChannels,source:''});setWallet(value.wallet??'');
   media.restore(restored.batch,restored.photos);
   draft.bind(record,value,{photo_batch:restored.batch,photo_ids:restored.photos.map(photo=>photo.id)});
  }).catch((failure:Error&{code?:string})=>{
   if(!live)return;
   if(!draftId&&failure.code==='DRAFT_NOT_FOUND'){forgetWorkingDraft(scope,resumeId);return;}
   setRestoreError(failure.message);
  }).finally(()=>{if(live)setRestoring(false);});
  return()=>{live=false;};
  // Draft selection uniquely identifies the initial restore.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[resumeId,revision,restoreRetry]);
 const draftControl=authority.owner&&!editing?<DraftButton draft={draft} disabled={busy||media.busy||pending||restoring}/>:null;
 const plans=(context?.plans??[]).filter(p=>Boolean(p.capture)===(kind==='studio'));
 const plan=plans.find(p=>p.code===form.duration_type),photoUnit=Number(context?.addons?.photo_iqd??0),photoLimit=Math.max(0,Math.min(20,context?.addons?.photo_limit??20)-oldPhotos.length),photoCount=oldPhotos.length+media.photos.length;
 const themeFee=selected?.fee_mode==='paid'?Number(selected.price??0):0;
 const quote=issuanceQuote(kind==='paid'?Number(plan?.amount_iqd??0)+themeFee+photoCount*photoUnit:0,kind==='paid'&&qr?context?.qrPrice??context?.addons?.qr_iqd??0:0,100,kind==='paid'?coupon:null);
 const change=<K extends keyof GiftForm>(key:K,value:GiftForm[K])=>{setForm(old=>({...old,[key]:value}));if(key==='theme_id'){setCoupon(null);setCouponCode('');}if(key==='song_url'&&value)setKeepOldSong(false);};
 useEffect(()=>{let alive=true;setError('');void salesContext(revision,kind).then(c=>{if(!alive)return;setContext(c);if(!editing){const p=c.plans?.find(x=>Boolean(x.capture)===(kind==='studio'));setForm(old=>({...old,duration_type:c.plans?.some(x=>x.code===old.duration_type&&Boolean(x.capture)===(kind==='studio'))?old.duration_type:p?.code??old.duration_type}));}else setForm(old=>({...old,theme_id:c.themes.find(t=>t.slug===editing.theme_slug)?.id??''}));}).catch(e=>alive&&setError(e.message));return()=>{alive=false;};},[revision,kind,boot,editing]);
 const recover=useCallback(async()=>{
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   const candidates=[kind,...(['paid','free','studio'] as SalesKind[]).filter(value=>value!==kind)];
   const outstanding=candidates.map(attemptKind=>({attemptKind,attemptStore:intentStore(sessionStorage,'oomniah:sales:'+user+':'+attemptKind)}))
    .find(({attemptStore})=>{const intent=attemptStore.read();return intent&&!intent.delivered;});
   if(!outstanding){setPending(false);return;}
   const {attemptStore,attemptKind}=outstanding,attempt=attemptStore.read()!;
   const receipt=await salesRpc<SalesReceipt>('oomniah_sales_status_v1',{p_revision:revision,p_kind:attemptKind,p_request:attempt.id});
   if(receipt.outcome==='issued'){setKind(attemptKind);setSuccess({...receipt,with_barcode:receipt.with_barcode??attempt.barcode});if(!isShortGiftToken(receipt.short_id)||!receipt.with_barcode&&!attempt.barcode){attemptStore.markDelivered();setPending(false);}onChanged();}
   else {setKind(attemptKind);setNotice('لم تصل نتيجة مؤكدة. يمكنك التحقق مرة أخرى أو إعادة الطلب بنفس البيانات.');}
  }catch(e){setError((e as Error).message);}
  finally{lock.current=false;setBusy(false);}
 },[user,revision,kind,onChanged]);
 useEffect(()=>{if(!editing&&(['paid','free','studio'] as SalesKind[]).some(value=>{const intent=intentStore(sessionStorage,'oomniah:sales:'+user+':'+value).read();return intent&&!intent.delivered;})){setPending(true);void recover();}},[user,editing,recover]);

 async function startPreview(){if(previewBusy)return;setPreviewBusy(true);setError('');try{setStoredAudio(undefined);if(music)setStoredAudio(await previewMusic(music.track));else if(!removeMusic&&currentLibrary&&editing){const response=await fetch(giftMusicUrl(editing.short_id),{cache:'no-store'});if(response.ok)setStoredAudio(await response.blob());}else if(keepOldSong&&content?.song_id&&editing){const r=await fetch(linkMediaUrl(editing.short_id,content.song_id,'song'),{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('تعذّر استعادة الأغنية للمعاينة.');const blob=await r.blob();if(blob.size>3*1024*1024)throw Error('تعذّر تجهيز الأغنية.');setStoredAudio(blob);}setPreview(true);}catch(e){setError((e as Error).message);}finally{setPreviewBusy(false);}}
 const existingImages=oldPhotos.map((id,order)=>({id,url:linkMediaUrl(editing?.short_id??'',id,'photo'),order}));
 const previewImages=[...existingImages,...media.photos.map((p,i)=>({id:p.id,url:p.preview+'#preview.png',order:oldPhotos.length+i}))];
 async function submit(event:FormEvent){event.preventDefault();if(lock.current||media.busy||!context||context.salesKind!==kind)return;setError('');setNotice('');
  if(!editing&&(!selected||!plan)){setError('اختر ثيماً وباقة متاحين.');return;}
  const errors=formErrors({...form,song_url:keepOldSong?'':form.song_url});if(Object.keys(errors).length){setError(Object.values(errors)[0]);return;}
  const paid=kind==='paid'&&!editing;
  const username=normalizedContact(customer.contact,channels.source);
  if(paid&&(!salesSources.some(option=>option.value===channels.source)||!username)){setError('اختر مصدر الطلب وأدخل يوزر الزبون.');return;}
  if(paid&&channels.source!=='other'&&!contactProfile(username,channels.source)){setError('أدخل يوزر صحيحاً لحساب الزبون.');return;}
 const payment={...channels,payment_method:selectedWallet?.method??channels.payment_method,
  source_other:channels.source==='other'?(username||'أخرى'):''};
  if(paid&&(!context.can_receive||!selectedWallet||!channelsValid(payment)||quote.finalPrice<=0)){
   setError('اختر حساب الدفع الصحيح وراجع بيانات البيع. الهدية المجانية لها مسار مستقل.');return;
  }
  lock.current=true;setDefinitiveFailure(false);try{
   if(!editing&&!pending)await draft.save();
   setBusy(true);
   if(!editing&&media.photos.length)await media.align();
   const songId=keepOldSong?content?.song_id:undefined;
   const input={...form,...media.payload(),photo_ids:[...oldPhotos,...media.photos.map(x=>x.id)],song_id:songId??null,song_url:keepOldSong||removeMusic?'':form.song_url,...(music||removeMusic||!editing?musicInput(music):{})};
   if(editing){const {theme_id:_,duration_type:__,...editInput}=input;const payload={gift:editing.id,version:editing.version,input:editInput};const id=await store().save(crypto.randomUUID(),payload);await salesRpc('oomniah_sales_manage_v1',{p_revision:revision,p_request:id,p_gift:editing.id,p_action:'edit',p_version:editing.version,p_input:editInput});store().clear();onChanged();onClose?.();return;}
   const issue={...input,quote_revision:context.quoteRevision,with_barcode:paid&&qr,...(paid&&qr?{qr_design:qrDesign}:{}),...(kind==='paid'?{...channelsPayload(payment),acknowledged:true,discount_code:coupon?couponCode:'',customer_name:username,customer_contact:username}:{})};
   const receipt=paid?{treasury_box_id:selectedWallet!.id}:null;
   const attemptStore=store();
   if(attemptStore.read()?.delivered)attemptStore.clear();
   const id=await attemptStore.save(crypto.randomUUID(),{input:issue,receipt,with_barcode:paid&&qr});
   setPending(true);
   const rpc=cloudflareOrigin(location.origin)?'oomniah_sales_issue_cloudflare_v1':'oomniah_sales_issue_v1';
   const r=await salesRpc<SalesReceipt>(rpc,{p_revision:revision,p_request:id,p_kind:kind,p_input:issue,p_receipt:receipt});
   if(r.outcome!=='issued'||(paid&&r.platform_receipt_confirmed!==true))throw Error('تعذّر تأكيد النتيجة. تحقّق من المحاولة قبل إنشاء هدية أخرى.');
   setQrSaved(false);setSuccess({...r,with_barcode:paid&&qr});if(!paid||!qr||!isShortGiftToken(r.short_id)){store().markDelivered();setPending(false);}void draft.finish();onChanged();
  }catch(e){
   setError((e as Error).message);
   const failure=e as {rollback?:boolean;code?:string};
   const rejected=failure.rollback===true&&!['SALES_IDEMPOTENCY_CONFLICT','SALES_ACCESS_DENIED',
    'AUTH_SESSION_REVOKED','AUTH_MFA_REQUIRED','AUTH_LOGIN_REQUIRED'].includes(failure.code??'');
   setDefinitiveFailure(rejected);
   if(rejected&&!editing){store().clear();setPending(false);}
   if(failure.code==='ISSUANCE_QUOTE_CHANGED'){setCoupon(null);setNotice('تغير السعر. راجع الإجمالي الجديد قبل إنشاء الهدية.');setBoot(n=>n+1);}
  }finally{lock.current=false;setBusy(false);}}

 async function copy(url:string){try{await navigator.clipboard.writeText(url);setNotice('تم نسخ الرابط.');}catch{setError('تعذر النسخ. حدد الرابط وانسخه يدوياً.');}}
 function newGift(){if(!success&&!definitiveFailure)return;draft.detach();setThemeSearch('');setCategory('الكل');store().clear();setSuccess(undefined);setDefinitiveFailure(false);media.clear();setOldPhotos([]);setKeepOldSong(false);setMusic(undefined);setRemoveMusic(false);setQr(false);setQrDesign(defaultQrDesign);setForm({...EMPTY_FORM,theme_id:'',duration_type:plans[0]?.code??'daily'});setCoupon(null);setCouponCode('');setWallet('');setChannels({...defaultChannels,source:''});setPending(false);setCustomer({name:'',contact:''});setNotice('');setError('');}
 if(restoring)return <Loading/>;
 if(restoreError)return <ErrorState message={restoreError} retry={()=>setRestoreRetry(value=>value+1)}/>;
 if(!context)return error?<ErrorState message={error} retry={()=>setBoot(x=>x+1)}/>:<Loading/>;
 const search=themeSearch.trim().toLowerCase();
 const themes=context.themes.filter(theme=>
  (editing||isCurrentGiftTheme(theme.slug))&&
  (category==='الكل'||(category==='ميلاد')===(theme.slug==='them-6-happy-birthday'))&&
  (!search||themeDisplayName(theme.slug,theme.name).toLowerCase().includes(search)));
 const themeChooser=<section className="aw-card om-create-theme"><div className="ap-section-heading"><h3>اختيار الثيم</h3><small>{themes.length} ثيمات متاحة</small></div>
   <div className="om-create-filters"><div className="aw-search"><Search size={17}/><input aria-label="البحث عن ثيم" placeholder="البحث عن ثيم…" value={themeSearch} onChange={event=>setThemeSearch(event.target.value)}/></div>
   <div className="aw-tabs">{['الكل','هدايا','ميلاد'].map(item=><button type="button" className={item===category?'active':undefined} aria-pressed={item===category} key={item} onClick={()=>setCategory(item)}>{item}</button>)}</div></div>
   <div className="om-five-themes">{themes.map(theme=><WorkspaceThemeCard key={theme.id} theme={theme} selected={form.theme_id===theme.id} select={()=>change('theme_id',theme.id)}/>)}</div>
   {!themes.length&&<p role="status">لا توجد ثيمات مطابقة.</p>}</section>;
 const url=success?giftUrl({slug:success.theme_slug},success.short_id,recipientSiteOrigin(location.origin)):null;
 const awaitsQr=!!success?.with_barcode&&isShortGiftToken(success.short_id)&&!qrSaved;
 return <>{editing&&<h2>تعديل الهدية</h2>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {success&&url?<section className="post02-delivery"><div className="aw-card sales-result"><h3>{awaitsQr?'جارٍ تجهيز التسليم':<><CheckCircle2 size={24}/> تم إنشاء الهدية</>}</h3>
   {selected&&<Art theme={selected}/>}<strong>{themeDisplayName(success.theme_slug,success.theme_slug)}</strong>
   {!awaitsQr&&<><label>رابط الهدية<input readOnly dir="ltr" value={url} onFocus={e=>e.currentTarget.select()}/></label>
   <div className="sales-actions"><button className="aw-button" onClick={()=>void copy(url)}>نسخ الرابط</button><a className="aw-button aw-secondary" href={url} target="_blank" rel="noopener noreferrer">فتح الهدية</a></div></>}
   <h4>تفاصيل الطلب</h4><dl><div><dt>مدة الهدية</dt><dd>{plan?.label??success.duration_type}</dd></div>{success.kind==='paid'&&<><div><dt>المبلغ المدفوع</dt><dd>{money(Number(success.price))} د.ع</dd></div>{selectedWallet&&<div><dt>طريقة الدفع</dt><dd>{selectedWallet.name}</dd></div>}{customer.contact&&<><div><dt>مصدر الطلب</dt><dd>{salesSources.find(option=>option.value===channels.source)?.label}</dd></div><div><dt>يوزر الزبون</dt><dd>{normalizedContact(customer.contact,channels.source)}</dd></div></>}</>}</dl>
   {!awaitsQr&&<div className="sales-actions">{contactProfile(customer.contact,channels.source)&&<a className="aw-button aw-secondary" target="_blank" rel="noopener noreferrer" href={contactProfile(customer.contact,channels.source)}>فتح حساب الزبون</a>}<Link className="aw-button aw-secondary" to={'/workspace/sales/gifts?recordKind=gift&record='+success.id}>عرض تفاصيل الهدية</Link><button className="aw-button" onClick={newGift}>إنشاء هدية جديدة</button></div>}
  </div>{success.with_barcode&&isShortGiftToken(success.short_id)&&<section className="aw-card"><h3>الباركود المميز</h3><StoredGiftQr key={success.id} gift={success.id} revision={revision} persist onReady={markQrSaved}/></section>}</section>:
  <form onSubmit={submit} className="aw-order-form sales-order om-create-page">
   {!editing&&themeChooser}
   <fieldset disabled={busy||media.busy} className="aw-order-fields om-create-fields">
   <div className="om-create-content">
   <section className="aw-card sales-detail-card"><h3>تفاصيل الهدية</h3><div className="aw-fields">
    {cap?.sender!==false&&<FloatingField label="اسم المهدي" name="sender_name" maxLength={200} value={form.sender_name} onChange={value=>change('sender_name',value)}/>}
    {cap?.recipient!==false&&<FloatingField label="اسم المستلم" name="recipient_name" required maxLength={200} value={form.recipient_name} onChange={value=>change('recipient_name',value)} invalid={error==='اسم المستلم مطلوب.'}/>}
   </div><GenderChoice value={form.recipient_gender} onChange={value=>change('recipient_gender',value)}/>
   {cap?.message!==false&&<GiftMessage value={form.message} onChange={value=>change('message',value)}/>}</section>
   <section className="aw-card sales-detail-card om-create-media"><h3>الأغنية والصور</h3>
   {(cap?.song!==false||cap?.mp3!==false)&&<><MusicPicker owner={authority.owner} agent={!authority.owner} value={music} card onChange={value=>{setMusic(value);setRemoveMusic(!value);if(value){setKeepOldSong(false);setForm(old=>({...old,song_url:'',song_start_seconds:value.start}));}}}/>{editing&&!music&&!removeMusic&&(currentLibrary||keepOldSong||form.song_url)&&<p>{currentLibrary||'أغنية الهدية الحالية'} <button type="button" onClick={()=>{setKeepOldSong(false);setRemoveMusic(true);change('song_url','');}}>إزالة الأغنية</button></p>}</>}
   {cap?.photos!==false&&<><div className="om-create-photos"><div><strong>صور الهدية</strong><small>{photoCount} من {photoLimit+oldPhotos.length}{kind==='paid'?' · '+money(photoUnit)+' د.ع للصورة':''}</small></div><Button kind="quiet" onClick={()=>setPhotosOpen(true)}><Image size={17}/>إدارة الصور</Button>
   {media.photos.length>0&&<div className="om-create-thumbs">{media.photos.map((photo,index)=><button type="button" key={photo.id} onClick={()=>setPhotosOpen(true)} aria-label={'إدارة الصورة '+(index+1)}><img src={photo.preview} alt=""/><span>{index+1}</span></button>)}</div>}</div>{oldPhotos.length>0&&<section className="aw-card"><h3><Image size={19}/> الصور الحالية</h3><div className="sales-actions">{existingImages.map((p,i)=><div key={p.id}><img src={p.url} alt={'الصورة '+(i+1)} width={80} height={64}/><button type="button" onClick={()=>setOldPhotos(x=>x.filter(id=>id!==p.id))}>إزالة الصورة {i+1}</button></div>)}</div></section>}</>}</section>
   </div><div className="om-create-payment">
   {kind==='paid'&&!editing&&<section className="aw-card sales-detail-card"><h3>بيانات الزبون</h3><div className="aw-fields">
    <div><strong>{channels.source?'مصدر الطلب':'اختر مصدر الطلب'}</strong><div className="om-create-sources" role="group" aria-label="مصدر الطلب">{salesSources.map(option=><button type="button" key={option.value} aria-pressed={channels.source===option.value} onClick={()=>setChannels({...channels,source:option.value,source_other:''})}>{option.label}</button>)}</div></div>
    <FloatingField label="يوزر الزبون" required value={customer.contact} maxLength={channels.source==='other'?120:32} onChange={contact=>{setCustomer({name:'',contact});if(channels.source==='other')setChannels({...channels,source_other:contact});}}/>
   </div></section>}
   {!editing&&<section className="aw-card sales-detail-card"><h3>خيارات الإصدار</h3>
    {authority.owner&&<ChoiceDialog label="تصنيف الهدية" value={kind} options={issueChoices} onChange={value=>{
     const next=value as SalesKind;if(next===kind||pending||busy||media.busy)return;
     if(kind!=='studio')paidPlan.current=form.duration_type;
     change('duration_type',next==='studio'?'trial':paidPlan.current);setKind(next);setCoupon(null);
    }}/>}
    {kind==='studio'?<p>خمس دقائق من وقت الإنشاء، مخصصة للتصوير.</p>:<PackageChoice plans={plans} value={form.duration_type} free={kind==='free'} onChange={value=>change('duration_type',value)}/>}
    {context.salesKind!==kind&&<p role="status">جارٍ تحديث خيارات الإصدار…</p>}
   </section>}
   {kind==='paid'&&!editing&&<><section className="aw-card sales-detail-card"><h3>الإضافات والخصم</h3>
    {(context.qrPrice??context.addons?.qr_iqd??0)>0&&<div className="post02-addon"><label className="pw-checkbox"><input type="checkbox" checked={qr} onChange={e=>{setQr(e.target.checked);if(e.target.checked)setQrEditor(true);}}/>باركود مميز اختياري · {money(context.qrPrice??context.addons?.qr_iqd??0)} د.ع</label>{qr&&<Button kind="quiet" onClick={()=>setQrEditor(true)}>تصميم الباركود</Button>}</div>}
    <details className="sales-extra"><summary>كوبون خصم{coupon&&" · مطبق"}</summary><label>كود الخصم<input value={couponCode} disabled={!!coupon} onChange={e=>setCouponCode(e.target.value)}/></label><button type="button" disabled={couponBusy} onClick={async()=>{if(coupon){setCoupon(null);setCouponCode('');return;}setCouponBusy(true);try{setCoupon(await salesRpc('oomniah_issuance_discount_v2',{p_account:context.accountId,p_revision:revision,p_code:couponCode,p_theme:form.theme_id}));}catch(e){setError((e as Error).message);}finally{setCouponBusy(false);}}}>{coupon?'إلغاء الخصم':'تطبيق الخصم'}</button></details></section>
    <section className="aw-card sales-detail-card"><h3>طريقة الدفع</h3><div className="post02-wallet-picks">{appliedWallets.map(item=><button type="button" key={item.id} aria-pressed={item.id===wallet} onClick={()=>setWallet(item.id)}><Wallet size={19}/>{item.name}</button>)}</div>
    {!context.can_receive?<p role="alert">حسابك لا يملك صلاحية تأكيد استلام الدفع.</p>:!appliedWallets.length?<p role="alert">لا توجد طريقة دفع متاحة لحسابك.</p>:null}</section></>}
   </div></fieldset>
   <div className="om-create-toolbar">
    <div><small>الإجمالي</small><strong>{kind==='paid'?money(quote.finalPrice):'0'} د.ع</strong></div>
    {kind==='paid'&&!editing&&<p>الباقة {money(Number(plan?.amount_iqd??0))} · الصور {money(photoCount*photoUnit)}</p>}
    <div className="om-create-toolbar-actions">{draftControl}
    <Button kind="quiet" busy={previewBusy} disabled={busy||media.busy||!selected} onClick={()=>void startPreview()}><Eye size={17}/>معاينة الهدية</Button>
    <Button type="submit" busy={busy} disabled={media.busy||couponBusy||context.salesKind!==kind||!selected||(!editing&&kind==='paid'&&(!context.can_receive||!selectedWallet||!channels.source||!customer.contact.trim()||quote.finalPrice<=0))}><Gift size={17}/>{editing?'حفظ التعديل':'إنشاء الهدية'}</Button></div>
    {media.busy&&<p role="status">جارٍ حفظ الوسائط…</p>}{!editing&&pending&&<button className="aw-button aw-secondary" type="button" disabled={busy} onClick={()=>void recover()}>التحقق من المحاولة السابقة</button>}{definitiveFailure&&!editing&&<button type="button" onClick={newGift}>بدء محاولة جديدة بعد رفض الطلب</button>}{onClose&&<button type="button" onClick={onClose}>إغلاق</button>}</div></form>}
  {photosOpen&&<SalesPhotoDialog media={media} limit={photoLimit} unit={kind==='paid'?photoUnit:0} onClose={()=>setPhotosOpen(false)}/>}
  {qrEditor&&<Modal title="مصمم باركود أمنية" center wide onClose={()=>setQrEditor(false)}><QrEditor gift={success?.id} revision={revision} design={qrDesign} onSaved={setQrDesign} onClose={()=>setQrEditor(false)}/></Modal>}
  {preview&&selected&&<GiftDraftPreview newOrder={!editing} slug={selected.slug} draft={{...form,song_url:keepOldSong||music?'':form.song_url,song_start_seconds:music?.start??form.song_start_seconds}} images={previewImages} audio={storedAudio} onClose={()=>setPreview(false)}/>}
 </>;
}
