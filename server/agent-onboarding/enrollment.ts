import {iraqiPhoneFields,latinDigits} from '../../src/shared/contactValidation.ts';
import {validAccountPassword} from '../../src/authentication/passwordPolicy.ts';
import {digest,keyedHash,readBounded,seal,token,unseal,validateDocument,MAX_DOCUMENT_BYTES} from './security.ts';
import type {Actor,Dependencies} from './handler.ts';

type Payload=Record<string,any>;
type Context={
 path:string;request:Request;deps:Dependencies;actor:Actor|null;agentOrigin:string;
 json:()=>Promise<Payload>;reply:(data:unknown,status?:number)=>Response;
 rate:(action:string,identity:string)=>Promise<void>;
 human:(action:string,data:Payload)=>Promise<any>;
 rpc:(action:string,actor:string|null,data:Payload)=>Promise<any>;
};

const secret=(value:unknown,error='ENROLLMENT_SESSION_REQUIRED')=>{
 if(typeof value!=='string'||!/^[a-f\d]{64}$/.test(value))throw Error(error);
 return value;
};
const email=(value:unknown)=>String(value??'').trim().toLowerCase();
const otp=(value:unknown)=>{
 const code=latinDigits(String(value??'')).trim();
 if(!/^\d{6}$/.test(code))throw Error('ENROLLMENT_CODE_INVALID');
 return code;
};
function newOtp(){
 const n=new Uint32Array(1);
 do{crypto.getRandomValues(n);}while(n[0]>=4294000000);
 return String(n[0]%1000000).padStart(6,'0');
}
function linkAad(data:Payload){
 return data.request_id?'enrollment-invite:'+data.request_id:'enrollment-original:'+data.token_hash;
}
export function enrollmentPassword(value:unknown):value is string{
 return validAccountPassword(value)&&/\p{L}/u.test(value)&&/\p{N}/u.test(value)&&/[^\p{L}\p{N}\s]/u.test(value);
}

