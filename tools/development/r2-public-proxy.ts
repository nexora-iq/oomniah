import type {IncomingMessage,ServerResponse} from 'node:http';
import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {stateDir} from './paths.mjs';
import {localR2Environment} from './r2-env.mjs';
import {r2Bucket} from '../../server/music/storage.ts';

const indexPath=join(stateDir,'r2-public-index.json');
type IndexEntry={key:string;type:string;bytes:number};
let cached:{time:number;entries:Record<string,IndexEntry>}|undefined;
export async function servePublicR2(req:IncomingMessage,res:ServerResponse,path:string){
 if(!/^\/(?:official\/launch-artwork\/v1\/|themes\/)[^?]+$/.test(path)||!['GET','HEAD'].includes(req.method??''))return false;
 try{
  const time=statSync(indexPath).mtimeMs;
  if(cached?.time!==time)cached={time,entries:JSON.parse(readFileSync(indexPath,'utf8'))};
  const item=cached.entries[encodeURI(path)];
  if(!item||!/^launch-assets\/[0-9a-f]{64}\.[a-z0-9]{2,6}$/.test(item.key))return false;
  const env=localR2Environment();
  if(!env.R2_ACCOUNT_ID)return false;
  const range=req.headers.range;
  const r=await r2Bucket(name=>env[name],'public')(item.key,{method:req.method,
   headers:range?{range}:{},signal:AbortSignal.timeout(5500)});
  if(!r.ok||range&&r.status!==206)return false;
  res.statusCode=r.status;res.setHeader('content-type',item.type);res.setHeader('x-content-type-options','nosniff');
  res.setHeader('cache-control','public, max-age=300');res.setHeader('accept-ranges','bytes');
  for(const name of ['content-length','content-range']){
   const value=r.headers.get(name);if(value)res.setHeader(name,value);
  }
  res.setHeader('x-oomnia-media','r2');
  if(req.method==='HEAD'||!r.body)res.end();
  else{
   const stream=Readable.fromWeb(r.body as import('node:stream/web').ReadableStream);
   stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
  }
  return true;
 }catch{return false;}
}
