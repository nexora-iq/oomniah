// Local source preservation only. Never reads .env/media/customer data or Git credentials.
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir,copyFile,mkdtemp,rm,lstat} from 'node:fs/promises';
import {resolve,dirname,sep,extname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
const workspace=resolve(import.meta.dirname,'..');
const safePath=(base,rel)=>{const p=resolve(base,rel);if(!p.startsWith(resolve(base)+sep))throw Error('PATH_OUTSIDE_SNAPSHOT');return p;};
const hash=b=>createHash('sha256').update(b).digest('hex');
const git=(base,...args)=>execFileSync('git',['-C',base,...args],{encoding:'utf8'}).trim();
const allowed=new Set(['.ts','.tsx','.js','.mjs','.json','.sql','.md','.css','.html','.toml']);
function secret(bytes){const s=bytes.toString('utf8');if(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|sb_secret_[A-Za-z0-9_-]{16,}|AKIA[A-Z0-9]{16}/.test(s))return true;
 for(const m of s.matchAll(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)){try{const p=JSON.parse(Buffer.from(m[0].split('.')[1],'base64url'));if(p.role!=='anon')return true;}catch{}}
 return false;
}
export async function verifySnapshot(folder){
 const manifest=JSON.parse(await readFile(join(folder,'manifest.json'),'utf8'));
 const temp=await mkdtemp(join(tmpdir(),'oomniah-19b1-restore-'));
 if(!resolve(temp).startsWith(resolve(tmpdir())+sep+'oomniah-19b1-restore-'))throw Error('UNSAFE_TEMP_PATH');
 try{for(const e of manifest.files){const from=safePath(folder,'files/'+e.path),to=safePath(temp,e.path);await mkdir(dirname(to),{recursive:true});await copyFile(from,to);if(hash(await readFile(to))!==e.sha256)throw Error('RESTORE_HASH_MISMATCH: '+e.path);}return manifest.files.length;}
 finally{await rm(temp,{recursive:true,force:true});}
}
async function snapshot(name){
 const origin=resolve(workspace,'..',name),folder=join(workspace,'.local-snapshots','task19b1',name);
 await mkdir(folder,{recursive:true});
 try{await readFile(join(folder,'manifest.json'));throw Error('SNAPSHOT_ALREADY_EXISTS');}catch(e){if(e.code!=='ENOENT')throw e;}
 const files=[],excluded=[];const status=git(origin,'status','--porcelain=v1');
 for(const path of git(origin,'ls-files','-m','-o','--exclude-standard').split('\n').filter(Boolean)){
  if(!allowed.has(extname(path))||/(^|\/)(\.env[^/]*|secrets?|credentials?|uploads?|customer-data|node_modules)(\/|$)/i.test(path)){excluded.push({path,reason:'non-source-or-sensitive-path'});continue;}
  const from=safePath(origin,path);const info=await lstat(from);if(!info.isFile()||info.isSymbolicLink())throw Error('UNSAFE_SOURCE_TYPE: '+path);
  const bytes=await readFile(from);if(secret(bytes))throw Error('POSSIBLE_SECRET_SOURCE_EXCLUDED_FROM_COPY: '+path);
  const to=safePath(folder,'files/'+path);await mkdir(dirname(to),{recursive:true});await writeFile(to,bytes,{flag:'wx'});files.push({path,sha256:hash(bytes),bytes:bytes.length});
 }
 const manifest={format:1,source:name,head:git(origin,'rev-parse','HEAD'),branch:git(origin,'branch','--show-current'),status,files,excluded};
 await writeFile(join(folder,'manifest.json'),JSON.stringify(manifest,null,2));
 const restored=await verifySnapshot(folder);console.log(JSON.stringify({source:name,folder,files:files.length,excluded,restored,manifest_sha256:hash(await readFile(join(folder,'manifest.json')))}));
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(import.meta.filename)){
 if(process.argv[2]==='verify'){for(const n of ['oomniah','oomniah-agent-onboarding-v1']){
  const folder=join(workspace,'.local-snapshots','task19b1',n),m=JSON.parse(await readFile(join(folder,'manifest.json'),'utf8')),origin=resolve(workspace,'..',n);
  if(git(origin,'rev-parse','HEAD')!==m.head||git(origin,'status','--porcelain=v1')!==m.status)throw Error('SOURCE_STATUS_CHANGED: '+n);
  for(const f of m.files)if(hash(await readFile(safePath(origin,f.path)))!==f.sha256)throw Error('SOURCE_HASH_CHANGED: '+f.path);
  console.log(JSON.stringify({source:n,restored:await verifySnapshot(folder),origin_unchanged:true}));
 }}
 else for(const n of ['oomniah','oomniah-agent-onboarding-v1'])await snapshot(n);
}
