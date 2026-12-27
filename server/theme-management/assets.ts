import {readBounded,validateDocument} from '../accounting/fileSecurity.ts';
import {validateMp3} from '../../src/theme-runtime/media/validateMp3.ts';

import {runtimeExtension,runtimeId as uuid,runtimeKey,runtimeSlots as assetKinds,slotDefinitions,type RuntimeSlot as AssetKind} from '../../src/theme-management/runtimeSlots.ts';

export type { AssetKind };
type Asset={mime:string;content:string};
export type ThemeAssetDependencies={
 enabled:boolean;origin:string;
 authorize(token:string,revision:string,theme:string):Promise<string>;
 commit(actor:string,revision:string,theme:string,kind:AssetKind,mime:string,label:string,content:string):Promise<string>;
 cover(id:string):Promise<Asset|null>;
 runtime?(surface:'gift'|'preview',key:string,version:string,slot:AssetKind):Promise<Asset|null>;
};

export function validThemeMp4(bytes:Uint8Array){
 if(bytes.length<24)return false;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const boxType=(offset:number)=>String.fromCharCode(...bytes.subarray(offset+4,offset+8));
 function hasTrack(start:number,end:number){
  let track=false;
  while(start+8<=end){
   const length=view.getUint32(start);
   if(length<8||start+length>end)return false;
   if(boxType(start)==='trak'&&length>8)track=true;
   start+=length;
  }
  return track&&start===end;
 }
 let cursor=0,metadata=false,data=false;
 while(cursor+8<=bytes.length){
  const length=view.getUint32(cursor);
  const kind=boxType(cursor);
  if(length<8||cursor+length>bytes.length)return false;
  if(cursor===0&&(kind!=='ftyp'||length<16||length%4!==0||
   !['isom','iso2','mp41','mp42','avc1','M4V '].includes(String.fromCharCode(...bytes.subarray(8,12)))))return false;
  if(kind==='moov'){
   if(metadata||!hasTrack(cursor+8,cursor+length))return false;
   metadata=true;
  }
  if(kind==='mdat'&&length>8)data=true;
  cursor+=length;
 }
 return cursor===bytes.length&&metadata&&data;
}

