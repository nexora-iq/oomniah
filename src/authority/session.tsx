import PwaIdentity from '../pwa/PwaIdentity';
import BlockedMessage from '../authentication/BlockedMessage';
import {clearPushLocally} from '../notifications/push';
import SalesAlerts from '../notifications/SalesAlerts';
import PageLoading from '../brand/PageLoading';
import {authRequest,type AuthContext} from '../authentication/api';
import {useEffect,useState,type ReactNode} from 'react';
import {Link, Navigate, useLocation} from 'react-router-dom';
import {supabase} from '../supabase';
import type {AuthorityContext} from './api';
import {authorityApi,hasAdminWorkspace,AuthoritySessionContext,AgentSessionRecheckContext} from './client';
import '../agent-onboarding/agent.css';
import AdminMfa from '../agent-onboarding/AdminMfa';
import {agentOverviewPath, signInPath} from '../routing/paths';
import AccessIssue from './AccessIssue';

function useRouteAuthority(keepAdminOnTransientError:boolean,keepAgentOnTransientError:boolean){
 const [context,setContext]=useState<AuthorityContext|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const [authentication,setAuthentication]=useState<AuthContext>();
 const [signedOut,setSignedOut]=useState(false);
 useEffect(()=>{let cancelled=false,sequence=0,currentUser:string|null=null,authRefresh:ReturnType<typeof setTimeout>|undefined;
  const refresh=async(block=false)=>{const current=++sequence;if(block)setContext(null);if(!keepAgentOnTransientError)setError('');try{
   const {data:{session},error:sessionError}=await supabase.auth.getSession();
   if(sessionError)throw sessionError;
   if(!session){
    if(!cancelled&&sequence===current){currentUser=null;setAuthentication(undefined);setContext(null);setSignedOut(true);}
    return;
   }
   const auth=await authRequest('session',undefined,AbortSignal.timeout(10000));if(!cancelled&&sequence===current)setAuthentication(auth);if(!auth.complete){if(!cancelled&&sequence===current){setContext(null);setSignedOut(false);}return;}
   const c=await authorityApi.context();if(c.user_id!==session.user.id)throw Error('تعذر مطابقة جلسة الحساب.');
   if(!cancelled&&sequence===current){currentUser=c.user_id;setSignedOut(false);setError('');setContext(previous=>JSON.stringify(previous)===JSON.stringify(c)?previous:c);return true;}
  }catch(failure){if(!cancelled&&sequence===current){const code=(failure as {code?:string})?.code??'';const revoked=['AUTHORITY_INVALID_RESPONSE','AUTHORITY_AAL2_REQUIRED','AUTHORITY_NOT_ACTIVE','AUTH_SESSION_REVOKED','AUTH_LOGIN_REQUIRED','AUTH_ACCOUNT_UNAVAILABLE','AUTH_ACCOUNT_BLOCKED'].includes(code);if(revoked||!keepAdminOnTransientError&&!keepAgentOnTransientError)setContext(null);setSignedOut(false);setError('تعذر التحقق من صلاحيات الحساب.');}}};
  void refresh(!keepAgentOnTransientError);const focus=()=>{if(navigator.onLine)void refresh();};window.addEventListener('focus',focus);
  const timer=setInterval(()=>{if(!document.hidden&&navigator.onLine)void refresh();},30000);
  const recheck=()=>void refresh().then(ok=>{if(!cancelled&&(!keepAgentOnTransientError||ok))window.dispatchEvent(new Event('oomniah-pwa-checked'));});window.addEventListener('oomniah-pwa-recheck',recheck);
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(event==='INITIAL_SESSION')return;
   if(event==='SIGNED_OUT')void clearPushLocally().catch(()=>{});
   const userChanged=(session?.user.id??null)!==currentUser;
   sequence++;clearTimeout(authRefresh);
   if(userChanged||!session){setContext(null);setAuthentication(undefined);}
   setSignedOut(event==='SIGNED_OUT');
   authRefresh=setTimeout(()=>void refresh(userChanged),0);
  });
  return()=>{cancelled=true;window.removeEventListener('focus',focus);clearInterval(timer);clearTimeout(authRefresh);window.removeEventListener('oomniah-pwa-recheck',recheck);subscription.unsubscribe();};
 },[retry,keepAdminOnTransientError,keepAgentOnTransientError]);
 return {context,error,signedOut,authentication,reload:()=>setRetry(x=>x+1)};
}

export function RouteNotice({title,children}:{title:string;children?:ReactNode}){
 return <AccessIssue title={title}>{children}</AccessIssue>;
}

function AuthorityBoundary({children,area}:{children:ReactNode;area:'admin'|'account'|'notifications'|'finance'|'pos'|'sales'}){
 const agent=area!=='admin'&&area!=='sales';
 const {pathname}=useLocation();
 const {context,error,signedOut,authentication,reload}=useRouteAuthority(area==='admin',agent);
 const unverified=agent&&!!error;
 if(signedOut)return <AccessIssue title="سجّل الدخول للمتابعة" description="تحتاج هذه المساحة إلى جلسة دخول فعّالة."><Link to={signInPath} className="om-access-primary">تسجيل الدخول</Link></AccessIssue>;
 if(authentication&&!authentication.complete){if(authentication.reason==='AUTH_ACCOUNT_BLOCKED')return <RouteNotice title="الحساب موقوف"><BlockedMessage/><p>العمليات مقفلة حتى مراجعة الإدارة.</p><Link to={signInPath}>تسجيل الدخول بحساب آخر</Link></RouteNotice>;if(authentication.reason==='AUTH_MFA_REQUIRED')return <RouteNotice title="أكمل التحقق الثنائي"><AdminMfa onVerified={reload}/></RouteNotice>;return <Navigate to={signInPath} replace/>;}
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
 return <AuthoritySessionContext.Provider value={context}>{context.owner&&area==='admin'&&pathname.startsWith('/control/platform')?<PwaIdentity kind="admin"/>:agent&&!unverified&&pathname.startsWith('/workspace/agent')?<PwaIdentity kind="agent"/>:null}<SalesAlerts/>{unverified&&<div className="aw-session-recheck" role="alert" dir="rtl">{error} <button type="button" onClick={reload}>إعادة التحقق</button></div>}<AgentSessionRecheckContext.Provider value={unverified?{error,retry:reload}:null}><div inert={unverified||undefined} onSubmitCapture={e=>{if(unverified){e.preventDefault();e.stopPropagation();}}} key={area==='admin'?context.user_id:context.user_id+':'+context.revision+':'+JSON.stringify(context.permissions)}>{children}</div></AgentSessionRecheckContext.Provider></AuthoritySessionContext.Provider>;
}

export function AuthoritySalesBoundary({children}:{children:ReactNode}){return <AuthorityBoundary area="sales">{children}</AuthorityBoundary>;}

export function AuthorityAdminBoundary({children}:{children:ReactNode}){
 return <AuthorityBoundary area="admin">{children}</AuthorityBoundary>;
}
export function AuthorityAgentBoundary({children,area}:{children:ReactNode;area:'account'|'notifications'|'finance'|'pos'|'sales'}){
 return <AuthorityBoundary area={area}>{children}</AuthorityBoundary>;
}
