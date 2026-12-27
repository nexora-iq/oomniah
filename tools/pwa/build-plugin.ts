import type {Plugin} from 'vite';
import {readdir,readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';

const staticRoots=['brand','official','pwa','theme-runtime','themes'];
const permitted=/\.(?:avif|webp|png|jpe?g|svg|gif|ico|woff2?|ttf|css|m?js|html|webmanifest)$/i;
const maxBytes=4*1024*1024;
const manifestAsset='/pwa/asset-index.json';

async function publicAssets(folder:string,prefix=''):Promise<string[]>{
 const entries=await readdir(folder,{withFileTypes:true});
 const files=await Promise.all(entries.map(entry=>{
  const path=prefix+'/'+entry.name;
  return entry.isDirectory()?publicAssets(join(folder,entry.name),path):
   entry.isFile()&&permitted.test(entry.name)?[path]:[];
 }));
 return files.flat();
}

export function pwaBuildPlugin():Plugin{
 let output='dist',root='';
 return {name:'oomniah-pwa-build',apply:'build',configResolved(config){
  output=resolve(config.root,config.build.outDir);root=config.root;
 },async writeBundle(_,bundle){
  const assets:Record<string,[string,number]>={};
  const fingerprint=(path:string,source:string|Uint8Array)=>{
   const bytes=Buffer.byteLength(source);
   if(bytes<=maxBytes)assets[path]=[createHash('sha256').update(source).digest('base64'),bytes];
  };
  const publicDir=join(root,'public');
  for(const directory of staticRoots){
   for(const path of await publicAssets(join(publicDir,directory),'/'+directory)){
    if(path.startsWith('/themes/')&&path.endsWith('.html')&&!path.endsWith('/src/markup.html'))continue;
    fingerprint(path,await readFile(join(publicDir,path.slice(1))));
   }
  }
  for(const [name,item] of Object.entries(bundle)){
   if(name.startsWith('assets/')&&permitted.test(name))fingerprint('/'+name,item.type==='chunk'?item.code:item.source);
  }
  const worker=await readFile(join(publicDir,'oomniah-sw.js'),'utf8');
  const sorted=Object.fromEntries(Object.entries(assets).sort(([a],[b])=>a.localeCompare(b,'en')));
  const build=createHash('sha256').update(worker).update(JSON.stringify(sorted)).digest('hex').slice(0,24);
  const {version}=JSON.parse(await readFile(join(root,'package.json'),'utf8')) as {version:string};
  await mkdir(join(output,'pwa'),{recursive:true});
  await Promise.all([
   writeFile(join(output,'oomniah-sw.js'),worker.replaceAll('__OOMNIAH_PWA_BUILD__',build)),
   writeFile(join(output,'pwa/version.json'),JSON.stringify({build,version})+'\n'),
   writeFile(join(output,manifestAsset.slice(1)),JSON.stringify({build,assets:sorted})+'\n'),
  ]);
 }};
}
