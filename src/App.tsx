import PwaRuntime from './pwa/PwaRuntime';
import AppEntry from './pwa/AppEntry';
import {cloudflareOrigin,cloudflareRecipientPath,cloudflareSiteOrigin,cloudflareWorkspaceOrigin} from './routing/production';
import PageLoader,{PageLoadBoundary} from './brand/PageLoading';
import MaintenanceBoundary from './website-cms/MaintenanceBoundary';
import RecipientOpening from './theme-runtime/RecipientOpening';
import {ARROW_REVIEW_PATH,ARROW_SLUG,ARROW_V2_REVIEW_PATH,BIRTHDAY_SLUG,BIRTHDAY_V2_REVIEW_PATH,RAIN_SLUG,RAIN_V5_REVIEW_PATH,STARS_SLUG,STARS_V2_REVIEW_PATH} from './theme-management/displayNames';
import {RED_SCARF_SLUG,RED_SCARF_V3_REVIEW_PATH} from './theme-management/displayNames';
import {brandPreviewPath} from './brand/assets';
import {weddingReview} from './wedding/release';
import React, { useEffect, useState, Suspense, lazy, type ReactNode } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, Link, useLocation, useParams, matchPath } from 'react-router-dom';
import { supabase } from './supabase';
import {authorityEnabled,authorityApi} from './authority/client';
import {AuthorityAdminBoundary,AuthorityAgentBoundary,RouteNotice} from './authority/session';
import AccessIssue from './authority/AccessIssue';
import {communicationsEnabled} from './communications/api';
import {adminFilter,adminLink,adminRootPath,recordParams,agentWorkspaceParams,agentFinancePath,agentNotificationsPath,agentOverviewPath,agentPosPath,isAdminSection,isFinanceView,isReservedTheme,legacyAdminLink,signInPath} from './routing/paths';
import {fillEnabled,fillPath} from './customer-fill/protocol';
import {isGiftPublicToken,isShortGiftToken} from './issuance/giftToken';
import {previewSlug} from './theme-management/previewPaths';
import {readRecipientGift,type GiftOutcome,type PublicGift} from './security/publicData';
import {loadSalesModule} from './sales/load';

// System Views
const POS = lazy(() => import('./pages/pos/POS'));
const IssuancePOS = lazy(() => import('./pages/pos/IssuancePOS'));
const SecurityCenter=lazy(()=>import('./authentication/SecurityCenter'));

const SalesAccess=lazy(()=>loadSalesModule(()=>import('./authentication/SalesAccess')));
const CustomerGiftEdit=lazy(()=>import('./customer-gift-edit/CustomerGiftEdit'));
const Login = lazy(() => import('./pages/Login'));
const WebsiteAnalytics=lazy(()=>import('./website-cms/WebsiteAnalytics'));
const OfficialCampaigns=lazy(()=>import('./communications/PublicCampaigns'));
const Viewer = lazy(() => import('./pages/Viewer'));
const ThemePreview = lazy(() => import('./pages/ThemePreview'));
const helloKittyReviewAssets={};
const SuperAdminV2 = lazy(() => import('./superadmin-v2/SuperAdminV2'));
const superAdminV2Enabled=import.meta.env.VITE_SUPERADMIN_V2==='true';
const SuperAdmin = lazy(() => import('./pages/SuperAdmin/SuperAdmin'));
const CustomerFill = lazy(() => import('./customer-fill/CustomerFill'));

// 💎 صفحات الـ VIP الجديدة
const VIPSetup = lazy(() => import('./pages/VIPSetup'));
const VIPViewer = lazy(() => import('./pages/VIPViewer'));

