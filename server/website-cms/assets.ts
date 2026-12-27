import {validThemeMp4} from '../theme-management/assets.ts';
import {readBounded,validateDocument} from '../accounting/fileSecurity.ts';

type Dependencies={enabled:boolean;origin:string;authorize(token:string,revision:string):Promise<string>;
 commit(actor:string,revision:string,label:string,body:string):Promise<string>;read(id:string):Promise<string|null>;
 readMedia?(id:string,mime:string):Promise<string|null>; commitVideo?(actor:string,revision:string,label:string,body:string):Promise<string>};

export function createWebsiteAssetHandler(deps:Dependencies){
 return async(request:Request)=>{
  const common={'Access-Control-Allow-Origin':deps.origin,'Access-Control-Allow-Methods':'GET,POST,OPTIONS',
   'Access-Control-Allow-Headers':'authorization,content-type,x-authority-revision,x-website-label,range',
   'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','Vary':'Origin'};
  const reply=(error:string,status:number)=>Response.json({error},{status,headers:common});
  const origin=request.headers.get('origin');
  if(origin&&origin!==deps.origin)return reply('WEBSITE_FORBIDDEN',403);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:common});
  if(!deps.enabled)return reply('WEBSITE_ASSET_UNAVAILABLE',503);
  const url=new URL(request.url);
  if(request.method==='GET'&&/\/(image|video)$/.test(url.pathname)){
   const video=url.pathname.endsWith('/video'),mime=video?'video/mp4':'image/png';
   const id=url.searchParams.get('id')??'';
   if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))return reply('WEBSITE_ASSET_MISSING',404);
   try{
    const value=await (deps.readMedia?deps.readMedia(id,mime):video?null:deps.read(id));
    if(!value||value.length>(video?6990508:2834000))return reply('WEBSITE_ASSET_MISSING',404);
    const bytes=Uint8Array.from(atob(value),char=>char.charCodeAt(0));
    const mediaHeaders={...common,'Content-Type':mime,'Content-Disposition':'inline',
     'Content-Security-Policy':"default-src 'none'; sandbox",...(video?{'Accept-Ranges':'bytes'}:{})};
    const range=request.headers.get('range');
    if(video&&range){
     const match=/^bytes=(\d+)-(\d*)$/.exec(range),start=match?Number(match[1]):-1;
     const end=match?.[2]?Math.min(Number(match[2]),bytes.length-1):bytes.length-1;
     if(start<0||start>end||start>=bytes.length)return new Response(null,{status:416,headers:{...mediaHeaders,'Content-Range':'bytes */'+bytes.length}});
     return new Response(bytes.slice(start,end+1),{status:206,headers:{...mediaHeaders,'Content-Range':'bytes '+start+'-'+end+'/'+bytes.length}});
    }
    return new Response(bytes,{headers:mediaHeaders});
   }catch{return reply('WEBSITE_ASSET_UNAVAILABLE',503);}
  }
  if(request.method!=='POST'||!url.pathname.endsWith('/upload'))return reply('WEBSITE_ASSET_MISSING',404);
  const token=request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];
  const revision=request.headers.get('x-authority-revision')??'';
  if(origin!==deps.origin||!token||!(/^[1-9][0-9]{0,18}$/).test(revision))return reply('WEBSITE_FORBIDDEN',403);
  let actor:string;
  try{actor=await deps.authorize(token,revision);}catch{return reply('WEBSITE_FORBIDDEN',403);}
  const video=request.headers.get('content-type')==='video/mp4';
  let label:string,bytes:Uint8Array;
  try{
   label=decodeURIComponent(request.headers.get('x-website-label')??'').trim();
   if(!label||label.length>100||(!video&&request.headers.get('content-type')!=='image/png'))throw Error();
   const body=await readBounded(request,(video?5:2)*1024*1024);
   if(video&&!validThemeMp4(body))throw Error();
   bytes=video?body:await validateDocument(body,'image/png');
  }catch{return reply('WEBSITE_ASSET_INVALID',400);}
  try{
   const chunks:string[]=[];
   for(let pos=0;pos<bytes.length;pos+=16384)chunks.push(String.fromCharCode(...bytes.subarray(pos,pos+16384)));
   const commit=video?deps.commitVideo:deps.commit;
   if(!commit)throw Error();
   const id=await commit(actor,revision,label,btoa(chunks.join('')));
   return Response.json({id},{status:201,headers:common});
  }catch{return reply('WEBSITE_ASSET_UNAVAILABLE',409);}
 };
}
