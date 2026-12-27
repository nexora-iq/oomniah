import {createClient} from '@supabase/supabase-js';
import {openDependencies} from './supabase.ts';
import type {LinkMediaDependencies} from './linkMedia.ts';
import {copyPrivatePhoto,photoR2Enabled,readPrivatePhoto} from '../music/privatePhotos.ts';

function base64(bytes:Uint8Array) {
 let binary='';
 for(let offset=0;offset<bytes.length;offset+=16384) binary+=String.fromCharCode(...bytes.subarray(offset,offset+16384));
 return btoa(binary);
}
export function linkMediaDependencies(env:(key:string)=>string|undefined):LinkMediaDependencies {
 const config=openDependencies(env),url=env('SUPABASE_URL')||'',anon=env('SUPABASE_ANON_KEY')||'',key=env('SUPABASE_SERVICE_ROLE_KEY')||'';
 const enabled=config.enabled&&!!anon;
 const auth={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
 const service=()=>createClient(url,key,{auth});
 return {
  enabled,origin:config.origin,
  async prepare(request,ticket) {
   const bearer=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
   if (!enabled||!bearer) throw Error('LINK_MEDIA_DENIED');
   const client=createClient(url,anon,{auth,global:{headers:{Authorization:`Bearer ${bearer}`}}});
   const user=await client.auth.getUser(bearer);
   if (user.error||!user.data.user?.email_confirmed_at) throw Error('LINK_MEDIA_DENIED');
   if(ticket.sales){
    const claims=JSON.parse(atob(bearer.split('.')[1].replaceAll('-','+').replaceAll('_','/')));
    if(!/^[0-9a-f-]{36}$/i.test(claims.session_id??''))throw Error('LINK_MEDIA_DENIED');
    ticket.session=claims.session_id;
    const r=await client.rpc('oomniah_sales_media_prepare_v1',{p_revision:ticket.revision,p_kind:ticket.sales,p_batch:ticket.gift,p_id:ticket.id,p_media:ticket.kind});
    if(r.error||r.data!==ticket.id)throw Error('LINK_MEDIA_DENIED');return user.data.user.id;
   }
   const {data,error}=ticket.account
    ? await client.rpc('oomniah_pos_photo_prepare_v1',{p_account:ticket.account,p_batch:ticket.gift,p_id:ticket.id,p_revision:ticket.revision})
    : await client.rpc('oomniah_link_media_prepare_v1',{p_gift:ticket.gift,p_id:ticket.id,p_kind:ticket.kind,p_revision:ticket.revision});
   if (error||data!==ticket.id) throw Error('LINK_MEDIA_DENIED');
   return user.data.user.id;
  },
  async commit(id,actor,bytes,ticket) {
   if(ticket.kind==='photo'&&photoR2Enabled(env)){
    const ref=await copyPrivatePhoto(env,bytes);
    const recorded=await service().rpc('oomniah_r2_photo_v1',{p_action:'record',p_id:id,p_digest:ref.digest,p_bytes:ref.bytes});
    if(recorded.error||recorded.data!==true)throw Error('LINK_MEDIA_UNAVAILABLE');
   }
   if(ticket.sales){const r=await service().rpc('oomniah_sales_media_commit_v1',{p_id:id,p_actor:actor,p_session:ticket.session,p_revision:ticket.revision,p_base64:base64(bytes)});if(r.error||r.data!==id)throw Error('LINK_MEDIA_DENIED');return;}
   const {data,error}=await service().rpc(ticket.account?'oomniah_pos_photo_commit_v1':'oomniah_link_media_commit_v1',{p_id:id,p_actor:actor,p_base64:base64(bytes)});
   if (error||data!==id) throw Error('LINK_MEDIA_DENIED');
  },
  async read(short,id) {
   if(photoR2Enabled(env)){
    try{
     const ref=await service().rpc('oomniah_r2_photo_v1',{p_action:'read',p_id:id,p_short:short});
     if(!ref.error&&ref.data){
      const bytes=await readPrivatePhoto(env,ref.data);
      if(bytes)return {kind:'photo',bytes};
     }
    }catch{/* Preserve the authoritative legacy read when the R2 copy is temporarily unavailable. */}
   }
   const {data,error}=await service().rpc('oomniah_link_media_read_v1',{p_short:short,p_id:id});
   if (error) throw Error('LINK_MEDIA_UNAVAILABLE');
   if (!data) return null;
   return {kind:data.kind,bytes:Uint8Array.from(atob(data.base64),c=>c.charCodeAt(0))};
  },
 };
}