// Public Views
import PublicBack from './pages/oomniah/PublicBack';
const PublicWebsiteFrame=lazy(()=>import('./pages/oomniah/PublicWebsiteFrame'));
const Invitations=lazy(()=>import('./pages/oomniah/Invitations'));
const WeddingPreview=lazy(()=>import('./wedding/WeddingPages').then(module=>({default:module.WeddingPreview})));
const BrandPreview=lazy(()=>import('./brand/BrandPreview'));
const WeddingGuest=lazy(()=>import('./wedding/WeddingPages').then(module=>({default:module.WeddingGuest})));
const WeddingCustomer=lazy(()=>import('./wedding/WeddingPages').then(module=>({default:module.WeddingCustomer})));
const WeddingOperator=lazy(()=>import('./wedding/WeddingPages').then(module=>({default:module.WeddingOperator})));
const CollectionPage=lazy(()=>import('./pages/oomniah/CollectionPages'));
const ThemeDetails=lazy(()=>import('./pages/oomniah/storefront').then(m=>({default:m.ThemeDetails})));
const CustomerReviews=lazy(()=>import('./pages/oomniah/CustomerReviews'));
const HowPage=lazy(()=>import('./pages/oomniah/storefront').then(m=>({default:m.HowPage})));
const PricesPage=lazy(()=>import('./pages/oomniah/storefront').then(m=>({default:m.PricesPage})));
const FaqPage=lazy(()=>import('./pages/oomniah/storefront').then(m=>({default:m.FaqPage})));
const AgentsPublic=lazy(()=>import('./pages/oomniah/AgentsPublic').then(m=>({default:m.AgentsPublic})));
const AgentGuide=lazy(()=>import('./pages/oomniah/AgentsPublic').then(m=>({default:m.AgentGuide})));
const AgentLegal=lazy(()=>import('./pages/oomniah/AgentsPublic').then(m=>({default:m.AgentLegal})));
const Contact=lazy(()=>import("./pages/oomniah/Contact"));
const About=lazy(()=>import("./pages/oomniah/About"));
const SiteMetadata=lazy(()=>import("./website-cms/presentation").then(m=>({default:m.SiteMetadata})));
const SiteHash=lazy(()=>import("./website-cms/presentation").then(m=>({default:m.SiteHash})));
const WebsiteStatus=lazy(()=>import('./pages/oomniah/WebsiteStatus'));
const Navbar = lazy(() => import('./pages/oomniah/Navbar')); 
const Home = lazy(() => import('./pages/oomniah/Home'));
const AllGifts = lazy(() => import('./pages/oomniah/Home').then(m=>({default:m.AllGifts})));
const Footer = lazy(() => import('./pages/oomniah/Footer')); 
const PrivacyPolicy = lazy(() => import('./pages/oomniah/PrivacyPolicy')); 
const Terms = lazy(() => import('./pages/oomniah/Terms')); 
const AgentJoin = lazy(() => import('./agent-onboarding/AgentPages').then(m => ({ default: m.AgentJoin })));
const AgentAccount = lazy(() => import('./agent-onboarding/AgentPages').then(m => ({ default: m.AgentAccount })));
const OperationalAgentWorkspace = lazy(() => import('./agent-workspace/AgentWorkspace'));
const AccountRecovery = lazy(() => import('./agent-onboarding/AgentPages').then(m => ({ default: m.AccountRecovery })));
const Certificate = lazy(() => import('./pages/oomniah/Certificate'));

// 🆕 صفحة إنشاء الرسائل (المجانية والمدفوعة)
const CreateMessage = lazy(() => import('./pages/oomniah/CreateMessage'));

const ManualAccountingPage=lazy(()=>import('./agent-accounting/ManualAccountingPage'));

// 🚀 السحر هنا: مكون يرفع الشاشة للأعلى عند كل انتقال
const ScrollToTop = () => {
  const { pathname,hash,state } = useLocation();
  useEffect(() => {
    if(state?.landingScroll===false||((state?.storyY!==undefined||state?.programY!==undefined)&&pathname==='/'))return;
    if(!hash)window.scrollTo({top:0,behavior:'instant'});
  }, [pathname,hash]);
  return null;
};

// App Boundaries
const issuanceEnabled=import.meta.env.VITE_ORDER_ISSUANCE_V1==='true';
const accountingEnabled=import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true';

function SignIn(){
  const {search,hash}=useLocation();
  const status=new URLSearchParams(search).get('passwordChanged')==='1'?'?passwordChanged=1':'';
  return search!==status||hash?<Navigate to={signInPath+status} replace/>:<Login/>;
}

function LegacyAdminRoute(){
  const {search,hash,pathname}=useLocation();
  if(!superAdminV2Enabled){
    if(search||hash)return <Navigate to={pathname} replace/>;
    return <RequireSuperAdmin><SuperAdmin/></RequireSuperAdmin>;
  }
  const target=legacyAdminLink(search);
  return <Navigate to={target??adminRootPath+'/unknown'} replace/>;
}

