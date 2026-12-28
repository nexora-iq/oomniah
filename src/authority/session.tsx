import PwaIdentity from '../pwa/PwaIdentity';
import BlockedMessage from '../authentication/BlockedMessage';
import {clearPushLocally} from '../notifications/push';
import SalesAlerts from '../notifications/SalesAlerts';
import PageLoading from '../brand/PageLoading';
import {authRequest,type AuthContext} from '../authentication/api';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Link, Navigate, useLocation} from 'react-router-dom';
import {supabase} from '../supabase';
import type {AuthorityContext} from './api';
import {verifyAuthority,hasAdminWorkspace,AuthoritySessionContext,AuthorityCredentialContext,AgentSessionRecheckContext} from './client';
import '../agent-onboarding/agent.css';
import AdminMfa from '../agent-onboarding/AdminMfa';
import {agentOverviewPath, signInPath} from '../routing/paths';
import AccessIssue from './AccessIssue';

const verificationRetryDelays=[350,1000];
const loginErrors=new Set(['AUTH_SESSION_REVOKED','AUTH_LOGIN_REQUIRED','refresh_token_not_found','refresh_token_already_used','session_not_found','session_expired','bad_jwt']);
const expiredBearerErrors=new Set(['PGRST301','PGRST303','bad_jwt']);

function temporaryVerificationFailure(failure:unknown){
 const {code,status,name}=failure as {code?:string;status?:number;name?:string};
 return name==='TypeError'||name==='TimeoutError'||name==='AbortError'||name==='AuthRetryableFetchError'||name==='LockAcquireTimeoutError'||
  status===0||status===408||status===429||(status!==undefined&&status>=500)||
  ['AUTH_BACKEND_UNAVAILABLE','PGRST000','PGRST001','PGRST002','PGRST003','57014','53300','57P01','57P02','57P03'].includes(code??'');
}

