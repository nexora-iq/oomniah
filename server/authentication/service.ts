import {createClient} from '@supabase/supabase-js';
import {gatewayTargetAllowed} from '../runtime/target.ts';
import {isOwnerReviewSupabaseOrigin} from '../../src/development/local-supabase.ts';
import {brevoMailer,type AuthMailer,type AuthPurpose} from './mail.ts';
import {productionSmtpMailer} from './smtp.mjs';
import {boundedRequest,requestFailure} from '../../src/shared/requestReliability.ts';

type Env=(key:string)=>string|undefined;
export type AuthContext={user_id?:string;kind?:'owner'|'staff'|'agent';status?:string;complete:boolean;reason?:string;email_verified?:boolean;requires_mfa?:boolean;native_aal?:string;surfaces?:string[]};
export type AuthActor={id:string;email:string;session:string;bearer:string;context:AuthContext};
export class AuthFailure extends Error{code:string;status:number;retryAfter?:number;constructor(code:string,status=400,retryAfter?:number){super(code);this.code=code;this.status=status;this.retryAfter=retryAfter;}}
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const safe=(error:unknown)=>error instanceof Error&&/^AUTH_[A-Z0-9_]{2,70}$/.test(error.message)?error.message:'AUTH_REQUEST_FAILED';
function data<T>(result:{data:T;error:unknown}):T{if(result.error)throw new AuthFailure('AUTH_REQUEST_FAILED',403);return result.data;}
const rejectedSessionCodes=new Set(['AUTH_LOGIN_REQUIRED','AUTH_SESSION_REVOKED']);
const expiredBearerCodes=new Set(['PGRST301','PGRST303']);
const authFetch:typeof fetch=(input,init)=>boundedRequest(signal=>fetch(input,{...init,signal}),9500,init?.signal??undefined);
export function randomCode(){const bytes=new Uint32Array(1);do{crypto.getRandomValues(bytes);}while(bytes[0]>=4294000000);return String(bytes[0]%1000000).padStart(6,'0');}
export async function mac(secret:string,parts:string[]){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(JSON.stringify(parts)))),b=>b.toString(16).padStart(2,'0')).join('');
}

