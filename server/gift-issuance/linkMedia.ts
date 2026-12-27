import {isIssuedGiftToken} from '../../src/issuance/giftToken.ts';
import {readBounded,validateDocument} from '../accounting/fileSecurity.ts';

type Kind = 'photo' | 'song';
type Ticket = {gift:string;id:string;revision:string;kind:Kind;account?:string;sales?:'paid'|'free'|'studio';session?:string};
export type LinkMediaDependencies = {
 enabled:boolean; origin:string;
 prepare(request:Request,ticket:Ticket):Promise<string>;
 commit(id:string,actor:string,bytes:Uint8Array,ticket:Ticket):Promise<void>;
 read(short:string,id:string):Promise<{kind:Kind;bytes:Uint8Array}|null>;
};
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function createLinkMediaHandler(deps:LinkMediaDependencies) {
 return async (request:Request) => {
  const headers = {'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
   'Access-Control-Allow-Origin':deps.origin,'Access-Control-Allow-Headers':'authorization,content-type,x-link-id,x-media-id,x-media-kind,x-authority-revision,x-issuance-account,x-sales-kind,range',
   'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Vary':'Origin'};
  const reply=(data:unknown,status:number)=>Response.json(data,{status,headers});
  const url=new URL(request.url);
  if (!deps.enabled) return reply({error:'LINK_MEDIA_DISABLED'},503);
  if (request.method==='GET' && /\/read(?:\.mp3)?$/.test(url.pathname)) {
   const short=url.searchParams.get('short')||'',id=url.searchParams.get('id')||'';
   if (!isIssuedGiftToken(short)||!uuid.test(id)) return reply({error:'LINK_MEDIA_NOT_FOUND'},404);
   try {
    const media=await deps.read(short,id);
    if (!media) return reply({error:'LINK_MEDIA_NOT_FOUND'},404);
    const mime=media.kind==='song'?'audio/mpeg':'image/png';
    const responseHeaders={...headers,'Content-Type':mime,'Content-Disposition':'inline','Accept-Ranges':'bytes'};
    const range=request.headers.get('Range');
    if (range) {
     const match=/^bytes=(\d+)-(\d*)$/.exec(range);
     const start=match?Number(match[1]):-1;
     const end=match?.[2]?Math.min(Number(match[2]),media.bytes.length-1):media.bytes.length-1;
     if (start<0||start>end||start>=media.bytes.length) return new Response(null,{status:416,headers:{...headers,'Content-Range':`bytes */${media.bytes.length}`}});
     return new Response(media.bytes.slice(start,end+1),{status:206,headers:{...responseHeaders,'Content-Range':`bytes ${start}-${end}/${media.bytes.length}`}});
    }
    return new Response(new Uint8Array(media.bytes),{headers:responseHeaders});
   } catch {return reply({error:'LINK_MEDIA_UNAVAILABLE'},503);}
  }
  if (request.headers.get('Origin')!==deps.origin) return reply({error:'LINK_MEDIA_ORIGIN_DENIED'},403);
  if (request.method==='OPTIONS') return new Response(null,{status:204,headers});
  const salesRoute=url.pathname.endsWith('/sales-media');
  const direct=url.pathname.endsWith('/issue-photo');
  if (request.method!=='POST'||(!direct&&!salesRoute&&!url.pathname.endsWith('/upload'))) return reply({error:'LINK_MEDIA_METHOD'},405);
  const gift=request.headers.get('x-link-id')||'',id=request.headers.get('x-media-id')||'';
  const revision=request.headers.get('x-authority-revision')||'',kind=request.headers.get('x-media-kind');
  const sales=salesRoute?request.headers.get('x-sales-kind') as 'paid'|'free'|'studio':undefined;
  if(salesRoute&&!['paid','free','studio'].includes(sales??''))return reply({error:'LINK_MEDIA_INVALID'},400);
  const account=direct?request.headers.get('x-issuance-account')||'':undefined;
  if (!uuid.test(gift)||!uuid.test(id)||!/^\d{1,19}$/.test(revision)||kind!=='photo'||(direct&&(kind!=='photo'||!uuid.test(account||'')))) return reply({error:'LINK_MEDIA_INVALID'},400);
  try {
   const ticket={gift,id,revision,kind,account,sales} satisfies Ticket;
   const actor=await deps.prepare(request,ticket);
   const mime=request.headers.get('Content-Type')||'';
   const bytes=await validateDocument(await readBounded(request,5*1024*1024),mime);
   if (await deps.prepare(request,ticket)!==actor) throw Error('LINK_MEDIA_DENIED');
   await deps.commit(id,actor,bytes,ticket);
   return reply({id},201);
  } catch {return reply({error:'LINK_MEDIA_UPLOAD_FAILED'},400);}
 };
}
