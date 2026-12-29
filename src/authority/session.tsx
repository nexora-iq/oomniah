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

import {boundedRequest,readFailureMessage,requestFailure,retryRead} from '../shared/requestReliability';

const loginErrors=new Set(['AUTH_SESSION_REVOKED','refresh_token_not_found','refresh_token_already_used','session_not_found','session_expired']);
const expiredBearerErrors=new Set(['PGRST301','PGRST303','bad_jwt']);
let renewal:ReturnType<typeof supabase.auth.refreshSession>|undefined;
function renewSession(){
 return renewal??=supabase.auth.refreshSession().finally(()=>{renewal=undefined;});
}

function useRouteAuthority(){
 const [context,setContext]=useState<AuthorityContext|null>(null),[error,setError]=useState('');
 const [authentication,setAuthentication]=useState<AuthContext>();
 const [accessToken,setAccessToken]=useState<string>();
 const [signedOut,setSignedOut]=useState(false);
 const startCheck=useRef<()=>void>(()=>{});
 useEffect(()=>{
  let disposed=false,user:string|null|undefined,observedToken:string|undefined,checkedAt=0,retryAt=0;
  let inFlight:AbortController|undefined,scheduled:ReturnType<typeof setTimeout>|undefined;
  const offline=()=>setError('انقطع الاتصال. بقيت البيانات في الصفحة.');
  const clear=(signedOut:boolean)=>{setContext(null);setAuthentication(undefined);setAccessToken(undefined);setError('');setSignedOut(signedOut);};
  const refresh=async()=>{
   if(disposed||inFlight||Date.now()<retryAt)return;
   if(!navigator.onLine){offline();return;}
   const check=new AbortController();inFlight=check;
   let renewed=false;
   try{
    await retryRead(async()=>{
     try{
      const {data:{session},error:sessionError}=await supabase.auth.getSession();
      check.signal.throwIfAborted();
      if(sessionError)throw sessionError;
      if(!session){user=null;observedToken=undefined;clear(true);return;}
      if(user!==undefined&&user!==session.user.id)clear(false);
      user=session.user.id;observedToken=session.access_token;
      const auth=await boundedRequest(signal=>authRequest('session',undefined,signal,session.access_token),9000,check.signal);
      check.signal.throwIfAborted();
      if(typeof auth?.complete!=='boolean')throw Object.assign(Error('Invalid authentication response'),{status:502});
      if(auth.user_id&&auth.user_id!==user)throw Object.assign(Error('Account mismatch'),{code:'AUTH_SESSION_REVOKED'});
      if(!auth.complete){clear(false);setAuthentication(auth);return;}
      const next=await boundedRequest(signal=>verifyAuthority(session.access_token,signal),9000,check.signal);
      check.signal.throwIfAborted();
      if(next.user_id!==user)throw Object.assign(Error('Account mismatch'),{code:'AUTH_SESSION_REVOKED'});
      setAuthentication(auth);setAccessToken(session.access_token);setSignedOut(false);setError('');
      setContext(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);
     }catch(failure){
      check.signal.throwIfAborted();
      const code=(failure as {code?:string}).code??'';
      const problem=requestFailure(failure);
      if(!renewed&&!loginErrors.has(code)&&(problem.kind==='session'||expiredBearerErrors.has(code))){
       renewed=true;setError('جارٍ تجديد الجلسة. تبقى بياناتك محفوظة في الصفحة.');
       const result=await renewSession();
       check.signal.throwIfAborted();
       if(result.error)throw result.error;
       if(!result.data.session){clear(true);return;}
       throw Object.assign(Error('Session renewed'),{status:503});
      }
      if(problem.kind==='temporary'||problem.kind==='limited')
       setError(problem.kind==='limited'?'طلبات التحقق كثيرة مؤقتاً. تبقى بياناتك في الصفحة.':'جارٍ إعادة التحقق من الاتصال. تبقى بياناتك محفوظة في الصفحة.');
      throw failure;
     }
    },{signal:check.signal});
   }catch(failure){
    if(check.signal.aborted)return;
    const code=(failure as {code?:string}).code??'';
    const problem=requestFailure(failure);
    if(loginErrors.has(code)){clear(true);return;}
    if(['AUTHORITY_DENIED','AUTH_SURFACE_FORBIDDEN','AUTH_ACCOUNT_BLOCKED'].includes(code))clear(false);
    if(problem.kind==='limited')retryAt=Date.now()+Math.max(3000,(problem.retryAfter??0)*1000);
    setError(problem.kind==='temporary'?'تعذّر الاتصال مؤقتاً. بقيت البيانات في الصفحة.':
     readFailureMessage(failure)??'تعذّر التحقق من صلاحيات الحساب. بقيت البيانات في الصفحة.');
   }finally{
    if(inFlight===check)inFlight=undefined;
    if(!check.signal.aborted)checkedAt=Date.now();
   }
  };
  const focus=()=>{if(!document.hidden&&Date.now()-checkedAt>=5000)void refresh();};
  const online=()=>{if(!document.hidden)void refresh();};
  startCheck.current=()=>void refresh();
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(event==='INITIAL_SESSION')return;
   if(event==='SIGNED_OUT'){
    user=null;observedToken=undefined;inFlight?.abort();inFlight=undefined;clearTimeout(scheduled);clear(true);
    void clearPushLocally().catch(()=>{});
    return;
   }
   if(!session||user===session.user.id&&observedToken===session.access_token)return;
   if(user!==undefined&&user!==session.user.id){
    inFlight?.abort();inFlight=undefined;clear(false);
   }
   user=session.user.id;observedToken=session.access_token;
   clearTimeout(scheduled);scheduled=setTimeout(()=>void refresh(),0);
  });
  void refresh();
  const timer=setInterval(focus,30000);
  window.addEventListener('focus',focus);window.addEventListener('online',online);window.addEventListener('offline',offline);
  window.addEventListener('oomniah-authority-recheck',online);
  return()=>{
   disposed=true;inFlight?.abort();clearTimeout(scheduled);clearInterval(timer);subscription.unsubscribe();
   window.removeEventListener('focus',focus);window.removeEventListener('online',online);window.removeEventListener('offline',offline);
   window.removeEventListener('oomniah-authority-recheck',online);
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
 return <AuthoritySessionContext.Provider value={context}><AuthorityCredentialContext.Provider value={accessToken}>{context.owner&&area==='admin'&&pathname.startsWith('/control/platform')?<PwaIdentity kind="admin"/>:agent&&pathname.startsWith('/workspace/agent')?<PwaIdentity kind="agent"/>:null}<SalesAlerts/>{unverified&&<div className="aw-session-recheck" role="alert" dir="rtl">{error} <button type="button" onClick={reload}>إعادة التحقق</button></div>}<AgentSessionRecheckContext.Provider value={unverified?{error,retry:reload}:null}><div inert={unverified||undefined} onSubmitCapture={e=>{if(unverified){e.preventDefault();e.stopPropagation();}}} key={context.user_id}>{children}</div></AgentSessionRecheckContext.Provider></AuthorityCredentialContext.Provider></AuthoritySessionContext.Provider>;
}

export function AuthoritySalesBoundary({children}:{children:ReactNode}){return <AuthorityBoundary area="sales">{children}</AuthorityBoundary>;}

export function AuthorityAdminBoundary({children}:{children:ReactNode}){
 return <AuthorityBoundary area="admin">{children}</AuthorityBoundary>;
}
export function AuthorityAgentBoundary({children,area}:{children:ReactNode;area:'account'|'notifications'|'finance'|'pos'|'sales'}){
 return <AuthorityBoundary area={area}>{children}</AuthorityBoundary>;
}