function LegacyAgentAccount(){
  const {search,hash}=useLocation();
  const callback=Boolean(search||hash);
  const [ready,setReady]=useState(!callback);
  useEffect(()=>{
    if(!callback)return;
    let alive=true;
    // The existing email confirmation URL must let Supabase finish consuming its callback.
    void supabase.auth.getSession().then(()=>{if(alive)setReady(true);},()=>{if(alive)setReady(true);});
    return()=>{alive=false;};
  },[callback]);
  return ready?<Navigate to={agentOverviewPath} replace/>:<PageLoader/>;
}

function LegacyAgentPos(){
  const target=agentPosPath(useParams().slug);
  const {search}=useLocation();
  return target?<Navigate to={target+agentWorkspaceParams(search,'pos')} replace/>:<ErrorPage/>;
}

function AdminWorkspace(){
  const {section,view}=useParams();
  const {search,hash,pathname}=useLocation();
  const current=view===undefined?section:'finance';
  const validSection=current&&isAdminSection(current);
  const clean=validSection&&(view===undefined||isFinanceView(view))
    ?adminLink(current,new URLSearchParams(search),view)
    :current===undefined?adminRootPath:pathname;
  const expectedSearch=clean.includes('?')?clean.slice(clean.indexOf('?')):'';
  if(search!==expectedSearch||(hash&&!['#sa-content','#ap-content'].includes(hash)))return <Navigate to={clean} replace/>;
  return <AuthorityAdminBoundary>{superAdminV2Enabled?<SuperAdminV2/>:<UnavailableWorkspace/>}</AuthorityAdminBoundary>;
}

function UnavailableWorkspace(){
  return <RouteNotice title="هذه المساحة غير متاحة حالياً"/>;
}

function AgentWorkspace(){
  const {pathname,search,hash}=useLocation();
  const branch=matchPath('/workspace/agent/branches/:slug/pos',pathname);
  const records=matchPath('/workspace/agent/records/:section',pathname)?.params.section;
  const section=records==='orders'||records==='gifts'||records==='customers'?records:undefined;
  const area=branch?'pos':pathname===agentNotificationsPath?'notifications':pathname===agentFinancePath?'finance':'account';
  const target=branch?agentPosPath(branch.params.slug):pathname;
  if(!target||(!branch&&!section&&pathname!==agentOverviewPath&&area==='account'))return <ErrorPage/>;
  const recordsQuery=section?recordParams(new URLSearchParams(search),section).toString():null;
  const clean=recordsQuery===null?agentWorkspaceParams(search,area):recordsQuery?'?'+recordsQuery:'';
  if(pathname!==target||search!==clean||hash)return <Navigate to={target+clean} replace/>;
  const available=area==='pos'?issuanceEnabled:area==='notifications'?communicationsEnabled:area==='finance'?accountingEnabled:true;
  return <AuthorityAgentBoundary area={area}>{available?
    <OperationalAgentWorkspace branchSlug={branch?.params.slug} recordSection={section}/>:<UnavailableWorkspace/>}</AuthorityAgentBoundary>;
}

function AgentFinancePage(){
 const params=new URLSearchParams(useLocation().search);
 const order=adminFilter(params,'financeOrder'),settlement=adminFilter(params,'settlement'),withdrawal=adminFilter(params,'withdrawal');
 return <ManualAccountingPage key={order??settlement??withdrawal} initialOrder={order??undefined} initialRecord={settlement?{kind:'settlement',id:settlement}:withdrawal?{kind:'withdrawal',id:withdrawal}:undefined}/>;
}

function GiftRoute(){
  const {themeSlug}=useParams();
  if(isReservedTheme(themeSlug))return <ErrorPage/>;
  return <Suspense fallback={<PageLoader/>}><Viewer/></Suspense>;
}

