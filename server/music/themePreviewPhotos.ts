import {createClient} from '@supabase/supabase-js';
import {readBounded,validateDocument} from '../accounting/fileSecurity.ts';
import {r2Bucket,type Env} from './storage.ts';

const slugPattern=/^them-[a-z0-9-]{1,60}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const photoPattern=/^[a-f0-9]{64}$/;
const maxBytes=5*1024*1024;
const auth={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
const privateHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};

export async function themePreviewPhoto(request:Request,env:Env,base:string,anon:string,serviceKey:string){
 const route=new URL(request.url);
 const reply=(error:string,status:number)=>Response.json({error},{status,headers:privateHeaders});
 const service=createClient(base,serviceKey,{auth});
 const apiHost=new URL(base).hostname;
 const local=['localhost','127.0.0.1','kong','supabase_kong_oomniah-owner-review'].includes(apiHost);
 function object(path:string,init:RequestInit){
  if(!local)return r2Bucket(env,'private')(path,init);
  const headers=new Headers(init.headers);
  headers.set('Authorization','Bearer '+serviceKey);
  headers.set('apikey',serviceKey);
  if(init.method==='POST')headers.set('x-upsert','true');
  return fetch(new URL('/storage/v1/object/'+(init.method==='POST'?'':'authenticated/')+'oomniah_media/'+path,base),{...init,headers});
 }
 try{
  const uploading=request.method==='POST';
  const draft=uploading||route.searchParams.has('draft');
  let slug=route.searchParams.get('theme')??'';
  if(draft){
   const bearer=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];
   const theme=request.headers.get('x-theme-id')??'',revision=request.headers.get('x-authority-revision')??'';
   if(!bearer||!uuid.test(theme)||!/^\d{1,18}$/.test(revision))return reply('THEME_PREVIEW_FORBIDDEN',403);
   const client=createClient(base,anon,{auth,global:{headers:{Authorization:'Bearer '+bearer}}});
   const allowed=await client.rpc('oomniah_theme_preview_admin_v1',{p_theme:theme,p_revision:revision,p_action:'authorize'});
   if(allowed.error||typeof allowed.data?.slug!=='string')return reply('THEME_PREVIEW_FORBIDDEN',403);
   slug=allowed.data.slug;
  }
  if(!slugPattern.test(slug))return reply('THEME_PREVIEW_MISSING',404);
  if(uploading){
   if(request.headers.get('Content-Type')!=='image/png')return reply('THEME_PREVIEW_INVALID_PHOTO',400);
   let bytes:Uint8Array;
   try{bytes=await validateDocument(await readBounded(request,maxBytes),'image/png');}
   catch{return reply('THEME_PREVIEW_INVALID_PHOTO',400);}
   const ref=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(bytes))),byte=>byte.toString(16).padStart(2,'0')).join('');
   const stored=await object('theme-previews/'+slug+'/'+ref+'.png',{
    method:local?'POST':'PUT',body:new Uint8Array(bytes),headers:{'Content-Type':'image/png'},signal:AbortSignal.timeout(15000),
   });
   if(!stored.ok)return reply('THEME_PREVIEW_UPLOAD_FAILED',503);
   const recorded=await service.rpc('oomniah_theme_preview_asset_v1',{p_action:'register_photo',p_slug:slug,p_ref:ref,p_bytes:bytes.length});
   if(recorded.error||recorded.data?.ref!==ref)return reply('THEME_PREVIEW_UPLOAD_FAILED',503);
   return Response.json({ref},{status:201,headers:privateHeaders});
  }
  if(!['GET','HEAD'].includes(request.method))return reply('THEME_PREVIEW_INVALID_REQUEST',405);
  const ref=route.searchParams.get('photo')??'';
  if(!photoPattern.test(ref))return reply('THEME_PREVIEW_MISSING',404);
  const asset=await service.rpc('oomniah_theme_preview_asset_v1',{p_action:draft?'draft_photo':'public_photo',p_slug:slug,p_ref:ref});
  if(asset.error)return reply('THEME_PREVIEW_UNAVAILABLE',503);
  if(!Number.isInteger(asset.data?.bytes)||asset.data.bytes<1||asset.data.bytes>maxBytes)return reply('THEME_PREVIEW_MISSING',404);
  const stored=await object('theme-previews/'+slug+'/'+ref+'.png',{method:request.method,signal:AbortSignal.timeout(8000)});
  if(!stored.ok)return reply('THEME_PREVIEW_UNAVAILABLE',503);
  return new Response(request.method==='HEAD'?null:stored.body,{headers:{
   ...privateHeaders,'Content-Type':'image/png','Content-Length':String(asset.data.bytes),ETag:'"'+ref+'"',
   'Cache-Control':draft?'private, no-store':'public, max-age=86400',
  }});
 }catch{return reply('THEME_PREVIEW_UNAVAILABLE',503);}
}
