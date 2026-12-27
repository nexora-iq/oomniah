import {validThemeMp4} from '../theme-management/assets.ts';
import {isGiftPublicToken} from '../../src/issuance/giftToken.ts';
import {digest,readBounded,validateDocument} from '../accounting/fileSecurity.ts';

export const campaignBucket='oomniah_campaign_images';
export const imageLimit=2*1024*1024,videoLimit=5*1024*1024;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

type Arg=Record<string,string|number|null>;
export interface CampaignMediaDependencies{
 enabled:boolean;origin:string;
 rpc(bearer:string|null,name:string,args:Arg):Promise<unknown>;
 service(name:string,args:Arg):Promise<unknown>;
 storage:{
  upload(path:string,bytes:Uint8Array,mime?:string):Promise<void>;
  download(path:string):Promise<Uint8Array>;
  remove(path:string):Promise<void>;
 };
}

export function createCampaignMediaHandler(d:CampaignMediaDependencies){
 return async(req:Request)=>{
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
   'Access-Control-Allow-Origin':d.origin,'Access-Control-Allow-Methods':'POST,OPTIONS',
   'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-campaign-id,x-authority-revision,x-client-info,x-communication-channel','Vary':'Origin'};
  const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json'}});
  if(req.headers.has('Origin')&&req.headers.get('Origin')!==d.origin)return reply({error:'CAMPAIGN_ORIGIN_DENIED'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(!d.enabled)return reply({error:'CAMPAIGN_MEDIA_DISABLED'},503);
  if(req.method!=='POST')return reply({error:'CAMPAIGN_METHOD_DENIED'},405);
  const bearer=req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1]??null;
  const revision=req.headers.get('x-authority-revision');
  const path=new URL(req.url).pathname;
  try{
   if(path.endsWith('/upload')){
    const id=req.headers.get('x-campaign-id');
    if(!bearer||!revision||!/^\d{1,19}$/.test(revision)||!id||!uuid.test(id))return reply({error:'CAMPAIGN_FORBIDDEN'},403);
    const channel=req.headers.get('x-communication-channel')??'ad';if(!['ad','notification'].includes(channel))return reply({error:'CAMPAIGN_INVALID'},400);
    await d.rpc(bearer,'oomniah_communication_image_prepare_v1',{p_revision:revision,p_id:id,p_channel:channel});
    const video=req.headers.get('content-type')==='video/mp4';if(video&&channel!=='ad')return reply({error:'CAMPAIGN_IMAGE_INVALID'},400);const raw=await readBounded(req,video?videoLimit:imageLimit);if(video&&!validThemeMp4(raw))return reply({error:'CAMPAIGN_IMAGE_INVALID'},400);const bytes=video?raw:await validateDocument(raw,req.headers.get('content-type')??'');const mime=video?'video/mp4':'image/png',objectPath=id+(video?'.mp4':'.png');
    const sha=await digest(bytes);
    try{await d.storage.upload(objectPath,bytes,mime);}catch{
     const existing=await d.storage.download(objectPath);
     if(await digest(existing)!==sha)throw Error('CAMPAIGN_IMAGE_CONFLICT');
    }
    await d.service('oomniah_campaign_media_validate_v1',{p_id:id,p_digest:sha,p_bytes:bytes.length,p_mime:mime});
    return reply({id},201);
   }
   if(!path.endsWith('/image')&&!path.endsWith('/cleanup'))return reply({error:'CAMPAIGN_MISSING'},404);
   const value=JSON.parse(new TextDecoder().decode(await readBounded(req,2048)));
   if(!value||typeof value!=='object'||Array.isArray(value))return reply({error:'CAMPAIGN_INVALID'},400);
   const id=typeof value.id==='string'&&uuid.test(value.id)?value.id:null;
   if(path.endsWith('/cleanup')){
    if(!bearer||!revision||!/^\d{1,19}$/.test(revision)||value.id!=null&&!id)return reply({error:'CAMPAIGN_FORBIDDEN'},403);
    const ids=await d.rpc(bearer,'oomniah_campaign_image_cleanup_v1',{p_revision:revision,p_id:id}) as string[];
    let removed=0;
    for(const imageId of ids){
     try{const info=await d.service('oomniah_campaign_media_info_v1',{p_id:imageId}) as {mime?:string}|null;await d.storage.remove(imageId+(info?.mime==='video/mp4'?'.mp4':'.png'));
      await d.service('oomniah_campaign_image_service_v1',{p_id:imageId,p_action:'removed'});removed++;
     }catch{/* Unfinished cleanup remains eligible on the next request. */}
    }
    return reply({removed,pending:ids.length-removed});
   }
   const surface=value.surface,key=value.key??'';
   if(!id||typeof surface!=='string'||!['admin','agent','agent_archive','site','gift'].includes(surface)||typeof key!=='string'
    ||surface==='gift'&&!isGiftPublicToken(key)||surface==='site'&&!['home','privacy','terms','message','about','contact','faq','how','prices','themes','agents','agent_guide','agent_terms','agent_privacy'].includes(key)||key.length>128
    ||['admin','agent','agent_archive'].includes(surface)&&!bearer)
   return reply({error:'CAMPAIGN_IMAGE_DENIED'},404);
   const allowed=await d.rpc(surface==='gift'||surface==='site'?null:bearer,'oomniah_campaign_image_access_v1',
    {p_id:id,p_surface:surface,p_key:key,p_revision:surface==='admin'?revision:null});
   if(allowed!==true)return reply({error:'CAMPAIGN_IMAGE_DENIED'},404);
   const info=await d.service('oomniah_campaign_media_info_v1',{p_id:id}) as {mime?:string}|null;const video=info?.mime==='video/mp4';const bytes=await d.storage.download(id+(video?'.mp4':'.png'));
   if(bytes.length<45||bytes.length>(video?videoLimit:imageLimit))return reply({error:'CAMPAIGN_IMAGE_DENIED'},404);
   return new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':video?'video/mp4':'image/png'}});
  }catch(e){
   const raw=e instanceof Error?e.message:'';
   const error=/^(CAMPAIGN_|AUTHORITY_|OPERATIONS_)[A-Z_]{2,80}$/.test(raw)?raw:
    ['INVALID_DOCUMENT','BODY_TOO_LARGE','DOCUMENT_DECOMPRESSION_LIMIT','UNSUPPORTED_DOCUMENT_IMAGE'].includes(raw)?'CAMPAIGN_IMAGE_INVALID':'CAMPAIGN_MEDIA_FAILED';
   return reply({error},error==='CAMPAIGN_IMAGE_LIMIT'?429:400);
  }
 };
}