export async function enrollmentRoute(ctx:Context){
 const {path,request,deps,actor,agentOrigin,json,reply,rate,human,rpc}=ctx;
 if(request.method!=='POST')return reply({error:'METHOD_NOT_ALLOWED'},405);
 const service=(action:string,data:Payload)=>rpc('enrollment_'+action,null,data);

 if(path.startsWith('/admin/enrollment/')){
  const b=await json(),action=path.slice('/admin/enrollment/'.length);
  if(action==='invite'){
   const id=String(b.request_id??'').toLowerCase();
   if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))throw Error('INVALID_INVITE');
   await rate('invite','enrollment-admin:'+actor!.id);
   const raw=token();
   const data=await human('enrollment_invite_create',{...b,hash:await digest(raw),encrypted:await seal(deps.encryptionKey,raw,'enrollment-invite:'+id)});
   const stored=secret(await unseal(deps.encryptionKey,data.encrypted,'enrollment-invite:'+data.request_id),'INVITE_UNAVAILABLE');
   await service('expired_staging',{}).then(result=>Promise.allSettled(
    (result.paths as string[]).map(path=>deps.storage.remove(path))
   )).catch(()=>{});
   return reply({id:data.id,expires_at:data.expires_at,link:agentOrigin+'/agent/join#invite='+stored},201);
  }
  if(action==='link'){
   const data=await human('enrollment_invite_get',b);
   const raw=secret(await unseal(deps.encryptionKey,data.encrypted,linkAad(data)),'ORIGINAL_INVITE_REQUIRED');
   return reply({link:agentOrigin+'/agent/join#invite='+raw});
  }
  if(action==='resume-link'){
   const id=String(b.request_id??'').toLowerCase();
   if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))throw Error('INVALID_INVITE');
   await rate('invite','enrollment-admin:'+actor!.id);
   const raw=token();
   const data=await human('enrollment_invite_resume',{...b,hash:await digest(raw),encrypted:await seal(deps.encryptionKey,raw,'enrollment-invite:'+id)});
   const stored=secret(await unseal(deps.encryptionKey,data.encrypted,linkAad(data)),'INVITE_UNAVAILABLE');
   return reply({link:agentOrigin+'/agent/join#invite='+stored});
  }
  if(action==='cancel')return reply(await human('enrollment_invite_cancel',b));
  if(action==='guardian-channel'){
   if(!deps.mailLink)throw Error('CONFIRMATION_DELIVERY_UNAVAILABLE');
   const hash=await keyedHash(deps.rateKey,'enrollment-guardian-dispatch:'+b.application_id+':'+b.request_id);
   const data=await human('enrollment_review_guardian_channel',{...b,guardian_hash:hash});
   if(data.already_sent)return reply({sent:true});
   const raw=secret(await unseal(deps.encryptionKey,data.encrypted,linkAad(data)),'ORIGINAL_INVITE_REQUIRED');
   const scope={revision:b.revision,application_id:b.application_id,hash};
   try{await deps.mailLink(data.email,agentOrigin+'/agent/join#invite='+raw,'guardian');}
   catch(error){await human('guardian03_delivery',{...scope,sent:false}).catch(()=>{});throw error;}
   await human('guardian03_delivery',{...scope,sent:true});
   return reply({sent:true});
  }
  if(['status','approve','correct'].includes(action))return reply(await human('enrollment_review_'+action,b));
  return reply({error:'NOT_FOUND'},404);
 }

 if(request.headers.has('Authorization'))throw Error('ENROLLMENT_SESSION_REQUIRED');
 if(path==='/enrollment/staged'||path==='/enrollment/documents'){
  const header=request.headers.get('x-application-token')||'';
  const kind=request.headers.get('x-document-kind')||'';
  const mime=(request.headers.get('content-type')||'').split(';')[0],id=crypto.randomUUID();
  const staged=path.endsWith('/staged');
  const values=staged?header.split('.'):null;
  const access=values?{hash:await digest(secret(values[0])),browser:await digest(secret(values[1]))}:{session:await digest(secret(header))};
  await rate('invite','enrollment-files:'+(values?.[1]||header));
  const args={...access,kind,mime,id};
  const prepared=await service(staged?'staged_prepare':'file_prepare',args);
  const bytes=await validateDocument(await readBounded(request,MAX_DOCUMENT_BYTES),mime);
  const destination=staged?prepared.path:prepared.application_id+'/'+id+prepared.extension;
  await deps.storage.upload(destination,bytes,mime);
  const saved=await service(staged?'staged_commit':'file_commit',{...args,path:destination,size:bytes.length,digest:await digest(bytes)});
  if(saved.old_path&&saved.old_path!==destination)await deps.storage.remove(saved.old_path).catch(()=>{});
  return reply({saved:true},201);
 }

 const b=await json();
 const action=path.slice('/enrollment/'.length);
 if(['status','agreement','submit','password'].includes(action)){
  const raw=secret(b.session),session=await digest(raw);
  await rate(action==='password'?'registration':'invite','enrollment-session:'+raw);
  if(action==='password'){
   if(!enrollmentPassword(b.password)||b.password!==b.confirm_password)throw Error('ENROLLMENT_PASSWORD_INVALID');
   const claim=await service('password_claim',{session});
   if(claim.state==='complete')return reply(claim);
   if(!claim.user_id){
    try{await deps.auth.create(claim.email,b.password,claim.id,'verified-agent');}
    catch(error){const recovered=await service('password_claim',{session});if(!recovered.user_id)throw error;}
   }
   return reply(await service('password_finish',{session}),201);
  }
  const fields=b.fields&&typeof b.fields==='object'?{...b.fields}:undefined;
  if(fields?.phone)Object.assign(fields,iraqiPhoneFields(fields,true));
  return reply(await service(action,{session,version:b.version,accepted:b.accepted,fields}));
 }
 if(!['open','age','prepare','challenge','verify','guardian/challenge','guardian/verify'].includes(action))return reply({error:'NOT_FOUND'},404);
 const raw=secret(b.token,'INVITE_UNAVAILABLE'),hash=await digest(raw);
 if(action==='open'||action==='age'){
  await rate('invite','enrollment-open:'+raw);
  return reply(await service(action,{hash,dob:b.dob,browser:b.browser?await digest(secret(b.browser)):undefined}));
 }
 if(action.startsWith('guardian/')){
  await rate('invite','enrollment-guardian:'+raw);
  const {guardian_hash}=await service('guardian_challenge',{hash,email:email(b.email)});
  if(action.endsWith('verify')){
   const code=otp(b.code),session=token();
   const code_hash=await keyedHash(deps.rateKey,'guardian-code:'+guardian_hash+':'+code);
   const verification=await rpc('guardian03_verify',null,{hash:guardian_hash,code_hash,session:await digest(session)});
   if(!verification.verified)throw Error('GUARDIAN_CODE_INVALID');
   return reply({session});
  }
  if(!deps.mailGuardianCode)throw Error('CONFIRMATION_DELIVERY_UNAVAILABLE');
  const code=newOtp(),code_hash=await keyedHash(deps.rateKey,'guardian-code:'+guardian_hash+':'+code);
  const challenge=await rpc('guardian03_challenge',null,{hash:guardian_hash,code_hash});
  try{await deps.mailGuardianCode(challenge.email,code);}
  catch(error){await rpc('guardian03_invalidate_challenge',null,{hash:guardian_hash,code_hash}).catch(()=>{});throw error;}
  return reply({sent:true});
 }
 const browser=await digest(secret(b.browser));
 await rate('invite','enrollment-invite:'+raw);
 await rate('registration','enrollment-'+action+':'+raw+':'+browser);
 if(action==='prepare'){
  if(!await deps.captcha(String(b.captcha??''),'agent_registration'))throw Error('CHALLENGE_REQUIRED');
  const allowed=['full_name','phone','dob','plan','father_name','guardian_name','guardian_relationship','guardian_phone','guardian_email',
   'guardian_declared','consent','policy_version','terms_version','privacy_version'];
  const input=b.form&&typeof b.form==='object'?Object.fromEntries(Object.entries(b.form).filter(([key])=>allowed.includes(key))):undefined;
  const form=input?iraqiPhoneFields(input,true):undefined;
  return reply(await service('prepare',{hash,browser,email:email(b.email),form}));
 }
 if(action==='verify'){
  const session=token(),code=otp(b.code);
  const result=await service('verify',{hash,browser,session:await digest(session),code_digest:await keyedHash(deps.rateKey,'enrollment-code:'+hash+':'+browser+':'+code),
   original_link:await seal(deps.encryptionKey,raw,'enrollment-original:'+hash)});
  if(!result.verified)throw Error('ENROLLMENT_CODE_INVALID');
  return reply({...result,session});
 }
 if(!deps.mailEnrollmentCode)throw Error('CONFIRMATION_DELIVERY_UNAVAILABLE');
 const code=newOtp(),code_digest=await keyedHash(deps.rateKey,'enrollment-code:'+hash+':'+browser+':'+code);
 const prepared=await service('challenge',{hash,browser,code_digest});
 try{await deps.mailEnrollmentCode(prepared.email,code);}
 catch{await service('mail_failed',{hash,browser,code_digest}).catch(()=>{});throw Error('CONFIRMATION_DELIVERY_UNAVAILABLE');}
 return reply({sent:true,resend_at:prepared.resend_at});
}
