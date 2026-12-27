import {createClient} from '@supabase/supabase-js';
import {createWebsiteAssetHandler} from './assets.ts';

import {gatewayTargetAllowed} from '../runtime/target.ts';
export function createSupabaseWebsiteAssetHandler(env:(key:string)=>string|undefined){
const url=env('SUPABASE_URL')??'',anon=env('SUPABASE_ANON_KEY')??'',key=env('SUPABASE_SERVICE_ROLE_KEY')??'';
const enabled=Boolean(anon&&key)&&gatewayTargetAllowed(env,'WEBSITE_ASSETS');
const auth={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
async function service(name:string,args:Record<string,unknown>){
 const {data,error}=await createClient(url,key,{auth}).rpc(name,args);
 if(error)throw Error('WEBSITE_ASSET_UNAVAILABLE');
 return data;
}
return createWebsiteAssetHandler({enabled,origin:env('WEBSITE_ASSETS_WEB_ORIGIN')??'http://127.0.0.1:5173',
 async authorize(token,revision){
  const client=createClient(url,anon,{auth,global:{headers:{Authorization:'Bearer '+token}}});
  const {data,error}=await client.auth.getUser(token);
  if(error||!data.user?.email_confirmed_at)throw Error('WEBSITE_FORBIDDEN');
  const permission=await client.rpc('oomniah_website_asset_admin_v1',{p_revision:revision});
  if(permission.error)throw Error('WEBSITE_FORBIDDEN');
  return data.user.id;
 },
 commit:(actor,revision,label,body)=>service('oomniah_website_asset_commit_v1',{p_actor:actor,p_revision:revision,p_label:label,p_base64:body}),
 read:id=>service('oomniah_website_asset_v1',{p_asset:id}),
 readMedia:(id,mime)=>service('oomniah_website_media_v1',{p_asset:id,p_mime:mime}),
 commitVideo:(actor,revision,label,body)=>service('oomniah_website_video_commit_v1',{p_actor:actor,p_revision:revision,p_label:label,p_base64:body}),
});
}
