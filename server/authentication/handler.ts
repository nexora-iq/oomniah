import {readBounded} from '../accounting/fileSecurity.ts';
import {AuthFailure,type AuthenticationService} from './service.ts';
import type {AuthPurpose} from './mail.ts';
import {requestFailure} from '../../src/shared/requestReliability.ts';
export function createAuthenticationHandler(service:AuthenticationService,origin:string,trustedSource?:(request:Request)=>string){return async(request:Request)=>{
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 const reply=(data:unknown,status=200)=>Response.json(data,{status,headers});
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==origin||request.headers.get('Sec-Fetch-Site')==='cross-site')return reply({error:'AUTH_ORIGIN_DENIED'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(!service.enabled)return reply({error:'AUTH_BACKEND_UNAVAILABLE'},503);
 try{
  const a=await service.actor(request),path=new URL(request.url).pathname.split('/').at(-1);
  if(path==='session'&&request.method==='GET')return reply(a.context);
  if(request.method!=='POST')return reply({error:'AUTH_METHOD_DENIED'},405);
  const input=JSON.parse(new TextDecoder().decode(await readBounded(request,4096)));
  if(!input||typeof input!=='object'||Array.isArray(input))throw new AuthFailure('AUTH_INPUT_INVALID');
  // Set by the local Node transport from the socket, never from forwarded headers.
  // Hosted deployments must configure a separately reviewed trusted-proxy source.
  const source=trustedSource?.(request)??'authenticated-account:'+a.id;
  if(path==='request'||path==='verify'){
   const purpose=input.purpose as AuthPurpose;if(purpose!=='login'&&purpose!=='password_change')throw new AuthFailure('AUTH_PURPOSE_INVALID');
   return reply(path==='request'?await service.requestCode(a,purpose,source):await service.verify(a,input.id,purpose,input.code,source));
  }
  if(path==='password')return reply(await service.password(a,input.id,input.current_password,input.password));
  if(path==='enroll')return reply(await service.enroll(a));
  if(path==='recover-mfa')return reply(await service.recoverMfa(a,input.user_id,input.revision,input.reason));
  return reply({error:'AUTH_ROUTE_NOT_FOUND'},404);
 }catch(e){
  if(e instanceof AuthFailure){
   if(e.retryAfter)return Response.json({error:e.code,retry_after:e.retryAfter},{status:e.status,headers:{...headers,'Retry-After':String(e.retryAfter)}});
   return reply({error:e.code},e.status);
  }
  if(requestFailure(e).kind==='temporary')return reply({error:'AUTH_BACKEND_UNAVAILABLE'},503);
  return reply({error:'AUTH_REQUEST_FAILED'},400);
 }
};}