export function createThemeAssetHandler(deps:ThemeAssetDependencies){
 return async(request:Request)=>{
  const headers={'Access-Control-Allow-Origin':deps.origin,'Access-Control-Allow-Methods':'GET,POST,OPTIONS',
   'Access-Control-Allow-Headers':'authorization,content-type,x-theme-id,x-theme-kind,x-theme-label,x-authority-revision,range',
   'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Origin'};
  const reply=(body:unknown,status:number)=>Response.json(body,{status,headers});
  const requestOrigin=request.headers.get('Origin');
  if(requestOrigin&&requestOrigin!==deps.origin)return reply({error:'THEME_FORBIDDEN'},403);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(!deps.enabled)return reply({error:'THEME_ASSET_UNAVAILABLE'},503);
  const url=new URL(request.url);
  if(request.method==='GET'&&url.pathname.endsWith('/cover')){
   const id=url.searchParams.get('id');
   if(!id||!uuid.test(id))return reply({error:'THEME_ASSET_MISSING'},404);
   try{
    const cover=await deps.cover(id);
    if(cover?.mime!=='image/png'||cover.content.length>2900000)return reply({error:'THEME_ASSET_MISSING'},404);
    const bytes=Uint8Array.from(atob(cover.content),char=>char.charCodeAt(0));
    return new Response(bytes,{headers:{...headers,'Content-Type':'image/png','Content-Disposition':'inline'}});
   }catch{return reply({error:'THEME_ASSET_UNAVAILABLE'},503);}
  }
  const runtimePath=url.pathname.match(/\/runtime\.(png|mp3|mp4)$/);
  if(request.method==='GET'&&runtimePath){
   const surface=url.searchParams.get('surface');
   const key=url.searchParams.get('key')??'';
   const version=url.searchParams.get('version')??'';
   const slot=url.searchParams.get('slot') as AssetKind;
   if((surface!=='gift'&&surface!=='preview')||!runtimeKey.test(key)||!uuid.test(version)||
    !assetKinds.includes(slot)||runtimeExtension(slot)!==runtimePath[1]||!deps.runtime)
    return reply({error:'THEME_ASSET_MISSING'},404);
   try{
    const asset=await deps.runtime(surface,key,version,slot);
    const definition=slotDefinitions[slot];
    const max=definition.maxMiB*1024*1024;
    if(asset?.mime!==definition.mime||asset.content.length>Math.ceil(max/3)*4+Math.ceil(max/50))return reply({error:'THEME_ASSET_MISSING'},404);
    const bytes=Uint8Array.from(atob(asset.content),char=>char.charCodeAt(0));
    if(bytes.length===0||bytes.length>max)return reply({error:'THEME_ASSET_MISSING'},404);
    const mediaHeaders={...headers,'Content-Type':asset.mime,'Content-Disposition':'inline','Accept-Ranges':'bytes'};
    const range=request.headers.get('range');
    if(!range)return new Response(bytes,{headers:{...mediaHeaders,'Content-Length':String(bytes.length)}});
    const match=/^bytes=(\d{0,10})-(\d{0,10})$/.exec(range);
    const start=match?.[1]?Number(match[1]):Math.max(0,bytes.length-Number(match?.[2]));
    const end=match?.[1]&&match[2]?Math.min(Number(match[2]),bytes.length-1):bytes.length-1;
    if(!match||(!match[1]&&!match[2])||start>end)return new Response(null,{status:416,headers:{...mediaHeaders,'Content-Range':'bytes */'+bytes.length}});
    return new Response(bytes.slice(start,end+1),{status:206,headers:{...mediaHeaders,
     'Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${bytes.length}`}});
   }catch{return reply({error:'THEME_ASSET_UNAVAILABLE'},503);}
  }
  if(request.method!=='POST'||!url.pathname.endsWith('/upload'))return reply({error:'THEME_ASSET_MISSING'},404);
  const token=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];
  const revision=request.headers.get('x-authority-revision')??'';
  const theme=request.headers.get('x-theme-id')??'';
  if(requestOrigin!==deps.origin||!token||!uuid.test(theme)||!/^[1-9][0-9]{0,18}$/.test(revision))
   return reply({error:'THEME_FORBIDDEN'},403);
  const kind=request.headers.get('x-theme-kind') as AssetKind;
  if(!assetKinds.includes(kind))return reply({error:'THEME_ASSET_INVALID'},400);
  let actor:string;
  try{actor=await deps.authorize(token,revision,theme);}catch{return reply({error:'THEME_FORBIDDEN'},403);}
  const {mime,maxMiB}=slotDefinitions[kind];
  let bytes:Uint8Array;
  let label:string;
  try{
   label=decodeURIComponent(request.headers.get('x-theme-label')??'').trim();
   if(!label||label.length>100||request.headers.get('content-type')!==mime)throw Error('THEME_ASSET_INVALID');
   bytes=await readBounded(request,maxMiB*1024*1024);
   if(mime==='image/png')bytes=await validateDocument(bytes,mime);
   if(mime==='audio/mpeg'&&!(await validateMp3(new File([new Uint8Array(bytes)],'asset.mp3',{type:mime}))).valid)throw Error('THEME_ASSET_INVALID');
   if(mime==='video/mp4'&&!validThemeMp4(bytes))throw Error('THEME_ASSET_INVALID');
  }catch{return reply({error:'THEME_ASSET_INVALID'},400);}
  try{
   const chunks:string[]=[];
   for(let offset=0;offset<bytes.length;offset+=16384)chunks.push(String.fromCharCode(...bytes.subarray(offset,offset+16384)));
   return reply({id:await deps.commit(actor,revision,theme,kind,mime,label,btoa(chunks.join('')))},201);
  }catch{return reply({error:'THEME_ASSET_UNAVAILABLE'},409);}
 };
}
