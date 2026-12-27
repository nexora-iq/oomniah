import {themeDefinitions} from '../../src/theme-management/definitions.ts';
import {createClient} from '@supabase/supabase-js';
import {gatewayTargetAllowed} from '../runtime/target.ts';
type Env=(key:string)=>string|undefined;
type Check={key:string;status:string;checked_at:string;elapsed_ms?:number;code?:string;count?:number};
export async function probeService(key:string,url:string,headers:Record<string,string>,send:typeof fetch=fetch):Promise<Check>{
 const t=performance.now();try{const r=await send(url,{headers,redirect:'error',signal:AbortSignal.timeout(3500)});await r.body?.cancel();return{key,status:r.ok?'ok':'problem',checked_at:new Date().toISOString(),elapsed_ms:Math.round(performance.now()-t),code:r.ok?'RESPONDED':'HTTP_FAILURE'};}catch{return{key,status:'unavailable',checked_at:new Date().toISOString(),elapsed_ms:Math.round(performance.now()-t),code:'CONNECTION_FAILED'};}
}
async function publishedBuild(origin:string,send:typeof fetch){
 try{
  const response=await send(origin+'/pwa/version.json',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3500)});
  if(!response.ok)return undefined;
  const value=await response.json();
  if(!/^[a-f0-9]{24}$/.test(value?.build)||!/^\d+\.\d+\.\d+$/.test(value?.version))return undefined;
  return {version:value.version as string,revision:value.build as string};
 }catch{return undefined;}
}
export function createSystemHandler(env:Env,send:typeof fetch=fetch){
 const base=env('SUPABASE_URL')??'',origin=env('AUTH_WEB_ORIGIN')??'http://127.0.0.1:5173';
 const enabled=gatewayTargetAllowed(env,'AUTH',origin)&&!!env('SUPABASE_ANON_KEY')&&!!env('SUPABASE_SERVICE_ROLE_KEY');
 const auth={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
 return async(req:Request)=>{
  const requestStarted=performance.now();
  const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':origin,'Vary':'Origin'};
  const reply=(data:unknown,status=200)=>Response.json(data,{status,headers});
  if(req.method==='OPTIONS')return new Response(null,{headers:{...headers,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, content-type'}});
  if(!enabled)return reply({error:'SYSTEM_UNAVAILABLE'},503);
  if(req.method!=='POST'||req.headers.get('origin')&&req.headers.get('origin')!==origin)return reply({error:'SYSTEM_REQUEST_DENIED'},403);
  const authorization=req.headers.get('authorization')??'';if(!/^Bearer [A-Za-z0-9_.-]+$/.test(authorization))return reply({error:'SYSTEM_AUTH_REQUIRED'},401);
  let input:{action?:string;revision?:string};try{const text=await req.text();if(text.length>2048)throw Error();input=JSON.parse(text);if(!input||!['settings','read','run'].includes(input.action??'')||!/^\d{1,19}$/.test(String(input.revision)))throw Error();}catch{return reply({error:'SYSTEM_INVALID'},400);}
  const user=createClient(base,env('SUPABASE_ANON_KEY')!,{auth,global:{headers:{Authorization:authorization}}});
  const call=async(action:string)=>user.rpc('oomniah_system_console_v1',{p_revision:input.revision,p_action:action}).abortSignal(AbortSignal.timeout(8000));
  try{
   const r=await call(input.action!);if(r.error)return reply({error:r.error.message==='SYSTEM_PROBE_RATE_LIMIT'?'SYSTEM_PROBE_RATE_LIMIT':'SYSTEM_FORBIDDEN'},r.error.message==='SYSTEM_PROBE_RATE_LIMIT'?429:403);
   if(input.action==='run'){
    const now=()=>new Date().toISOString();const results:Check[]=await Promise.all([probeService('auth_service',base+'/auth/v1/health',{},send),probeService('storage_service',base+'/storage/v1/status',{'apikey':env('SUPABASE_ANON_KEY')!},send)]);
    results.push({key:'application',status:'ok',checked_at:now(),elapsed_ms:Math.round(performance.now()-requestStarted),code:'HANDLER_RESPONDED'},
     {key:'brevo',status:(env('BREVO_SMTP_USER')&&env('BREVO_SMTP_KEY'))||env('BREVO_API_KEY')?'not_checked':'unconfigured',checked_at:now(),code:(env('BREVO_SMTP_USER')&&env('BREVO_SMTP_KEY'))||env('BREVO_API_KEY')?'CONFIGURED_NO_SEND':'NOT_CONFIGURED'},
     {key:'push_configuration',status:env('OOMNIAH_VAPID_PUBLIC_KEY')&&env('OOMNIAH_VAPID_PRIVATE_KEY')&&env('OOMNIAH_VAPID_SUBJECT')?'not_checked':'unconfigured',checked_at:now(),code:'EXTERNAL_DELIVERY_NOT_TESTED'});
    const service=createClient(base,env('SUPABASE_SERVICE_ROLE_KEY')!,{auth});const runtime=await service.rpc('oomniah_system_runtime_probe_v1',{p_run:r.data.id,p_supported:themeDefinitions.map(t=>t.slug)}).abortSignal(AbortSignal.timeout(8000));if(runtime.error)return reply({error:'SYSTEM_CHECK_RECORD_FAILED'},503);const commit=await service.rpc('oomniah_system_probe_record_v1',{p_run:r.data.id,p_results:results}).abortSignal(AbortSignal.timeout(8000));
    if(commit.error)return reply({error:'SYSTEM_CHECK_RECORD_FAILED'},503);const final=await call('read');if(final.error)return reply({error:'SYSTEM_FORBIDDEN'},403);return reply(final.data);
   }
   const mode=env('AUTH_ENVIRONMENT');
   const release=input.action==='settings'&&mode==='approved-production'?await publishedBuild(origin,send):undefined;
   return reply({...r.data,...(input.action==='settings'?{build:{version:release?.version??env('OOMNIAH_PACKAGE_VERSION')??null,revision:release?.revision??env('OOMNIAH_BUILD_REF')??null,modified:env('OOMNIAH_BUILD_MODIFIED')==='true',environment:mode==='isolated-local'?'local':mode==='approved-production'?'production':'staging'}}:{})});
  }catch{return reply({error:'SYSTEM_CHECK_UNAVAILABLE'},503);}
 };
}
