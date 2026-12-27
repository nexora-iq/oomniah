import {createClient} from '@supabase/supabase-js';
import {gatewayTargetAllowed} from '../runtime/target.ts';
import{bucket,type ProofDependencies}from './proofs.ts';
export function proofDependencies(env:(name:string)=>string|undefined):ProofDependencies{
 const url=env('SUPABASE_URL')||'',key=env('SUPABASE_SERVICE_ROLE_KEY')||'',anon=env('SUPABASE_ANON_KEY')||'';
 const enabled=gatewayTargetAllowed(env,'ACCOUNTING')&&!!key&&!!anon;
 const client=(token=key)=>{if(!enabled)throw Error('AC_BACKEND_DISABLED');return createClient(url,anon,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});};
 const service=()=>{if(!enabled)throw Error('AC_BACKEND_DISABLED');return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});};
 const check=(r:any)=>{if(r.error)throw Error(typeof r.error.message==='string'&&/^(AC_|ACCOUNTING_|AUTHORITY_|FINANCE_|STAFF_)[A-Z0-9_]+$/.test(r.error.message)?r.error.message:'AC_AUTH_OR_STORAGE_FAILURE');return r.data;};
 return{enabled,origin:env('ACCOUNTING_WEB_ORIGIN')||'http://127.0.0.1:5173',
  async authenticate(request){const bearer=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];if(!bearer)throw Error('AC_LOGIN_REQUIRED');const r=await client(bearer).auth.getUser(bearer);const data=check(r);return{bearer,id:data.user.id,confirmed:!!data.user.email_confirmed_at};},
  userRpc:async(token,name,args)=>check(await client(token).rpc(name,args)),serviceRpc:async(name,args)=>check(await service().rpc(name,args)),
  storage:{
   async upload(path,bytes){check(await service().storage.from(bucket).upload(path,bytes,{contentType:'image/png',upsert:false,cacheControl:'0'}));},
   async download(path){const blob=check(await service().storage.from(bucket).download(path));if(blob.size>5242880)throw Error('AC_PROOF_SIZE');return new Uint8Array(await blob.arrayBuffer());},
   async remove(path){check(await service().storage.from(bucket).remove([path]));},
   async sign(path){return check(await service().storage.from(bucket).createSignedUrl(path,30)).signedUrl;},
  }};
}