function GiftAlias({legacy=false}:{legacy?:boolean}){
 const {token}=useParams(),[resolved,setResolved]=useState<{token:string;outcome:GiftOutcome|'connection';gift?:PublicGift}>();
 const [attempt,setAttempt]=useState(0);
 const valid=legacy?isGiftPublicToken(token):isShortGiftToken(token);
 useEffect(()=>{
  if(!valid||!token)return;
  const controller=new AbortController();
  void readRecipientGift(supabase,token,true,controller.signal,undefined,true).then(result=>{
   if(!controller.signal.aborted)setResolved({token,...result});
  },()=>{if(!controller.signal.aborted)setResolved({token,outcome:'connection'});});
  return()=>controller.abort();
 },[token,valid,attempt]);
 if(!valid)return <ErrorPage/>;
 if(!resolved||resolved.token!==token)return <PageLoader/>;
 const {gift,outcome}=resolved,slug=gift?.theme_slug;
 if(outcome==='connection')return <WebsiteStatus issue="load" retry={()=>{setResolved(undefined);setAttempt(n=>n+1);}}/>;
 if(outcome==='maintenance')return <WebsiteStatus issue="service" title="روابط الهدايا تحت الصيانة"/>;
 if(outcome==='blocked'||outcome==='expired'||outcome==='activation_expired')return <WebsiteStatus issue={outcome==='blocked'?'blocked':'expired'}/>;
 if(!gift||!slug||isReservedTheme(slug))return <WebsiteStatus issue="missing"/>;
 return <Suspense fallback={<RecipientOpening slug={slug} phase="loading"/>}><Viewer theme={slug} token={gift.short_id} initialGift={gift}/></Suspense>;
}

function PreviewAlias(){
 const {alias}=useParams(),slug=previewSlug(alias);
 return slug?<ThemePreview draftSlug={slug}/>:<ErrorPage/>;
}

const LegacyRequireSuperAdmin = ({ children }: { children: ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setIsAuthenticated(false); return; }
      const { data: profile } = await supabase.from('profiles').select('role,is_blocked').eq('id', session.user.id).single();
      const { SECURITY_RPC_V1 } = await import('./security/client');
      const trusted = (await supabase.rpc('oomniah_is_admin_v1')).data === true;
      setIsAuthenticated((SECURITY_RPC_V1 ? profile?.is_blocked === false : profile?.is_blocked !== true) && trusted);
    };
    checkAuth();
  }, []);

  if (isAuthenticated === null) return <PageLoader />; 
  if (isAuthenticated === false) return <Navigate to={signInPath} replace />;
  return <>{children}</>; 
};

const RequireSuperAdmin = ({children}:{children:ReactNode}) => authorityEnabled ? <AuthorityAdminBoundary>{children}</AuthorityAdminBoundary> : <LegacyRequireSuperAdmin>{children}</LegacyRequireSuperAdmin>;

const RequirePageAdmin = ({ children }: { children: ReactNode }) => {
  const target=agentPosPath(useParams().slug);
  const [access,setAccess]=useState<'legacy'|'managed'|'denied'|'signedOut'|null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setAccess('signedOut'); return; }
      if(authorityEnabled){try{const c=await authorityApi.context();if(c.user_id!==session.user.id)throw Error('Session mismatch');if(c.status!=='legacy_unmanaged'){setAccess(c.status==='active'&&target&&issuanceEnabled&&(c.aal==='aal1'||c.pos_capabilities.issue_gift)?'managed':'denied');return;}}catch{setAccess('denied');return;}}
      const { data: profile } = await supabase.from('profiles').select('role,is_blocked').eq('id', session.user.id).single();
      const { SECURITY_RPC_V1 } = await import('./security/client');
      const trusted = (await supabase.rpc('oomniah_is_admin_v1')).data === true;
      setAccess((SECURITY_RPC_V1 ? profile?.is_blocked === false : profile?.is_blocked !== true) && (profile?.role === 'page_admin' || trusted)?'legacy':'denied');
    };
    checkAuth();
  }, [target]);

  if (access===null) return <PageLoader/>;
  if (access==='signedOut') return <Navigate to={signInPath} replace/>;
  if (access==='managed'&&target) return <Navigate to={target} replace/>;
  if (access!=='legacy') return <RouteNotice title="لا تملك صلاحية فتح هذا الفرع"><Link to={agentOverviewPath}>حساب الوكيل</Link></RouteNotice>;
  return <>{children}</>; 
};

function LegacyBranch(){
  const {slug}=useParams();
  const {pathname,search,hash}=useLocation();
  if(search||hash)return <Navigate to={pathname} replace/>;
  // Under Authority V2 the historical direct upload UI cannot issue a supported gift.
  return <RequirePageAdmin key={slug}>{authorityEnabled?
   <RouteNotice title="إنشاء الهدايا من مساحة العمل"><Link to={agentOverviewPath}>فتح حساب الوكيل</Link></RouteNotice>:<POS/>}</RequirePageAdmin>;
}

