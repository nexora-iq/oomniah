import {digest,readBounded,validateDocument} from '../accounting/fileSecurity.ts';
import {readPrivatePhoto} from '../music/privatePhotos.ts';
import type {Env} from '../music/storage.ts';
import {validateMp3} from '../../src/theme-runtime/media/validateMp3.ts';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const actions=new Set(['open','save','media','upload']);
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const json=(state:string,status=200)=>Response.json({state},{status,headers});

function base64(bytes:Uint8Array){
 let binary='';
 for(let offset=0;offset<bytes.length;offset+=8192)binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
 return btoa(binary);
}

export function createCustomerEditHandler(env:Env){
 const service=env('SUPABASE_SERVICE_ROLE_KEY')??'';
 const source=env('SUPABASE_URL')??'';
 const local=['http://127.0.0.1:5173','http://localhost:5173'];
 return async(request:Request)=>{
  const origin=request.headers.get('Origin');
  if(origin!=='https://oomniah.com'&&!(env('OOMNIAH_CLOUDFLARE_ENABLED')!=='true'&&local.includes(origin??'')))return json('missing',404);
  if(request.method!=='POST')return json('invalid',405);
  if(!service||!source)return json('unavailable',503);
  const operation=new URL(request.url).pathname.split('/').at(-1)??'';
  const capability=/^Edit ([a-f0-9]{64})$/.exec(request.headers.get('Authorization')??'');
  if(!capability||!actions.has(operation))return json('missing',404);
  const hash=await digest(capability[1]);
  const rpc=async(action:string,input:Record<string,unknown>)=>{
   const response=await fetch(new URL('/rest/v1/rpc/oomniah_customer_edit_v1',source),{
    method:'POST',headers:{Authorization:'Bearer '+service,apikey:service,'Content-Type':'application/json'},
    body:JSON.stringify({p_hash:hash,p_action:action,p_input:input}),redirect:'error',signal:AbortSignal.timeout(60000),
   });
   if(!response.ok)throw Error('EDIT_DATABASE_UNAVAILABLE');
   return await response.json() as {state:string;remaining?:number;paid_ready?:boolean;kind?:string;base64?:string;digest?:string;size?:number};
  };
  try{
   let input:Record<string,unknown>={};
   if(operation==='upload'){
    const id=request.headers.get('x-media-id')??'',kind=request.headers.get('x-media-kind');
    if(!uuid.test(id)||(kind!=='photo'&&kind!=='song'))return json('invalid',400);
    const access=await rpc('open',{});
    if(access.state!=='ok')return json(access.state);
    if(!access.remaining&&!access.paid_ready)return json('payment_required');
    try{
     const mime=request.headers.get('Content-Type')??'';
     const bytes=await readBounded(request,kind==='photo'?5*1024*1024:3*1024*1024);
     if(kind==='photo')input={id,kind,base64:base64(await validateDocument(bytes,mime))};
     else{
      const file=new File([new Uint8Array(bytes)],'song.mp3',{type:mime});
      if(!(await validateMp3(file)).valid)return json('invalid_song',400);
      input={id,kind,base64:base64(bytes)};
     }
    }catch{return json('upload_invalid',400);}
   }else if(operation!=='open'){
    try{
     const value=JSON.parse(new TextDecoder().decode(await readBounded(request,250000)));
     if(!value||typeof value!=='object'||Array.isArray(value))return json('invalid',400);
     input=operation==='media'?{id:value.id}:value;
    }catch{return json('invalid',400);}
   }
   const result=await rpc(operation,input);
   if(operation==='media'&&result.state==='ok'){
    const mime=result.kind==='song'?'audio/mpeg':'image/png';
    const bytes=result.base64?Uint8Array.from(atob(result.base64),c=>c.charCodeAt(0)):
     result.kind==='photo'&&result.digest&&/^[a-f0-9]{64}$/.test(result.digest)&&result.size?
      await readPrivatePhoto(env,{digest:result.digest,bytes:result.size}):null;
    return bytes?new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':mime}}):json('media_missing',404);
   }
   return Response.json(result,{status:['missing','closed','ineligible'].includes(result.state)?404:200,headers});
  }catch{return json('unavailable',503);}
 };
}
