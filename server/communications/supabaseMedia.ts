import {createClient} from '@supabase/supabase-js';
import {campaignBucket,videoLimit,type CampaignMediaDependencies} from './media.ts';
import {gatewayTargetAllowed} from '../runtime/target.ts';

export function campaignMediaDependencies(env:(name:string)=>string|undefined):CampaignMediaDependencies{
 const url=env('SUPABASE_URL')??'',anon=env('SUPABASE_ANON_KEY')??'',serviceKey=env('SUPABASE_SERVICE_ROLE_KEY')??'';
 const enabled=Boolean(anon&&serviceKey)&&gatewayTargetAllowed(env,'CAMPAIGN');
 const auth={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
 const service=()=>createClient(url,serviceKey,{auth});
 function checked<T>(result:{data:T;error:{message:string}|null}):T{
  if(result.error)throw Error(result.error.message);return result.data;
 }
 return {
  enabled,origin:env('CAMPAIGN_WEB_ORIGIN')??'http://127.0.0.1:5173',
  async rpc(token,name,args){
   const client=createClient(url,anon,{auth,...(token&&{global:{headers:{Authorization:'Bearer '+token}}})});
   if(token){const result=await client.auth.getUser(token);if(result.error||!result.data.user?.email_confirmed_at)throw Error('CAMPAIGN_FORBIDDEN');}
   return checked(await client.rpc(name,args));
  },
  async service(name,args){return checked(await service().rpc(name,args));},
  storage:{
   async upload(path,bytes,mime='image/png'){checked(await service().storage.from(campaignBucket).upload(path,new Uint8Array(bytes),{contentType:mime,upsert:false,cacheControl:'0'}));},
   async download(path){
    const image=checked(await service().storage.from(campaignBucket).download(path));
    if(!image||image.size>videoLimit)throw Error('CAMPAIGN_IMAGE_INVALID');return new Uint8Array(await image.arrayBuffer());
   },
   async remove(path){checked(await service().storage.from(campaignBucket).remove([path]));},
  },
 };
}
