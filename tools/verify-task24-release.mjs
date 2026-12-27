// Read-only release verification. This file never executes SQL or contacts a service.
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const read=path=>readFile(join(root,path),'utf8');
const hash=text=>createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex');
const assert=(condition,message)=>{if(!condition)throw Error(message);};

async function sqlFiles(folder){
 const output=[];
 for(const entry of await readdir(join(root,folder),{withFileTypes:true})){
  const path=folder+'/'+entry.name;
  if(entry.isDirectory())output.push(...await sqlFiles(path));
  else if(entry.name.endsWith('.sql'))output.push(path);
 }
 return output;
}

async function verify(){
 const manifest=JSON.parse(await read('supabase/release/TASK24_SQL_MANIFEST.json'));
 assert(manifest.automaticExecution===false&&manifest.hostedApplicationApproved===false,'SQL approval must remain explicit.');
 const paths=new Set(manifest.entries.map(entry=>entry.path));
 assert(paths.size===manifest.entries.length,'Duplicate SQL path.');
 const found=[...await sqlFiles('supabase/migrations'),...await sqlFiles('supabase/candidates')];
 assert(found.length===paths.size&&found.every(path=>paths.has(path)),'An SQL source is missing from the inventory.');
 const required=manifest.entries.filter(entry=>entry.disposition==='required');
 const position=new Map(required.map((entry,index)=>[entry.path,index]));
 for(const [index,entry] of required.entries()){
  assert(entry.order===index+1,'The required sequence is not contiguous.');
  for(const dependency of entry.dependsOn){
   assert(position.has(dependency)&&position.get(dependency)<index,'A required dependency is missing or ordered later.');
  }
 }
 for(const entry of manifest.entries){
  assert(hash(await read(entry.path))===entry.sha256_lf,'SQL source changed after inventory: '+entry.path);
  assert(['required','optional','excluded'].includes(entry.disposition),'Unknown SQL disposition.');
  assert(['medium','high','critical'].includes(entry.risk),'An SQL risk classification is missing.');
  for(const dependency of entry.dependsOn)assert(paths.has(dependency),'An SQL prerequisite is absent.');
 }
 const cutoff=manifest.entries.find(entry=>entry.group==='legacy_permission_cutover');
 assert(cutoff&&cutoff.risk==='critical','The legacy permission cutoff must be separately classified.');
 assert(manifest.liveTransitionBlocker.includes('preflight'),'The live coexistence limitation is missing.');
 const legacyBridge=manifest.entries.find(entry=>entry.path.endsWith('/004_onboarding_bridge.candidate.sql'));
 assert(legacyBridge?.disposition==='excluded','The superseded onboarding bridge must stay excluded.');
 assert(manifest.entries.find(entry=>entry.path.endsWith('/025_optional_auth_audit.candidate.sql'))?.disposition==='optional','Auth audit is optional.');
 assert(manifest.entries.find(entry=>entry.path.endsWith('/local_or_staging_schedule.sql'))?.disposition==='optional','Scheduling is operational setup.');
 assert(/issue_v2 boolean NOT NULL DEFAULT false/.test(await read('supabase/candidates/task23h-d/041_gift_identity.candidate.sql')),'Format2 issuance default changed.');
 assert(/legacy_pos_locked boolean NOT NULL DEFAULT false/.test(await read('supabase/candidates/task23k/048_agent_pos_completion.candidate.sql')),'Legacy POS cutoff default changed.');
 const git=args=>execFileSync('git',['-C',root,...args],{encoding:'utf8'});
 execFileSync('git',['-C',root,'merge-base','--is-ancestor',manifest.baseCommit,'HEAD']);
 const code=git(['diff','--name-only',manifest.baseCommit,'--','src','public','server','supabase/migrations','supabase/candidates']).trim();
 const expectedFix='src/theme-management/assets.ts';
 assert(code===expectedFix,'Unexpected application or SQL change outside the focused import repair: '+code);
 const oldAsset=git(['show',manifest.baseCommit+':'+expectedFix]).replaceAll('\r\n','\n');
 const asset=(await read(expectedFix)).replaceAll('\r\n','\n');
 assert(asset===oldAsset.replace("from './runtimeSlots';","from './runtimeSlots.ts';"),'The import repair changed additional behavior.');
 const unsafe=git(['ls-files','-z']).split('\0').filter(path=>/(^|\/)\.env(\.|$)/.test(path)&&!path.endsWith('.example'));
 assert(!unsafe.length,'Environment files must not enter the release tree.');
 const protectedPaths=execFileSync('git',['-C',root,'check-ignore','--no-index','--stdin'],{encoding:'utf8',input:'.env\n.env.staging\n.env.production\n.env.local\n'}).trim().split('\n');
 assert(protectedPaths.length===4,'Environment file ignore rules are incomplete.');
 const reconciliation=JSON.parse(await read('docs/release/TASK24_RECONCILIATION.json'));
 for(const entry of reconciliation.focusedFixes){
  assert(hash(await read(entry.path))===entry.releaseSha256Lf,'The focused repair changed after review.');
 }
 for(const entry of reconciliation.files){
  assert(hash(await read(entry.path))===entry.releaseSha256Lf,'A reconciled release file no longer matches its decision: '+entry.path);
 }
 console.log(JSON.stringify({
  sqlFiles:found.length,required:required.length,
  optional:manifest.entries.filter(e=>e.disposition==='optional').length,
  excluded:manifest.entries.filter(e=>e.disposition==='excluded').length,
  reconciledSourceVersions:reconciliation.files.length,
  inheritedSqlUnchanged:true,focusedImportRepairs:1,legacyPosCutoff:false,
  sqlExecuted:0,networkRequests:0
 }));
}
await verify();
