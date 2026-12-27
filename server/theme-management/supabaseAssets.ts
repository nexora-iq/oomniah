import {createClient} from '@supabase/supabase-js';
import {createThemeAssetHandler} from './assets.ts';
import {gatewayTargetAllowed} from '../runtime/target.ts';
export function createSupabaseThemeAssetHandler(env:(key:string)=>string|undefined){
const url=env('SUPABASE_URL')??'',anon=env('SUPABASE_ANON_KEY')??'',key=env('SUPABASE_SERVICE_ROLE_KEY')??'';
const enabled=Boolean(anon&&key)&&gatewayTargetAllowed(env,'THEME_ASSETS');
const auth={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
async function service(name:string,args:Record<string,unknown>){
 const {data,error}=await createClient(url,key,{auth}).rpc(name,args);
 if(error)throw Error('THEME_ASSET_UNAVAILABLE');
 return data;
}
return createThemeAssetHandler({
 enabled,origin:env('THEME_ASSETS_WEB_ORIGIN')??'http://127.0.0.1:5173',
 async authorize(token,revision,theme){
  const client=createClient(url,anon,{auth,global:{headers:{Authorization:'Bearer '+token}}});
  const {data,error}=await client.auth.getUser(token);
  if(error||!data.user?.email_confirmed_at)throw Error('THEME_FORBIDDEN');
  const allowed=await client.rpc('oomniah_theme_assets_v1',{p_revision:revision,p_theme:theme,p_action:'authorize'});
  if(allowed.error)throw Error('THEME_FORBIDDEN');
  return data.user.id;
 },
 commit:(actor,revision,theme,kind,mime,label,content)=>service('oomniah_theme_asset_commit_v1',{
  p_actor:actor,p_revision:revision,p_theme:theme,p_kind:kind,p_mime:mime,p_label:label,p_content:content}),
 cover:id=>service('oomniah_theme_cover_v1',{p_asset:id}),
 runtime:(surface,key,version,slot)=>service('oomniah_theme_runtime_asset_v1',{p_surface:surface,p_key:key,p_version:version,p_slot:slot}),
});
}