export function authenticationService(env:Env,override?:AuthMailer){
 const base=env('SUPABASE_URL')??'',anon=env('SUPABASE_ANON_KEY')??'',service=env('SUPABASE_SERVICE_ROLE_KEY')??'',secret=env('AUTH_OTP_HMAC_KEY')??'';
 const enabled=gatewayTargetAllowed(env,'AUTH')&&!!anon&&!!service&&secret.length>=32;
 const local=env('AUTH_ENVIRONMENT')==='isolated-local'&&env('OOMNIAH_LOCAL_READY')==='1'&&isOwnerReviewSupabaseOrigin(base);
 if(override&&!local)throw Error('AUTH_LOCAL_PROVIDER_FORBIDDEN');
 const mail=override??(env('AUTH_ENVIRONMENT')==='approved-production'
  ?productionSmtpMailer(env)
  :brevoMailer(env('BREVO_API_KEY')??'',env('AUTH_EMAIL_BRAND_ORIGIN')??env('AUTH_WEB_ORIGIN')));
 const client=(token=anon)=>createClient(base,anon,{...options,global:{fetch:authFetch,headers:{Authorization:'Bearer '+token}}});
 const admin=()=>createClient(base,service,{...options,global:{fetch:authFetch}});
 async function command(actor:AuthActor,action:string,input:Record<string,unknown>){
  const result=await admin().rpc('oomniah_auth_service_v1',{p_action:action,p_actor:actor.id,p_session:actor.session,p_input:input});
  if(result.error){
   const problem=requestFailure({...result.error,status:result.status});
   if(problem.kind==='limited')throw new AuthFailure('AUTH_RATE_LIMITED',429,2);
   if(problem.kind==='temporary')throw new AuthFailure('AUTH_BACKEND_UNAVAILABLE',503);
   throw new AuthFailure('AUTH_REQUEST_FAILED',403);
  }
  if(result.data?.error)throw new AuthFailure(result.data.error,result.data.error==='AUTH_RATE_LIMITED'||result.data.error==='AUTH_RESEND_WAIT'?429:403,result.data.retry_after);
  return result.data;
 }
 async function actor(request:Request):Promise<AuthActor>{
  if(!enabled)throw new AuthFailure('AUTH_BACKEND_UNAVAILABLE',503);
  const bearer=request.headers.get('Authorization')?.match(/^Bearer ([^\s]{20,12000})$/)?.[1];
  if(!bearer)throw new AuthFailure('AUTH_LOGIN_REQUIRED',401);
  const c=client(bearer),u=await c.auth.getUser(bearer);
  if(u.error){
   const problem=requestFailure(u.error);
   if(problem.kind==='limited')throw new AuthFailure('AUTH_RATE_LIMITED',429,2);
   if(problem.kind==='temporary'||!u.error.status)throw new AuthFailure('AUTH_BACKEND_UNAVAILABLE',503);
   throw new AuthFailure('AUTH_LOGIN_REQUIRED',401);
  }
  if(!u.data.user?.id||!u.data.user.email)throw new AuthFailure('AUTH_LOGIN_REQUIRED',401);
  // Never use unverified claims or user-editable metadata as proof.
  let session='';try{session=JSON.parse(atob(bearer.split('.')[1].replaceAll('-','+').replaceAll('_','/'))).session_id;}catch{}
  if(!uuid.test(session))throw new AuthFailure('AUTH_SESSION_REVOKED',401);
  const context=await c.rpc('oomniah_auth_session_v1');
  if(context.error){
   if(context.status===429)throw new AuthFailure('AUTH_RATE_LIMITED',429,2);
   if(expiredBearerCodes.has(context.error.code))throw new AuthFailure('AUTH_BEARER_STALE',401);
   if(rejectedSessionCodes.has(context.error.code)||rejectedSessionCodes.has(context.error.message))throw new AuthFailure('AUTH_SESSION_REVOKED',401);
   throw new AuthFailure('AUTH_BACKEND_UNAVAILABLE',503);
  }
  if(typeof context.data?.complete!=='boolean')throw new AuthFailure('AUTH_BACKEND_UNAVAILABLE',503);
  if(context.data.user_id&&context.data.user_id!==u.data.user.id)throw new AuthFailure('AUTH_SESSION_REVOKED',401);
  return {id:u.data.user.id,email:u.data.user.email,session,bearer,context:context.data};
 }
 const complete=(a:AuthActor)=>{if(!a.context.complete)throw new AuthFailure(a.context.reason??'AUTH_SESSION_REQUIRED',403);};
 async function requestCode(a:AuthActor,purpose:AuthPurpose,source:string){
  const id=crypto.randomUUID(),code=randomCode(),sourceHash=await mac(secret,['source',source]);
  const hash=await mac(secret,[a.id,a.session,purpose,id,code]);
  const challenge=await command(a,'begin',{id,purpose,mac:hash,source:sourceHash});
  if(challenge.email!==a.email)throw new AuthFailure('AUTH_SESSION_REVOKED',403);
  try{await mail.send({id,to:challenge.email,purpose,code});}
  catch(e){await command(a,'delivery',{id,success:false}).catch(()=>{});throw new AuthFailure(safe(e)==='AUTH_SENDER_UNVERIFIED'?'AUTH_SENDER_UNVERIFIED':'AUTH_MAIL_UNAVAILABLE',503);}
  await command(a,'delivery',{id,success:true});
  return {id,expires_in:300,resend_after:60};
 }
 async function verify(a:AuthActor,id:string,purpose:AuthPurpose,code:string,source:string){
  if(!uuid.test(id)||!/^\d{6}$/.test(code))throw new AuthFailure('AUTH_CODE_INVALID');
  return command(a,'verify',{id,purpose,mac:await mac(secret,[a.id,a.session,purpose,id,code]),source:await mac(secret,['source',source])});
 }
 async function password(a:AuthActor,id:string,current:string,next:string){
  complete(a);if(!uuid.test(id)||typeof current!=='string'||current.length>128||typeof next!=='string'||new TextEncoder().encode(next).length<12||new TextEncoder().encode(next).length>72)throw new AuthFailure('AUTH_PASSWORD_INVALID');
  // Supabase Auth verifies the existing password; this temporary real session
  // never receives email approval and is closed locally, not globally.
  const check=createClient(base,anon,options);const signed=await check.auth.signInWithPassword({email:a.email,password:current});
  try{if(signed.error||signed.data.user?.id!==a.id)throw new AuthFailure('AUTH_CURRENT_PASSWORD_INVALID',403);}
  finally{if(signed.data.session)await check.auth.signOut({scope:'local'});}
  await command(a,'prepare_password',{id,password:next});
  try{const updated=await admin().auth.admin.updateUserById(a.id,{password:next});if(updated.error)throw new AuthFailure('AUTH_PASSWORD_UPDATE_FAILED');}
  catch(e){await command(a,'cancel_password',{}).catch(()=>{});throw e;}
  return {ok:true};
 }
 async function enroll(a:AuthActor){
  const label='OOMNIA '+crypto.randomUUID();await command(a,'prepare_enroll',{label});
  const response=await fetch(base+'/auth/v1/factors',{method:'POST',headers:{apikey:anon,Authorization:'Bearer '+a.bearer,'Content-Type':'application/json'},body:JSON.stringify({factor_type:'totp',friendly_name:label}),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new AuthFailure('AUTH_MFA_ENROLL_FAILED');
  const r=await response.json(),svg=r.totp?.qr_code;
  if(!uuid.test(r.id)||typeof svg!=='string'||svg.length>1024*1024||!svg.includes('<svg'))throw new AuthFailure('AUTH_MFA_ENROLL_FAILED');
  // The native HTTP endpoint returns SVG markup; <img> needs a data URL.
  // Keep the setup secret inside the QR, outside logs and application storage.
  return {id:r.id,totp:{qr_code:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}};
 }
 async function recoverMfa(a:AuthActor,target:string,revision:string,reason:string){
  complete(a);if(!uuid.test(target)||typeof reason!=='string')throw new AuthFailure('AUTH_MFA_RECOVERY_DENIED',403);
  const approval=await client(a.bearer).rpc('oomniah_auth_mfa_recovery_v1',{p_target:target,p_revision:revision,p_reason:reason});
  if(approval.error||approval.data?.target!==target)throw new AuthFailure('AUTH_MFA_RECOVERY_DENIED',403);
  const factors=await admin().auth.admin.mfa.listFactors({userId:target});
  if(factors.error)throw new AuthFailure('AUTH_MFA_RECOVERY_FAILED');
  for(const factor of factors.data.factors){const removed=await admin().auth.admin.mfa.deleteFactor({userId:target,id:factor.id});if(removed.error)throw new AuthFailure('AUTH_MFA_RECOVERY_FAILED');}
  const finished=await admin().rpc('oomniah_auth_finish_mfa_v1',{p_actor:a.id,p_session:a.session,p_target:target});data(finished);
  return {ok:true};
 }
 return {enabled,actor,requestCode,verify,password,enroll,recoverMfa,complete};
}
export type AuthenticationService=ReturnType<typeof authenticationService>;
