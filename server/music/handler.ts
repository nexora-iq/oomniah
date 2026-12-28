import {createClient} from '@supabase/supabase-js';
import {MAX_MP3_BYTES} from '../../src/theme-runtime/media/validateMp3.ts';
import {isGiftPublicToken,isIssuedGiftToken} from '../../src/issuance/giftToken.ts';
import {inspectMp3} from './mp3.ts';
import {mediaStore,type Env,type MediaObject} from './storage.ts';
import {themePreviewPhoto} from './themePreviewPhotos.ts';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer'};
const settings={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};

export function createMusicHandler(env:Env){
 const url=env('SUPABASE_URL')??'',anon=env('SUPABASE_ANON_KEY')??'',serviceKey=env('SUPABASE_SERVICE_ROLE_KEY')??'';
 return async(request:Request)=>{
  const route=new URL(request.url);
  const operation=route.pathname.split('/').at(-1);
  const origin=request.headers.get('Origin');
  const appOrigin=env('ISSUANCE_WEB_ORIGIN')||'http://127.0.0.1:5173';
  const cors=origin===appOrigin?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{};
  const reply=(error:string,status:number)=>Response.json({error},{status,headers:{...headers,...cors}});
  if(!url||!anon||!serviceKey)return reply('MUSIC_UNAVAILABLE',503);
  if(request.method==='OPTIONS'&&origin===appOrigin){
   return new Response(null,{status:204,headers:new Headers({...cors,'Access-Control-Allow-Methods':'GET, HEAD, POST, OPTIONS','Access-Control-Allow-Headers':'authorization, content-type, range, x-music-meta, x-theme-id, x-authority-revision','Access-Control-Max-Age':'600'})});
  }
  if(origin&&origin!==appOrigin)return reply('MUSIC_FORBIDDEN',403);
  if(operation==='theme-preview.png')return themePreviewPhoto(request,env,url,anon,serviceKey);
  const service=createClient(url,serviceKey,settings);
  const store=mediaStore(env);
  async function asset(action:string,p_input:Record<string,unknown>):Promise<(MediaObject&{id:string})|null>{
   const result=await service.rpc('oomniah_music_asset_v1',{p_action:action,p_input});
   if(result.error)throw Error('MUSIC_UNAVAILABLE');
   return result.data;
  }
  let selected:MediaObject|null;
  try{
   if((operation==='fill-tracks'||operation==='fill-track.mp3')&&['GET','HEAD'].includes(request.method)){
    const fill=request.headers.get('Authorization')?.match(/^Fill ([a-f0-9-]{36})\.([a-f0-9]{64})$/);
    const track=route.searchParams.get('id')??'';
    const listing=operation==='fill-tracks';
    if(!fill||!uuid.test(fill[1])||!listing&&!uuid.test(track))return reply('MUSIC_NOT_FOUND',404);
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fill[2]))),byte=>byte.toString(16).padStart(2,'0')).join('');
    const result=await service.rpc('oomniah_fill_music_v1',{p_id:fill[1],p_hash:hash,p_action:listing?'choices':'play',p_track:listing?null:track});
    if(result.error)throw Error('MUSIC_UNAVAILABLE');
    if(!result.data)return reply('MUSIC_NOT_FOUND',404);
    if(listing)return Response.json(result.data,{headers:{...headers,...cors}});
    selected=result.data;
   }else if(operation==='gift.mp3'&&['GET','HEAD'].includes(request.method)){
    const short=route.searchParams.get('short')??'';
    if(!isGiftPublicToken(short)||!isIssuedGiftToken(short))return reply('MUSIC_NOT_FOUND',404);
    selected=await asset('gift',{short});
   }else if(operation==='theme-preview.mp3'&&['GET','HEAD'].includes(request.method)){
    const theme=route.searchParams.get('theme')??'',track=route.searchParams.get('track')??'';
    if(!/^them-[a-z0-9-]{1,60}$/.test(theme)||!uuid.test(track)||[...route.searchParams].length!==2)return reply('MUSIC_NOT_FOUND',404);
    const published=await service.rpc('oomniah_theme_preview_asset_v1',{p_action:'music',p_slug:theme,p_ref:track});
    if(published.error)throw Error('MUSIC_UNAVAILABLE');
    selected=published.data;
   }else if(operation==='website.mp3'&&['GET','HEAD'].includes(request.method)){
    const revision=route.searchParams.get('v')??'';
    if(!/^\d{1,18}$/.test(revision)||[...route.searchParams].length!==1)return reply('MUSIC_NOT_FOUND',404);
    const active=await service.rpc('oomniah_website_sound_asset_v1',{p_revision:revision});
    if(active.error)throw Error('MUSIC_UNAVAILABLE');
    selected=active.data;
   }else if((operation==='preview.mp3'&&['GET','HEAD'].includes(request.method))||(operation==='upload'&&request.method==='POST')){
    const bearer=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
    if(!bearer)return reply('MUSIC_FORBIDDEN',403);
    const client=createClient(url,anon,{...settings,global:{headers:{Authorization:'Bearer '+bearer}}});
    const access=await client.rpc('oomniah_music_library_v1',{p_action:operation==='upload'?'upload':'access',p_input:{}});
    if(access.error)return reply('MUSIC_FORBIDDEN',403);
    if(operation==='upload'){
     const type=request.headers.get('content-type');
     if(type!=='audio/mpeg'||Number(request.headers.get('content-length'))>MAX_MP3_BYTES)return reply('MUSIC_INVALID_MP3',400);
     let meta:Record<string,unknown>;
     try{meta=JSON.parse(decodeURIComponent(request.headers.get('x-music-meta')??''));}catch{return reply('MUSIC_INVALID_META',400);}
     if(!meta||typeof meta!=='object'||Array.isArray(meta))return reply('MUSIC_INVALID_META',400);
     const reader=request.body?.getReader();
     if(!reader)return reply('MUSIC_INVALID_MP3',400);
     const parts:Uint8Array[]=[];let size=0;
     try{
      while(true){
       const {done,value}=await reader.read();
       if(done)break;
       size+=value.length;
       if(size>MAX_MP3_BYTES){await reader.cancel();return reply('MUSIC_INVALID_MP3',413);}
       parts.push(value);
      }
     }finally{reader.releaseLock();}
     const bytes=new Uint8Array(size);
     let offset=0;
     for(const part of parts){bytes.set(part,offset);offset+=part.length;}
     let info;
     try{info=inspectMp3(bytes);}catch{return reply('MUSIC_INVALID_MP3',400);}
     const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
     const prior=await asset('lookup',{digest});
     if(prior)return Response.json({duplicate:true,id:prior.id},{headers:{...headers,...cors}});
     const user=await client.auth.getUser(bearer);
     if(user.error||!user.data.user)return reply('MUSIC_FORBIDDEN',403);
     const label=(value:unknown,max:number)=>typeof value==='string'?value.trim().slice(0,max):'';
     if(!store.backend)return reply('R2_NOT_CONFIGURED',503);
     await store.put(digest,bytes.buffer);
     const result=await asset('register',{digest,backend:store.backend,actor:user.data.user.id,
      name:label(meta.name,160)||info.name||label(meta.filename,160)||'أغنية جديدة',artist:label(meta.artist,160)||info.artist,
      category:label(meta.category,80),tags:Array.isArray(meta.tags)?meta.tags.slice(0,12).map(value=>label(value,40)).filter(Boolean):[],
      duration_ms:info.duration_ms,bytes:size});
     return Response.json({id:result?.id,duration_ms:info.duration_ms},{headers:{...headers,...cors}});
    }
    const id=route.searchParams.get('id')??'';
    if(!uuid.test(id))return reply('MUSIC_NOT_FOUND',404);
    selected=await asset('preview',{id,owner:access.data.owner===true});
   }else return reply('MUSIC_NOT_FOUND',404);
   if(!selected)return reply('MUSIC_NOT_FOUND',404);
   const range=request.headers.get('range')??undefined;
   if(range&&!/^bytes=(?:\d{1,15}-\d{0,15}|-\d{1,15})$/.test(range))return reply('MUSIC_INVALID_RANGE',416);
   const upstream=await store.get(selected,request.method,range);
   if(!upstream.ok&&upstream.status!==416)return reply('MUSIC_UNAVAILABLE',503);
   const responseHeaders=new Headers({...headers,...cors,'Content-Type':'audio/mpeg','Accept-Ranges':'bytes'});
   for(const name of ['Content-Range','Content-Length']){
    const value=upstream.headers.get(name);
    if(value)responseHeaders.set(name,value);
   }
   return new Response(request.method==='HEAD'?null:upstream.body,{status:upstream.status,headers:responseHeaders});
  }catch{return reply('MUSIC_UNAVAILABLE',503);}
 };
}