const PublicLayout = () => {
  const {pathname}=useLocation();
  const simple=/^\/(?:verify|certificate)\/[^/]+\/?$/.test(pathname)||/^\/agent\/join\/?$/.test(pathname);
  return (
    <PublicWebsiteFrame simple={simple}>
      {simple?<><PublicBack/><Outlet/></>:<>
      <a className="of-skip" href="#official-content">انتقل إلى المحتوى</a>
      <SiteMetadata/><SiteHash/><Navbar />
      <main id="official-content" tabIndex={-1}>
        {pathname!=='/about'&&pathname!=='/agents'&&pathname!=='/themes'&&<PublicBack/>}
        {import.meta.env.VITE_COMMUNICATIONS_V1==='true'&&<Suspense fallback={null}><OfficialCampaigns/></Suspense>}
        <div className="of-page-change" key={pathname}><Suspense fallback={<PageLoader/>}><Outlet/></Suspense></div>
      </main>
      <Footer />
      </>}
    </PublicWebsiteFrame>
  );
};

function ProductionHost({children}:{children:ReactNode}){
  const {pathname,search,hash}=useLocation();
  const origin=window.location.origin;
  const target=cloudflareOrigin(origin)?cloudflareWorkspaceOrigin(pathname)??(cloudflareRecipientPath(pathname)?cloudflareSiteOrigin:undefined):undefined;
  useEffect(()=>{
    if(target&&target!==origin)window.location.replace(target+pathname+search+hash);
  },[target,origin,pathname,search,hash]);
  return target&&target!==origin?null:children;
}