function useRouteAuthority(){
 const [context,setContext]=useState<AuthorityContext|null>(null),[error,setError]=useState('');
 const [authentication,setAuthentication]=useState<AuthContext>();
 const [accessToken,setAccessToken]=useState<string>();
 const [signedOut,setSignedOut]=useState(false);
 const startCheck=useRef<()=>void>(()=>{});
 useEffect(()=>{
  let disposed=false,user:string|null|undefined,inFlight:AbortController|undefined,scheduled:ReturnType<typeof setTimeout>|undefined;
  const clear=(signedOut:boolean)=>{setContext(null);setAuthentication(undefined);setAccessToken(undefined);setError('');setSignedOut(signedOut);};
  const refresh=async()=>{
   if(disposed||inFlight)return;
   const check=new AbortController();inFlight=check;
   try{
    for(let attempt=0;;attempt++){
     try{
      const {data:{session},error:sessionError}=await supabase.auth.getSession();
      if(check.signal.aborted)return;
      if(sessionError)throw sessionError;
      if(!session){user=null;clear(true);break;}
      if(user!==undefined&&user!==session.user.id)clear(false);
      user=session.user.id;
      const signal=AbortSignal.any([check.signal,AbortSignal.timeout(7000)]);
      const auth=await authRequest('session',undefined,signal,session.access_token);
      if(check.signal.aborted)return;
      if(typeof auth?.complete!=='boolean'||(auth.user_id&&auth.user_id!==user))throw Error('Invalid authentication response');
      if(!auth.complete){clear(false);setAuthentication(auth);break;}
      const next=await verifyAuthority(session.access_token,signal);
      if(check.signal.aborted)return;
      if(next.user_id!==user)throw Error('Account changed while checking authority');
      setAuthentication(auth);setAccessToken(session.access_token);setSignedOut(false);setError('');
      setContext(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);
      break;
     }catch(failure){
      if(check.signal.aborted)return;
      const code=(failure as {code?:string}).code??'';
      const retryable=temporaryVerificationFailure(failure)||expiredBearerErrors.has(code);
      if(!retryable||attempt>=verificationRetryDelays.length){
       if(loginErrors.has(code)||expiredBearerErrors.has(code))clear(true);
       else {
        if(!retryable)clear(false);
        setError(retryable?'تعذّر الاتصال مؤقتاً. بقيت البيانات في الصفحة.':'تعذّر التحقق من صلاحيات الحساب.');
       }
       break;
      }
      setError('جارٍ إعادة التحقق من الاتصال. تبقى بياناتك محفوظة في الصفحة.');
      await new Promise<void>(resolve=>{
       const done=()=>{clearTimeout(timer);check.signal.removeEventListener('abort',done);resolve();};
       const timer=setTimeout(done,verificationRetryDelays[attempt]);
       check.signal.addEventListener('abort',done,{once:true});
      });
      if(check.signal.aborted)return;
     }
    }
   }finally{
    if(inFlight===check)inFlight=undefined;
    if(!check.signal.aborted)window.dispatchEvent(new Event('oomniah-pwa-checked'));
   }
  };
  const focus=()=>{if(navigator.onLine&&!document.hidden)void refresh();};
  startCheck.current=()=>void refresh();
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(event==='INITIAL_SESSION')return;
   if(event==='SIGNED_OUT'){
    user=null;inFlight?.abort();inFlight=undefined;clearTimeout(scheduled);clear(true);
    void clearPushLocally().catch(()=>{});
    return;
   }
   if(!session)return;
   if(user!==undefined&&user!==session.user.id){
    inFlight?.abort();inFlight=undefined;clear(false);
   }
   user=session.user.id;
   clearTimeout(scheduled);
   scheduled=setTimeout(()=>void refresh(),0);
  });
  void refresh();
  const timer=setInterval(focus,30000);
  window.addEventListener('focus',focus);
  window.addEventListener('online',focus);
  window.addEventListener('oomniah-pwa-recheck',focus);
  return()=>{
   disposed=true;inFlight?.abort();clearTimeout(scheduled);clearInterval(timer);subscription.unsubscribe();
   window.removeEventListener('focus',focus);window.removeEventListener('online',focus);window.removeEventListener('oomniah-pwa-recheck',focus);
  };
 },[]);
 return {context,error,signedOut,authentication,accessToken,reload:()=>startCheck.current()};
}

export function RouteNotice({title,children}:{title:string;children?:ReactNode}){
 return <AccessIssue title={title}>{children}</AccessIssue>;
}

