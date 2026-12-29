import {cloudflareOrigin,recipientSiteOrigin} from '../routing/production';
import {CheckCircle2,Eraser,Eye,Gift,Image,Search,Wallet} from 'lucide-react';
import {Button,ErrorState,Loading,Modal} from '../admin-experience/ui';
import {ChoiceDialog,FloatingField,GenderChoice,GiftMessage,PackageChoice} from '../issuance/GiftFormControls';
import {DraftButton} from '../issuance/DraftWorkspace';
import {loadDraftPhotos,useWorkingDraft,workingDraft,type Draft} from '../issuance/workingDrafts';
import {Art,WorkspaceThemeCard} from '../agent-workspace/components';
import MusicPicker from '../music/MusicPicker';
import {giftMusicUrl,musicInput,previewMusic,type MusicSelection} from '../music/api';
import {isCurrentGiftTheme,themeDisplayName} from '../theme-management/displayNames';
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useAuthorityCredential,useAuthoritySession} from '../authority/client';
import {giftThemeCapabilities} from '../theme-management/definitions';
import {EMPTY_FORM,formErrors,giftUrl,type GiftForm} from '../pages/pos/workspaceModel';
import {Link} from 'react-router-dom';
import {number as money} from '../agent-workspace/format';
import GiftDraftPreview from '../theme-runtime/GiftDraftPreview';
import SalesPhotoDialog from './SalesPhotoDialog';
import editorStyles from './one-page.css?inline';
import {channelsPayload,channelsValid,defaultChannels} from '../operations/channels';
import {issuanceQuote} from '../issuance/quote';
import {intentStore} from '../issuance/intentStore';
import {linkMediaUrl} from '../issuance/linkMediaUrl';
import QrEditor,{StoredGiftQr} from '../qr/QrEditor';
import {defaultQrDesign,type QrDesign} from '../qr/design';
import {isShortGiftToken} from '../issuance/giftToken';
import {normalizeCustomerHandle as normalizedContact,customerProfileUrl as contactProfile,salesSources} from '../operations/customerProfile';
import {useSalesMedia} from './useSalesMedia';
import {temporaryForm} from './temporaryForm';
import {salesContext,salesRpc,type SalesContext,type SalesKind,type SalesReceipt,type SalesRow} from './api';
const kindName={paid:'هدية للبيع',free:'هدية مجانية',studio:'هدية للتصوير'};
const issueChoices=Object.entries(kindName).map(([value,label])=>({value,label,detail:value==='studio'?'خمس دقائق من وقت الإنشاء':value==='free'?'دون تسجيل بيع':undefined}));
type SalesDraft={kind:SalesKind;form:GiftForm;music?:MusicSelection;qr:boolean;qrDesign?:QrDesign;couponCode:string;couponApplied?:boolean;customer?:{name:string;contact:string};channels:typeof defaultChannels;wallet:string;paidPlan:string;quoted_total_iqd?:number};
const salesMethods=['zaincash','mastercard','asia_balance','atheer_balance','cash'];
const saleKinds=['paid','free','studio'] as const;
type Action='saving'|'issuing'|'recovering'|'clearing';
export default function SalesEditor({kind:initialKind,editing,draftId,issueFromDraft=false,confirmedDraftQuote,onIssueDecision,onChanged,onClose,onNew}:{kind:SalesKind;editing?:SalesRow;draftId?:string;issueFromDraft?:boolean;confirmedDraftQuote?:number;onIssueDecision?:()=>void;onChanged:()=>void;onClose?:()=>void;onNew?:()=>void}){
 const [kind,setKind]=useState(initialKind);
 const paidPlan=useRef('daily');
 const authority=useAuthoritySession()!,revision=authority.revision??'',user=authority.user_id;
 const accessToken=useAuthorityCredential(),draftAccess={revision,accessToken},scope=user+':sales';
 const usesTemporaryForm=authority.owner&&!editing&&!draftId;
 const temporary=useMemo(()=>temporaryForm<SalesDraft>(scope+':'+initialKind),[scope,initialKind]);
 const [storedAudio,setStoredAudio]=useState<Blob>(),[music,setMusic]=useState<MusicSelection>(),[removeMusic,setRemoveMusic]=useState(false);
 const [themeSearch,setThemeSearch]=useState(''),[category,setCategory]=useState('الكل'),[photosOpen,setPhotosOpen]=useState(false);
 const currentLibrary=editing?.library_music??'';
 const [context,setContext]=useState<SalesContext>(),[error,setError]=useState(''),[boot,setBoot]=useState(0),[action,setAction]=useState<Action>(),[preview,setPreview]=useState(false),[previewBusy,setPreviewBusy]=useState(false),[success,setSuccess]=useState<SalesReceipt>();
 const busy=!!action;
 const [form,setForm]=useState<GiftForm>(editing?{...EMPTY_FORM,sender_name:editing.sender_name,recipient_name:editing.recipient_name,recipient_gender:editing.recipient_gender,message:editing.message,song_url:editing.song_url,song_start_seconds:editing.song_start_seconds,duration_type:editing.duration_type}:{...EMPTY_FORM});
 const [channels,setChannels]=useState({...defaultChannels,source:''}),[qr,setQr]=useState(false),[couponCode,setCouponCode]=useState(''),[coupon,setCoupon]=useState<{discount_type:string;discount_value:number}|null>(null),[couponBusy,setCouponBusy]=useState(false);
 const [customer,setCustomer]=useState({name:'',contact:''});
 const [qrEditor,setQrEditor]=useState(false),[qrDesign,setQrDesign]=useState<QrDesign>(defaultQrDesign);
 const [qrSaved,setQrSaved]=useState(false);
 const [wallet,setWallet]=useState(''),[pending,setPending]=useState(false),[notice,setNotice]=useState(''),[showMissing,setShowMissing]=useState(false);
 const media=useSalesMedia(user,revision,kind),lock=useRef(false);
 const restoredDraft=useRef<string>(undefined);
 const [restoring,setRestoring]=useState(!!draftId||usesTemporaryForm),[restoreError,setRestoreError]=useState(''),[restoreRetry,setRestoreRetry]=useState(0);
 const [temporaryError,setTemporaryError]=useState('');
 const content=(editing as SalesRow&{content?:{photo_ids?:string[];song_id?:string}}|undefined)?.content;
 const [oldPhotos,setOldPhotos]=useState<string[]>(content?.photo_ids??[]),[keepOldSong,setKeepOldSong]=useState(!!content?.song_id);
 const store=(attemptKind:SalesKind,id?:string)=>intentStore(sessionStorage,'oomniah:sales:'+user+':'+attemptKind+(id?':draft:'+id:''));
 const deliveryStore=useRef<ReturnType<typeof intentStore>>(undefined);
 const markQrSaved=useCallback(()=>{setQrSaved(true);deliveryStore.current?.markDelivered();setPending(false);},[]);
 const appliedWallets=(context?.wallets??[]).filter(wallet=>salesMethods.includes(wallet.method)).sort((a,b)=>salesMethods.indexOf(a.method)-salesMethods.indexOf(b.method));
 const selectedWallet=appliedWallets.find(item=>item.id===wallet);
 const selected=context?.themes.find(x=>x.id===form.theme_id),cap=giftThemeCapabilities(selected?.slug??editing?.theme_slug);
 const plans=(context?.plans??[]).filter(p=>Boolean(p.capture)===(kind==='studio'));
 const plan=plans.find(p=>p.code===form.duration_type),photoUnit=Number(context?.addons?.photo_iqd??0),photoLimit=Math.max(0,Math.min(20,context?.addons?.photo_limit??20)-oldPhotos.length),photoCount=oldPhotos.length+media.photos.length;
 const themeFee=selected?.fee_mode==='paid'?Number(selected.price??0):0;
 const quote=issuanceQuote(kind==='paid'?Number(plan?.amount_iqd??0)+themeFee+photoCount*photoUnit:0,kind==='paid'&&qr?context?.qrPrice??context?.addons?.qr_iqd??0:0,100,kind==='paid'?coupon:null);
 const snapshot:SalesDraft={kind,form,music,qr,qrDesign,couponCode,couponApplied:!!coupon,customer,channels,wallet,paidPlan:kind==='studio'?paidPlan.current:form.duration_type,quoted_total_iqd:quote.finalPrice};
 const edited=Boolean(form.theme_id||form.sender_name||form.recipient_name||form.message||form.song_url||form.song_start_seconds||form.recipient_gender!==EMPTY_FORM.recipient_gender||kind!==initialKind||form.duration_type!==EMPTY_FORM.duration_type||music||qr||couponCode||customer.contact||channels.source||wallet||media.photos.length);
 const draft=useWorkingDraft(draftAccess,snapshot,media.payload(),!authority.owner||restoring||!!restoreError||!!editing||action==='issuing'||action==='recovering'||media.busy||!!success||pending,
  {scope,edited,name:'',remember:false,manual:true});
 useEffect(()=>{
  if(!usesTemporaryForm)return;
  const entry=temporary.read();
  if(!entry){setRestoring(false);return;}
  let live=true;
  const value=entry.content;
  void (async()=>{
   let photos:Awaited<ReturnType<typeof temporary.loadPhotos>>=[];
   try{photos=await temporary.loadPhotos(entry);}catch(failure){if(live)setTemporaryError((failure as Error).message);}
   if(!live){photos.forEach(photo=>URL.revokeObjectURL(photo.preview));return;}
   setKind(value.kind);setForm({...EMPTY_FORM,...value.form});setMusic(value.music);setQr(value.qr);setQrDesign(value.qrDesign??defaultQrDesign);
   setCustomer(value.customer??{name:'',contact:''});setChannels(value.channels);setWallet(value.wallet);setCouponCode(value.couponCode);
   paidPlan.current=value.paidPlan;
   media.restore(entry.batch,photos);
   // A delivered receipt still belongs to this recovered form until the operator clears it.
   setPending(!!store(value.kind).read());
   if(value.couponApplied&&value.couponCode){
    try{
     const pricing=await salesContext(revision,value.kind);
     const discount=await salesRpc<{discount_type:string;discount_value:number}>('oomniah_issuance_discount_v2',{p_account:pricing.accountId,p_revision:revision,p_code:value.couponCode,p_theme:value.form.theme_id});
     if(live)setCoupon(discount);
    }catch{if(live)setNotice('أُعيد كود الخصم. تحقّق من صلاحيته قبل إصدار الهدية.');}
   }
  })().finally(()=>{if(live)setRestoring(false);});
  return()=>{live=false;};
  // Restore once for the current authenticated form, before enabling writes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[usesTemporaryForm,user,initialKind]);
 const lastTemporaryPhotos=useRef(media.photos);
 const temporaryContent=usesTemporaryForm?JSON.stringify(snapshot):'';
 const photoBatch=media.payload().photo_batch;
 const temporaryPhotos=media.photos;
 useLayoutEffect(()=>{
  if(!usesTemporaryForm||restoring||success||action==='clearing'||!edited&&!temporary.read())return;
  try{
   if(lastTemporaryPhotos.current!==temporaryPhotos&&temporaryPhotos.length){
    void temporary.savePhotos(photoBatch,temporaryPhotos).catch(()=>setTemporaryError('تعذّر حفظ الصور مؤقتًا على هذا الجهاز.'));
   }
   lastTemporaryPhotos.current=temporaryPhotos;
   void temporary.save(JSON.parse(temporaryContent) as SalesDraft,photoBatch,temporaryPhotos).catch(()=>setTemporaryError('تعذّر تنظيف الصور المؤقتة على هذا الجهاز.'));
  }catch{setTemporaryError('تعذّر حفظ الحقول مؤقتًا على هذا الجهاز.');}
 },[usesTemporaryForm,restoring,success,action,edited,temporary,temporaryContent,temporaryPhotos,photoBatch]);
 useEffect(()=>{
  if(!draftId||editing||restoredDraft.current===draftId)return;
  let live=true;setRestoring(true);setRestoreError('');
  void workingDraft<Draft<SalesDraft>>(draftAccess,'load',{id:draftId}).then(async record=>{
   const value=record.content;
   if(!saleKinds.includes(value.kind))throw Error('تعذّر قراءة نوع المسودة.');
   if(record.issued_request_id){
    const receipt=await salesRpc<SalesReceipt>('oomniah_sales_status_v1',{p_revision:revision,p_kind:value.kind,p_request:record.issued_request_id});
    if(!live)return;
    if(receipt.outcome!=='issued')throw Error('تعذّر قراءة نتيجة الإصدار. أعد المحاولة من المسودة نفسها.');
    setKind(value.kind);setCustomer(value.customer??{name:'',contact:''});setChannels(value.channels);setWallet(value.wallet);
    setSuccess({...receipt,with_barcode:receipt.with_barcode??value.qr});
    deliveryStore.current=store(value.kind,draftId);
    if(!value.qr||!isShortGiftToken(receipt.short_id))deliveryStore.current.markDelivered();
    restoredDraft.current=draftId;
    return;
   }
   const restoredCoupon=value.couponCode&&value.couponApplied&&value.kind==='paid'?await salesContext(revision,value.kind).then(c=>
    salesRpc<{discount_type:string;discount_value:number}>('oomniah_issuance_discount_v2',{p_account:c.accountId,p_revision:revision,p_code:value.couponCode,p_theme:value.form.theme_id}))
    .catch(()=>null):null;
   const restored=record.photo_ids.length?await loadDraftPhotos(draftAccess,record.id,value.kind):{batch:crypto.randomUUID(),photos:[]};
   if(!live){restored.photos.forEach(photo=>URL.revokeObjectURL(photo.preview));return;}
   const restoredForm={...EMPTY_FORM,...value.form};
   const restoredCustomer=value.customer??{name:'',contact:''};
   const restoredChannels=value.channels??{...defaultChannels,source:''};
   paidPlan.current=value.paidPlan??'daily';
   setKind(value.kind);setForm(restoredForm);setMusic(value.music);setRemoveMusic(false);
   setQr(value.qr);setQrDesign(value.qrDesign??defaultQrDesign);setCouponCode(value.couponCode??'');setCoupon(restoredCoupon);
   if(value.couponApplied&&!restoredCoupon)setNotice('أُعيد كود الخصم المحفوظ. تحقق من صلاحيته قبل إصدار الهدية.');
   setCustomer(restoredCustomer);setChannels(restoredChannels);setWallet(value.wallet??'');
   media.restore(restored.batch,restored.photos);
   draft.bind(record,{...value,form:restoredForm,qrDesign:value.qrDesign??defaultQrDesign,couponCode:value.couponCode??'',couponApplied:!!restoredCoupon,customer:restoredCustomer,channels:restoredChannels,wallet:value.wallet??'',paidPlan:value.kind==='studio'?paidPlan.current:restoredForm.duration_type},{photo_batch:restored.batch,photo_ids:restored.photos.map(photo=>photo.id)});
   restoredDraft.current=draftId;
   const attempt=store(value.kind,draftId).read();
   setPending(!!attempt&&!attempt.delivered);
  }).catch((failure:Error)=>{
   if(!live)return;
   setRestoreError(failure.message);
  }).finally(()=>{if(live)setRestoring(false);});
  return()=>{live=false;};
  // Draft selection uniquely identifies the initial restore.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[draftId,revision,restoreRetry,editing]);
 const draftControl=authority.owner&&!editing?<DraftButton draft={draft} disabled={busy||media.busy||pending||restoring||!edited} onSaved={()=>void newGift()}/>:null;
 const change=<K extends keyof GiftForm>(key:K,value:GiftForm[K])=>{setForm(old=>({...old,[key]:value}));if(key==='theme_id'){setCoupon(null);setCouponCode('');}if(key==='song_url'&&value)setKeepOldSong(false);};
 useEffect(()=>{let alive=true;setError('');void salesContext(revision,kind).then(c=>{if(!alive)return;setContext(c);if(!editing){const p=c.plans?.find(x=>Boolean(x.capture)===(kind==='studio'));setForm(old=>({...old,duration_type:c.plans?.some(x=>x.code===old.duration_type&&Boolean(x.capture)===(kind==='studio'))?old.duration_type:p?.code??old.duration_type}));}else setForm(old=>({...old,theme_id:c.themes.find(t=>t.slug===editing.theme_slug)?.id??''}));}).catch(e=>alive&&setError(e.message));return()=>{alive=false;};},[revision,kind,boot,editing]);
 const legacyAttempts=saleKinds.map(attemptKind=>({attemptKind,attemptStore:store(attemptKind)})).filter(({attemptStore})=>{
  const intent=attemptStore.read();
  return intent&&!intent.delivered;
 });
 async function recover(legacy?:typeof legacyAttempts[number]){
  if(lock.current)return;
  const id=draft.active?.id??draftId;
  const attemptKind=legacy?.attemptKind??kind,attemptStore=legacy?.attemptStore??store(kind,id);
  const attempt=attemptStore.read();
  if(!attempt){setPending(false);return;}
  lock.current=true;setAction('recovering');setError('');setNotice('');
  try{
   const readReceipt=(request:string)=>salesRpc<SalesReceipt>('oomniah_sales_status_v1',{p_revision:revision,p_kind:attemptKind,p_request:request});
   let receipt=await readReceipt(attempt.id);
   if(receipt.outcome!=='issued'&&id&&!legacy){
    const saved=await workingDraft<Draft<SalesDraft>>(draftAccess,'load',{id});
    if(saved.issued_request_id&&saved.issued_request_id!==attempt.id)receipt=await readReceipt(saved.issued_request_id);
   }
   if(receipt.outcome==='issued'){
    const barcode=receipt.with_barcode??attempt.barcode;
    deliveryStore.current=attemptStore;
    setQrSaved(false);setSuccess({...receipt,with_barcode:barcode});
    if(!isShortGiftToken(receipt.short_id)||!barcode){attemptStore.markDelivered();setPending(false);}
    onChanged();
   }else if((id||attempt.operation==='issuance')&&!legacy){
    setPending(false);
    setNotice('لم يظهر إصدار مؤكد بعد. يمكنك إعادة المحاولة بالبيانات نفسها.');
   }else{
    setNotice('لم يظهر إصدار مؤكد لهذه المحاولة. يمكنك التحقق منها مرة أخرى.');
    if(!authority.owner)setPending(false);
   }
  }catch(e){setError((e as Error).message);}
  finally{lock.current=false;setAction(undefined);}
 }

 async function startPreview(){if(previewBusy)return;setPreviewBusy(true);setError('');try{setStoredAudio(undefined);if(music)setStoredAudio(await previewMusic(music.track));else if(!removeMusic&&currentLibrary&&editing){const response=await fetch(giftMusicUrl(editing.short_id),{cache:'no-store'});if(response.ok)setStoredAudio(await response.blob());}else if(keepOldSong&&content?.song_id&&editing){const r=await fetch(linkMediaUrl(editing.short_id,content.song_id,'song'),{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('تعذّر استعادة الأغنية للمعاينة.');const blob=await r.blob();if(blob.size>3*1024*1024)throw Error('تعذّر تجهيز الأغنية.');setStoredAudio(blob);}setPreview(true);}catch(e){setError((e as Error).message);}finally{setPreviewBusy(false);}}
 const existingImages=oldPhotos.map((id,order)=>({id,url:linkMediaUrl(editing?.short_id??'',id,'photo'),order}));
 const previewImages=[...existingImages,...media.photos.map((p,i)=>({id:p.id,url:p.preview+'#preview.png',order:oldPhotos.length+i}))];
 const paid=kind==='paid'&&!editing;
 const username=normalizedContact(customer.contact,channels.source);
 const payment={...channels,payment_method:selectedWallet?.method??channels.payment_method,
  source_other:channels.source==='other'?(username||'أخرى'):''};
 const validation=Object.values(formErrors({...form,song_url:keepOldSong?'':form.song_url}));
 if(!selected&&!validation.includes('اختر ثيماً متاحاً.'))validation.push('اختر ثيماً متاحاً.');
 if(!editing&&!plan)validation.push('اختر باقة متاحة.');
  if(paid&&context){
  if(!salesSources.some(option=>option.value===channels.source))validation.push('اختر مصدر الطلب.');
  if(!username||channels.source&&channels.source!=='other'&&!contactProfile(username,channels.source))validation.push('أدخل اسم مستخدم صحيحاً أو رابط حساب الزبون من المنصة المختارة.');
  if(!context.can_receive)validation.push('حسابك لا يملك صلاحية تأكيد استلام الدفع.');
  else if(!selectedWallet)validation.push('اختر حساب الدفع الذي استلم المبلغ.');
  else if(!channelsValid(payment))validation.push('راجع بيانات طريقة الدفع ومصدر الطلب.');
  if(plan&&quote.finalPrice<=0)validation.push('اختر مسار الهدية المجانية لهذا الإجمالي.');
 }
 if(couponCode.trim()&&!coupon&&paid)validation.push('تحقّق من كود الخصم أو امسحه قبل الإصدار.');
 async function submit(){
  if(lock.current||media.busy||pending||!context||context.salesKind!==kind)return;
  setError('');setNotice('');
  if(validation.length){setShowMissing(true);return;}
  const withDraft=authority.owner&&!editing&&!!draftId;
  let attemptStore:ReturnType<typeof intentStore>|undefined;
  lock.current=true;setAction(withDraft?'saving':'issuing');setShowMissing(false);
  try{
   if(!editing&&media.photos.length)await media.align();
   const savedDraft=withDraft?await draft.flush():undefined;
   if(withDraft&&!savedDraft)throw Error('تعذّر حفظ التعديلات الأخيرة. راجع حالة المسودة ثم أعد المحاولة.');
   setAction('issuing');
   const songId=keepOldSong?content?.song_id:undefined;
   const input={...form,...media.payload(),photo_ids:[...oldPhotos,...media.photos.map(x=>x.id)],song_id:songId??null,song_url:keepOldSong||removeMusic?'':form.song_url,...(music||removeMusic||!editing?musicInput(music):{})};
   if(editing){const {theme_id:_,duration_type:__,...editInput}=input;const payload={gift:editing.id,version:editing.version,input:editInput};const editStore=intentStore(sessionStorage,'oomniah:sales:'+user+':'+kind+':edit:'+editing.id);const id=await editStore.save(crypto.randomUUID(),payload);await salesRpc('oomniah_sales_manage_v1',{p_revision:revision,p_request:id,p_gift:editing.id,p_action:'edit',p_version:editing.version,p_input:editInput});editStore.clear();onChanged();onClose?.();return;}
   const issue={...input,quote_revision:context.quoteRevision,with_barcode:paid&&qr,...(paid&&qr?{qr_design:qrDesign}:{}),...(kind==='paid'?{...channelsPayload(payment),acknowledged:true,discount_code:coupon?couponCode:'',customer_name:username,customer_contact:username}:{})};
   const receipt=paid?{treasury_box_id:selectedWallet!.id}:null;
   attemptStore=store(kind,savedDraft?.id);
   if(savedDraft||attemptStore.read()?.delivered)attemptStore.clear();
   const id=await attemptStore.save(crypto.randomUUID(),{input:issue,receipt,with_barcode:paid&&qr},'issuance');
   setPending(true);
   const rpc=savedDraft?'oomniah_sales_issue_draft_v1':cloudflareOrigin(location.origin)?'oomniah_sales_issue_cloudflare_v1':'oomniah_sales_issue_v1';
   const r=await salesRpc<SalesReceipt>(rpc,{p_revision:revision,p_request:id,p_kind:kind,p_input:issue,p_receipt:receipt,...(savedDraft?{p_draft:savedDraft.id,p_version:savedDraft.version}:{})});
   if(r.outcome!=='issued'||(paid&&r.platform_receipt_confirmed!==true))throw Error('تعذّر تأكيد النتيجة. تحقّق من المحاولة قبل إنشاء هدية أخرى.');
   deliveryStore.current=attemptStore;
   const barcode=r.with_barcode??(paid&&qr);
   setQrSaved(false);setSuccess({...r,with_barcode:barcode});
   if(!barcode||!isShortGiftToken(r.short_id)){attemptStore.markDelivered();setPending(false);}
   onChanged();
  }catch(e){
   setError((e as Error).message);
   const failure=e as {rollback?:boolean;code?:string};
   const rejected=failure.rollback===true&&!['SALES_IDEMPOTENCY_CONFLICT','SALES_ACCESS_DENIED',
    'AUTH_SESSION_REVOKED','AUTH_MFA_REQUIRED','AUTH_LOGIN_REQUIRED'].includes(failure.code??'');
   if(rejected&&attemptStore){attemptStore.clear();setPending(false);}
   if(failure.code==='ISSUANCE_QUOTE_CHANGED'){setCoupon(null);setNotice('تغير السعر. راجع الإجمالي الجديد قبل إنشاء الهدية.');setBoot(n=>n+1);}
  }finally{lock.current=false;setAction(undefined);}}

 const directStarted=useRef(false);
 useEffect(()=>{
  if(!issueFromDraft||directStarted.current||!draftId||restoring||restoreError||!draft.active||!context||context.salesKind!==kind||success||pending)return;
  directStarted.current=true;
  onIssueDecision?.();
  if(validation.length){setShowMissing(true);return;}
  if(kind==='paid'&&confirmedDraftQuote!==quote.finalPrice){
   setNotice('راجع المبلغ المعروض الآن وأكّد استلامه من إجراء إصدار الهدية.');return;
  }
  void submit();
  // The URL requests one issue decision after both draft and pricing have loaded.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[issueFromDraft,draftId,restoring,restoreError,draft.active,context,kind,success,pending,confirmedDraftQuote]);

 async function copy(url:string){try{await navigator.clipboard.writeText(url);setNotice('تم نسخ الرابط.');}catch{setError('تعذر النسخ. حدد الرابط وانسخه يدوياً.');}}
 async function newGift(){
  if(lock.current||media.busy||pending)return;
  lock.current=true;setAction('clearing');
  try{
   draft.detach();
   if(draftId&&onNew){onNew();return;}
   if(usesTemporaryForm)await temporary.clear().catch(()=>{});
   deliveryStore.current=undefined;
   paidPlan.current='daily';setKind(initialKind);setThemeSearch('');setCategory('الكل');setSuccess(undefined);
   media.clear();setOldPhotos([]);setKeepOldSong(false);setMusic(undefined);setRemoveMusic(false);setStoredAudio(undefined);
   setQr(false);setQrDesign(defaultQrDesign);setForm({...EMPTY_FORM});setCoupon(null);setCouponCode('');setWallet('');setTemporaryError('');
   setChannels({...defaultChannels,source:''});setPending(false);setCustomer({name:'',contact:''});setShowMissing(false);setError('');
   setNotice('النموذج فارغ الآن. يمكنك العودة إلى ما حفظته من قائمة المسودات.');
  }finally{lock.current=false;setAction(undefined);}
 }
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
 return <><style>{editorStyles}</style>{editing&&<h2>تعديل الهدية</h2>}
  {success&&error&&<p className="om-sale-feedback" role="alert">{error}</p>}
  {success&&notice&&<p className="om-sale-feedback" role="status">{notice}</p>}
  {success&&url?<Modal title="تسليم الهدية" center wide closeDisabled={awaitsQr} onClose={()=>void newGift()}><section className="post02-delivery"><div className="aw-card sales-result"><h3>{awaitsQr?'جارٍ تجهيز التسليم':<><CheckCircle2 size={24}/> تم إنشاء الهدية</>}</h3>
   {selected&&<Art theme={selected}/>}<strong>{themeDisplayName(success.theme_slug,success.theme_slug)}</strong>
   {!awaitsQr&&<><label>رابط الهدية<input readOnly dir="ltr" value={url} onFocus={e=>e.currentTarget.select()}/></label>
   <div className="sales-actions"><button className="aw-button" onClick={()=>void copy(url)}>نسخ الرابط</button><a className="aw-button aw-secondary" href={url} target="_blank" rel="noopener noreferrer">فتح الهدية</a></div></>}
   <h4>تفاصيل الطلب</h4><dl><div><dt>مدة الهدية</dt><dd>{plan?.label??success.duration_type}</dd></div>{success.kind==='paid'&&<><div><dt>المبلغ المدفوع</dt><dd>{money(Number(success.price))} د.ع</dd></div>{selectedWallet&&<div><dt>طريقة الدفع</dt><dd>{selectedWallet.name}</dd></div>}{customer.contact&&<><div><dt>مصدر الطلب</dt><dd>{salesSources.find(option=>option.value===channels.source)?.label}</dd></div><div><dt>يوزر الزبون</dt><dd>{normalizedContact(customer.contact,channels.source)}</dd></div></>}</>}</dl>
   {!awaitsQr&&<div className="sales-actions">{contactProfile(customer.contact,channels.source)&&<a className="aw-button aw-secondary" target="_blank" rel="noopener noreferrer" href={contactProfile(customer.contact,channels.source)}>فتح حساب الزبون</a>}<Link className="aw-button aw-secondary" to={'/workspace/sales/gifts?recordKind=gift&record='+success.id}>عرض تفاصيل الهدية</Link><Button onClick={()=>void newGift()} busy={action==='clearing'}>{action==='clearing'?'جارٍ تجهيز النموذج…':'إنشاء هدية جديدة'}</Button></div>}
  </div>{success.with_barcode&&isShortGiftToken(success.short_id)&&<section className="aw-card"><h3>الباركود المميز</h3><StoredGiftQr key={success.id} gift={success.id} revision={revision} persist onReady={markQrSaved}/></section>}</section></Modal>:
  <form onSubmit={event=>{event.preventDefault();void submit();}} noValidate className="aw-order-form sales-order om-create-page">
   {!editing&&<div className="om-create-form-actions"><Button kind="quiet" busy={action==='clearing'} disabled={busy||draft.busy||pending||media.busy||couponBusy||previewBusy||!edited&&!draft.active} onClick={()=>void newGift()}><Eraser size={17}/>مسح الحقول</Button>{temporaryError&&<small role="alert">{temporaryError}</small>}</div>}
   {!editing&&<fieldset disabled={busy||pending||media.busy} className="om-create-theme-fields">{themeChooser}</fieldset>}
   <fieldset disabled={busy||pending||media.busy} className="aw-order-fields om-create-fields">
   <div className="om-create-content">
   <section className="aw-card sales-detail-card"><h3>تفاصيل الهدية</h3><div className="aw-fields">
    {cap?.sender!==false&&<FloatingField label="اسم المهدي" name="sender_name" maxLength={200} value={form.sender_name} onChange={value=>change('sender_name',value)}/>}
    {cap?.recipient!==false&&<FloatingField label="اسم المستلم" name="recipient_name" required maxLength={200} value={form.recipient_name} onChange={value=>change('recipient_name',value)} invalid={showMissing&&!form.recipient_name.trim()}/>}
   </div><GenderChoice value={form.recipient_gender} onChange={value=>change('recipient_gender',value)}/>
   {cap?.message!==false&&<GiftMessage value={form.message} onChange={value=>change('message',value)}/>}</section>
   <section className="aw-card sales-detail-card om-create-media"><h3>الأغنية والصور</h3>
   {(cap?.song!==false||cap?.mp3!==false)&&<><MusicPicker owner={authority.owner} agent={!authority.owner} value={music} card onChange={value=>{setMusic(value);setRemoveMusic(!value);if(value){setKeepOldSong(false);setForm(old=>({...old,song_url:'',song_start_seconds:value.start}));}}}/>{editing&&!music&&!removeMusic&&(currentLibrary||keepOldSong||form.song_url)&&<p>{currentLibrary||'أغنية الهدية الحالية'} <button type="button" onClick={()=>{setKeepOldSong(false);setRemoveMusic(true);change('song_url','');}}>إزالة الأغنية</button></p>}</>}
   {cap?.photos!==false&&<><div className="om-create-photos"><div><strong>صور الهدية</strong><small>{photoCount} من {photoLimit+oldPhotos.length}{kind==='paid'?' · '+money(photoUnit)+' د.ع للصورة':''}</small></div><Button kind="quiet" onClick={()=>setPhotosOpen(true)}><Image size={17}/>إدارة الصور</Button>
   {media.photos.length>0&&<div className="om-create-thumbs">{media.photos.map((photo,index)=><button type="button" key={photo.id} onClick={()=>setPhotosOpen(true)} aria-label={'إدارة الصورة '+(index+1)}><img src={photo.preview} alt=""/><span>{index+1}</span></button>)}</div>}</div>{oldPhotos.length>0&&<section className="aw-card"><h3><Image size={19}/> الصور الحالية</h3><div className="sales-actions">{existingImages.map((p,i)=><div key={p.id}><img src={p.url} alt={'الصورة '+(i+1)} width={80} height={64}/><button type="button" onClick={()=>setOldPhotos(x=>x.filter(id=>id!==p.id))}>إزالة الصورة {i+1}</button></div>)}</div></section>}</>}</section>
   </div><div className="om-create-payment">
   {kind==='paid'&&!editing&&<section className="aw-card sales-detail-card"><h3>بيانات الزبون</h3><div className="aw-fields">
    <div><strong>{channels.source?'مصدر الطلب':'اختر مصدر الطلب'}</strong><div className="om-create-sources" role="group" aria-label="مصدر الطلب">{salesSources.map(option=><button type="button" key={option.value} aria-pressed={channels.source===option.value} onClick={()=>setChannels({...channels,source:option.value,source_other:''})}>{option.label}</button>)}</div></div>
    <FloatingField label={channels.source==='other'?'معرّف تواصل الزبون':'يوزر الزبون أو رابط حسابه'} required value={customer.contact} maxLength={channels.source==='other'?120:512} onChange={contact=>{setCustomer({name:'',contact});if(channels.source==='other')setChannels({...channels,source_other:contact});}}/>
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
    <details className="sales-extra"><summary>كوبون خصم{coupon&&" · مطبق"}</summary><label>كود الخصم<input value={couponCode} disabled={!!coupon} onChange={e=>setCouponCode(e.target.value)}/></label><Button kind="quiet" busy={couponBusy} onClick={async()=>{if(coupon){setCoupon(null);setCouponCode('');return;}setCouponBusy(true);try{setCoupon(await salesRpc('oomniah_issuance_discount_v2',{p_account:context.accountId,p_revision:revision,p_code:couponCode,p_theme:form.theme_id}));}catch(e){setError((e as Error).message);}finally{setCouponBusy(false);}}}>{couponBusy?'جارٍ التحقق من الخصم…':coupon?'إلغاء الخصم':'تطبيق الخصم'}</Button></details></section>
    <section className="aw-card sales-detail-card"><h3>طريقة الدفع</h3><div className="post02-wallet-picks">{appliedWallets.map(item=><button type="button" key={item.id} aria-pressed={item.id===wallet} onClick={()=>setWallet(item.id)}><Wallet size={19}/>{item.name}</button>)}</div>
    {!context.can_receive?<p role="alert">حسابك لا يملك صلاحية تأكيد استلام الدفع.</p>:!appliedWallets.length?<p role="alert">لا توجد طريقة دفع متاحة لحسابك.</p>:null}</section></>}
   </div></fieldset>
   <div className="om-create-toolbar">
    <div><small>الإجمالي</small><strong>{kind==='paid'?money(quote.finalPrice):'0'} د.ع</strong></div>
    {kind==='paid'&&!editing&&<p>الباقة {money(Number(plan?.amount_iqd??0))} · الصور {money(photoCount*photoUnit)}</p>}
    <div className="om-create-toolbar-actions">{draftControl}
    <Button kind="quiet" busy={previewBusy} disabled={busy||media.busy||!selected} onClick={()=>void startPreview()}><Eye size={17}/>{previewBusy?'جارٍ تجهيز المعاينة…':'معاينة الهدية'}</Button>
    <Button type="submit" busy={action==='saving'||action==='issuing'} disabled={busy||pending||media.busy||couponBusy||previewBusy||context.salesKind!==kind}><Gift size={17}/>{action==='saving'?'جارٍ حفظ المسودة…':action==='issuing'?(editing?'جارٍ حفظ التعديل…':'جارٍ إصدار الهدية…'):editing?'حفظ التعديل':'إصدار الهدية'}</Button></div>
    {media.busy&&<p role="status">جارٍ حفظ الوسائط…</p>}
    {!editing&&pending&&<Button kind="quiet" busy={action==='recovering'} disabled={busy||media.busy} onClick={()=>void recover()}>{action==='recovering'?'جارٍ التحقق من الإصدار…':'استعادة نتيجة الإصدار'}</Button>}
    {!editing&&!pending&&!edited&&!draft.active&&legacyAttempts.map(attempt=><Button key={attempt.attemptKind} kind="quiet" busy={action==='recovering'} disabled={busy} onClick={()=>void recover(attempt)}>{action==='recovering'?'جارٍ التحقق من الإصدار…':'تحقق من محاولة سابقة · '+kindName[attempt.attemptKind]}</Button>)}
    {onClose&&<button type="button" disabled={busy} onClick={onClose}>إغلاق</button>}
    {(error||notice||showMissing&&validation.length>0)&&<div className="om-sale-feedback">
     {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
     {showMissing&&validation.length>0&&<div role="alert"><strong>أكمل البيانات التالية</strong><ul>{validation.map(message=><li key={message}>{message}</li>)}</ul></div>}
    </div>}
   </div></form>}
  {photosOpen&&<SalesPhotoDialog media={media} limit={photoLimit} unit={kind==='paid'?photoUnit:0} onClose={()=>setPhotosOpen(false)}/>}
  {qrEditor&&<Modal title="مصمم باركود أمنية" center wide onClose={()=>setQrEditor(false)}><QrEditor gift={success?.id} revision={revision} design={qrDesign} onSaved={setQrDesign} onClose={()=>setQrEditor(false)}/></Modal>}
  {preview&&selected&&<GiftDraftPreview newOrder={!editing} slug={selected.slug} draft={{...form,song_url:keepOldSong||music?'':form.song_url,song_start_seconds:music?.start??form.song_start_seconds}} images={previewImages} audio={storedAudio} onClose={()=>setPreview(false)}/>}
 </>;
}
