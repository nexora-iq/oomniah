import {recipientSiteOrigin} from '../routing/production';
import SalesPhotoDialog from '../sales/SalesPhotoDialog';
import '../sales/one-page.css';
import DetailSheet,{DetailSkeleton} from '../admin-experience/DetailSheet';
import DateField from '../admin-experience/DateField';
import BrandLogo from '../brand/BrandLogo';
import BrandEntrance from '../brand/BrandEntrance';
import MusicPicker from '../music/MusicPicker';
import {musicInput,previewMusic,type MusicSelection} from '../music/api';
import {WorkspaceHeader,WorkspaceHomeCards} from './WorkspaceNavigation';
import {isCurrentGiftTheme,themeDisplayName} from '../theme-management/displayNames';
import ShareReminder from './ShareReminder';
import {fillEnabled} from '../customer-fill/protocol';
import type {Section} from '../records/api';
import {addDays,baghdadDay} from '../superadmin-v2/dates';
import{CampaignCard}from'../communications/CampaignCard';
import {AdminAppearance} from '../admin-experience/appearance';
import AdminSelect from '../admin-experience/AdminSelect';
import '../admin-experience/polish10.css';
import {intentStore} from '../issuance/intentStore';
import {recordPath} from '../records/api';
import {withdrawalState,withdrawalProcessingNote} from './withdrawal';
import {lazy,Suspense,useCallback,useContext,useEffect,useLayoutEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {Plus,Bell,LogOut,ArrowRight,ArrowLeft,Search,Eye,Gift,Link2,Wallet,ChartNoAxesCombined,UserRound,Copy,ReceiptText,QrCode,RefreshCw,SquarePen,Ban,Music2,Images,Upload,CheckCircle2,X,TriangleAlert,LoaderCircle,CheckCheck,MessageCircle} from 'lucide-react';
import MoneyInput from '../shared/MoneyInput';
import FileUpload from '../shared/FileUpload';
import {defaultQrDesign,type QrDesign} from '../qr/design';
import {supabase} from '../supabase';
import {useAuthorityCredential,AuthoritySessionContext} from '../authority/client';
import {AgentAccount} from '../agent-onboarding/AgentPages';
import AdminMfa from '../agent-onboarding/AdminMfa';
import {createIssuanceRepository} from '../pages/pos/issuanceRepository';
import {availablePlans,EMPTY_FORM,type Context,type Theme,type IssuedReceipt} from '../pages/pos/workspaceModel';
import {giftPath,isShortGiftToken} from '../issuance/giftToken';
import {issuanceQuote} from '../issuance/quote';
import {giftThemeCapabilities} from '../theme-management/definitions';
import {useDirectPhotos} from '../operations/useDirectPhotos';
import {channelLabel,channelsPayload,defaultChannels} from '../operations/channels';
import {customerProfileUrl,normalizeCustomerHandle,salesSources} from '../operations/customerProfile';
import OrderChannels from '../operations/OrderChannels';
import {createManualAccountingApi,createProofApi} from '../agent-accounting/manualApi';
import {useFinancialAttempt,type AttemptAction} from '../agent-accounting/financialAttempt';
import {auditKinds} from '../superadmin-v2/audit';
import SocialLinks from '../website-cms/SocialLinks';
import {agentOverviewPath,agentNotificationsPath,agentFinancePath,agentPosPath,signInPath} from '../routing/paths';
import {A_WARNING,B_WARNING,CAP_WARNING,FINAL_ISSUE_WARNING,call,type GiftRecord,type Workspace,type HomeSummary,type Notice,type Notices} from './api';
import {AgentWorkspaceVisualContext,Modal,WorkspaceThemeCard,Status,DataList,Stat,money,date} from './components';
import './fonts.css';
import './workspace.css';
import './operational.css';
import './experience.css';
import './final-review.css';
import './restored.css';
import './contrast.css';
import PasswordChange from './PasswordChange';
import {durationLabel} from './format';
import {ChoiceDialog,FloatingField,GenderChoice,GiftMessage,PackageChoice} from '../issuance/GiftFormControls';
import DraftWorkspace,{DraftButton} from '../issuance/DraftWorkspace';
import {forgetWorkingDraft,loadDraftPhotos,recentWorkingDraft,useWorkingDraft,workingDraft,type Draft} from '../issuance/workingDrafts';
import type {OperationTarget} from './OperationDetails';
import {agentGiftQuery} from './giftSearch';
import type {Experience} from './Performance';
import {SaleCelebration,Confetti,WorkspaceSkeleton} from './Motion';
import {readWelcome,consumeWelcome} from './welcome';
import {agentCopy,number} from './format';
const RecordsWorkspace=lazy(()=>import('../records/RecordsWorkspace'));
const OperationDetails=lazy(()=>import('./OperationDetails'));
const Performance=lazy(()=>import('./Performance'));
const QrEditor=lazy(()=>import('../qr/QrEditor'));
const GiftQr=lazy(()=>import('../qr/QrEditor').then(module=>({default:module.GiftQr})));
const StoredGiftQr=lazy(()=>import('../qr/QrEditor').then(module=>({default:module.StoredGiftQr})));
const FillFinancePanel=lazy(()=>import('../customer-fill/FillFinancePanel'));

const GiftDraftPreview=lazy(()=>import('../theme-runtime/GiftDraftPreview'));
const LinkMaintenance=lazy(()=>import('../issuance/LinkMaintenance'));
const FillManagerEntry=lazy(()=>import('../customer-fill/FillManagerEntry'));
type Page='drafts'|'method'|'home'|'themes'|'details'|'success'|'business'|'links'|'finance'|'sales'|'settlements'|'withdrawals'|'performance'|'account'|'notifications'|'fill'|'records';
const titles:Record<Page,string>={drafts:'المسودات',method:'إنشاء طلب جديد',home:'الرئيسية',themes:'إنشاء هدية',details:'إنشاء هدية',success:'هديتك جاهزة',business:'إدارة أعمالي',links:'روابطي',finance:'المالية',sales:'سجل المبيعات',settlements:'سجل التسديدات',withdrawals:'سجل السحوبات',performance:'أدائي',account:'حسابي',notifications:'الإشعارات',fill:'روابط التعبئة',records:'السجلات'};
type Dialog='music'|'confirm'|'gift'|'edit'|'renew'|'invoice'|'qr'|'withdraw'|'disable'|'agreement'|'password'|'contact'|'logout'|'settle'|'gift-preview'|'qr-style'|'retire';
function routePage(path:string,search=''):Page{const q=new URLSearchParams(search);if(path.startsWith('/workspace/agent/records/'))return 'records';const view=q.get('view');if(view&&['drafts','method','themes','business','links','performance','account','sales','settlements','withdrawals','fill'].includes(view))return view as Page;return path===agentNotificationsPath?'notifications':path===agentFinancePath?'finance':path.endsWith('/pos')?(q.has('reservation')?'fill':'method'):'home';}

type LocationProps={branchSlug?:string;recordSection?:Section};
export default function AgentWorkspace(props:LocationProps){
 const authority=useContext(AuthoritySessionContext);
 if(authority?.status!=='active')return <div className="aw-preview aw-operational aw-account-review"><AgentAccount notifications={location.pathname===agentNotificationsPath}/></div>;
 if(authority.authentication.requires_mfa&&authority.aal!=='aal2')return <div className="aw-preview"><main className="aw-main"><h1>أكمل التحقق الثنائي</h1><AdminMfa onVerified={()=>window.dispatchEvent(new Event('oomniah-authority-recheck'))}/></main></div>;
 return <OperationalWorkspace key={authority.user_id} {...props}/>;
}

const AgentCertificate=lazy(()=>import('../admin-experience/people/AgentCertificate'));

function OperationalWorkspace({branchSlug,recordSection}:LocationProps){
 const appearance='light';
 const navigate=useNavigate(),location=useLocation();
 const authority=useContext(AuthoritySessionContext)!;
 const repo=useMemo(()=>createIssuanceRepository(supabase),[]);
 const api=useMemo(()=>createManualAccountingApi(async(n,a)=>await supabase.rpc(n,a),undefined,true),[]);
 const [page,setPage]=useState<Page>(()=>routePage(location.pathname,location.search));
 const [data,setData]=useState<Workspace|null>(),[context,setContext]=useState<Context|null>(null),[bootError,setBootError]=useState(''),[bootRetry,setBootRetry]=useState(0);
 const [scheduledNotice,setScheduledNotice]=useState<Notice|null>(null);
 const [error,setError]=useState(''),[toast,setToast]=useState(''),[busy,setBusy]=useState(false),[dialog,setDialog]=useState<Dialog|null>(null);
 const [theme,setTheme]=useState<Theme|null>(null),[form,setForm]=useState(EMPTY_FORM),[qr,setQr]=useState(false);
 const [music,setMusic]=useState<MusicSelection>(),[musicAwaiting,setMusicAwaiting]=useState(false),[previewAudio,setPreviewAudio]=useState<Blob>();
 const [photosEnabled,setPhotosEnabled]=useState(false),[contact,setContact]=useState('');
 const [channels,setChannels]=useState({...defaultChannels,source:''}),[couponCode,setCouponCode]=useState(''),[coupon,setCoupon]=useState<{code:string;discount_type:string;discount_value:number}|null>(null);
 const [themeSearch,setThemeSearch]=useState(''),[category,setCategory]=useState('الكل');
 const [search,setSearch]=useState(''),[filter,setFilter]=useState(''),[offset,setOffset]=useState(0),[from,setFrom]=useState(''),[to,setTo]=useState('');
 const [selected,setSelected]=useState<GiftRecord|null>(null),[issued,setIssued]=useState<IssuedReceipt|null>(null);
 const [savedQrGift,setSavedQrGift]=useState<string>();
 const [catalogLoading,setCatalogLoading]=useState(false),[catalogError,setCatalogError]=useState(''),[catalogRetry,setCatalogRetry]=useState(0);
 const [certificateExpanded,setCertificateExpanded]=useState(false);
 const [certificate,setCertificate]=useState<{accountId:string;code:string|null}|null>(null);
 const requestedBranch=branchSlug??data?.branch_slug;
 const [qrDesign,setQrDesign]=useState<QrDesign>({...defaultQrDesign}),[qrGift,setQrGift]=useState<string>(),[issueFollowup,setIssueFollowup]=useState(false),[qrRefresh,setQrRefresh]=useState(0);
 const [preview,setPreview]=useState(false),[notices,setNotices]=useState<Notices>({items:[],unread:0,more:false}),[important,setImportant]=useState<Notice|null>(null);
 const [operation,setOperation]=useState<OperationTarget|null>(null);
 const [experience,setExperience]=useState<Experience|null>(null),[experienceError,setExperienceError]=useState('');
 const [welcomeDone,setWelcomeDone]=useState(()=>!readWelcome(authority.user_id));
 const finishWelcome=useCallback(()=>{consumeWelcome(authority.user_id);setWelcomeDone(true);},[authority.user_id]);
 const entryLogo=useRef<HTMLButtonElement>(null);
 const [homeSummary,setHomeSummary]=useState<{key:string;value:HomeSummary}>();
 const [homeError,setHomeError]=useState('');
 const [homeRetry,setHomeRetry]=useState(0);
 const accountId=data?.account_id;
 const summaryFrom=from||'0001-01-01';
 const summaryTo=addDays(to||baghdadDay(),1);
 const summaryKey=[authority.user_id,accountId,authority.revision,summaryFrom,summaryTo].join(':');
 useEffect(()=>{
  if(!accountId||page!=='finance'||summaryFrom>=summaryTo)return;
  let live=true;
  const load=()=>{if(document.hidden)return;void call<HomeSummary>('oomniah_agent_home_v1',{
    p_revision:authority.revision,p_account:accountId,p_from:summaryFrom,p_to:summaryTo,
  }).then(value=>{if(live){setHomeSummary({key:summaryKey,value});setHomeError('');}})
    .catch(e=>{if(live)setHomeError(e.message);});};
  load();
  const timer=window.setInterval(load,30000);
  window.addEventListener('oomniah:records-changed',load);
  return()=>{live=false;clearInterval(timer);window.removeEventListener('oomniah:records-changed',load);};
 },[accountId,authority.revision,summaryFrom,summaryTo,summaryKey,homeRetry,page]);
 const [celebration,setCelebration]=useState<Experience['celebration']>(null);
 const finishCelebration=useCallback(()=>setCelebration(null),[]);
 const experienceLock=useRef(false);

 const [proof,setProof]=useState<File|null>(null),[settlementAmount,setSettlementAmount]=useState(''),[paymentDestination,setPaymentDestination]=useState(''),[destinations,setDestinations]=useState<{id:string;name:string}[]>([]);
 useEffect(()=>{if(dialog!=='settle')return;let live=true;void supabase.rpc('oomniah_agent_payment_destinations_v1',{p_revision:authority.revision}).then(r=>{if(!live)return;if(r.error)setError('تعذر تحميل المحافظ. حدّث الصلاحيات وأعد المحاولة.');else setDestinations(r.data);});return()=>{live=false;};},[dialog,authority.revision]);
 const workspaceRead=useRef(0),noticesRead=useRef<Promise<void>|null>(null),noticesReadAt=useRef(0);
 const bootRead=useRef<Promise<Workspace|null>|null>(null),lastWorkspaceRead=useRef(0);
 const lock=useRef(false),request=useRef(''),lastPayload=useRef<Record<string,unknown>|null>(null);
 const financialAttempt=useFinancialAttempt(data?authority.user_id+':accounting:'+data.account_id:undefined);
 const direct=useDirectPhotos(context);
 const [photosDialog,setPhotosDialog]=useState(false);
 const accessToken=useAuthorityCredential();
 const draftAccess={revision:authority.revision??'',account:accountId,accessToken};
 const draftScope=authority.user_id+':agent:'+accountId;
 const draftState={form,qr,qrDesign,music,musicAwaiting,photosEnabled,contact,channels,couponCode,couponApplied:!!coupon};
 const [draftLoading,setDraftLoading]=useState(false);
 const draftLoad=useRef(false);
 const edited=Boolean(form.theme_id||form.sender_name||form.recipient_name||form.message||music||qr||contact||channels.source||couponCode||direct.photos.length);
 const draft=useWorkingDraft(draftAccess,draftState,direct.payload(),!accountId||!context||busy||draftLoading||direct.busy||!!issued||!!lastPayload.current,
  {scope:draftScope,edited,name:'مسودة وكيل تلقائية'});
 const [resumeRequested,setResumeRequested]=useState(false);
 const resumeAttempt=useRef<string|undefined>(undefined);
 const resumeId=accountId?recentWorkingDraft(draftScope):undefined;
 const draftButton=<DraftButton draft={draft} disabled={!context||draftLoading||busy||direct.busy||!!lastPayload.current}/>;
 async function openDraft(id:string,automatic=false){
  if(!accountId||!context||draftLoad.current)return;
  draftLoad.current=true;setDraftLoading(true);setError('');
  try{
   if(hasIssueIntent)throw Error('تحقق من نتيجة الطلب السابق قبل فتح المسودة.');
   const record=await workingDraft<Draft<typeof draftState>>(draftAccess,'load',{id});
   const saved=record.content;
   const available=context.themes.find(t=>t.id===saved.form.theme_id&&!t.agent_blocked)??null;
   const restoredCoupon=saved.couponCode&&saved.couponApplied&&available?await repo.coupon(saved.couponCode,saved.form.theme_id).catch(()=>null):null;
   const loaded=await loadDraftPhotos(draftAccess,id);
   setIssued(null);request.current='';lastPayload.current=null;
   setForm(saved.form);setTheme(available);setQr(saved.qr);setQrDesign(saved.qrDesign);setMusic(saved.music);setMusicAwaiting(saved.musicAwaiting);
   setPhotosEnabled(saved.photosEnabled);setContact(saved.contact);
   setChannels(saved.channels??{...defaultChannels,source:''});setCouponCode(saved.couponCode??'');setCoupon(restoredCoupon);
   if(saved.couponApplied&&!restoredCoupon)setToast('أُعيد كود الخصم المحفوظ. تحقق من صلاحيته قبل إصدار الهدية.');
   direct.restore(loaded.batch,loaded.photos);
   draft.bind(record,saved,{photo_batch:loaded.batch,photo_ids:loaded.photos.map(photo=>photo.id)});
   nav(available?'details':'themes');
   if(!available&&saved.form.theme_id)setToast('الثيم المحفوظ لم يعد متاحاً. اختر ثيماً آخر لاستكمال المسودة.');
  }catch(failure){
   if(automatic&&(failure as {code?:string}).code==='DRAFT_NOT_FOUND')forgetWorkingDraft(draftScope,id);
   else setError((failure as Error).message);
  }finally{draftLoad.current=false;setDraftLoading(false);setResumeRequested(false);}
 }
 const refresh=useCallback(async(account?:string,filters?:{page?:number;search?:string;state?:string;from?:string;to?:string})=>{
  const id=account??data?.account_id;if(!id)return;
  const read=++workspaceRead.current;lastWorkspaceRead.current=Date.now();
  const d=await call<Workspace>('oomniah_agent_workspace_v1',{p_account:id,p_page:filters?.page??offset,p_search:agentGiftQuery(filters?.search??search,import.meta.env.DEV?window.location.origin:undefined),p_state:filters?.state??filter,
   p_from:(filters?.from??from)?(filters?.from??from)+'T00:00:00+03:00':'-infinity',
   p_to:(filters?.to??to)?new Date(+new Date((filters?.to??to)+'T00:00:00+03:00')+86400000).toISOString():'infinity'});
  if(read===workspaceRead.current)setData(d);return d;
 },[data?.account_id,offset,search,filter,from,to]);
 const readNotices=useCallback(()=>{
  if(noticesRead.current)return noticesRead.current;
  noticesReadAt.current=Date.now();
  const pending=(async()=>{const n=await call<Notices>('oomniah_agent_notifications_v1');setNotices(current=>{
   const tail=n.items.at(-1);
   const ids=new Set(n.items.map(item=>item.id));
   const older=n.more&&tail?current.items.filter(item=>!ids.has(item.id)&&(item.occurred_at<tail.occurred_at||
    item.occurred_at===tail.occurred_at&&item.id<tail.id)):[];
   return {...n,items:[...n.items,...older],more:older.length?current.more:n.more};
  });
  const next=n.urgent??n.items.find(x=>x.priority==='urgent'&&!x.acknowledged);
  setScheduledNotice(next?{...next,title:next.title?agentCopy(next.title):undefined,body:next.body?agentCopy(next.body):undefined}:null);
  })().finally(()=>{noticesRead.current=null;});
  noticesRead.current=pending;return pending;
 },[]);
 useEffect(()=>{
  let live=true;
  setBootError('');
  bootRead.current??=(async()=>{
   const {accounts}=await api.myAccounts!();
   const account=accounts[0];
   if(!account)return null;
   lastWorkspaceRead.current=Date.now();
   return call<Workspace>('oomniah_agent_workspace_v1',{p_account:account.account_id});
  })().finally(()=>{bootRead.current=null;});
  const pending=bootRead.current;
  void pending.then(value=>{if(live)setData(value);}).catch(e=>{if(live)setBootError(e.message);});
  return()=>{live=false;};
 },[api,bootRetry]);
 useEffect(()=>{void readNotices().catch(()=>{});},[readNotices]);
 const canIssue=authority.pos_capabilities.issue_gift;
 const intentKey=data?.account_id?'oomniah:issuance:intent:'+authority.user_id+':'+data.account_id:null;
 const issueIntent=intentKey?intentStore(sessionStorage,intentKey).read():null;
 const [failedIntent,setFailedIntent]=useState<string>();
 const hasIssueIntent=!!issueIntent&&!issueIntent.delivered&&issueIntent.id!==failedIntent;
 const needsCatalog=['drafts','method','themes','details','fill'].includes(page)||hasIssueIntent||resumeRequested;
 useEffect(()=>{
  if(!resumeId||!context||!accountId||!canIssue||hasIssueIntent||draft.active||(!resumeRequested&&page!=='method'&&page!=='themes'))return;
  if(!resumeRequested&&resumeAttempt.current===resumeId)return;
  resumeAttempt.current=resumeId;
  void openDraft(resumeId,true);
  // Reopen only when the current account and its catalog have been verified.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[context,accountId,canIssue,hasIssueIntent,resumeId,resumeRequested,page,draft.active]);
 const [keepFill,setKeepFill]=useState(page==='fill');
 const onOrderPage=['method','themes','details','fill'].includes(page);
 useEffect(()=>{if(page==='fill')setKeepFill(true);else if(!onOrderPage)setKeepFill(false);},[page,onOrderPage]);
 useEffect(()=>{
  if(!canIssue||!requestedBranch||!needsCatalog||context?.branchSlug===requestedBranch)return;
  let live=true;
  setCatalogLoading(true);setCatalogError('');
  void repo.context(requestedBranch).then(value=>{
   if(!live)return;
   if(value.accountId!==data?.account_id)throw Error('هذا الفرع غير متاح لحسابك.');
   setContext(value);
   setIssueFollowup(value.issueRecovery==='pending');
   if(value.issueRecovery==='failed')setFailedIntent(issueIntent?.id);
   if(value.recoveredIssue){setIssued(value.recoveredIssue);setQr(value.recoveredIssue.barcode);setPage('success');}
  }).catch(e=>{if(live)setCatalogError(e.message);}).finally(()=>{if(live)setCatalogLoading(false);});
  return()=>{live=false;};
 },[canIssue,requestedBranch,needsCatalog,context?.branchSlug,data?.account_id,repo,catalogRetry]);
 useEffect(()=>{
  if(page!=='account'||!data?.account_id)return;
  let live=true;
  void call<{certificate:string|null}>('oomniah_agent_store_v1',{p_revision:authority.revision,p_account:data.account_id})
   .then(result=>{if(live)setCertificate({accountId:data.account_id,code:result.certificate});}).catch(()=>{if(live)setCertificate(null);});
  return()=>{live=false;};
 },[page,data?.account_id,authority.revision]);
 useLayoutEffect(()=>{setPage(routePage(location.pathname,location.search));},[location.pathname,location.search]);
 useEffect(()=>{
  const q=new URLSearchParams(location.search);if(!data)return;let alive=true;
  const order=q.get('financeOrder');if(order){navigate(recordPath('agent','order',order),{replace:true});return;}
  const kind=q.has('settlement')?'settlement':q.has('withdrawal')?'withdrawal':null,id=kind&&q.get(kind);
  if(kind&&id){setPage(kind==='settlement'?'settlements':'withdrawals');void api.recordTarget!({kind,id}).then(t=>{if(alive&&t?.account_id===data.account_id){setOperation({kind:t.kind,id:t.id});}}).catch(e=>{if(alive)setError(e.message);});}
  return()=>{alive=false;};
 },[location.search,data?.account_id,api,navigate]);
 useEffect(()=>{if(!data||!['settlements','withdrawals'].includes(page))return;void refresh().catch(e=>setError(e.message));},[offset,page]);
 useEffect(()=>{
  if(!data?.account_id)return;
  const update=()=>{if(!document.hidden){const now=Date.now();if(now-noticesReadAt.current>=1500)void readNotices().catch(()=>{});if(now-lastWorkspaceRead.current>=7000)void refresh().catch(()=>{});}};
  const updateNotices=()=>{if(!document.hidden)void readNotices().catch(()=>{});};
  const timer=window.setInterval(update,30000);
  window.addEventListener('focus',update);
  window.addEventListener('oomniah-notification-read',updateNotices);
  return()=>{clearInterval(timer);window.removeEventListener('focus',update);window.removeEventListener('oomniah-notification-read',updateNotices);};
 },[data?.account_id,readNotices,refresh]);
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),5000);return()=>clearTimeout(timer);},[toast]);
 const readExperience=useCallback(async(claim=false)=>{
  if(!data?.account_id||experienceLock.current)return;experienceLock.current=true;
  try{const value=await call<Experience>('oomniah_agent_experience_v1',{p_account:data.account_id,p_claim:claim,p_order:page==='success'?issued?.order_id??null:null});setExperience(value);setExperienceError('');if(value.celebration)setCelebration(value.celebration);}
  catch{setExperienceError('تعذر تحديث أدائك وإنجازاتك. حاول مرة ثانية.');}finally{experienceLock.current=false;}
 },[data?.account_id,page,issued?.order_id]);
 useEffect(()=>{if(!data||document.hidden||!['performance','success'].includes(page))return;void readExperience(welcomeDone&&!important&&!dialog&&!celebration);},[data?.account_id,page,issued?.order_id]);
 useEffect(()=>{const poll=setInterval(()=>{if(!document.hidden&&(page==='performance'||page==='success'||page==='home'&&welcomeDone&&!important&&!dialog&&!celebration))void readExperience(welcomeDone&&!important&&!dialog&&!celebration);},30000);return()=>clearInterval(poll);},[readExperience,welcomeDone,important,dialog,celebration,page]);
 const savesQr=!!issued&&qr&&isShortGiftToken(issued.short_id);
 const awaitsQr=savesQr&&savedQrGift!==issued?.id;
 const markQrSaved=useCallback(()=>setSavedQrGift(issued?.id),[issued?.id]);
 useEffect(()=>{if(context&&issued&&page==='success'&&!awaitsQr)repo.markDelivered(context);},[context,issued,page,repo,awaitsQr]);
 const markedGeneral=useRef('');useEffect(()=>{if(!important||important.priority==='urgent'||markedGeneral.current===important.id)return;markedGeneral.current=important.id;void call('oomniah_agent_notifications_v1',{p_event:important.id}).then(()=>readNotices()).catch(()=>{markedGeneral.current='';setError('تعذر تحديث حالة القراءة. حاول مجدداً.');});},[important?.id,readNotices]);
 useEffect(()=>{
  if(scheduledNotice&&welcomeDone&&!busy&&!dialog&&!preview&&!operation&&['home','notifications'].includes(page)){
   if(!scheduledNotice.acknowledged)setImportant(current=>current??scheduledNotice);
  }
 },[scheduledNotice,welcomeDone,busy,dialog,preview,operation,page]);
 const mode=data?.mode==='platform_collects'?'B':'A',warning=mode==='A'?A_WARNING:B_WARNING;
 const plans=useMemo(()=>availablePlans(context).filter(p=>!('capture' in p&&p.capture)),[context]);
 const matchingThemes=useMemo(()=>context?.themes.filter(item=>isCurrentGiftTheme(item.slug)&&
  themeDisplayName(item.slug,item.name).includes(themeSearch.trim())&&
  (category==='الكل'||(category==='ميلاد')===(item.slug==='them-6-happy-birthday'))
 )??[],[context,themeSearch,category]);
 const plan=plans.find(p=>p.code===form.duration_type),caps=giftThemeCapabilities(theme?.slug);
 const photoTotal=direct.photos.length*(context?.addons?.photo_iqd??0);
 const bill=issuanceQuote((plan?.amount_iqd??0)+(theme?.price??0)+photoTotal,qr?(context?.qrPrice??0):0,context?.percentage??0,coupon);
 const canManageFill=fillEnabled&&authority.pos_capabilities.issue_gift&&!!context&&context.branchSlug===requestedBranch&&!data?.goal.held;
 const eligibleForNew=canIssue&&!issueFollowup&&!data?.goal.held&&(mode==='A'||(data?.pending??0)<(data?.pending_limit??0));
 const canStart=eligibleForNew&&!hasIssueIntent;
 const canSell=eligibleForNew&&!!context&&context.branchSlug===requestedBranch;
 const canChoose=canSell&&!hasIssueIntent;
 const canFill=canManageFill&&canSell&&!hasIssueIntent;
 const images=useMemo(()=>direct.photos.map((p,i)=>({id:p.id,url:p.preview,order:i})),[direct.photos]);
 const url=(gift:Pick<GiftRecord,'theme_slug'|'short_id'>)=>{const path=giftPath(gift.theme_slug,gift.short_id);return path?recipientSiteOrigin(window.location.origin)+path:'';};
 const issueUrl=issued?url(issued):'';
 async function action(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();}catch(e){setError((e as Error).message);}finally{lock.current=false;setBusy(false);}}
 function nav(next:Page){
  if(next==='drafts'){setError('');setPage(next);navigate(agentOverviewPath+'?view=drafts');return;}
  if(next!==page)setOffset(0);setDialog(null);setError('');window.scrollTo({top:0});
  const pos=agentPosPath(context?.branchSlug??data?.branch_slug);
  const target=next==='records'?recordPath('agent','order'):next==='notifications'?agentNotificationsPath:next==='home'?agentOverviewPath:
   ['finance','sales','settlements','withdrawals'].includes(next)?agentFinancePath+(next==='finance'?'':'?view='+next):
   ['business','links','performance','account'].includes(next)?agentOverviewPath+'?view='+next:
   next==='fill'&&pos?pos+'?view=fill':next==='themes'&&pos?pos+'?view=themes':next==='method'&&pos?pos+'?view=method':null;
  if(target&&target!==location.pathname+location.search)navigate(target);else setPage(next);
 }
 async function copy(value:string){try{await navigator.clipboard.writeText(value);setToast('تم النسخ.');}catch{setError('تعذر النسخ. حدد النص وانسخه يدوياً.');}}
 function open(kind:Dialog,gift?:GiftRecord){if(kind==='gift'&&gift){navigate(recordPath('agent','gift',gift.id));return;}setError('');if(gift)setSelected(gift);if(kind==='qr')setQrGift((gift??selected)?.id);setDialog(kind);}
 const close=()=>{if(!lock.current&&!busy){setDialog(null);setError('');}};
 async function begin(){if(context)await repo.beginNew(context);else if(hasIssueIntent)throw Error('تحقق من نتيجة الطلب السابق قبل البدء.');if(resumeId)forgetWorkingDraft(draftScope,resumeId);draft.detach();request.current='';lastPayload.current=null;setIssued(null);setForm({...EMPTY_FORM,duration_type:plans[0]?.code??''});setQr(false);setQrDesign({...defaultQrDesign});setIssueFollowup(false);setTheme(null);setMusic(undefined);setMusicAwaiting(false);setPreviewAudio(undefined);setCoupon(null);setCouponCode('');setContact('');setChannels({...defaultChannels,source:''});setPhotosEnabled(false);direct.clear();nav('method');}
 function choose(t:Theme){if(t.agent_blocked)return;if(t.id!==theme?.id){setCoupon(null);setCouponCode('');}setTheme(t);setForm(f=>({...f,theme_id:t.id,duration_type:plans.some(p=>p.code===f.duration_type)?f.duration_type:plans[0]?.code??''}));}
 async function recover(){if(!context)return;const r=await repo.recover(context);if(r.outcome==='issued'&&r.result){setIssued(r.result);setQr(r.barcode);setIssueFollowup(false);nav('success');}else if(r.outcome==='failed'){setIssueFollowup(false);setToast('لم يكتمل الطلب السابق. يمكنك بدء طلب جديد.');}else setIssueFollowup(r.outcome!=='none');}
 async function confirm(){
  if(musicAwaiting||!context)return;
  // Keep the same immutable payload/key until the server resolves the attempt.
  if(!lastPayload.current){
   await draft.save();
   const username=normalizeCustomerHandle(contact,channels.source);
   const orderChannels={...channels,source_other:channels.source==='other'?username:''};
   lastPayload.current={request_id:request.current||=crypto.randomUUID(),quote_revision:context.quoteRevision,theme_id:form.theme_id,duration_type:form.duration_type,
    sender_name:form.sender_name.trim(),recipient_name:form.recipient_name.trim(),recipient_gender:form.recipient_gender,message:form.message,song_url:'',...musicInput(music),
    with_barcode:qr,...(qr?{qr_design:qrDesign}:{}),discount_code:coupon?.code??null,...channelsPayload(orderChannels),acknowledged:true,...(direct.photos.length?direct.payload():{}),customer_name:username,customer_contact:username};
  }
  try{const receipt=await repo.create(context,lastPayload.current);setIssued(receipt);setIssueFollowup(false);setDialog(null);void draft.finish();nav('success');await refresh().catch(()=>setToast('هديتك جاهزة. تعذر تحديث القائمة الآن؛ يمكنك تحديثها لاحقاً.'));}catch(e){if((e as {needsFollowup?:boolean}).needsFollowup){setIssueFollowup(true);setDialog(null);}const code=(e as{code?:string}).code;if(code==='ORDER_SOURCE_AND_HANDLE_REQUIRED'){lastPayload.current=null;request.current='';setDialog(null);}if(code==='ISSUANCE_QUOTE_CHANGED'){lastPayload.current=null;request.current='';setDialog(null);const fresh=await repo.context(context.branchSlug??data!.branch_slug);setContext(fresh);setCoupon(null);const nextTheme=fresh.themes.find(item=>item.id===theme?.id&&!item.agent_blocked);if(nextTheme)setTheme(nextTheme);else nav('themes');}throw e;}
 }
 async function financial(operation:'withdraw_request'|'settlement_request',input:Record<string,unknown>){
  if(!data)return;await api.read(data.account_id);
  const previous=financialAttempt.read();
  if(previous&&await resolveFinancial('read'))return;
  const id=await financialAttempt.begin(operation,input);
  try{await api.command(data.account_id,operation,input,id);}catch(e){if((e as Error).message==='AC_WITHDRAWAL_IN_PROGRESS'){financialAttempt.clear();setDialog(null);await refresh();throw Error(withdrawalProcessingNote);}throw e;}financialAttempt.clear();setDialog(null);if(operation==='settlement_request'){setProof(null);setSettlementAmount('');}setToast(operation==='settlement_request'?'تم إرسال التسديد للمراجعة بنجاح.':'تم إرسال طلب سحب الأرباح للمراجعة.');await refresh().catch(()=>setError('تم إرسال الطلب للمراجعة، لكن تعذر تحديث القائمة الآن.'));
 }
 async function resolveFinancial(kind:AttemptAction){
  if(!data||!api.attempt)return false;const previous=financialAttempt.read();if(!previous)return false;
  await api.read(data.account_id);const result=await api.attempt(data.account_id,previous.operation,previous.id,kind);
  if(result.state==='unknown'){setToast('لم نتأكد من نتيجة الطلب بعد. حاول استعادة النتيجة قبل تقديم طلب مختلف.');return false;}
  financialAttempt.clear();setDialog(null);await refresh();setToast(result.state==='committed'?'العملية السابقة محفوظة. حُدثت الأرصدة دون تكرار.':'أُغلقت المحاولة السابقة دون حركة مالية.');return true;
 }
 async function ack(notice:Notice){if(notice.priority==='urgent')await call('oomniah_agent_notice_ack_v1',{p_event:notice.id});else await call('oomniah_agent_notifications_v1',{p_event:notice.id});setImportant(null);await readNotices();}
 function submitDetails(e:FormEvent){e.preventDefault();if(musicAwaiting)return;if(!theme||!plan){setError('اختر ثيماً وباقة متاحة قبل المراجعة.');return;}if(!canSell){setError(data?.goal.held?'إمكانية البيع موقوفة. راجع الإدارة.':mode==='B'?CAP_WARNING:'الإصدار غير متاح حالياً. حدّث حالة الحساب.');return;}if(caps?.recipient&&!form.recipient_name.trim()){setError('اسم المستلم مطلوب.');return;}
  if(!salesSources.some(option=>option.value===channels.source)||!contact.trim()||(['instagram','tiktok'].includes(channels.source)&&!customerProfileUrl(contact,channels.source))){
   setError('أدخل يوزر صحيحاً لحساب الزبون.');return;
  }
  open('confirm');
 }
 const button=(label:string,fn:()=>void,Icon=ArrowLeft,secondary=false)=><button type="button" className={'aw-button'+(secondary?' aw-secondary':'')} disabled={busy} onClick={fn}><Icon size={20}/>{label}</button>;
 const back:Page=['method','business'].includes(page)?'home':page==='drafts'||page==='themes'||page==='fill'?'method':page==='details'?'themes':(page==='success'?'home':['links','finance','performance','account','records','notifications'].includes(page)?'business':['sales','settlements','withdrawals'].includes(page)?'finance':'home');
 if(data===null&&(page==='home'||page==='account'))return <AgentAccount/>;
 if(data===null)return <div className="aw-preview aw-operational"><main className="aw-main"><section className="aw-card">
  <h1>حساب الوكيل بانتظار الربط المالي</h1><p>يمكنك متابعة حالة الحساب والمستمسكات من صفحتك.</p>
  {button('فتح حساب الوكيل',()=>nav('account'))}
 </section></main></div>;
 if(!data&&bootError&&page==='account')return <div className="aw-preview aw-operational"><AgentAccount documentsOnly/></div>;
 if(!data)return <div className="aw-preview aw-operational" data-workspace-boot={bootError?undefined:''}><main className="aw-main">{bootError?<section className="aw-card"><h1>مساحة الوكيل</h1><p role="alert">{agentCopy(bootError)}</p><button className="aw-button" onClick={()=>setBootRetry(n=>n+1)}>إعادة المحاولة</button></section>:<WorkspaceSkeleton/>}</main></div>;
 const summary=data.financial.summary,withdrawal=withdrawalState(summary);
 const issuedOrder=data.financial.orders.find(o=>o.id===issued?.order_id);
 const verifiedReceipt=!!issued&&(issuedOrder?.status==='confirmed'||experience?.receipt?.order_id===issued.order_id);
 const receiptProfit=verifiedReceipt&&experience?.receipt?.order_id===issued?.order_id?experience?.receipt?.profit_iqd??null:null;

 const section=recordSection??'orders';
 const periodSummary=homeSummary?.key===summaryKey?homeSummary.value:undefined;
 const openFill=(id:string)=>{const base=agentPosPath(context?.branchSlug??data.branch_slug);if(base)navigate(base+'?view=fill&reservation='+encodeURIComponent(id));};
 return <AdminAppearance.Provider value={appearance}><AgentWorkspaceVisualContext.Provider value={true}><div className="aw-preview aw-operational aw-agent-restored" data-agent-theme={appearance} dir="rtl">
  <WorkspaceHeader logoRef={entryLogo} onHome={()=>nav('home')}><button className="aw-icon aw-notification" aria-label={'الإشعارات، '+notices.unread+' غير مقروءة'} onClick={()=>nav('notifications')}><Bell/>{notices.unread>0&&<b>{notices.unread>=100?'99+':notices.unread}</b>}</button><button className="aw-exit" onClick={()=>open('logout')}><LogOut size={20}/><span>تسجيل الخروج</span></button></WorkspaceHeader>
  <main id="agent-main" data-page={page} className={'aw-main aw-page-'+page}>
   {page!=='home'&&<div className="aw-page-title"><button className="aw-back" disabled={busy} onClick={()=>nav(back)}><ArrowRight size={20}/>{titles[back]}</button><h1>{titles[page]}</h1></div>}
   {toast&&<div className="aw-toast" role="status"><CheckCircle2/>{agentCopy(toast)}<button className="aw-icon" aria-label="إغلاق التنبيه" onClick={()=>setToast('')}><X/></button></div>}
   {error&&!dialog&&<div className="aw-alert" role="alert"><TriangleAlert/>{agentCopy(error)}</div>}
   {issueFollowup&&<section className="aw-note" role="status"><p>تعذر عرض نتيجة طلبك السابق. يمكنك متابعة الطلب دون إنشائه مرة أخرى.</p>{button('متابعة الطلب',()=>void action(recover),RefreshCw,true)}</section>}
   {financialAttempt.pending&&<section className="aw-note"><p>توجد محاولة مالية سابقة؛ تحقق منها قبل تسجيل طلب آخر.</p>{button('استعادة نتيجة العملية',()=>void action(()=>resolveFinancial('read').then(()=>{})),RefreshCw,true)}{button('إنهاء المحاولة غير المسجلة',()=>open('retire'),Ban,true)}</section>}

   {page==='home'&&<><section className="aw-greeting"><h1>أهلاً، {data.name}</h1><p>نتمنى لك يوماً مليئاً بالنجاح.</p></section><WorkspaceHomeCards create={{description:'جهّز هدية لزبونك',run:()=>void action(begin),disabled:busy||!canStart}} fill={fillEnabled&&authority.pos_capabilities.issue_gift?{description:'خلّي الزبون يعبّي تفاصيل هديته بنفسه.',target:agentOverviewPath+'?view=fill'}:undefined} business={{description:'روابطي، مبيعاتي، أرباحي وحسابي',run:()=>nav('business')}}/>{data.goal.held?<p className="aw-alert">البيع موقوف لحين مراجعة الهدف الشهري. يمكنك متابعة روابطك وأرباحك.</p>:mode==='B'&&data.pending>=data.pending_limit?<p className="aw-note">{CAP_WARNING}</p>:!authority.pos_capabilities.issue_gift?<p className="aw-note">إنشاء الطلبات غير متاح لهذا الحساب حالياً.</p>:null}</>}
   {(needsCatalog||hasIssueIntent)&&catalogError&&<div className="aw-alert" role="alert">{catalogError} <button className="aw-text-button" onClick={()=>setCatalogRetry(i=>i+1)}>إعادة المحاولة</button></div>}
   {needsCatalog&&catalogLoading&&!context&&page!=='home'&&<WorkspaceSkeleton/>}
   {page==='method'&&<><section className="aw-method-intro"><span><Gift size={30}/></span><h2>كيف تريد تجهيز الهدية؟</h2><p>أدخل المحتوى بنفسك أو أرسل رابط تعبئة للزبون.</p></section><div className="aw-method-grid"><button className="aw-method-card" onClick={()=>nav('themes')} disabled={!canStart}><span><SquarePen/></span><h3>أنشئ الهدية بنفسي</h3><p>اختار الثيم وأدخل معلومات الهدية وسلّم الرابط الجاهز لزبونك.</p><ArrowLeft/></button><button className="aw-method-card" onClick={()=>nav('fill')} disabled={!canStart||!fillEnabled}><span><UserRound/></span><h3>الزبون يملأ المعلومات بنفسه</h3><p>حدد نوع الهدية والباقة وأرسل رابطاً لزبونك حتى يضيف معلومات هديته بنفسه.</p><ArrowLeft/></button></div></>}
   {resumeId&&canIssue&&!draft.active&&!hasIssueIntent&&['home','method','themes'].includes(page)&&<button type="button" className="aw-button aw-secondary" disabled={draftLoading||catalogLoading} onClick={()=>setResumeRequested(true)}>استكمال آخر مسودة</button>}
   {draftLoading&&page!=='drafts'&&<small role="status">جارٍ استعادة بيانات المسودة وصورها…</small>}
   {page==='method'&&canIssue&&<div className="om-draft-bar"><button type="button" className="aw-button aw-secondary" onClick={()=>nav('drafts')}>المسودات المحفوظة</button>{draftButton}</div>}
   {page==='drafts'&&accountId&&<>{draftLoading&&<p role="status">جارٍ استعادة بيانات المسودة وصورها…</p>}<DraftWorkspace access={draftAccess} onOpen={id=>void openDraft(id)}/></>}

   {(page==='themes'||page==='details')&&<><section className="aw-section-intro"><h2>اختر تصميم الهدية</h2><p>يمكنك معاينة الثيم قبل اختيار الباقة.</p></section>{mode==='B'&&<p className="aw-note">طلبات قيد المراجعة: {data.pending} / {data.pending_limit}</p>}{!canSell&&<p className="aw-alert">{data.goal.held?'راجع الإدارة لإعادة تفعيل البيع.':CAP_WARNING}</p>}
    <div className="aw-search"><Search/><input aria-label="البحث عن ثيم" placeholder="البحث عن ثيم…" value={themeSearch} onChange={e=>setThemeSearch(e.target.value)}/></div>
    <div className="aw-tabs">{['الكل','هدايا','ميلاد'].map(c=><button className={c===category?'active':''} aria-pressed={c===category} key={c} onClick={()=>setCategory(c)}>{c}</button>)}</div>
    <div className="om-five-themes">{matchingThemes.map(t=><WorkspaceThemeCard theme={t} key={t.id} subtitle={t.price?money(t.price)+' رسوم الثيم':undefined} selected={t.id===theme?.id} blocked={!canChoose||t.agent_blocked} select={()=>choose(t)}/>)}</div>
    {context&&!matchingThemes.length&&<p role="status">لا توجد ثيمات مطابقة.</p>}
    </>}
   {(page==='themes'||page==='details')&&context&&<form className="aw-order-form sales-order om-create-page" onSubmit={submitDetails}><fieldset className="aw-order-fields" disabled={busy||draftLoading||!!lastPayload.current}>
    <section className="aw-card sales-detail-card"><SectionTitle number="01" title="معلومات الهدية"/><div className="aw-fields">
     {caps?.sender!==false&&<FloatingField label="اسم المرسل" name="sender" maxLength={200} value={form.sender_name} onChange={sender_name=>setForm({...form,sender_name})}/>}
     {caps?.recipient!==false&&<FloatingField label="اسم المستلم" name="recipient" required maxLength={200} value={form.recipient_name} onChange={recipient_name=>setForm({...form,recipient_name})}/>}
    </div><GenderChoice value={form.recipient_gender} onChange={recipient_gender=>setForm({...form,recipient_gender})}/>
    {caps?.message!==false&&<GiftMessage value={form.message} onChange={message=>setForm({...form,message})}/>}
     {(caps?.song!==false||caps?.mp3!==false)&&<MusicPicker agent card value={music} onChange={setMusic} awaiting={musicAwaiting} onAwaiting={setMusicAwaiting}/>}
    </section><section className="aw-card"><SectionTitle number="02" title="مدة الهدية"/><p className="aw-muted">تبدأ مدة الباقة المؤقتة عند أول فتح فعلي للهدية.</p><PackageChoice plans={plans} value={form.duration_type} onChange={duration_type=>setForm({...form,duration_type})}/></section>
    <section className="aw-card"><SectionTitle number="03" title="الإضافات الاختيارية"/>{caps?.photos!==false&&<><div className="om-create-photos"><div><strong>صور الهدية</strong><small>{direct.photos.length} · {money(context.addons?.photo_iqd)} للصورة</small></div><button type="button" className="aw-button aw-secondary" onClick={()=>setPhotosDialog(true)}><Images/>إدارة الصور</button></div></>}

     <label className="aw-check"><input type="checkbox" name="qr" checked={qr} onChange={e=>setQr(e.target.checked)}/><QrCode/><span>إضافة الباركود</span><small>{money(context.qrPrice)}</small></label>{qr&&button('تخصيص الباركود',()=>open('qr-style'),QrCode,true)}
     <label>كود الخصم<div className="aw-input-button"><input value={couponCode} onChange={e=>{setCouponCode(e.target.value);setCoupon(null);}}/><button type="button" className="aw-button aw-secondary" disabled={!couponCode.trim()} onClick={()=>void action(async()=>{setCoupon(await repo.coupon(couponCode,form.theme_id));setToast('تم التحقق من الكوبون. يعتمد الخادم الخصم النهائي.');})}>تحقق</button></div></label></section>
    <section className="aw-card"><SectionTitle number="04" title="معلومات الزبون"/><div className="aw-fields">
     <ChoiceDialog label="مصدر الطلب" value={channels.source}
      options={salesSources}
      onChange={source=>setChannels({...channels,source,source_other:''})}/>
     <FloatingField label="يوزر الزبون" name="contact" required maxLength={channels.source==='other'?120:200} value={contact} onChange={setContact}/>
     <OrderChannels value={channels} onChange={setChannels} showSource={false}/>
    </div></section>
    </fieldset><aside className="aw-order-summary"><div className="aw-card"><h2>ملخص الطلب</h2><DataList rows={[["الثيم",theme?themeDisplayName(theme.slug,theme.name):undefined],["الباقة",plan?.label],["سعر الباقة",money(plan?.amount_iqd)],["رسوم الثيم",money(theme?.price??0)],["الصور الشخصية",money(photoTotal)],["الباركود",money(qr?context.qrPrice:0)],["الخصم",money(bill.discountAmount)]]}/><div className="aw-bill-total"><span>المبلغ الإجمالي</span><strong>{money(bill.finalPrice)}</strong></div><DataList rows={[["حصتك المتوقعة",money(bill.pageCut)],["حصة أمنية",money(bill.ownerCut)]]}/>{mode==='B'&&<p className="aw-note">قيد المراجعة: {data.pending} / {data.pending_limit}</p>}{!canSell&&<p className="aw-alert">{data.goal.held?'إمكانية البيع موقوفة.':CAP_WARNING}</p>}</div></aside><div className="om-create-toolbar"><div><small>الإجمالي</small><strong>{money(bill.finalPrice)}</strong></div><div className="om-create-toolbar-actions"><button type="button" className="aw-button aw-secondary" disabled={!theme||busy||direct.busy} onClick={()=>{setPreviewAudio(undefined);setPreview(true);if(music)void previewMusic(music.track).then(setPreviewAudio).catch(()=>{});}}><Eye/>معاينة الهدية</button><button className="aw-button" type="submit" disabled={busy||direct.busy||!canSell||musicAwaiting}>{busy?<LoaderCircle className="aw-spin"/>:<CheckCircle2/>}إنشاء الهدية</button>{draftButton}</div></div></form>}
   {page==='success'&&issued&&<section className="aw-success aw-card" data-payment={verifiedReceipt?'paid':'pending'}>
    <span className="aw-success-icon"><CheckCircle2/></span>
    <h2>{awaitsQr?'جارٍ تجهيز التسليم':issueUrl?'رابط الهدية جاهز':'حُفظ الطلب'}</h2>
    <p>{awaitsQr?'يُحفظ الباركود أولاً حتى يتوفر الأصل نفسه للتنزيل لاحقاً.':issueUrl?'يمكنك إرسال رابط الهدية إلى زبونك.':'افتح تفاصيل الطلب للتحقق من رابط الهدية.'}</p>
    <Status value={verifiedReceipt?'confirmed':'pending'}/>
    {mode==='B'&&!verifiedReceipt&&!awaitsQr&&<p className="aw-note">أرسل الرابط للزبون. تظهر أرباحك بعد تأكيد أمنية للدفع.</p>}
    {verifiedReceipt&&receiptProfit!=null&&<div className="aw-receipt-profit"><span>أرباحك من هذه العملية</span><strong>+{money(receiptProfit)}</strong></div>}
    <DataList rows={[["المبلغ",money(issued.price)],["الثيم",context?.themes.find(t=>t.slug===issued.theme_slug)?.name??'الهدية الصادرة'],["الباقة",plans.find(p=>p.code===issued.duration_type)?.label??durationLabel(issued.duration_type??'')],["مصدر الطلب",contact?channelLabel('source',channels.source):undefined],["يوزر الزبون",contact?normalizeCustomerHandle(contact,channels.source):undefined]]}/>
    {qr&&<Suspense fallback={<p role="status">جارٍ تجهيز الباركود…</p>}>{savesQr
     ?<StoredGiftQr key={issued.id} gift={issued.id} revision={authority.revision??''} persist onReady={markQrSaved}/>
     :<GiftQr key={issued.id+':'+qrRefresh} gift={issued.id} revision={authority.revision??''} onEdit={()=>{setQrGift(issued.id);setDialog('qr');}}/>
    }</Suspense>}
    {!awaitsQr&&<>
     {issueUrl&&<><label>رابط الهدية<input readOnly dir="ltr" value={issueUrl}/></label>
      <div className="aw-success-actions">{button('نسخ الرابط',()=>void copy(issueUrl),Copy)}
       <a className="aw-button aw-secondary" href={issueUrl} target="_blank" rel="noopener noreferrer">فتح الهدية</a>
       {customerProfileUrl(contact,channels.source)&&<a className="aw-button aw-secondary" href={customerProfileUrl(contact,channels.source)} target="_blank" rel="noopener noreferrer">فتح حساب الزبون</a>}
      </div></>}
     <Link className="aw-button aw-secondary" to={recordPath('agent','gift',issued.id)}>عرض تفاصيل الهدية</Link>
     {button('إنشاء هدية أخرى',()=>void action(begin),Plus,true)}
    </>}
   </section>}

   {page==='business'&&<div className="aw-business-grid">{([
    ['links','الروابط','إدارة هداياك وتجديدها',Link2,'rose'],
    ['finance','المالية',mode==='A'?'المبيعات والأرباح وتسديد حصة أمنية':'المبيعات والأرباح والسحوبات',Wallet,'teal'],
    ['records','السجلات','الطلبات والزبائن',ReceiptText,'blue'],
    ['performance','الأداء','إحصائياتك وهدفك الشهري',ChartNoAxesCombined,'violet'],
    ['account','الحساب','بيانات الوكالة وأمان الحساب',UserRound,'amber'],
    ['notifications','الإشعارات','تابع التحديثات والرسائل',Bell,'indigo'],
   ] as const).map(([key,title,description,Icon,tone],i)=><button type="button" className="aw-business-card" data-accent={tone} style={{animationDelay:Math.min(i,5)*28+'ms'}} key={key} onClick={()=>nav(key)}>
    <span><Icon/></span><div><h2>{title}</h2><p>{description}</p></div><ArrowLeft/>
   </button>)}</div>}
   {(page==='links'||page==='records'||page==='sales')&&<Suspense fallback={<WorkspaceSkeleton/>}><RecordsWorkspace area="agent" section={page==='links'?'gifts':page==='sales'?'orders':section} showAgentTabs={page==='records'&&section!=='gifts'} onManageFill={authority.pos_capabilities.issue_gift?openFill:undefined}/></Suspense>}
   {onOrderPage&&(page==='fill'||keepFill)&&context&&<div hidden={page!=='fill'}><Suspense fallback={<WorkspaceSkeleton/>}><FillManagerEntry account={data.account_id} expanded workspace catalog={context??undefined} onDirect={()=>nav('themes')} canManage={canManageFill} canCreate={canFill} reservation={new URLSearchParams(location.search).get('reservation')??undefined}/></Suspense></div>}
   {['finance','sales','settlements','withdrawals'].includes(page)&&<>{page==='finance'&&<section className="aw-card aw-period"><h2>الفترة الزمنية</h2><div className="aw-period-shortcuts"><button type="button" className="aw-button aw-secondary" aria-pressed={!from&&!to} onClick={()=>{setFrom('');setTo('');}}>كل المدة</button><button type="button" className="aw-button aw-secondary" aria-pressed={from===baghdadDay()&&to===baghdadDay()} onClick={()=>{const today=baghdadDay();setFrom(today);setTo(today);}}>اليوم</button></div><div className="aw-fields"><label>من<DateField lang="en" dir="ltr" type="date" max={to||baghdadDay()} value={from} onChange={e=>{setFrom(e.target.value);setOffset(0);}}/></label><label>إلى<DateField lang="en" dir="ltr" type="date" min={from} max={baghdadDay()} value={to} onChange={e=>{setTo(e.target.value);setOffset(0);}}/></label></div>{summaryFrom>=summaryTo&&<p role="alert">راجع تاريخ بداية الفترة ونهايتها.</p>}<small>الأرصدة الحالية مستقلة عن الفترة.</small></section>}
    {page==='finance'&&<>{!periodSummary&&!homeError&&summaryFrom<summaryTo&&<p className="aw-sr-only" role="status">جارٍ تحميل أرقام الفترة…</p>}<div className="aw-stat-grid" aria-busy={!periodSummary&&!homeError&&summaryFrom<summaryTo}><Stat title={mode==='A'?'إجمالي المبيعات المدفوعة':'إجمالي المبيعات المؤكدة'} value={money(periodSummary?.sales_iqd)} icon={<ReceiptText/>}/><Stat title="عدد المبيعات المدفوعة" value={periodSummary?number(periodSummary.confirmed_sales):'غير متاح'} icon={<Gift/>}/><Stat title="المحصّل في الفترة" value={money(periodSummary?.received_iqd)} icon={<ReceiptText/>}/><Stat tone="green" title="أرباحك" value={money(periodSummary?.profit_iqd)} icon={<ChartNoAxesCombined/>}/><Stat title={mode==='A'?'المطلوب تسديده لأمنية':'أرباحك المتاحة للسحب'} value={money(mode==='A'?summary.platform_due_iqd:summary.available_iqd)} icon={<Wallet/>} accent tone={mode==='A'?'red':'green'}/>{mode==='B'&&<Stat tone="orange" title="أرباح قيد السحب" value={money(withdrawal.pending)} icon={<Wallet/>}/>}</div><section className="aw-card"><DataList rows={mode==='A'?[["موعد التسديد التالي",date(summary.next_due_at)],["حصة أمنية عن الفترة",money(periodSummary?.platform_iqd)],["التسديدات المؤكدة",money(periodSummary?.settled_iqd)],["إثباتات قيد المراجعة",periodSummary?.proofs_in_review]]:[["أرباح بانتظار تأكيد الدفع",money(summary.pending_profit_iqd)],["طلبات بانتظار تأكيد الدفع",number(data.pending)],["إجمالي الأرباح المصروفة",money(periodSummary?.withdrawn_iqd)]]}/>{mode==='B'?<div className="aw-withdraw-request"><button className="aw-button" disabled={busy||!withdrawal.canRequest||!data.financial.actions.withdraw_request} onClick={()=>open('withdraw')}><Wallet/>طلب سحب الأرباح</button>{withdrawal.open&&<p className="aw-note" role="status">{withdrawalProcessingNote}</p>}</div>:data.financial.actions.settlement_request&&button('رفع إثبات تسديد',()=>open('settle'),Upload)}</section><div className="aw-finance-links">{button('سجل المبيعات',()=>nav('sales'),ReceiptText,true)}{mode==='A'?button('سجل التسديدات',()=>nav('settlements'),Wallet,true):button('سجل السحوبات',()=>nav('withdrawals'),Wallet,true)}</div></>}
    {((page==='settlements'&&mode==='B')||(page==='withdrawals'&&mode==='A'))&&<section className="aw-card"><p>هذا السجل غير متاح لعقدك.</p>{button('العودة إلى المالية',()=>nav('finance'),ArrowRight,true)}</section>}
    {page==='settlements'&&mode==='A'&&<>{data.financial.settlements.map(t=><article className="aw-card" key={t.id}><DataList rows={[["المبلغ المقدم للمراجعة",money(t.requested_iqd)],["المؤكد وصوله",money(t.applied_iqd)],["تاريخ تقديم التسديد",date(t.created_at)]]}/><Status value={t.status} context="settlement"/>{button('عرض التفاصيل',()=>setOperation({kind:'settlement',id:t.id}),Eye,true)}</article>)}{!data.financial.settlements.length&&<Empty/>}<Pager page={offset} more={data.financial.settlements.length===data.financial.page_size} set={setOffset}/></>}
    {page==='withdrawals'&&mode==='B'&&<>{data.financial.withdrawals.map(w=><article className="aw-card" key={w.id}><DataList rows={[["المبلغ المطلوب",money(w.amount_iqd)],["تاريخ تقديم الطلب",date(w.created_at)]]}/><Status value={w.status} context="withdrawal"/>{button('عرض التفاصيل',()=>setOperation({kind:'withdrawal',id:w.id}),Eye,true)}</article>)}{!data.financial.withdrawals.length&&<Empty/>}<Pager page={offset} more={data.financial.withdrawals.length===data.financial.page_size} set={setOffset}/></>}
   </>}
   {page==='performance'&&(experience?<Suspense fallback={<WorkspaceSkeleton/>}><Performance data={experience} onRefresh={()=>void readExperience(false)}/></Suspense>:<WorkspaceSkeleton/>)}
   {page==='performance'&&experienceError&&<p className="aw-alert" role="alert">{experienceError}</p>}
   {page==='finance'&&mode==='A'&&<ShareReminder onSettle={data.financial.actions.settlement_request?()=>open('settle'):undefined}/>}
   {page==='finance'&&homeError&&<p role="alert" className="aw-alert">{homeError} <button className="aw-text-button" onClick={()=>setHomeRetry(n=>n+1)}>إعادة المحاولة</button></p>}{page==='finance'&&<Suspense fallback={<WorkspaceSkeleton/>}><FillFinancePanel account={data.account_id} workspace onChanged={async()=>{await refresh();}}/></Suspense>}
   {page==='account'&&<><details className="aw-card"><summary>المستمسكات وحالة المراجعة</summary><AgentAccount documentsOnly/></details><section className="aw-card"><div className="aw-avatar"><UserRound/></div><h2>{data.name}</h2><DataList rows={[["جهة استلام مدفوعات الزبائن",mode==='A'?'الوكيل يستلم مدفوعات الزبائن':'أمنية تستلم مدفوعات الزبائن'],["نسبة أرباحك",(data.agent_bps/100)+'%'],["نسبة أمنية",(100-data.agent_bps/100)+'%'],[data.joined_label??'تاريخ طلب الانضمام',date(data.joined_at)],["الهاتف",data.phone],["الحالة",data.state==='active'?'فعال':'الحساب بحاجة إلى مراجعة']]}/></section><div className="aw-account-actions">{button('مكتبة الموسيقى',()=>open('music'),Music2,true)}{button('اتفاقية الوكالة',()=>open('agreement'),ReceiptText,true)}{button('تغيير كلمة المرور',()=>open('password'),UserRound,true)}{button('التواصل مع أمنية',()=>open('contact'),MessageCircle,true)}{button('أمان الحساب والجلسات',()=>navigate('/auth/security'),UserRound,true)}{button('الموقع الرسمي',()=>navigate('/'),Gift,true)}</div>{certificate&&certificate.accountId===data?.account_id&&certificate.code&&<details className="aw-certificate-detail" onToggle={e=>setCertificateExpanded(e.currentTarget.open)}><summary>شهادة الوكالة</summary>{certificateExpanded&&<Suspense fallback={<p role="status">جارٍ تحميل الشهادة…</p>}><AgentCertificate code={certificate.code} embedded/></Suspense>}</details>}<div className="aw-app-actions"></div></>}
   {page==='notifications'&&<><div className="aw-notices">{notices.items.map(n=><article key={n.id} className={'aw-notice '+(!n.read?'is-unread':'')} tabIndex={n.destination?.id?undefined:0} role={n.destination?.id?undefined:'button'} onClick={n.destination?.id?undefined:()=>setImportant(n)} onKeyDown={e=>{if(!n.destination?.id&&['Enter',' '].includes(e.key)){e.preventDefault();setImportant(n);}}}><span><Bell/></span><div className="aw-notice-content"><h2>{agentCopy(n.title??'تحديث من أمنية')}</h2>{agentCopy(n.body??'')&&<p>{agentCopy(n.body??'')}</p>}<div className="aw-notification-meta"><small>{date(n.occurred_at)}</small><small>{n.priority?'مهم':n.destination?.kind==='order'?'طلب':n.destination?.kind==='settlement'||n.destination?.kind==='withdrawal'?'مالية':'تحديث'} · {n.read?'مقروء':'جديد'}</small>{n.amount_iqd!=null&&<b>{money(n.amount_iqd)}</b>}{n.operation_state&&<Status value={n.operation_state} context={n.destination?.kind==='settlement'?'settlement':n.destination?.kind==='withdrawal'?'withdrawal':undefined}/>}</div>{n.destination?.id&&<div className="aw-row-actions">{button('عرض التفاصيل',()=>setOperation({kind:n.destination!.kind,id:n.destination!.id!,noticeId:n.id}),Eye,true)}</div>}</div>{!n.read&&<i/>}</article>)}</div>{!notices.items.length&&<Empty/>}{notices.more&&button('إشعارات أقدم',()=>void action(async()=>{const tail=notices.items.at(-1);const next=await call<Notices>('oomniah_agent_notifications_v1',{p_before:tail?.occurred_at,p_before_id:tail?.id});setNotices(n=>{const ids=new Set(n.items.map(item=>item.id));return {...next,items:[...n.items,...next.items.filter(item=>!ids.has(item.id))]};});}),RefreshCw,true)}</>}
  </main><footer className="aw-footer"><BrandLogo  alt="أمنية"/><span>كل هدية، حكاية.</span><Link to="/">الموقع الرسمي</Link></footer>
  {photosDialog&&<SalesPhotoDialog media={direct} limit={context?.addons?.photo_limit??0} unit={context?.addons?.photo_iqd??0} onClose={()=>setPhotosDialog(false)}/>}
  {dialog&&<Modal key={dialog} title={dialog==='music'?'مكتبة الموسيقى':dialog==='confirm'?'تأكيد الطلب':dialog==='gift'?'تفاصيل الهدية':dialog==='invoice'?'الفاتورة':dialog==='withdraw'?'طلب سحب الأرباح':dialog==='agreement'?'اتفاقية الوكالة':dialog==='settle'?'تسديد مستحقات أمنية':dialog==='retire'?'إغلاق المحاولة السابقة':dialog==='contact'?'التواصل مع أمنية':dialog==='password'?'تغيير كلمة المرور':dialog==='logout'?'تسجيل الخروج':dialog==='qr'||dialog==='qr-style'?'تخصيص الباركود':dialog==='disable'?'تعطيل الرابط':dialog==='edit'?'تعديل الهدية':'تجديد الهدية'} onClose={close} closeDisabled={busy}>
   {error&&<p className="aw-alert" role="alert">{agentCopy(error)}</p>}
   {dialog==='confirm'&&<><DataList rows={[["الثيم",theme?.name],["الباقة",plan?.label],["الزبون",normalizeCustomerHandle(contact,channels.source)],["المبلغ الإجمالي",money(bill.finalPrice)],["حصتك المتوقعة",money(bill.pageCut)],["حصة أمنية",money(bill.ownerCut)]]}/><div className="aw-modal-actions"><button className="aw-button" disabled={busy||!canSell} onClick={()=>void action(confirm)}>{busy?<LoaderCircle className="aw-spin"/>:<CheckCircle2/>}{mode==='A'?'تأكيد الدفع وإنشاء الرابط':'اعتماد الطلب وإنشاء الرابط'}</button><p className="aw-note">{warning} {mode==='A'?'المبلغ المطلوب استلامه من الزبون: ':'المبلغ الذي يدفعه الزبون لأمنية: '}{money(bill.finalPrice)}.</p><p className="aw-alert">{FINAL_ISSUE_WARNING}</p>{button('رجوع',close,ArrowRight,true)}</div></>}
   {dialog==='gift'&&selected&&<><DataList rows={[["الثيم",selected.theme_name],["الباقة",plans.find(p=>p.code===selected.duration_type)?.label??durationLabel(selected.duration_type)],["المشتري",selected.customer_name],["التواصل",selected.customer_contact],["المرسل",selected.sender_name],["المستلم",selected.recipient_name],["الرسالة",selected.message],["تاريخ إنشاء الهدية",date(selected.created_at)],["السعر",money(selected.price)]]}/><Status value={selected.state}/><Status value={selected.payment_review}/><label>رابط الهدية<input readOnly dir="ltr" value={url(selected)}/></label><div className="aw-modal-actions">{button('نسخ رابط الهدية',()=>void copy(url(selected)),Copy)}{button('عرض الفاتورة',()=>open('invoice'),ReceiptText,true)}{selected.is_barcode&&button('عرض الباركود',()=>open('qr'),QrCode,true)}{authority.permissions.some(p=>p.permission==='links.edit')&&<>{button('معاينة الهدية',()=>open('gift-preview'),Eye,true)}{button('تعديل الهدية',()=>open('edit'),SquarePen,true)}</>}{selected.duration_type!=='permanent'&&authority.permissions.some(p=>p.permission==='links.renew')&&selected.state!=='disabled'&&button('تجديد الهدية',()=>open('renew'),RefreshCw,true)}</div></>}
   {(dialog==='edit'||dialog==='renew'||dialog==='gift-preview')&&selected&&<div className="aw-existing-module"><Suspense fallback={<p>جارٍ تحميل المعلومات والسعر…</p>}><LinkMaintenance gift={selected.id} kind={dialog==='renew'?'renew':'edit'} previewOnly={dialog==='gift-preview'} onClose={close} onChanged={()=>{void refresh();}}/></Suspense></div>}
   {dialog==='invoice'&&selected&&<div className="aw-invoice"><BrandLogo  alt="أمنية"/><h3>فاتورة الهدية</h3><Status value={selected.order_status}/>{selected.order_status==='awaiting_payment'&&<p className="aw-note">مستند طلب قيد مراجعة الدفع؛ لا يثبت استلام أمنية للدفع.</p>}<DataList rows={[["الزبون",selected.customer_name],["الثيم",selected.theme_name],["الباقة",plans.find(p=>p.code===selected.duration_type)?.label??selected.duration_type],["السعر المعتمد",money(selected.price)],["التاريخ",date(selected.created_at)]]}/><p className="aw-muted">لا يعاد احتساب المستند بأسعار اليوم.</p></div>}
   {(dialog==='qr'||dialog==='qr-style')&&<Suspense fallback={<p role="status">جارٍ تحميل محرر الباركود…</p>}>{dialog==='qr'&&isShortGiftToken(selected?.short_id??issued?.short_id)&&(qrGift??selected?.id)
     ?<StoredGiftQr gift={(qrGift??selected?.id)!} revision={authority.revision??''}/>
     :<QrEditor key={dialog==='qr'?(qrGift??selected?.id):'draft'} gift={dialog==='qr'?(qrGift??selected?.id):undefined} revision={authority.revision??''} design={qrDesign} onSaved={dialog==='qr-style'?setQrDesign:()=>setQrRefresh(n=>n+1)} onClose={close}/>}</Suspense>}
   {dialog==='withdraw'&&<><div className="aw-withdraw-icon"><Wallet/></div><p className="aw-center">المبلغ المطلوب سحبه</p><strong className="aw-withdraw-amount">{money(summary.available_iqd)}</strong><p>ستراجع إدارة أمنية طلب سحب كامل أرباحك المتاحة. تبقى الأرباح الجديدة التي تحققها لاحقاً مستقلة عن هذا الطلب.</p><div className="aw-modal-actions"><button className="aw-button" disabled={busy||!withdrawal.canRequest} onClick={()=>void action(()=>financial('withdraw_request',{amount_iqd:summary.available_iqd}))}><CheckCircle2/>تأكيد طلب السحب</button>{button('إلغاء',close,ArrowRight,true)}</div></>}
   {dialog==='settle'&&<form onSubmit={e=>{e.preventDefault();void action(async()=>{if(!proof)throw Error('اختر صورة إثبات التحويل.');const s=await api.read(data.account_id);const proofApi=createProofApi(import.meta.env.VITE_ACCOUNTING_PROOF_API||'/functions/v1/manual-accounting-proofs',async()=>{const r=await supabase.auth.getSession();if(!r.data.session)throw Error('سجل الدخول.');return r.data.session.access_token;},()=>s.actor_revision);const id=await proofApi.uploadProof!(data.account_id,proof,crypto.randomUUID());await financial('settlement_request',{amount_iqd:settlementAmount,proof_id:id,destination_box_id:paymentDestination});});}}><label>المبلغ المسدد<MoneyInput aria-label="المبلغ المسدد" min="1" max={summary.platform_due_iqd} required value={settlementAmount} onValueChange={setSettlementAmount}/></label><label>المحفظة المحول إليها<AdminSelect required value={paymentDestination} onChange={e=>setPaymentDestination(e.target.value)}><option value="">اختر المحفظة</option>{destinations.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</AdminSelect></label><FileUpload title="صورة إثبات التسديد" description="أرفق صورة إثبات تحويل المبلغ · JPEG أو PNG حتى 5 ميغابايت" kind="image" maxBytes={5*1024*1024} required file={proof} busy={busy} onFiles={files=>setProof(files[0])} onClear={()=>setProof(null)}/><button className="aw-button" disabled={busy}>إرسال التسديد للمراجعة</button></form>}
   {dialog==='agreement'&&<><h3>الاتفاق المالي المرتبط بالحساب</h3><DataList rows={[["الوكيل",data.name],["جهة الاستلام",mode==='A'?'الوكيل':'أمنية'],["نسبة الوكيل",data.agent_bps/100+'%'],["نسبة أمنية",(10000-data.agent_bps)/100+'%'] ]}/></>}
   {dialog==='retire'&&<><p>يتحقق الخادم من نتيجة المحاولة السابقة قبل إغلاقها.</p>{button('التحقق وإغلاق المحاولة',()=>void action(()=>resolveFinancial('retire').then(()=>{})),Ban)}</>}{dialog==='password'&&<PasswordChange onBusy={setBusy} onSuccess={()=>{setDialog(null);setToast('تم تغيير كلمة المرور بنجاح.');}}/>}
   {dialog==='music'&&<MusicPicker agent autoOpen browseOnly onChange={()=>{}}/>}
   {dialog==='contact'&&<><SocialLinks/><Link className="aw-button aw-secondary" to="/contact">فتح صفحة التواصل الرسمية</Link></>}
   {dialog==='logout'&&<><p>هل تريد إنهاء جلسة حسابك؟</p>{button('تسجيل الخروج',()=>void action(async()=>{await repo.logout();navigate(signInPath,{replace:true});}),LogOut)}{button('إلغاء',close,ArrowRight,true)}</>}
  </Modal>}
  {welcomeDone&&important&&!operation&&!dialog&&!preview&&<Modal title={agentCopy(important.title??auditKinds[important.event as keyof typeof auditKinds]??'إشعار تشغيلي')} mandatory={important.priority==='urgent'&&!important.acknowledged} onClose={()=>setImportant(null)}><div className={important.title?.includes('إنجاز')?'aw-achievement-notice':''}>{important.title?.includes('إنجاز')&&<><Confetti/><span><ChartNoAxesCombined/></span></>}{important.manual_notice?<CampaignCard card={{title:important.title??'رسالة من أمنية',body:important.body??'',kind:'message',alt:important.manual_alt??'صورة الإشعار',button:important.manual_button??'',url:important.manual_url??'',image_id:important.manual_image??null,placement:'inline',frequency:'visit',delay_hours:24,prominent:false}} scope={{surface:'agent'}}/>:<p>{agentCopy(important.body??'افتح العملية المرتبطة للاطلاع على تفاصيلها.')}</p>}</div><p className="aw-muted">{date(important.occurred_at)}</p>{error&&<p role="alert">{agentCopy(error)}</p>}{important.priority==='urgent'&&!important.acknowledged&&button('تم الاطلاع',()=>void action(()=>ack(important)),CheckCheck)}{important.destination?.id&&button('عرض التفاصيل',()=>setOperation({kind:important.destination!.kind,id:important.destination!.id!,noticeId:important.id}),Eye,true)}</Modal>}
  {operation&&<Suspense fallback={<DetailSheet title="تفاصيل العملية" onClose={()=>setOperation(null)}><DetailSkeleton/></DetailSheet>}><OperationDetails target={operation} onClose={()=>setOperation(null)}/></Suspense>}
  {!welcomeDone&&<BrandEntrance kind="agent" target={entryLogo} title={data.name?'أهلاً، '+data.name:'أهلاً بالعودة'} description="أهلاً بعودتك إلى أمنية" onDone={finishWelcome}/>}
  {welcomeDone&&celebration&&<SaleCelebration orderId={celebration.order_id} profit={celebration.profit_iqd} onClose={finishCelebration} onOpen={()=>{setSearch(celebration.order_id);setFilter('');setOffset(0);setCelebration(null);navigate(recordPath('agent','order',celebration.order_id));}}/>}
  {preview&&theme&&<Suspense fallback={<p role="status">جارٍ تجهيز المعاينة…</p>}><GiftDraftPreview newOrder slug={theme.slug} draft={{sender_name:form.sender_name,recipient_name:form.recipient_name,recipient_gender:form.recipient_gender,message:form.message,song_url:'',song_start_seconds:music?.start??0}} images={images} audio={previewAudio} onClose={()=>setPreview(false)}/></Suspense>}
 </div></AgentWorkspaceVisualContext.Provider></AdminAppearance.Provider>;
}
function SectionTitle({number,title}:{number:string;title:string}){return <div className="aw-section-title"><span>{number}</span><h2>{title}</h2></div>;}
function Empty(){return <div className="aw-empty"><Search/><h2>لا توجد نتائج</h2></div>;}
function Pager({page,more,set}:{page:number;more:boolean;set:(p:number)=>void}){return <nav className="aw-pagination" aria-label="صفحات النتائج"><button disabled={page===0} onClick={()=>set(page-1)}>السابق</button><span>{page+1}</span><button disabled={!more} onClick={()=>set(page+1)}>التالي</button></nav>;}
