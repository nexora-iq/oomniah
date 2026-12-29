import {brevoTransport} from '../authentication/mail.ts';
import type { Dependencies, Actor } from './handler.ts';
import { UnavailableIdentityAdapter } from './provider.ts';
import { PRIVATE_BUCKET } from './security.ts';
import { createClient } from '@supabase/supabase-js';
import { gatewayTargetAllowed } from '../runtime/target.ts';
import { cloudflareAdminOrigin, cloudflareAgentOrigin, cloudflareOrigin } from '../../src/routing/production.ts';
import { boundedRequest,requestFailure } from '../../src/shared/requestReliability.ts';

type Env = (name:string)=>string|undefined;
export function supabaseDependencies(env:Env):Dependencies {
 const base=env('SUPABASE_URL')||'',service=env('SUPABASE_SERVICE_ROLE_KEY')||'',anon=env('SUPABASE_ANON_KEY')||'';
 const origin=env('ONBOARDING_WEB_ORIGIN')||'http://127.0.0.1:5173';
 const validProject=gatewayTargetAllowed(env,'ONBOARDING',origin);
 const enabled=validProject&&!!service&&!!anon&&!!env('ONBOARDING_ENCRYPTION_KEY')&&!!env('ONBOARDING_RATE_KEY');
 const client=(key:string)=>{if(!enabled)throw new Error('SERVER_CONFIGURATION_REQUIRED');return createClient(base,key,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
  global:{fetch:(input,init)=>boundedRequest(signal=>fetch(input,{...init,signal}),12000,init?.signal??undefined)},
 });};
 async function call(path:string,body?:unknown,bearer=service,method=body===undefined?'GET':'POST') {
  if(!enabled)throw new Error('SERVER_CONFIGURATION_REQUIRED');
  const response=await fetch(base+path,{method,headers:{apikey:bearer===service?service:anon,Authorization:`Bearer ${bearer}`,'Content-Type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){
   const problem=requestFailure({status:response.status,code:data.code});
   if(problem.kind==='limited')throw Error('RATE_LIMITED');
   if(problem.kind==='temporary')throw Error('AUTH_BACKEND_UNAVAILABLE');
   const code=String(data.message||'');
   throw new Error(/^[A-Z][A-Z0-9_]{2,80}$/.test(code)?code:'AUTH_OR_DATABASE_REQUEST_FAILED');
  }
  return data;
 }
 const send=brevoTransport(env('BREVO_API_KEY')??'');
 const verifiedSessions=new WeakMap<Request,{user:string;id:string}>();
 return {
  enabled,origin,encryptionKey:env('ONBOARDING_ENCRYPTION_KEY')||'',rateKey:env('ONBOARDING_RATE_KEY')||'',identity:new UnavailableIdentityAdapter(),
  async mailLink(email,link,kind){
   const subject=kind==='guardian'?'مراجعة موافقة ولي الأمر في أمنية':'رابط إعداد حساب وكيل أمنية';
   const expires=kind==='guardian'?'24 ساعة':'15 دقيقة من تجهيزه';
   await send(email,{subject,textContent:subject+'\n\n'+link+'\n\nالرابط خاص بك وصالح لمدة '+expires+'.\nأمنية | OOMNIA'},['oomniah-agent',kind]);
  },
  async mailGuardianCode(email,code){
   await send(email,{subject:'رمز التحقق لموافقة ولي الأمر',textContent:'رمز التحقق الخاص بك '+code+'\nينتهي خلال 10 دقائق. أدخله في صفحة موافقة ولي الأمر.\nأمنية | OOMNIA'},['oomniah-agent','guardian-verification']);
  },
  async mailEnrollmentCode(email,code){
   await send(email,{subject:'رمز التحقق من بريد وكيل أمنية',textContent:'رمز التحقق الخاص بك '+code+'\nينتهي خلال خمس دقائق. أدخله في صفحة الانضمام.\nأمنية | OOMNIA'},['oomniah-agent','enrollment-verification']);
  },
  async actor(request):Promise<Actor|null>{
   const bearer=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];if(!bearer)return null;
   const result=await client(anon).auth.getUser(bearer);
   if(result.error){
    const problem=requestFailure(result.error);
    if(problem.kind==='limited')throw Error('RATE_LIMITED');
    if(problem.kind==='temporary'||!result.error.status)throw Error('AUTH_BACKEND_UNAVAILABLE');
    throw Error('LOGIN_REQUIRED');
   }
   if(!result.data.user)throw Error('LOGIN_REQUIRED');
   const user=result.data.user;
   // AAL is read only AFTER Auth verifies this exact signed bearer via getUser.
   let aal2=false;try{const s=bearer.split('.')[1].replaceAll('-','+').replaceAll('_','/');aal2=JSON.parse(atob(s)).aal==='aal2';}catch{}
   const verified=await call('/rest/v1/rpc/oomniah_auth_session_v1',{},bearer);if(verified?.complete!==true)throw new Error('AUTH_SESSION_REQUIRED');
   verifiedSessions.set(request,{user:user.id,id:JSON.parse(atob(bearer.split('.')[1].replaceAll('-','+').replaceAll('_','/'))).session_id});
   return {id:user.id,email:(user.email||'').toLowerCase(),emailVerified:!!user.email_confirmed_at,aal2};
  },
  reviewRpc:async(request,action,data={})=>{
   const bearer=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
   if(!bearer)throw new Error('LOGIN_REQUIRED');
   // The gateway's getUser verified this bearer. Never replace human identity by service authority.
   if(action==='staff_document')return call('/rest/v1/rpc/oomniah_staff_document_v1',{p_revision:data.revision,p_target:data.target,p_invite:data.invite,p_action:data.action,p_input:data.input},bearer);
   if(action==='staff_invite'){const b=data as {revision:string;request_id:string;action:string;input:unknown};return call('/rest/v1/rpc/oomniah_staff_invite_v1',{p_revision:b.revision,p_request:b.request_id,p_action:b.action,p_input:b.input},bearer);}
   if(action.startsWith('preaccount_'))return call('/rest/v1/rpc/oomniah_agent_preaccount_review_v1',{p_revision:data.revision,p_action:action.slice(11),p_data:Object.fromEntries(Object.entries(data).filter(([k])=>k!=='revision'))},bearer);
   if(action.startsWith('enrollment_invite_')||action.startsWith('enrollment_review_')){
    const target=action.startsWith('enrollment_invite_')?'invite':'review';
    return call('/rest/v1/rpc/oomniah_enrollment_'+target+'_v1',{p_revision:data.revision,p_action:action.slice(('enrollment_'+target+'_').length),p_data:data},bearer);
   }
   if(action.startsWith('guardian03_'))return call('/rest/v1/rpc/oomniah_agent_guardian_admin_v2',{p_revision:data.revision,p_action:action.slice(11),p_data:Object.fromEntries(Object.entries(data).filter(([k])=>k!=='revision'))},bearer);
   if(action==='lifecycle')return call('/rest/v1/rpc/oomniah_agent_lifecycle_v2',{p_data:data},bearer);
   return call('/rest/v1/rpc/oomniah_agent_review_v2',{p_action:action,p_data:data},bearer);
  },
  rpc:(action,actor,data={},request)=>{const verifiedSession=request&&verifiedSessions.get(request);if(action.startsWith('enrollment_'))return call('/rest/v1/rpc/oomniah_enrollment_service_v1',{p_action:action.slice('enrollment_'.length),p_data:data});if(action.startsWith('guardian03_'))return call('/rest/v1/rpc/oomniah_agent_guardian_service_v2',{p_action:action.slice(11),p_data:data});if(action.startsWith('staff_'))return call('/rest/v1/rpc/oomniah_staff_registration_v1',{p_action:action.slice(6),p_hash:data.hash,p_request:data.request_id??null,p_user:data.user_id??null});if(actor&&verifiedSession?.user!==actor)throw new Error('AUTH_SESSION_REQUIRED');return call('/rest/v1/rpc/oomniah_agent_service_v1',{p_action:action,p_actor:actor,p_data:actor?{...data,_verified_session:verifiedSession!.id}:data});},
  auth:{
   async create(email,password,registrationId,kind){const r=await client(service).auth.admin.createUser({email,password,email_confirm:kind==='verified-agent',app_metadata:kind==='staff'?{oomniah_staff_registration_id:registrationId,...(env('AUTH_ENVIRONMENT')==='isolated-local'&&email.endsWith('@oomniah.test')?{oomniah_environment:'isolated-local'}:{})}:{oomniah_registration_id:registrationId,...(env('AUTH_ENVIRONMENT')==='isolated-local'&&email.endsWith('@oomniah.test')?{oomniah_environment:'isolated-local'}:{})}});if(r.error||!r.data.user)throw new Error('AUTH_ACCOUNT_UNCONFIRMED');return r.data.user.id;},
   async resend(email,kind){
    const staff=kind==='staff';
    const destination=cloudflareOrigin(origin)?staff?cloudflareAdminOrigin:cloudflareAgentOrigin:origin;
    const r=await client(anon).auth.resend({type:'signup',email,options:{emailRedirectTo:destination+(staff?'/auth/sign-in':'/agent/account')}});
    if(r.error)throw new Error('CONFIRMATION_DELIVERY_UNAVAILABLE');
   },
   async recoveryHash(userId){
    const admin=client(service);const u=await admin.auth.admin.getUserById(userId);if(u.error||!u.data.user?.email||!u.data.user.email_confirmed_at)throw new Error('RECOVERY_ACCOUNT_UNAVAILABLE');
    const link=await admin.auth.admin.generateLink({type:'recovery',email:u.data.user.email});
    if(link.error||!link.data.properties?.hashed_token||link.data.user?.id!==userId)throw new Error('RECOVERY_ACCOUNT_MISMATCH');return link.data.properties.hashed_token;
   },
   async reset(hash,password,expectedUserId,recoveryId){
    const recoveryClient=client(anon);const verified=await recoveryClient.auth.verifyOtp({token_hash:hash,type:'recovery'});
    if(verified.error||verified.data.user?.id!==expectedUserId||!verified.data.session)throw new Error('RECOVERY_ACCOUNT_MISMATCH');
    const sessionId=JSON.parse(atob(verified.data.session.access_token.split('.')[1].replaceAll('-','+').replaceAll('_','/'))).session_id;
    await call('/rest/v1/rpc/oomniah_auth_recovery_password_v1',{p_actor:expectedUserId,p_session:sessionId,p_recovery:recoveryId,p_password:password});
    const changed=await client(service).auth.admin.updateUserById(expectedUserId,{password});if(changed.error)throw new Error('PASSWORD_UPDATE_UNAVAILABLE');
    await recoveryClient.auth.signOut({scope:'global'}); // JWT expiry semantics still require staging review.
    return verified.data.user.id;
   },
  },
  storage:{
   async upload(path,bytes,mime='image/png'){const response=await fetch(base+'/storage/v1/object/'+PRIVATE_BUCKET+'/'+path,{method:'POST',
    headers:{apikey:service,Authorization:`Bearer ${service}`,'Content-Type':mime,'cache-control':'no-store','x-upsert':'false'},
    body:new Uint8Array(bytes),signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error('PRIVATE_UPLOAD_FAILED');},
   async remove(path){await call('/storage/v1/object/'+PRIVATE_BUCKET,{prefixes:[path]},service,'DELETE');},
   async sign(path,seconds){const result=await call('/storage/v1/object/sign/'+PRIVATE_BUCKET+'/'+path,{expiresIn:seconds});if(!result.signedURL)throw new Error('PRIVATE_VIEW_FAILED');return base+'/storage/v1'+result.signedURL;},
  },
  async captcha(token,action){
   const secret=env('TURNSTILE_SECRET_KEY');if(!secret||typeof token!=='string'||token.length>2048)return false;
   const response=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret,response:token}),signal:AbortSignal.timeout(10000)});
   const result=await response.json();return result.success===true&&result.action===action&&result.hostname===new URL(origin).hostname;
  },
 };
}
