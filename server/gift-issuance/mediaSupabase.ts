import{createClient}from'@supabase/supabase-js';
import{openDependencies}from'./supabase.ts';import type{MediaDependencies}from'./media.ts';import{digest}from'../accounting/fileSecurity.ts';
export function mediaDependencies(env:(key:string)=>string|undefined):MediaDependencies{
 const config=openDependencies(env),url=env('SUPABASE_URL')||'',serviceKey=env('SUPABASE_SERVICE_ROLE_KEY')||'',anon=env('SUPABASE_ANON_KEY')||'';
 const enabled=config.enabled&&!!anon;
 const service=()=>{if(!enabled)throw Error('MEDIA_DISABLED');return createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});};
 return{enabled,origin:config.origin,async authorize(req,slug){if(!enabled)throw Error('MEDIA_DISABLED');const bearer=req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];if(!bearer)throw Error('MEDIA_AUTH_REQUIRED');const c=createClient(url,anon,{global:{headers:{Authorization:'Bearer '+bearer}},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});const user=await c.auth.getUser(bearer);if(user.error||!user.data.user?.email_confirmed_at)throw Error('MEDIA_AUTH_REQUIRED');const r=await c.rpc('oomniah_issuance_context_v1',{p_slug:slug});if(r.error||!r.data?.accountId)throw Error('MEDIA_AUTHORITY_REQUIRED');return{id:user.data.user.id};},
 async upload(path,bytes){const c=service(),upload=await c.storage.from('songs').upload(path,bytes,{contentType:'audio/mpeg',upsert:false});if(upload.error){const old=await c.storage.from('songs').download(path);if(old.error||old.data.size>3*1024*1024||await digest(new Uint8Array(await old.data.arrayBuffer()))!==await digest(bytes))throw Error('MEDIA_CONTENT_CONFLICT');}return c.storage.from('songs').getPublicUrl(path).data.publicUrl;}};
}
