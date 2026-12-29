import {cloudflareOrigin,cloudflareAgentOrigin,cloudflareAdminOrigin} from '../../src/routing/production.ts';
import {storeSocialHandle} from '../../src/website-cms/social.ts';
import {iraqiPhoneFields,invalidIraqiPhone,duplicateIraqiPhone,latinDigits} from '../../src/shared/contactValidation.ts';
import {validAccountPassword} from '../../src/authentication/passwordPolicy.ts';
import {validateGuardianVideo,MAX_GUARDIAN_VIDEO_BYTES} from './video.ts';
import {digest,keyedHash,seal,unseal,token,readBounded,validateDocument,MAX_DOCUMENT_BYTES} from './security.ts';
import type { IdentityAdapter } from './provider.ts';
import {enrollmentRoute} from './enrollment.ts';
import {requestFailure} from '../../src/shared/requestReliability.ts';

export interface Actor { id:string;email:string;emailVerified:boolean;aal2:boolean }
export interface Dependencies {
  enabled:boolean; origin:string; encryptionKey:string;rateKey:string;
  actor(request:Request):Promise<Actor|null>;
  rpc(action:string,actor:string|null,data?:any,request?:Request):Promise<any>;
  reviewRpc?(request:Request,action:string,data?:any):Promise<any>;
  auth:{create(email:string,password:string,registrationId:string,kind?:'staff'|'verified-agent'):Promise<string>;resend(email:string,kind?:'staff'):Promise<void>;
    recoveryHash(userId:string):Promise<string>;reset(hash:string,password:string,expectedUserId:string,recoveryId:string):Promise<string>};
  storage:{upload(path:string,bytes:Uint8Array,mime?:string):Promise<void>;remove(path:string):Promise<void>;sign(path:string,seconds:number):Promise<string>};
  mailLink?(email:string,link:string,kind:'setup'|'guardian'):Promise<void>;
  mailGuardianCode?(email:string,code:string):Promise<void>;
  mailEnrollmentCode?(email:string,code:string):Promise<void>;
  captcha(token:string,action:string):Promise<boolean>;identity:IdentityAdapter;
}
const genericRecovery={message:'تم إرسال طلبك للإدارة والدعم الفني، وسيتم التواصل معك قريباً'};
export function createAgentHandler(d:Dependencies) {
 const agentOrigin=cloudflareOrigin(d.origin)?cloudflareAgentOrigin:d.origin;
 const ownerOrigin=cloudflareOrigin(d.origin)?cloudflareAdminOrigin:d.origin;
 return async(request:Request):Promise<Response>=>{
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
   'Access-Control-Allow-Origin':d.origin,'Access-Control-Allow-Headers':'authorization,content-type,x-document-kind,x-application-token','Access-Control-Allow-Methods':'POST,GET,OPTIONS','Vary':'Origin'};
  const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
  if(request.headers.get('Origin')&&request.headers.get('Origin')!==d.origin)return reply({error:'ORIGIN_DENIED'},403);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(!d.enabled)return reply({error:'ONBOARDING_NOT_CONFIGURED'},503);
  try{
   const path=new URL(request.url).pathname.split('/agent-onboarding').pop()||'/';
   if(path==='/staff'||path.startsWith('/staff/')||path.startsWith('/admin/staff/'))return reply({error:'STAFF_AND_ROLE_MANAGEMENT_RETIRED'},410);
   if(!['GET','POST'].includes(request.method))return reply({error:'METHOD_NOT_ALLOWED'},405);
   const actor=await d.actor(request);
   const sensitive=path.startsWith('/admin/');
   if(sensitive&&(!actor||!actor.aal2))return reply({error:'ADMIN_MFA_REQUIRED'},403);
   // Human JWT continues into PostgreSQL; SQL checks current per-action authority.
   const human=(action:string,data:unknown={})=>{if(!d.reviewRpc)throw new Error('AUTHORITY_V2_NOT_CONNECTED');return d.reviewRpc(request,action,data);};
   const rpc=(action:string,user:string|null,data?:any)=>d.rpc(action,user,data,request);
   const json=async()=>JSON.parse(new TextDecoder().decode(await readBounded(request,65536))||'{}');
   const rate=async(action:string,identity:string)=>{
    const global=await rpc('rate',null,{action:'global',bucket:await keyedHash(d.rateKey,'global')});
    const local=await rpc('rate',null,{action,bucket:await keyedHash(d.rateKey,action+':'+identity)});
    if(!global.allowed||!local.allowed)throw new Error('RATE_LIMITED');
   };
   if(path.startsWith('/enrollment/')||path.startsWith('/admin/enrollment/'))
    return await enrollmentRoute({path,request,deps:d,actor,agentOrigin,json,reply,rate,human,rpc});
   const recoveryId=(value:unknown)=>{
    if(typeof value!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value))throw new Error('INVALID_RECOVERY_ID');
    return value;
   };
   const storedRecovery=async(id:string)=>{
    const saved=await human('recovery_admin10_request',{id});
    if(!saved)throw new Error('RECOVERY_UNAVAILABLE');
    if(saved.target_user||!['submitted','under_review'].includes(saved.state)
      ||saved.encrypted_request?.source==='admin_profile_v1')return {id};
    return {id,stored_hints:await unseal(d.encryptionKey,saved.encrypted_request,'recovery-request')};
   };
   const issueRecovery=async(input:{id?:string;profile?:string;stored_hints?:unknown},requestId:string)=>{
    const intent={...input,request_id:requestId};
    const target=await rpc('recovery_admin10_prepare',actor!.id,intent);
    const aad='recovery:'+target.id+':'+target.user_id;
    if(target.encrypted){
     const saved=await unseal(d.encryptionKey,target.encrypted,aad);
     return reply({link:agentOrigin+'/account/reset#recovery='+saved.raw,expires_at:target.expires_at});
    }
    const raw=token();
    const bound={id:target.id,request_id:requestId};
    let encrypted:unknown;
    try{
     const authHash=await d.auth.recoveryHash(target.user_id);
     encrypted=await seal(d.encryptionKey,{authHash,raw},aad);
    }catch(error){
     await rpc('recovery_admin10_release',actor!.id,bound).catch(()=>{});
     throw error;
    }
    const result=await rpc('recovery_admin10_issue',actor!.id,{...bound,hash:await digest(raw),encrypted});
    return reply({link:agentOrigin+'/account/reset#recovery='+raw,expires_at:result.expires_at});
   };
   if(path.startsWith('/admin/staff/documents')){
    if(!actor)throw Error('LOGIN_REQUIRED');const u=new URL(request.url);
    if(path==='/admin/staff/documents'&&request.method==='GET')return reply(await human('staff_document',{revision:u.searchParams.get('revision'),target:u.searchParams.get('target'),invite:u.searchParams.get('invite')==='1',action:'list',input:{}}));
    if(path==='/admin/staff/documents/view'&&request.method==='POST'){const b=await json(),doc=await human('staff_document',{revision:b.revision,target:b.target,invite:b.invite===true,action:'view',input:{id:b.id}});return reply({url:await d.storage.sign(doc.path,30),expires_in:30});}
    if(path==='/admin/staff/documents/upload'&&request.method==='POST'){
     await rate('invite',actor.id);const id=crypto.randomUUID(),kind=request.headers.get('x-document-kind'),args={revision:u.searchParams.get('revision'),target:u.searchParams.get('target'),invite:u.searchParams.get('invite')==='1'};
     const authorization=await human('staff_document',{...args,action:'prepare',input:{id,kind}});
     const bytes=await validateDocument(await readBounded(request,MAX_DOCUMENT_BYTES),request.headers.get('Content-Type')||'');await d.storage.upload(authorization.path,bytes);
     try{return reply(await human('staff_document',{...args,action:'commit',input:{id,kind,sha256:await digest(bytes),size:bytes.length}}),201);}
     catch(e){await d.storage.remove(authorization.path).catch(()=>{});throw e;}
    }
   }
   if((path==='/admin/staff/invites'||path==='/admin/staff/invites/reissue')&&request.method==='POST'){
    const b=await json();if(!actor)throw Error('LOGIN_REQUIRED');await rate('invite',actor.id);
    const raw=token(),requestId=b.request_id;if(typeof requestId!=='string'||!/^[a-f0-9-]{36}$/.test(requestId))throw Error('STAFF_INPUT_INVALID');
    const encrypted=await seal(d.encryptionKey,raw,'staff-invite:'+actor.id+':'+requestId);
    const value=await human('staff_invite',{revision:b.revision,request_id:requestId,action:path.endsWith('/reissue')?'reissue':'create',input:{...(path.endsWith('/reissue')?{id:b.id,role_version:b.role_version}:{}),email:b.email,name:b.name,phone:b.phone,job_title:b.job_title,joined_on:b.joined_on,role_id:b.role_id,permissions:b.permissions,dob:b.dob,second_phone:b.second_phone,address:b.address,...(b.salary?{salary:b.salary}:{}),hash:await digest(raw),encrypted_token:encrypted}});
    const recovered=await unseal(d.encryptionKey,value.encrypted_token,'staff-invite:'+actor.id+':'+requestId);
    return reply({id:value.id,expires_at:value.expires_at,link:ownerOrigin+'/staff/join#invite='+recovered},201);
   }
   if(path==='/staff/open'&&request.method==='POST'){
    const b=await json();if(!/^[a-f0-9]{64}$/.test(b.token||''))throw Error('INVITE_UNAVAILABLE');await rate('invite',b.token);
    return reply(await rpc('staff_open',null,{hash:await digest(b.token)}));
   }
   if(path==='/staff/register'&&request.method==='POST'){
    const b=await json();if(!/^[a-f0-9]{64}$/.test(b.token||'')||typeof b.password!=='string'||new TextEncoder().encode(b.password).length<12||new TextEncoder().encode(b.password).length>72||b.password!==b.confirm_password)throw Error('INVALID_REGISTRATION');
    await rate('registration',b.token);if(!await d.captcha(b.captcha,'staff_registration'))throw Error('CHALLENGE_REQUIRED');
    const hash=await digest(b.token),app=await rpc('staff_reserve',null,{hash,request_id:b.request_id});if(app.completed)return reply({state:'registered',recovered:true});
    let uid=app.user_id;if(!uid){try{uid=await d.auth.create(app.email,b.password,app.id,'staff');}catch{const found=await rpc('staff_reserve',null,{hash,request_id:b.request_id});uid=found.user_id;if(!uid)throw Error('REGISTRATION_REQUIRES_SUPPORT');}}
    await rpc('staff_bind',null,{hash,request_id:b.request_id,user_id:uid});
    let confirmationSent=false;try{await d.auth.resend(app.email,'staff');confirmationSent=true;}catch{}
    return reply({state:'registered',confirmation_sent:confirmationSent},201);
   }

   if(path==='/preaccount/begin'&&request.method==='POST'){
    const b=await json();if(!/^[a-f0-9]{64}$/.test(b.token||''))throw Error('INVITE_UNAVAILABLE');await rate('registration',b.token);if(!await d.captcha(b.captcha,'agent_registration'))throw Error('CHALLENGE_REQUIRED');
    const capability=token(),{token:raw,captcha:_,...fields}=b;const r=await rpc('pre_begin',null,{...iraqiPhoneFields(fields,true),hash:await digest(raw),cap_hash:await digest(capability)});return reply({...r,capability,expires_in:86400},201);
   }
   if(path==='/preaccount/documents'&&request.method==='POST'){
    const cap=request.headers.get('x-application-token')||'',kind=request.headers.get('x-document-kind')||'',mime=(request.headers.get('content-type')||'').split(';')[0];if(!/^[a-f0-9]{64}$/.test(cap))throw Error('APPLICATION_UPLOAD_UNAVAILABLE');await rate('invite','pre-doc:'+cap);
    if(!kind||kind==='guardian_consent_video')throw Error('GUARDIAN_VERIFICATION_REQUIRED');
    const auth=await rpc('pre_document_prepare',null,{hash:await digest(cap),kind,mime});
    const bytes=await validateDocument(await readBounded(request,MAX_DOCUMENT_BYTES),mime),id=crypto.randomUUID(),objectPath=auth.application_id+'/'+id+auth.extension;
    await d.storage.upload(objectPath,bytes,mime);const r=await rpc('pre_document_commit',null,{hash:await digest(cap),id,kind,mime,path:objectPath,size:bytes.length,sha256:await digest(bytes)});return reply(r,201);
   }
   if(path==='/preaccount/resume'&&request.method==='POST'){const b=await json();if(!/^[a-f0-9]{64}$/.test(b.capability||''))throw Error('APPLICATION_UPLOAD_UNAVAILABLE');await rate('invite',b.capability);return reply(await rpc('pre_resume',null,{hash:await digest(b.capability)}));}
   if(path==='/preaccount/agreement'&&request.method==='POST'){
    const b=await json();
    if(!/^[a-f0-9]{64}$/.test(b.capability||''))throw Error('APPLICATION_UPLOAD_UNAVAILABLE');
    await rate('registration',b.capability);
    return reply(await rpc('pre_agreement_accept',null,{hash:await digest(b.capability),version:b.version,accepted:b.accepted}));
   }
   if(path==='/admin/preaccount/resume'&&request.method==='POST'){const b=await json(),raw=token();await human('preaccount_resume',{...b,hash:await digest(raw)});return reply({link:agentOrigin+'/agent/join#continue='+raw,expires_in:86400});}
   if(path==='/preaccount/submit'&&request.method==='POST'){const b=await json();if(!/^[a-f0-9]{64}$/.test(b.capability||''))throw Error('APPLICATION_UPLOAD_UNAVAILABLE');await rate('registration',b.capability);return reply(await rpc('pre_submit',null,{hash:await digest(b.capability)}));}
   if(path==='/admin/preaccount/accept'&&request.method==='POST'){
    const b=await json(),raw=token(),encrypted=await seal(d.encryptionKey,raw,'preaccount:'+b.application_id);await human('preaccount_accept',{...b,hash:await digest(raw),encrypted});return reply({link:agentOrigin+'/agent/join#setup='+raw,expires_in:900});
   }
   if(path==='/admin/preaccount/status'&&request.method==='POST')return reply(await human('preaccount_status',await json()));
   if(path==='/admin/preaccount/send'&&request.method==='POST'){
    const b=await json();
    const setup=await human('preaccount_setup_mail',{revision:b.revision,application_id:b.application_id});
    await rate('invite','setup-delivery:'+b.application_id);
    if(!d.mailLink)throw Error('CONFIRMATION_DELIVERY_UNAVAILABLE');
    const raw=await unseal(d.encryptionKey,setup.encrypted,'preaccount:'+b.application_id);
    if(typeof raw!=='string'||!/^[a-f0-9]{64}$/.test(raw))throw Error('SETUP_LINK_UNAVAILABLE');
    await d.mailLink(setup.email,agentOrigin+'/agent/join#setup='+raw,'setup');
    return reply({sent:true});
   }
   if(path==='/preaccount/resend'&&request.method==='POST'){
    const b=await json();
    if(!/^[a-f0-9]{64}$/.test(b.token||''))throw Error('SETUP_LINK_UNAVAILABLE');
    await rate('registration','setup-confirmation:'+b.token);
    const claim=await rpc('pre_setup_mail_address',null,{hash:await digest(b.token)});
    if(!claim.completed||!claim.email)throw Error('SETUP_LINK_UNAVAILABLE');
    await d.auth.resend(claim.email);
    return reply({sent:true});
   }
   if(path.startsWith('/guardian/')){
    if(request.method!=='POST')return reply({error:'METHOD_NOT_ALLOWED'},405);
    if(request.headers.has('Authorization'))throw Error('GUARDIAN_VERIFICATION_REQUIRED');
    if(path==='/guardian/evidence'){
     const session=request.headers.get('x-application-token')||'';
     if(!/^[a-f0-9]{64}$/.test(session))throw Error('GUARDIAN_VERIFICATION_REQUIRED');
     await rate('invite','guardian-session:'+session);
     const kind=request.headers.get('x-document-kind'),mime=(request.headers.get('content-type')||'').split(';')[0];
     const input={session:await digest(session),kind,mime,id:crypto.randomUUID()};
     const {path:objectPath}=await rpc('guardian03_prepare',null,input);
     const video=kind==='guardian_consent_video';
     let bytes=await readBounded(request,video?MAX_GUARDIAN_VIDEO_BYTES:MAX_DOCUMENT_BYTES);
     if(video)validateGuardianVideo(bytes,mime);
     else if(mime==='application/pdf'){
      const decoder=new TextDecoder();
      if(!/^%PDF-[12]\.\d/.test(decoder.decode(bytes.subarray(0,12)))
       ||!/%%EOF\s*$/.test(decoder.decode(bytes.subarray(-2048))))throw Error('INVALID_GUARDIAN_PDF');
     }else bytes=await validateDocument(bytes,mime);
     await d.storage.upload(objectPath,bytes,mime);
     return reply(await rpc('guardian03_commit',null,{...input,path:objectPath,size:bytes.length,sha256:await digest(bytes)}),201);
    }
    const b=await json();
    if(path==='/guardian/challenge'||path==='/guardian/verify'){
     if(typeof b.token!=='string'||!/^[a-f0-9]{64}$/.test(b.token))throw Error('GUARDIAN_LINK_UNAVAILABLE');
     await rate('invite','guardian-link:'+b.token);
     const hash=await digest(b.token);
     if(path==='/guardian/verify'){
      const code=latinDigits(String(b.code??'')).trim(),session=token();
      if(!/^\d{6}$/.test(code))throw Error('GUARDIAN_CODE_INVALID');
      const verified=await rpc('guardian03_verify',null,{hash,code_hash:await keyedHash(d.rateKey,'guardian-code:'+hash+':'+code),session:await digest(session)});
      if(verified.verified!==true)throw Error('GUARDIAN_CODE_INVALID');
      return reply({session});
     }
     if(!d.mailGuardianCode)throw Error('CONFIRMATION_DELIVERY_UNAVAILABLE');
     const random=new Uint32Array(1);
     do{crypto.getRandomValues(random);}while(random[0]>=4294000000);
     const code=String(random[0]%1000000).padStart(6,'0');
     const code_hash=await keyedHash(d.rateKey,'guardian-code:'+hash+':'+code);
     const challenge=await rpc('guardian03_challenge',null,{hash,code_hash});
     try{await d.mailGuardianCode(challenge.email,code);}
     catch(error){await rpc('guardian03_invalidate_challenge',null,{hash,code_hash}).catch(()=>{});throw error;}
     return reply({sent:true});
    }
    if(path!=='/guardian/open'&&path!=='/guardian/respond')return reply({error:'NOT_FOUND'},404);
    if(typeof b.session!=='string'||!/^[a-f0-9]{64}$/.test(b.session))throw Error('GUARDIAN_VERIFICATION_REQUIRED');
    await rate('invite','guardian-session:'+b.session);
    return reply(await rpc(path==='/guardian/open'?'guardian03_open':'guardian03_respond',null,
     {session:await digest(b.session),version:b.version,decision:b.decision,confirmed:b.confirmed}));
   }
   if(path==='/admin/guardian/electronic'&&request.method==='POST'){
    const b=await json(),id=String(b.request_id??'');
    if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))throw Error('INVALID_REVIEW_INPUT');
    await rate('invite','guardian-delivery:'+actor!.id);
    if(!d.mailLink)throw Error('CONFIRMATION_DELIVERY_UNAVAILABLE');
    const raw=await keyedHash(d.rateKey,'agent-guardian:v2:'+actor!.id+':'+id.toLowerCase());
    const hash=await digest(raw),scope={revision:b.revision,application_id:b.application_id};
    const result=await human('guardian03_issue',{...scope,expected_revision:b.expected_revision,email:b.email,
     verification_reference:b.verification_reference,verified:b.verified,evidence:b.evidence,hash});
    if(!result.already_sent){
     try{await d.mailLink(result.email,agentOrigin+'/agent/join#guardian='+raw,'guardian');}
     catch(error){await human('guardian03_delivery',{...scope,hash,sent:false}).catch(()=>{});throw error;}
     await human('guardian03_delivery',{...scope,hash,sent:true});
    }
    return reply({sent:true});
   }
   if(path==='/admin/guardian/evidence/review'&&request.method==='POST')return reply(await human('guardian03_evidence_review',await json()));
   if(path==='/preaccount/setup'&&request.method==='POST'){
    const b=await json();if(!/^[a-f0-9]{64}$/.test(b.token||''))throw Error('INVALID_REGISTRATION');if(!validAccountPassword(b.password)||b.password!==b.confirm_password)throw Error('AUTH_PASSWORD_INVALID');await rate('registration',b.token);if(!await d.captcha(b.captcha,'agent_registration'))throw Error('CHALLENGE_REQUIRED');
    const hash=await digest(b.token);let claim=await rpc('pre_setup_claim',null,{hash,request:b.request_id});if(claim.completed)return reply({state:'pending_admin_approval',recovered:true});let uid=claim.user_id;
    if(!uid){try{uid=await d.auth.create(claim.email,b.password,claim.id);}catch{claim=await rpc('pre_setup_claim',null,{hash,request:b.request_id});uid=claim.user_id;if(!uid)throw Error('REGISTRATION_REQUIRES_SUPPORT');}}
    await rpc('pre_setup_bind',null,{hash,request_id:claim.request_id,user_id:uid});let confirmationSent=false;try{await d.auth.resend(claim.email);confirmationSent=true;}catch{}return reply({state:'pending_admin_approval',confirmation_sent:confirmationSent},201);
   }

   if(path==='/invite/open'&&request.method==='POST'){
    const b=await json();if(!/^[a-f0-9]{64}$/.test(b.token||''))throw new Error('INVITE_UNAVAILABLE');
    await rate('invite',b.token);return reply(await rpc('invite_open',null,{hash:await digest(b.token)}));
   }
   async function registrationCompleted(token:string,key:unknown){
    if(typeof key!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(key))return false;
    const result=await rpc('registration_outcome',null,{hash:await digest(token),request_id:key});
    return result.completed===true;
   }
   if(path==='/registration/outcome'&&request.method==='POST'){
    const b=await json();if(!/^[a-f0-9]{64}$/.test(b.token||''))throw new Error('INVITE_UNAVAILABLE');
    await rate('invite',b.token);
    return reply({completed:await registrationCompleted(b.token,b.request_id)});
   }
   if(path==='/register'&&request.method==='POST'){
    const b=await json();if(!/^[a-f0-9]{64}$/.test(b.token||''))throw new Error('INVALID_REGISTRATION');
    if(!validAccountPassword(b.password)||b.password!==b.confirm_password)throw new Error('AUTH_PASSWORD_INVALID');
    await rate('registration',b.token);
    if(!await d.captcha(b.captcha,'agent_registration'))throw new Error('CHALLENGE_REQUIRED');
    const {password,confirm_password:_confirmation,captcha:_challenge,token:rawToken,...fields}=b;
    // Explicit SQL validation; no client supplied age/verification/account role is trusted.
    let app;
    try{app=await rpc('registration_reserve',null,{...iraqiPhoneFields(fields,true),hash:await digest(rawToken)});}
    catch(error){
     if(error instanceof Error&&error.message==='INVITE_UNAVAILABLE'
       &&await registrationCompleted(rawToken,b.request_id).catch(()=>false))
      return reply({state:'pending_admin_approval',confirmation_sent:false,recovered:true});
     throw error;
    }
    let userId=app.user_id||(await rpc('registration_lookup',null,{id:app.id,request_id:b.request_id})).user_id;
    if(!userId){try{userId=await d.auth.create(app.email,password,app.id);}catch{throw new Error('REGISTRATION_REQUIRES_SUPPORT');}}
    await rpc('registration_bind',null,{id:app.id,request_id:b.request_id,user_id:userId});
    let confirmationSent=false;try{await d.auth.resend(app.email);confirmationSent=true;}catch{/* Account stays pending; never pretend delivery. */}
    return reply({state:'pending_admin_approval',confirmation_sent:confirmationSent},201);
   }
   if(path==='/me'&&request.method==='GET'){
    if(!actor)return reply({error:'LOGIN_REQUIRED'},401);
    return reply(await rpc('me',actor.id,{verified_email:actor.emailVerified?actor.email:null}));
   }
   if(path==='/documents'&&request.method==='POST'){
    if(!actor||!actor.emailVerified)return reply({error:'CONFIRMED_EMAIL_REQUIRED'},403);
    const kind=request.headers.get('x-document-kind');
    if(kind==='guardian_consent_video')throw Error('GUARDIAN_VERIFICATION_REQUIRED');
    const authorization=await rpc('document_prepare',actor.id,{kind});
    const bytes=await validateDocument(await readBounded(request,MAX_DOCUMENT_BYTES),request.headers.get('Content-Type')||'');
    const id=crypto.randomUUID(),objectPath=authorization.application_id+'/'+id+'.png';
    await d.storage.upload(objectPath,bytes);
    try{await rpc('document_commit',actor.id,{id,kind,path:objectPath,size:bytes.length,sha256:await digest(bytes)});}
    catch(e){await d.storage.remove(objectPath).catch(()=>{});throw e;} // Only the fresh orphan from this request.
    return reply({id},201);
   }
   if((path==='/verification/start'||path==='/manual-review/submit')&&request.method==='POST'){
    if(!actor||!actor.emailVerified)return reply({error:'CONFIRMED_EMAIL_REQUIRED'},403);
    return reply(await rpc('manual_submit',actor.id)); // no provider or synthetic verified result
   }
   if(path==='/recovery/request'&&request.method==='POST'){
    const b=await json(),social=b.social;
    const handle=typeof b.handle==='string'&&(social==='instagram'||social==='tiktok')?storeSocialHandle(social,b.handle):null;
    const phone=typeof b.phone==='string'?latinDigits(b.phone.trim()).replace(/[\s()-]/g,''):'';
    if(typeof b.account_name!=='string'||b.account_name.length<2||b.account_name.length>200||
     !/^\+?[0-9]{10,15}$/.test(phone)||!handle||handle.length<2)throw new Error('INVALID_RECOVERY_REQUEST');
    await rate('recovery',[b.account_name,phone,social,handle].join('|').toLowerCase());
    if(!await d.captcha(b.captcha,'agent_recovery'))throw new Error('CHALLENGE_REQUIRED');
    const hints={account_name:b.account_name,phone,social,handle};
    await rpc('recovery_submit',null,{hints,encrypted:await seal(d.encryptionKey,hints,'recovery-request')});
    return reply(genericRecovery,202); // No Auth lookup and no existence signal.
   }
   if(path==='/recovery/reset'&&request.method==='POST'){
    const b=await json();if(!/^[a-f0-9]{64}$/.test(b.token||''))throw new Error('INVALID_RECOVERY_LINK');
    if(!validAccountPassword(b.password)||b.password!==b.confirm_password)throw new Error('AUTH_PASSWORD_INVALID');
    await rate('registration',b.token);
    const claim=await rpc('recovery_claim',null,{hash:await digest(b.token)});
    const saved=await unseal(d.encryptionKey,claim.encrypted,'recovery:'+claim.id+':'+claim.user_id);
    const authHash=typeof saved==='string'?saved:saved.authHash;
    const restoredUser=await d.auth.reset(authHash,b.password,claim.user_id,claim.id);
    if(restoredUser!==claim.user_id)throw new Error('RECOVERY_ACCOUNT_MISMATCH');
    await rpc('recovery_complete',null,{id:claim.id});return reply({ok:true});
   }
   if(path==='/admin/context'&&request.method==='GET')return reply(await human('context'));
   if(path==='/admin/audit'&&request.method==='GET')return reply(await human('audit'));
   if(path==='/admin/invites'&&request.method==='GET')return reply(await human('invite_list'));
   if(path==='/admin/invites'&&request.method==='POST'){
    const b=await json(),id=String(b.request_id??'');
    if(id&&!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))throw Error('INVALID_INVITE');
    let raw=id?await keyedHash(d.rateKey,'agent-invite:v1:'+actor!.id+':'+id.toLowerCase()):token();
    const input={email:b.email,percent_a:b.percent_a,percent_b:b.percent_b,branch_id:b.branch_id||null,...(b.fixed_plan!==undefined?{fixed_plan:b.fixed_plan}:{})};
    let saved;
    try{saved=await human(id?'invite_create_retry':'invite_create',{...input,hash:await digest(raw)});}
    catch(error){
     if(!id||!(error instanceof Error)||error.message!=='UNKNOWN_REVIEW_ACTION')throw error;
     raw=token();saved=await human('invite_create',{...input,hash:await digest(raw)});
    }
    return reply({...saved,link:agentOrigin+'/agent/join#invite='+raw},201);
   }
   if(path==='/admin/invites/cancel'&&request.method==='POST')return reply(await human('invite_cancel',await json()));
   if(path==='/admin/applications'&&request.method==='GET')return reply(await human('applications',{state:new URL(request.url).searchParams.get('state')||'',offset:Number(new URL(request.url).searchParams.get('offset')||0)}));
   if(path==='/admin/application/details'&&request.method==='POST')return reply(await human('details',await json()));
   if(path==='/admin/review'&&request.method==='POST'){
    const b=await json();const action=b.decision==='approve'?'approve':b.decision==='reject'?'application_reject':b.decision==='resubmit'?'application_resubmit':null;
    if(!action)throw new Error('INVALID_REVIEW_DECISION');return reply(await human(action,b));
   }
   if(path==='/admin/lifecycle'&&request.method==='POST')return reply(await human('lifecycle',await json()));
   if(path==='/admin/identity/review'&&request.method==='POST')return reply(await human('identity_review',await json()));
   if(path==='/admin/guardian/identity'&&request.method==='POST')return reply(await human('guardian_identity_review',await json()));
   if(path==='/admin/guardian/consent'&&request.method==='POST')return reply(await human('guardian_consent_review',await json()));
   if(path==='/admin/documents/review'&&request.method==='POST')return reply(await human('document_review',await json()));
   if((path==='/admin/documents/view'||path==='/admin/guardian/evidence/view')&&request.method==='POST'){
    const b=await json();const doc=await human(path==='/admin/documents/view'?'document_view':'guardian03_evidence_view',b);
    const url=await d.storage.sign(doc.path,30);
    if(request.headers.get('Accept')!=='application/octet-stream')return reply({url,expires_in:30});
    const asset=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
    const mime=asset.headers.get('Content-Type')?.split(';')[0]||'';
    const pdf=path==='/admin/guardian/evidence/view'&&mime==='application/pdf';
    if(!asset.ok||!asset.body||(!pdf&&!['image/png','image/jpeg','video/mp4','video/webm'].includes(mime))){
     await asset.body?.cancel();
     throw Error('PRIVATE_VIEW_FAILED');
    }
    return new Response(asset.body,{headers:{...headers,'Content-Type':mime,'X-Content-Type-Options':'nosniff','Vary':'Origin, Accept',
     ...(pdf?{'Content-Disposition':'attachment; filename="oomniah-guardian-document.pdf"'}:{})}});
   }
   if(path==='/admin/recoveries/details'&&request.method==='GET'){
    const params=new URL(request.url).searchParams;
    const input=params.has('id')?await storedRecovery(recoveryId(params.get('id'))):{profile:recoveryId(params.get('agent'))};
    return reply(await rpc('recovery_admin10_details',actor!.id,input));
   }
   if(path==='/admin/recoveries/reject'&&request.method==='POST'){
    const body=await json();
    return reply(await rpc('recovery_admin10_reject',actor!.id,{id:recoveryId(body.id)}));
   }
   if((path==='/admin/recoveries/profile'||path==='/admin/recoveries/link')&&request.method==='POST'){
    const body=await json(),intent=recoveryId(body.request_id);
    await rate('recovery',actor!.id);
    const input=path.endsWith('/profile')?{profile:recoveryId(body.user_id)}:await storedRecovery(recoveryId(body.id));
    return await issueRecovery(input,intent);
   }
   return reply({error:'NOT_FOUND'},404);
  }catch(e){
   if(requestFailure(e).kind==='temporary')return reply({error:'AUTH_BACKEND_UNAVAILABLE'},503);
   const code=e instanceof Error?e.message:'REQUEST_FAILED';
   const safe=code===invalidIraqiPhone?'INVALID_IRAQI_PHONE':code===duplicateIraqiPhone?'DUPLICATE_IRAQI_PHONE':/^[A-Z][A-Z0-9_]{1,80}$/.test(code)?code:'REQUEST_FAILED';
   if(safe==='RATE_LIMITED')return Response.json({error:safe},{status:429,headers:{...headers,'Retry-After':'2'}});
   return reply({error:safe},safe.includes('CONFIGURATION')||safe==='AUTH_BACKEND_UNAVAILABLE'?503:
    safe==='LOGIN_REQUIRED'?401:safe==='AUTH_SESSION_REQUIRED'||safe==='AUTHORITY_DENIED'?403:400);
  }
 };
}
