import {createClient} from '@supabase/supabase-js';
import {openDependencies} from './supabase.ts';
import type {FillDependencies} from './customerFill.ts';
import {copyPrivatePhoto,photoR2Enabled} from '../music/privatePhotos.ts';
import {boundedRequest} from '../../src/shared/requestReliability.ts';

export function fillDependencies(env:(key:string)=>string|undefined):FillDependencies{
 const settings=openDependencies(env);
 const enabled=settings.enabled&&env('CUSTOMER_FILL_ENABLED')==='true';
 const client=enabled?createClient(env('SUPABASE_URL')||'',env('SUPABASE_SERVICE_ROLE_KEY')||'',{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
  global:{fetch:(input,init)=>{
   const url=new URL(input instanceof Request?input.url:input);
   const budget=url.pathname==='/rest/v1/rpc/oomniah_fill_publish_large_v1'?65000:11000;
   return boundedRequest(signal=>fetch(input,{...init,signal}),budget,init?.signal??undefined);
  }},
 }):null;
 return {enabled,origin:settings.origin,async previewMedia(id,hash,media,kind){
  if(!client)throw Error('FILL_UNAVAILABLE');
  const {data,error}=await client.rpc('oomniah_fill_preview_media_v1',{p_id:id,p_hash:hash,p_media:media,p_kind:kind});
  if(error)throw Error('FILL_UNAVAILABLE');
  return data;
 },async dispatch(id,hash,operation,input,base64){
  if(!client)throw Error('FILL_UNAVAILABLE');
  if(operation==='upload'&&photoR2Enabled(env)&&base64&&input&&typeof input==='object'&&'kind' in input&&input.kind==='photo'&&'id' in input){
   const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
   const ref=await copyPrivatePhoto(env,bytes);
   const recorded=await client.rpc('oomniah_r2_photo_v1',{p_action:'record',p_id:input.id,p_digest:ref.digest,p_bytes:ref.bytes});
   if(recorded.error||recorded.data!==true)throw Error('FILL_UNAVAILABLE');
  }
  const autoPublish=operation==='publish'&&input!==null&&typeof input==='object'&&'_auto_delivery' in input&&input._auto_delivery===true;
  const {data,error,status}=await (autoPublish?
   client.rpc('oomniah_fill_publish_large_v1',{p_id:id,p_hash:hash,p_input:input}):
   client.rpc('oomniah_fill_customer_v1',{p_id:id,p_hash:hash,p_action:operation,p_input:input,p_base64:base64}));
  if(error||!data){
   const sqlState=/^[0-9A-Z]{5,8}$/.test(error?.code??'')?error!.code:undefined;
   console.warn(JSON.stringify({event:'fill_rpc_failure',operation,status,sqlState}));
   throw Object.assign(Error('FILL_UNAVAILABLE'),{status,code:sqlState});
  }
  return data;
 }};
}