export default function App() {
  return (
    <Router>
      <ScrollToTop /> {/* 👈 تم إضافة المكون هنا ليراقب كل التغييرات */}
      <ProductionHost><PwaRuntime><Suspense fallback={null}><WebsiteAnalytics/></Suspense><PageLoadBoundary><Suspense fallback={<PageLoader />}>
        <MaintenanceBoundary><Routes>
          
          <Route path="/app" element={<AppEntry/>}/>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/themes" element={<AllGifts/>}/>
            <Route path="/invitations" element={<Invitations/>}/>
            <Route path="/themes/:slug" element={<ThemeDetails/>}/>
            <Route path="/reviews" element={<CustomerReviews/>}/>
            <Route path="/themes/collections" element={<CollectionPage/>}/>
            <Route path="/themes/collections/:collectionKey" element={<CollectionPage/>}/>
            <Route path="/themes/collections/:collectionKey/:groupKey" element={<CollectionPage/>}/>
            <Route path="/prices" element={<PricesPage/>}/>
            <Route path="/how-it-works" element={<HowPage/>}/>
            <Route path="/faq" element={<FaqPage/>}/>
            <Route path="/agents" element={<AgentsPublic/>}/>
            <Route path="/agents/guide" element={<AgentGuide/>}/>
            <Route path="/agents/terms" element={<AgentLegal kind="terms"/>}/>
            <Route path="/agents/privacy" element={<AgentLegal kind="privacy"/>}/>
            <Route path="/about" element={<About/>}/>
            <Route path="/contact" element={<Contact/>}/>
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/create-message" element={<CreateMessage />} />
            <Route path="/agent/join" element={<AgentJoin/>} />
            <Route path="/certificate/:handle" element={<Certificate/>} />
            <Route path="/verify/:token" element={<Certificate/>} />
          </Route>


          <Route path="/auth/security" element={<SecurityCenter/>}/>
          <Route path="/control/platform/create-gift" element={<Navigate to="/workspace/sales/create" replace/>}/>
          <Route path="/workspace/sales/:section?" element={<SalesAccess/>}/>
          <Route path={signInPath} element={<SignIn/>}/>
          <Route path="/secure-portal-access" element={<Navigate to={signInPath} replace/>}/>
          <Route path="/agent/login" element={<Navigate to={signInPath} replace/>}/>
          <Route path="/staff/join" element={<Navigate to="/auth/sign-in" replace/>}/>
          <Route path="/master-dashboard" element={<LegacyAdminRoute/>}/>
          <Route path="/control/platform/:section?" element={<AdminWorkspace/>}/>
          <Route path="/control/platform/finance/:view" element={<AdminWorkspace/>}/>
          {weddingReview&&<>
            <Route path="/__preview/wedding" element={<WeddingPreview/>}/>
            <Route path="/wedding/manage" element={<WeddingCustomer/>}/>
            <Route path="/wedding/:id" element={<WeddingGuest/>}/>
            <Route path="/control/platform/weddings" element={<AuthorityAdminBoundary><WeddingOperator/></AuthorityAdminBoundary>}/>
            <Route path="/workspace/agent/weddings" element={<AuthorityAgentBoundary area="pos"><WeddingOperator/></AuthorityAgentBoundary>}/>
          </>}
          <Route path="/workspace/agent/*" element={<AgentWorkspace/>}/>
          <Route path="/branch/:slug" element={<LegacyBranch/>}/>
          <Route path="/agent/pos/:slug" element={<LegacyAgentPos/>}/>
          <Route path="/agent/accounting" element={<Navigate to={agentFinancePath} replace/>}/>
          <Route path="/agent/account" element={<LegacyAgentAccount/>}/>

          <Route path="/vip-setup" element={<VIPSetup />} />
          <Route path="/vip/:id" element={<VIPViewer />} />
          
          <Route path="/account/recovery" element={<AccountRecovery />} />
          <Route path="/account/reset" element={<AccountRecovery reset />} />
          {fillEnabled&&<Route path={fillPath} element={<CustomerFill />} />}
          <Route path="/gift-edit" element={<CustomerGiftEdit/>}/>
          <Route path="/g/:token" element={<GiftAlias legacy/>}/>
          <Route path="/p/:alias" element={<PreviewAlias/>}/>
          <Route path="/:themeSlug/:shortId" element={<GiftRoute/>} />
          <Route path="/:token" element={<GiftAlias/>}/>
          <Route path="/preview/:themeSlug" element={<ThemePreview />} />
          {import.meta.env.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&
            <Route path={brandPreviewPath} element={<BrandPreview/>} />}
          {import.meta.env.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&
            <Route path={ARROW_REVIEW_PATH} element={<ThemePreview draftSlug={ARROW_SLUG} samplePreview />} />}
          {import.meta.env.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&
            <Route path={STARS_V2_REVIEW_PATH} element={<ThemePreview draftSlug={STARS_SLUG} samplePreview />} />}
          {import.meta.env.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&
            <Route path={BIRTHDAY_V2_REVIEW_PATH} element={<ThemePreview draftSlug={BIRTHDAY_SLUG} samplePreview />} />}
          {import.meta.env.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&
            <Route path={ARROW_V2_REVIEW_PATH} element={<ThemePreview draftSlug={ARROW_SLUG} samplePreview />} />}
          {import.meta.env.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&
            <Route path={RAIN_V5_REVIEW_PATH} element={<ThemePreview draftSlug={RAIN_SLUG} samplePreview />} />}
          {import.meta.env.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&
            <Route path={RED_SCARF_V3_REVIEW_PATH} element={<ThemePreview draftSlug={RED_SCARF_SLUG} samplePreview />} />}
          {import.meta.env.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&
            <Route path="/__preview/hello-kitty-v4" element={<ThemePreview draftSlug="them-1-hello-kitty" draftAssets={helloKittyReviewAssets} samplePreview />} />}
          {import.meta.env.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&
            <Route path="/__preview/kitty-box-v6-1" element={<ThemePreview draftSlug="them-2-kitty-box" draftAssets={helloKittyReviewAssets} samplePreview />} />}
          
          <Route path="*" element={<ErrorPage />} />
          
        </Routes></MaintenanceBoundary>
      </Suspense></PageLoadBoundary></PwaRuntime></ProductionHost>
    </Router>
  );
}

function ErrorPage() {
  const {pathname}=useLocation();
  const area=pathname.startsWith('/control')?'/control/platform/overview':pathname.startsWith('/workspace/sales')?'/workspace/sales':pathname.startsWith('/workspace/agent')?agentOverviewPath:undefined;
  if(area)return <AccessIssue title="الصفحة غير موجودة" kind="missing" description="تحقّق من العنوان أو ارجع إلى مساحة العمل."><Link to={area} className="om-access-primary">مساحة العمل</Link></AccessIssue>;
  return <WebsiteStatus title="الصفحة غير موجودة" message="تحقّق من الرابط أو ارجع إلى الرئيسية." />;
}
