import {createHash} from 'node:crypto';
import {readdir,readFile,rename,writeFile} from 'node:fs/promises';
import {join,relative} from 'node:path';
import {root,stateDir} from './paths.mjs';
import {localR2Environment} from './r2-env.mjs';
import {r2Bucket} from '../../server/music/storage.ts';

const releases={
 'them-1-hello-kitty':'v4','them-2-kitty-box':'v6-1','them-9-wenter-wendow-final':'v4-5',
 'them-3-mekasa':'v2','them-8-love-me1':'v4','them-6-happy-birthday':'original-upgrade',
 'them-5-stars':'original-upgrade','them-4-kromi':'final-handoff','them-10-arrow-letter':'v1',
};
const types={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',avif:'image/avif',mp4:'video/mp4',webm:'video/webm',woff2:'font/woff2',ttf:'font/ttf'};
const max=25*1024*1024;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const publicFolder=join(root,'public');
const filename=join(stateDir,'r2-public-index.json');
const run=process.argv.includes('--copy');

async function scan(folder){
 const files=await readdir(folder,{withFileTypes:true});
 const children=await Promise.all(files.map(async file=>{
  const full=join(folder,file.name);
  if(file.isDirectory())return ['source-atlases','node_modules'].includes(file.name)?[]:scan(full);
  const type=types[file.name.split('.').at(-1).toLowerCase()];
  if(!file.isFile()||!type)return [];
  return [{full,type,path:'/'+relative(publicFolder,full).replaceAll('\\','/')}];
 }));
 return children.flat();
}
const paths=['official/launch-artwork/v1',...Object.entries(releases).map(([slug,release])=>'themes/'+slug+'/'+release)];
try{
 const catalog=(await Promise.all(paths.map(dir=>scan(join(publicFolder,dir))))).flat();
 const eligible=[];
 let bytes=0;
 for(const entry of catalog){
  const payload=await readFile(entry.full);
  if(!payload.length||payload.length>max)continue;
  bytes+=payload.length;
  eligible.push({...entry,bytes:payload.length,digest:hash(payload)});
 }
 console.log('Eligible checked-in public assets: '+eligible.length+' files, '+bytes+' bytes.');
 if(run){
  const cfg=localR2Environment();
  if(!cfg.R2_ACCOUNT_ID)throw Error('R2_CONFIG_REQUIRED');
  const request=r2Bucket(name=>cfg[name],'public');
  const index={};
  let next=0;
  async function copy(){
   while(next<eligible.length){
    const row=eligible[next++];
    const key='launch-assets/'+row.digest+row.path.slice(row.path.lastIndexOf('.')).toLowerCase();
    const payload=await readFile(row.full);
    if(hash(payload)!==row.digest)throw Error('ASSET_CHANGED_DURING_COPY');
    const sent=await request(key,{method:'PUT',body:payload,signal:AbortSignal.timeout(20000),headers:{'Content-Type':row.type,'x-amz-storage-class':'STANDARD'}});
    if(!sent.ok)throw Error('ASSET_UPLOAD_FAILED');
    const copied=await request(key,{signal:AbortSignal.timeout(20000)});
    if(!copied.ok||hash(new Uint8Array(await copied.arrayBuffer()))!==row.digest)throw Error('ASSET_COPY_VERIFICATION_FAILED');
    index[encodeURI(row.path)]={key,type:row.type,bytes:row.bytes};
   }
  }
  await Promise.all(Array.from({length:4},copy));
  await writeFile(filename+'.tmp',JSON.stringify(index),{mode:0o600});
  await rename(filename+'.tmp',filename);
  console.log('Verified and activated the local R2 public asset index.');
 }
}catch(error){
 console.error('Public asset copy stopped. The previous index and local originals are retained. '+(/^[A-Z_]+$/.test(error.message)?error.message:'Check local network and files.'));
 process.exitCode=1;
}
