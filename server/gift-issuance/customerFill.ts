import {readBounded,validateDocument} from '../accounting/fileSecurity.ts';
import {requestFailure} from '../../src/shared/requestReliability.ts';

export type FillOperation='status'|'publish'|'prepare'|'upload'|'remove'|'recover'|'save'|'delivery';
export interface FillDependencies{
 enabled:boolean;
 origin:string;
 previewMedia?(id:string,hash:string,media:string,kind:'photo'|'song'):Promise<{base64:string}|null>;
 dispatch(id:string,hash:string,operation:FillOperation,input:unknown,base64:string|null):Promise<Record<string,unknown>>;
}
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const actions=new Set(['status','publish','upload','remove','preview-media','recover','save','delivery']);
const states=new Set(['ready','issued','read_only','expired','cancelled','missing','invalid','limited','full','removed','uploaded','retry','unavailable','quote_changed','conflict','used','disabled','saved','draft_conflict','maintenance','payment_required','music_unavailable','processing','publication_busy']);
function encodeBytes(bytes:Uint8Array){
 let result='';
 for(let offset=0;offset<bytes.length;offset+=16384)result+=String.fromCharCode(...bytes.subarray(offset,offset+16384));
 return btoa(result);
}
export function createFillHandler(deps:FillDependencies){
 let requests=0, resetAt=0;
 const headers={
  'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive',
  'X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':deps.origin,'Vary':'Origin',
  'Access-Control-Allow-Headers':'authorization,content-type,x-fill-asset,x-fill-kind',
  'Access-Control-Allow-Methods':'POST,OPTIONS',
 };
 const response=(body:Record<string,unknown>,status=200)=>Response.json(body,{status,headers});
 const outcome=(body:Record<string,unknown>)=>body.state==='issued'
  ?response({state:'issued',short_id:body.short_id,theme_slug:body.theme_slug,plan_label:body.plan_label,duration_type:body.duration_type,expires_at:body.expires_at,unlimited:body.unlimited,qr_design:body.qr_design,
    ...(body.delivery===true?{delivery:true,gift_state:body.gift_state}:{})})
  :states.has(String(body.state))
  ?response(body,body.state==='processing'?202:body.state==='expired'?410:body.state==='read_only'||body.state==='conflict'||body.state==='used'?409:200)
  :response({state:'retry'},503);
 return async function handle(request:Request){
  if(!deps.enabled||request.headers.get('Origin')!==deps.origin)return response({state:'missing'},404);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  const action=new URL(request.url).pathname.split('/').pop() as FillOperation|'preview-media';
  if(request.method!=='POST'||!actions.has(action))return response({state:'missing'},404);
  const now=Date.now();
  if(now>=resetAt){resetAt=now+1000;requests=0;}
  if(++requests>100)return Response.json({state:'limited'},{status:429,headers:{...headers,'Retry-After':'1'}});
  const match=request.headers.get('Authorization')?.match(action==='delivery'?/^Delivery ([0-9a-f-]{36})\.([a-f0-9]{64})$/:action==='recover'?/^Receipt ([0-9a-f-]{36})\.([a-f0-9]{64})$/:/^Fill ([0-9a-f-]{36})\.([a-f0-9]{64})$/);
  if(!match||!uuid.test(match[1]))return response({state:'missing'},404);
  const [_,id,token]=match;
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),byte=>byte.toString(16).padStart(2,'0')).join('');
  const mime=request.headers.get('Content-Type')?.split(';')[0]||'';
  try{
   if(action==='preview-media'){
    const media=request.headers.get('x-fill-asset')||'',kind=request.headers.get('x-fill-kind');
    if(!uuid.test(media)||(kind!=='photo'&&kind!=='song')||!deps.previewMedia)return response({state:'missing'},404);
    const result=await deps.previewMedia(id,hash,media,kind);
    return result?response({state:'media',base64:result.base64}):response({state:'missing'},404);
   }
   let input:unknown={},base64:string|null=null;
   if(action==='upload'){
    const mediaId=request.headers.get('x-fill-asset')||'',kind=request.headers.get('x-fill-kind');
    if(!uuid.test(mediaId)||kind!=='photo'||mime!=='image/png')return response({state:'invalid'},400);
    input={id:mediaId,kind};
    const check=await deps.dispatch(id,hash,'prepare',input,null);
    if(check.state!=='ready')return outcome(check);
    try{base64=encodeBytes(await validateDocument(await readBounded(request,5*1024*1024),mime));}
    catch{return response({state:'invalid'},400);}
   }else if(action==='publish'||action==='remove'||action==='save'){
    if(mime!=='application/json')return response({state:'invalid'},400);
    try{input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await readBounded(request,262144)));}
    catch{return response({state:'invalid'},400);}
   }
   const result=await deps.dispatch(id,hash,action,input,base64);
   return outcome(result);
  }catch(failure){
   const problem=requestFailure(failure);
   if(problem.kind==='limited')return Response.json({state:'limited'},{status:429,headers:{...headers,'Retry-After':'2'}});
   return response({state:'retry'},503);
  }
 };
}
