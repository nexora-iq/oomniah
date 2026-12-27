import {disconnectPush} from '../notifications/push';
import {lazy,Suspense,useEffect,useState} from 'react';
import PremiumShell from '../admin-experience/PremiumShell';
import {Bell,ChartNoAxesCombined,Building2,PackageSearch,ListChecks,Search,ShieldCheck,Users,Wallet,Tags} from 'lucide-react';
import {Navigate,useLocation,useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {canManagePricing,hasAdminWorkspace,manualAccountingEnabled,systemAuditEnabled,useAuthoritySession} from '../authority/client';
import {useAdminCenter,initialFilters} from './adminCenter';
import {supabase} from '../supabase';
import {operationsEnabled} from '../operations/feature';
import {treasuryEnabled,treasuryRead} from '../treasury/feature';
import {financePermissions,intelligenceEnabled} from '../financial-intelligence/api';
import {campaignPermissions,communicationsEnabled} from '../communications/api';
import {adminFilter,adminLink,adminPath,isAdminSection,isFinanceView,signInPath} from '../routing/paths';
const CatalogWorkspace=lazy(()=>import('../pricing/CatalogWorkspace'));
const Reports=lazy(()=>import('../reports/ReportsWorkspace'));
const TaskCenter=lazy(()=>import('../admin-experience/TaskCenter'));
const Dashboard=lazy(()=>import('../admin-experience/Dashboard'));
const AdminLinks=lazy(()=>import('../admin-experience/records/LinksWorkspace'));
const AdminCustomers=lazy(()=>import('../admin-experience/records/CustomersWorkspace'));
const AdminCreateGift=lazy(()=>import('./AdminCreateGift'));
const NotificationBadge=lazy(()=>import('../communications/OperationalNotifications').then(module=>({default:module.NotificationBadge})));
const Diagnostics=lazy(()=>import('./SystemDiagnostics'));
const Settings=lazy(()=>import('../system/SystemSettings'));
import './dashboard.css';
import './admin-controls.css';
import './completion.css';
import '../admin-finance/admin.css';
import '../development/agent-preview/fonts.css';

const Communications=lazy(()=>import('../admin-experience/communications/Manager'));
const CommunicationNotifications=lazy(()=>import('../admin-experience/communications/Manager').then(m=>({default:m.NotificationsWorkspace})));
const Finance=lazy(()=>import('../founder-finance/Workspace'));
const AdminAgents=lazy(()=>import('../admin-experience/people/AgentWorkspace'));

const MusicAdmin=lazy(()=>import('../music/MusicAdmin'));
const Suggestions=lazy(()=>import('../admin-experience/website/SuggestionsWorkspace'));
const Appearance=lazy(()=>import('../admin-experience/website/AppearanceWorkspace'));
const Website=lazy(()=>import('../admin-experience/website/WebsiteWorkspace'));
const LegacyReview=lazy(()=>import('../admin-experience/records/LegacyReview'));
const Audit=lazy(()=>import('./SystemAudit'));

const destinations=[
 {id:'overview',label:'الرئيسية',icon:ChartNoAxesCombined},
 {id:'operations-center',label:'مركز العمليات',icon:ListChecks},
 {id:'finance',label:'المركز المالي',icon:Wallet},
 {id:'create-gift',label:'إنشاء هدية',icon:Tags},
 {id:'customers',label:'الزبائن',icon:Users},
 {id:'expirations',label:'انتهاء الروابط والتجديد',icon:ListChecks},
 {id:'coupons',label:'الكوبونات والخصومات',icon:Tags},
 {id:'agents',label:'الوكلاء',icon:Users},
 {id:'branches',label:'الفروع',icon:Building2},
 {id:'orders',label:'الطلبات',icon:PackageSearch},
 {id:'gifts',label:'الهدايا والروابط',icon:Tags},
 {id:'gift-search',label:'البحث عن الهدايا',icon:Search},
 {id:'notifications',label:'الإشعارات',icon:Bell},
 {id:'music',label:'مكتبة الموسيقى',icon:ListChecks},
 {id:'suggestions',label:'الأفكار والاقتراحات',icon:ListChecks},
 {id:'communications',label:'الإعلانات',icon:Bell},
 {id:'themes',label:'إدارة الثيمات',icon:Tags},
 {id:'appearance',label:'مظهر الموقع',icon:Building2},
 {id:'website',label:'إدارة الموقع',icon:Building2},
 {id:'catalog',label:'الباقات والأسعار',icon:Tags},
 {id:'reports',label:'التقارير',icon:ChartNoAxesCombined},
 {id:'diagnostics',label:'تشخيص النظام',icon:ShieldCheck},
 {id:'settings',label:'الإعدادات',icon:ShieldCheck},
 {id:'audit',label:'سجل العمليات',icon:ListChecks},
] as const;
type Section=typeof destinations[number]['id'];
type AgentTab='invites'|'applications'|'recoveries'|'audit';
export default function SuperAdminV2(){
 const authority=useAuthoritySession();
 const [params]=useSearchParams();
 const {section,view}=useParams();
 const requested=view==='reports'?'reports':view!==undefined?'finance':['gift-search','expirations'].includes(section??'')?'gifts':section;
 const navigate=useNavigate();
 const {pathname}=useLocation();
 useEffect(()=>{window.scrollTo(0,0);},[pathname]);
 const [logoutError,setLogoutError]=useState(false),[signingOut,setSigningOut]=useState(false);
 const has=(permission:string)=>authority?.permissions.some(p=>p.permission===permission)===true;
 const tabs:AgentTab[]=[];
 if(has('agents.invite'))tabs.push('invites');
 if(['agents.review_identity','agents.approve','agents.suspend'].some(has))tabs.push('applications');
 if(has('support.review_recovery')||has('support.issue_reset_link'))tabs.push('recoveries');
 if(has('audit.view'))tabs.push('audit');
 const canManualFinance=manualAccountingEnabled&&has('finance.view');
 const canTreasury=treasuryEnabled&&has(treasuryRead);
 const canWeekly=intelligenceEnabled&&has('finance.weekly.read');
 const canIntelligence=intelligenceEnabled&&(canTreasury||financePermissions.some(p=>p!=='finance.weekly.read'&&has(p)));
 const platform=(permission:string)=>authority?.permissions.some(p=>p.permission===permission&&p.scope_kind==='platform')===true;
 const settingsSections=(['website','themes','catalog'] as const).filter(section=>section==='catalog'?canManagePricing(authority):(section==='website'?authority?.permissions.some(p=>p.scope_kind==='platform'&&p.permission.startsWith('content.')):platform('themes.manage')));
 const canFinance27=authority?.owner===true||authority?.permissions.some(p=>['finance.owner.read','finance.owner.post','finance.wallets.manage','finance.cash.withdraw','finance.wallets.reconcile','finance.external_income.post','finance.expenses.post'].includes(p.permission))===true;
 const catalogAccess=authority?.owner===true||authority?.permissions.some(p=>['catalog.view','catalog.usage.read','coupons.manage','pricing.manage','themes.manage','themes.usage.read'].includes(p.permission)&&p.scope_kind==='platform')===true;
 const allowed={appearance:authority?.owner===true,music:authority?.owner===true,suggestions:authority?.owner===true,reports:canTreasury||authority?.owner===true||authority?.permissions.some(p=>['reports.view','reports.agents','operations.schedule.manage'].includes(p.permission))===true,diagnostics:platform('system.diagnostics.read'),gifts:has('gifts.search')||has('orders.view'),'create-gift':authority?.pos_capabilities.issue_gift===true||authority?.owner===true,customers:has('orders.view')||has('customers.view')||has('customers.manage'),expirations:has('gifts.search')&&has('orders.view'),coupons:catalogAccess,settings:platform('platform.manage')||platform('system.settings.read')||settingsSections.length>0,notifications:has('audit.system.read')||authority?.owner===true||authority?.permissions.some(p=>p.scope_kind==='platform'&&['notifications.view','notifications.manage','notifications.send','notifications.cancel'].includes(p.permission))===true,website:authority?.owner===true||authority?.permissions.some(p=>p.permission.startsWith('content.')&&p.scope_kind==='platform')===true,themes:catalogAccess,'gift-search':has('gifts.search'),communications:communicationsEnabled&&(authority?.owner===true||authority?.permissions.some(p=>p.scope_kind==='platform'&&campaignPermissions.some(key=>key===p.permission))===true),branches:operationsEnabled&&has('branches.manage'),orders:operationsEnabled&&has('orders.view'),overview:authority?.owner===true,finance:canManualFinance||canTreasury||canIntelligence||canWeekly||canFinance27,agents:tabs.length>0||has('agents.themes.manage')||has('finance.view')||operationsEnabled&&has('orders.view'),catalog:catalogAccess,audit:systemAuditEnabled&&has('audit.system.read')};
 const revision=String(authority?.revision ?? '');
 const adminAccess=!!authority&&hasAdminWorkspace(authority);
 const centerAllowed={...allowed,overview:adminAccess,'operations-center':adminAccess};
 const center=useAdminCenter(adminAccess?revision:'',authority?.user_id??'','counts',initialFilters,'','');
 const pending=center.data?center.data.categories.reduce((sum,kind)=>sum+(center.data?.counts[kind]??0),0):null;
 const application=adminFilter(params,'application'),recovery=adminFilter(params,'recovery'),agentProfile=adminFilter(params,'agentProfile'),financeAgent=adminFilter(params,'financeAgent'),financeOrder=adminFilter(params,'financeOrder'),
  campaign=adminFilter(params,'campaign'),settlement=adminFilter(params,'settlement'),withdrawal=adminFilter(params,'withdrawal');
 const visible=destinations.filter(item=>centerAllowed[item.id]);
 const selected=visible.find(item=>item.id===requested);
 const routeSection=requested&&isAdminSection(requested)?requested:null;
 function open(id:Section,options?:Record<string,string>){
  if(!centerAllowed[id])return;
  const {financeView,...filters}=options??{};
  navigate(adminLink(id,new URLSearchParams(filters),financeView&&isFinanceView(financeView)?financeView:undefined));
 }
 async function signOut(){
  setSigningOut(true);setLogoutError(false);
  try{
   await disconnectPush().catch(()=>{});const {error}=await supabase.auth.signOut();
   if(error)throw error;
   navigate(signInPath,{replace:true});
  }catch{setLogoutError(true);setSigningOut(false);}
 }
 if(requested==='branches')return <Navigate to={adminPath('agents')} replace/>;
 if(!requested&&visible.length)return <Navigate to={adminPath(visible[0].id)} replace/>;
 if(!adminAccess)return <Navigate to={signInPath} replace/>;
 return <PremiumShell allowed={centerAllowed} selected={selected?.id??requested??'overview'} pending={pending} badge={<Suspense fallback={null}><NotificationBadge surface="admin" revision={revision}/></Suspense>} onOpen={open} onSignOut={()=>void signOut()} signingOut={signingOut} logoutError={logoutError}>
    <Suspense fallback={<p className="sa-module-loading" role="status">جارٍ تحميل مساحة العمل…</p>}>
     {selected?.id==='overview'&&authority&&<Dashboard resource={center}/>}
     {selected?.id==='operations-center'&&authority&&<TaskCenter resource={center}/>}

     {selected?.id==='create-gift'&&<AdminCreateGift/>}
     {selected?.id==='gifts'&&<>
      <AdminLinks mode={section==='expirations'?'expirations':'normal'}/>
      {authority?.owner===true&&<details className="sa-module"><summary>مراجعة وتصنيف الروابط التاريخية</summary><LegacyReview revision={revision}/></details>}
     </>}
     {selected?.id==='orders'&&<><AdminLinks initialTab="fills"/></>}
     {selected?.id==='customers'&&<AdminCustomers/>}
     {selected?.id==='coupons'&&<Suspense fallback={<p>جارٍ تحميل الكوبونات…</p>}><CatalogWorkspace section="coupons"/></Suspense>}
     {selected?.id==='reports'&&<Reports/>}
     {selected?.id==='diagnostics'&&<Diagnostics/>}
     {selected?.id==='finance'&&<div className="sa-module"><Finance key={financeOrder??settlement??withdrawal??financeAgent} order={financeOrder??undefined} record={settlement?{kind:'settlement',id:settlement}:withdrawal?{kind:'withdrawal',id:withdrawal}:undefined} manual={canManualFinance} treasury={canTreasury} initialSearch={financeAgent??''} view={view} intelligence={canIntelligence} weekly={canWeekly}/></div>}
     {selected?.id==='agents'&&<div className="sa-module"><AdminAgents user={agentProfile} application={application} recovery={recovery}/></div>}
     {selected?.id==='notifications'&&<div className="sa-module"><CommunicationNotifications/></div>}
     {selected?.id==='settings'&&<div className="sa-module"><Settings revision={revision} canEdit={platform('platform.manage')} sections={settingsSections}/></div>}
     {selected?.id==='communications'&&<div className="sa-module"><Communications key={campaign} initialCampaign={campaign??undefined}/></div>}
     {selected?.id==='suggestions'&&<div className="sa-module"><Suggestions/></div>}
     {selected?.id==='music'&&<div className="sa-module"><MusicAdmin/></div>}
     {selected?.id==='appearance'&&<div className="sa-module"><Appearance/></div>}
     {selected?.id==='website'&&<div className="sa-module"><Website revision={revision}/></div>}
     {selected?.id==='themes'&&<div className="sa-module"><CatalogWorkspace section="themes"/></div>}
     {selected?.id==='catalog'&&<div className="sa-module"><CatalogWorkspace section="prices"/></div>}
     {selected?.id==='audit'&&authority&&<Audit revision={String(authority.revision)}/>}
     {!selected&&<p role="alert">{routeSection?'لا تملك صلاحية فتح هذا القسم.':requested?'هذا القسم غير موجود.':'لا تتوفر مساحة عمل لهذا الحساب.'}</p>}
    </Suspense>
 </PremiumShell>;
}
