import{createClient}from'@supabase/supabase-js';
import type{OpenDependencies}from'./open.ts';
import{gatewayTargetAllowed}from'../runtime/target.ts';
export function openDependencies(env:(key:string)=>string|undefined):OpenDependencies{
 const url=env('SUPABASE_URL')||'',serviceKey=env('SUPABASE_SERVICE_ROLE_KEY')||'';
 const enabled=gatewayTargetAllowed(env,'ISSUANCE')&&!!serviceKey;
 return{enabled,origin:env('ISSUANCE_WEB_ORIGIN')||'http://127.0.0.1:5173',signingSecret:env('ISSUANCE_OPEN_SIGNING_SECRET')||'',
 async activate(shortId,requestId){if(!enabled)throw Error('OPEN_DISABLED');const client=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});const r=await client.rpc('oomniah_activate_gift_v1',{p_short_id:shortId,p_request:requestId,p_intent:'recipient_open'});if(r.error)throw Error('OPEN_UNAVAILABLE');return r.data;}};
}
