import { timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { generateRequestDetails } from 'web-push';
import { pushConfig } from '../../../server/notifications/config.ts';
import { dispatch } from '../../../server/notifications/dispatch.mjs';
import { gatewayTargetAllowed } from '../../../server/runtime/target.ts';
import { productionSiteOrigin } from '../../../src/routing/production.ts';

const env=(key:string)=>Deno.env.get(key);
const status=(code:number)=>new Response(null,{status:code,headers:{'Cache-Control':'private, no-store'}});
const encoder=new TextEncoder();

Deno.serve(async request=>{
 if(!gatewayTargetAllowed(env,'AUTH'))return status(503);
 const path=new URL(request.url).pathname.replace(/\/$/,'');
 const vapidDetails={subject:env('OOMNIAH_VAPID_SUBJECT')??'',publicKey:env('OOMNIAH_VAPID_PUBLIC_KEY')??'',privateKey:env('OOMNIAH_VAPID_PRIVATE_KEY')??''};
 const configured=vapidDetails.subject===productionSiteOrigin&&/^[A-Za-z0-9_-]{43}$/.test(vapidDetails.privateKey)&&
  /^[A-Za-z0-9_-]{87}$/.test(vapidDetails.publicKey);
 if(request.method==='GET'&&path.endsWith('/push-config'))return pushConfig(configured?env:()=>undefined);
 if(request.method!=='POST'||!path.endsWith('/push-config/dispatch'))return status(404);

 const expected=env('OOMNIAH_PUSH_DISPATCH_TOKEN')??'',supplied=request.headers.get('x-push-dispatch-token')??'';
 if(!/^[a-f0-9]{64}$/.test(expected)||!/^[a-f0-9]{64}$/.test(supplied)||
  !timingSafeEqual(encoder.encode(expected),encoder.encode(supplied)))return status(403);
 const serviceKey=env('SUPABASE_SERVICE_ROLE_KEY');
 if(!configured||!serviceKey)return status(503);

 const client=createClient(env('SUPABASE_URL')!,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  await dispatch({
   call:async(name:string,args:Record<string,unknown>)=>{
    const result=await client.rpc(name,args).abortSignal(AbortSignal.timeout(6000));
    if(result.error)throw Error('PUSH_RPC_FAILED');
    return result.data;
   },
   send:async item=>{
    const request=generateRequestDetails({endpoint:item.endpoint,keys:item.keys},JSON.stringify(item.payload),{
     TTL:86400,urgency:'normal',vapidDetails,
    });
    return fetch(request.endpoint,{method:request.method,headers:request.headers,body:request.body,
     redirect:'error',signal:AbortSignal.timeout(4000)});
   },
  });
  return status(204);
 }catch{return status(503);}
});