function AuthorityBoundary({children,area}:{children:ReactNode;area:'admin'|'account'|'notifications'|'finance'|'pos'|'sales'}){
 const agent=area!=='admin'&&area!=='sales';
 const {pathname,search}=useLocation();
 const returnTo={returnTo:pathname+search};
 const {context,error,signedOut,authentication,accessToken,reload}=useRouteAuthority();
 const unverified=!!error;
 if(signedOut)return <AccessIssue title="سجّل الدخول للمتابعة" description="تحتاج هذه المساحة إلى جلسة دخول فعّالة."><Link to={signInPath} state={returnTo} className="om-access-primary">تسجيل الدخول</Link></AccessIssue>;
 if(authentication&&!authentication.complete){if(authentication.reason==='AUTH_ACCOUNT_BLOCKED')return <RouteNotice title="الحساب موقوف"><BlockedMessage/><p>العمليات مقفلة حتى مراجعة الإدارة.</p><Link to={signInPath}>تسجيل الدخول بحساب آخر</Link></RouteNotice>;if(authentication.reason==='AUTH_MFA_REQUIRED')return <RouteNotice title="أكمل التحقق الثنائي"><AdminMfa onVerified={reload}/></RouteNotice>;return <Navigate to={signInPath} replace state={returnTo}/>;}
 if(!context)return error?<AccessIssue title={navigator.onLine?'تعذّر التحقق من الوصول':'انقطع الاتصال'} kind={navigator.onLine?'access':'connection'} description={navigator.onLine?'لم نتمكن من تأكيد صلاحيات حسابك حالياً. أعد المحاولة للمتابعة.':'اتصل بالإنترنت ثم أعد التحقق.'} retry={reload}/>:<PageLoading/>;
 const agentOperation=area==='finance'||area==='pos';
 const accountDenied=area==='account'&&context.status==='blocked';
 const agentDenied=(agentOperation&&context.status!=='active') ||
  (area==='notifications'&&!['active','suspended'].includes(context.status));
 const posDenied=area==='pos'&&!context.pos_capabilities.issue_gift;
 if(context.authentication.requires_mfa&&context.aal!=='aal2'&&context.status==='active'){
  return <RouteNotice title={area==='admin'?'أكمل التحقق الثنائي للعمليات الإدارية':'أكمل التحقق الثنائي لمتابعة عمليات الوكيل'}><AdminMfa onVerified={reload}/></RouteNotice>;
 }
 if(area==='sales'&&!hasAdminWorkspace(context))return <RouteNotice title="لا تملك صلاحية مساحة مبيعات أمنية"><Link to={signInPath}>العودة لتسجيل الدخول</Link></RouteNotice>;
 if(area!=='admin'&&area!=='sales'&&context.authentication.kind!=='agent')return <RouteNotice title="هذه المساحة مخصصة للوكلاء"><Link to="/control/platform/overview">العودة للإدارة</Link></RouteNotice>;
 if(area==='admin'&&!hasAdminWorkspace(context)){
  return <RouteNotice title="صلاحيات الإدارة مقفلة لهذا الحساب"><p>الحالة: {context.status}</p><Link to={agentOverviewPath}>حساب الوكيل</Link><button onClick={reload}>إعادة التحقق</button></RouteNotice>;
 }
 if(accountDenied||agentDenied||posDenied){
  return <RouteNotice title="لا تملك صلاحية فتح هذه المساحة"><p>تحقق من حالة حساب الوكيل وصلاحياته.</p>{area==='account'?<Link to={signInPath}>تسجيل الدخول</Link>:<Link to={agentOverviewPath}>حساب الوكيل</Link>}<button onClick={reload}>إعادة التحقق</button></RouteNotice>;
 }
 // The account/notifications API still verifies ownership, including pending accounts.
 // POS and accounting keep their existing branch/account checks in SQL.
 return <AuthoritySessionContext.Provider value={context}><AuthorityCredentialContext.Provider value={accessToken}>{context.owner&&area==='admin'&&pathname.startsWith('/control/platform')?<PwaIdentity kind="admin"/>:agent&&!unverified&&pathname.startsWith('/workspace/agent')?<PwaIdentity kind="agent"/>:null}<SalesAlerts/>{unverified&&<div className="aw-session-recheck" role="alert" dir="rtl">{error} <button type="button" onClick={reload}>إعادة التحقق</button></div>}<AgentSessionRecheckContext.Provider value={unverified?{error,retry:reload}:null}><div inert={unverified||undefined} onSubmitCapture={e=>{if(unverified){e.preventDefault();e.stopPropagation();}}} key={area==='admin'?context.user_id:context.user_id+':'+context.revision+':'+JSON.stringify(context.permissions)}>{children}</div></AgentSessionRecheckContext.Provider></AuthorityCredentialContext.Provider></AuthoritySessionContext.Provider>;
}

export function AuthoritySalesBoundary({children}:{children:ReactNode}){return <AuthorityBoundary area="sales">{children}</AuthorityBoundary>;}

export function AuthorityAdminBoundary({children}:{children:ReactNode}){
 return <AuthorityBoundary area="admin">{children}</AuthorityBoundary>;
}
export function AuthorityAgentBoundary({children,area}:{children:ReactNode;area:'account'|'notifications'|'finance'|'pos'|'sales'}){
 return <AuthorityBoundary area={area}>{children}</AuthorityBoundary>;
}
