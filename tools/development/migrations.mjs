import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {root} from './paths.mjs';
import {localSql} from './stack.mjs';
import {themeDefinitions} from '../../src/theme-management/definitions.ts';
import {syncThemeSources} from './theme-registry.mjs';

export const sqlLiteral=value=>"'"+String(value).replaceAll("'","''")+"'";
const hash=value=>createHash('sha256').update(value.replaceAll('\r\n','\n')).digest('hex');

export async function reviewedMigrationSources(){
 const manifest=JSON.parse(await readFile(join(root,'supabase/release/TASK24_SQL_MANIFEST.json'),'utf8'));
 // Append reviewed local additions without rewriting the historical release ledger.
 const additions=JSON.parse(await readFile(join(root,'supabase/release/TASK26B_SQL_MANIFEST.json'),'utf8'));
 const experience=JSON.parse(await readFile(join(root,'supabase/release/TASK26C_SQL_MANIFEST.json'),'utf8'));
 const finalPolicy=JSON.parse(await readFile(join(root,'supabase/release/TASK26D_SQL_MANIFEST.json'),'utf8'));
 const adminFinance=JSON.parse(await readFile(join(root,'supabase/release/TASK27A_SQL_MANIFEST.json'),'utf8'));
 const agentFinal=JSON.parse(await readFile(join(root,'supabase/release/TASK26E_SQL_MANIFEST.json'),'utf8'));
 const agentPolish=JSON.parse(await readFile(join(root,'supabase/release/TASK26E_FIX01_SQL_MANIFEST.json'),'utf8'));
 const withdrawalPolish=JSON.parse(await readFile(join(root,'supabase/release/TASK26E_FIX02_SQL_MANIFEST.json'),'utf8'));
 const stabilization=JSON.parse(await readFile(join(root,'supabase/release/TASK27A_FIX_SQL_MANIFEST.json'),'utf8'));
 const authentication=JSON.parse(await readFile(join(root,'supabase/release/TASK27B_SQL_MANIFEST.json'),'utf8'));
 const adminCenter=JSON.parse(await readFile(join(root,'supabase/release/TASK27C_SQL_MANIFEST.json'),'utf8'));
 const financeCompletion=JSON.parse(await readFile(join(root,'supabase/release/TASK27D_SQL_MANIFEST.json'),'utf8'));
 const agentAdministration=JSON.parse(await readFile(join(root,'supabase/release/TASK27E_SQL_MANIFEST.json'),'utf8'));
 const adminUsability=JSON.parse(await readFile(join(root,'supabase/release/TASK27E_REVIEW_SQL_MANIFEST.json'),'utf8'));
 const officialSales=JSON.parse(await readFile(join(root,'supabase/release/TASK27F_SQL_MANIFEST.json'),'utf8'));
 const records=JSON.parse(await readFile(join(root,'supabase/release/TASK27G_SQL_MANIFEST.json'),'utf8'));
 const staff=JSON.parse(await readFile(join(root,'supabase/release/TASK27H_SQL_MANIFEST.json'),'utf8'));
 const catalog=JSON.parse(await readFile(join(root,'supabase/release/TASK27I_SQL_MANIFEST.json'),'utf8'));
 const website=JSON.parse(await readFile(join(root,'supabase/release/TASK27J_SQL_MANIFEST.json'),'utf8'));
 const scheduling=JSON.parse(await readFile(join(root,'supabase/release/TASK27K_SQL_MANIFEST.json'),'utf8'));
 const system=JSON.parse(await readFile(join(root,'supabase/release/TASK27L_SQL_MANIFEST.json'),'utf8'));
 const premiumAdmin=JSON.parse(await readFile(join(root,'supabase/release/ADMIN01_SQL_MANIFEST.json'),'utf8'));
 const adminPeople=JSON.parse(await readFile(join(root,'supabase/release/ADMIN02_SQL_MANIFEST.json'),'utf8'));
 const adminFinanceExperience=JSON.parse(await readFile(join(root,'supabase/release/ADMIN03_SQL_MANIFEST.json'),'utf8'));
 const adminRecordsExperience=JSON.parse(await readFile(join(root,'supabase/release/ADMIN04_SQL_MANIFEST.json'),'utf8'));
 const adminCatalogExperience=JSON.parse(await readFile(join(root,'supabase/release/ADMIN05_SQL_MANIFEST.json'),'utf8'));
 const adminCommunications=JSON.parse(await readFile(join(root,'supabase/release/ADMIN06_SQL_MANIFEST.json'),'utf8'));
 const adminWebsite=JSON.parse(await readFile(join(root,'supabase/release/ADMIN07_SQL_MANIFEST.json'),'utf8'));
 const adminCompletion=JSON.parse(await readFile(join(root,'supabase/release/ADMIN08_SQL_MANIFEST.json'),'utf8'));
 const founderCompletion=JSON.parse(await readFile(join(root,'supabase/release/ADMIN09_SQL_MANIFEST.json'),'utf8'));
 const agentExperience=JSON.parse(await readFile(join(root,'supabase/release/AGENT01_SQL_MANIFEST.json'),'utf8'));
 const publicWebsite=JSON.parse(await readFile(join(root,'supabase/release/WEBSITE01_SQL_MANIFEST.json'),'utf8'));
 const agentWebsite=JSON.parse(await readFile(join(root,'supabase/release/WEBSITE02_SQL_MANIFEST.json'),'utf8'));
 const websiteRefinement=JSON.parse(await readFile(join(root,'supabase/release/WEBSITE04_SQL_MANIFEST.json'),'utf8'));
 const websitePolicies=JSON.parse(await readFile(join(root,'supabase/release/WEBSITE05_SQL_MANIFEST.json'),'utf8'));
 const weddingInvitations=JSON.parse(await readFile(join(root,'supabase/release/OI001_SQL_MANIFEST.json'),'utf8'));
 const launchCatalog=JSON.parse(await readFile(join(root,'supabase/release/LAUNCH_CATALOG_SQL_MANIFEST.json'),'utf8'));
 const music=JSON.parse(await readFile(join(root,'supabase/release/MUSIC_LIBRARY_SQL_MANIFEST.json'),'utf8'));
 const prelaunch=JSON.parse(await readFile(join(root,'supabase/release/PRELAUNCH_SQL_MANIFEST.json'),'utf8'));
 const websiteExperience=JSON.parse(await readFile(join(root,'supabase/release/WEBSITE_EXPERIENCE_02_SQL_MANIFEST.json'),'utf8'));
 const sharedGiftExperience=JSON.parse(await readFile(join(root,'supabase/release/FINAL03_SQL_MANIFEST.json'),'utf8'));
 const entries=[...manifest.entries,...additions.entries,...experience.entries,...finalPolicy.entries,...adminFinance.entries,...agentFinal.entries,...agentPolish.entries,...withdrawalPolish.entries,...stabilization.entries,...authentication.entries,...adminCenter.entries,...financeCompletion.entries,...agentAdministration.entries,...adminUsability.entries,...officialSales.entries,...records.entries,...staff.entries,...catalog.entries,...website.entries,...scheduling.entries,...system.entries,...premiumAdmin.entries,...adminPeople.entries,...adminFinanceExperience.entries,...adminRecordsExperience.entries,...adminCatalogExperience.entries,...adminCommunications.entries,...adminWebsite.entries,...adminCompletion.entries,...founderCompletion.entries,...agentExperience.entries,...publicWebsite.entries,...agentWebsite.entries,...websiteRefinement.entries,...websitePolicies.entries,...weddingInvitations.entries,...launchCatalog.entries,...music.entries,...prelaunch.entries,...websiteExperience.entries];
 const seen=new Set(),plan=[];
 for(const entry of [...entries,...sharedGiftExperience.entries].filter(item=>item.disposition==='required')){
  if(entry.dependsOn.some(path=>!seen.has(path)))throw Error('Local migration dependency is missing: '+entry.path);
  const source=await readFile(join(root,entry.path),'utf8');
  if(hash(source)!==entry.sha256_lf)throw Error('SQL changed after review: '+entry.path);
  if(!/^BEGIN;/m.test(source)||!/^COMMIT;\s*$/m.test(source))throw Error('Expected explicit SQL transaction: '+entry.path);
  plan.push({...entry,source});seen.add(entry.path);
 }
 return plan;
}

export async function localMigrationPlan(ownerId){
 if(!/^[a-f0-9-]{36}$/.test(ownerId))throw Error('Invalid nominated development owner');
 const plan=await reviewedMigrationSources();
 return plan.map(({source,...entry})=>{
  const settings=entry.approvalSettings.map(setting=>{
   const guard=[...source.matchAll(/current_setting\('([^']+)',\s*true\)\s+IS DISTINCT FROM '([^']+)'/gi)].find(match=>match[1]===setting);
   const value=setting.endsWith('_id')?ownerId:guard?.[2];
   if(!value)throw Error('Local review guard cannot be determined: '+setting);
   return `SELECT set_config(${sqlLiteral(setting)},${sqlLiteral(value)},true);`;
  }).join('\n');
  const receipt=`INSERT INTO oomniah_development.installed(path,checksum) VALUES(${sqlLiteral(entry.path)},${sqlLiteral(entry.sha256_lf)});`;
  const sql=source.replace(/^BEGIN;/m,'BEGIN;\n'+settings).replace(/^COMMIT;\s*$/m,receipt+'\nCOMMIT;');
  return {...entry,sql};
 });
}

export async function installLocalSchema(ownerId,pageId,runtime){
 const plan=await localMigrationPlan(ownerId);
 const status=JSON.parse((await localSql("SELECT json_build_object('marker',to_regclass('oomniah_development.installed') IS NOT NULL,'gifts',to_regclass('public.gift_links') IS NOT NULL);" )).trim());
 if(!status.marker){
  if(status.gifts)throw Error('Existing unmarked database; no schema/reset was attempted.');
  const fixture=await readFile(join(root,'tests/fixtures/task15a-public-schema.sql'),'utf8');
  const themes=themeDefinitions.map(theme=>`(gen_random_uuid(),${sqlLiteral(theme.name)},${sqlLiteral(theme.slug)},${sqlLiteral(theme.renderer==='legacy'?'inactive':'active')},now(),'ثيم أصلي — بيانات كتالوج تطوير اصطناعية',NULL,0,false,0,ARRAY['هدايا'],${theme.renderer==='voice'})`).join(',\n');
  // Schema-only legacy baseline. Auth, Storage and all claims functions come from
  // real Supabase Local; no synthetic Auth adapters are installed here.
  await localSql(`BEGIN;
   CREATE SCHEMA oomniah_development;
   REVOKE ALL ON SCHEMA oomniah_development FROM PUBLIC,anon,authenticated,service_role;
   CREATE TABLE oomniah_development.installed(path text PRIMARY KEY,checksum text NOT NULL,installed_at timestamptz NOT NULL DEFAULT now());
   ALTER TABLE oomniah_development.installed ENABLE ROW LEVEL SECURITY;
   REVOKE ALL ON oomniah_development.installed FROM PUBLIC,anon,authenticated,service_role;
   ${fixture}
   INSERT INTO public.pages(id,name,type,status,owner_percentage,page_percentage,created_at,slug)
    VALUES(${sqlLiteral(pageId)},'أمنية — تطوير محلي','own','active',100,0,now(),'oomniah-local');
   INSERT INTO public.profiles(id,email,role,page_id,fullname,full_name,is_blocked)
    SELECT id,email,'super_admin',${sqlLiteral(pageId)},'مالك التطوير المحلي','مالك التطوير المحلي',false FROM auth.users WHERE id=${sqlLiteral(ownerId)};
   INSERT INTO public.platform_settings VALUES(1,false,'بيئة تطوير محلية');
   INSERT INTO public.themes(id,name,slug,status,created_at,description,img_url,price,is_vip,extra_price,categories,is_multiplayer) VALUES ${themes};
   INSERT INTO oomniah_development.installed(path,checksum) VALUES('legacy-schema-baseline',${sqlLiteral(hash(fixture))});
   COMMIT;`);
 }
 const installed=JSON.parse((await localSql("SELECT coalesce(json_object_agg(path,checksum),'{}'::json) FROM oomniah_development.installed;")).trim());
 for(const entry of plan){
  if(installed[entry.path]){
   if(installed[entry.path]!==entry.sha256_lf)throw Error('An already installed local SQL source changed: '+entry.path);
   continue;
  }
  console.log('Local schema '+entry.order+'/'+plan.length+': '+entry.path.split('/').at(-1));
  try{
   // The launch candidate requires the actual checked-in renderers to be registered.
   if(entry.group==='launch_catalog'){
    const target=runtime??JSON.parse(await readFile(join(root,'.local-development/runtime.json'),'utf8'));
    await localSql("NOTIFY pgrst, 'reload schema';");
    await syncThemeSources(target);
   }
   await localSql(entry.sql);
  }
  catch(error){
   // This is a synthetic local database, and source filenames are safe to show.
   // Full diagnostics stay in the ignored setup log, never in browser responses.
   throw Object.assign(Error('Local SQL stopped at '+entry.path+'; no subsequent file was applied.'),{cause:error});
  }
 }
 const runtimePath='supabase/local-development/runtime.sql';
 const runtimeSql=await readFile(join(root,runtimePath),'utf8'),checksum=hash(runtimeSql);
 const receipt=JSON.parse((await localSql(`SELECT to_json(checksum) FROM oomniah_development.installed WHERE path=${sqlLiteral(runtimePath)};`)).trim()||'null');
 if(receipt&&receipt!==checksum)throw Error('Already installed local runtime SQL changed; explicit review is required.');
 if(!receipt)await localSql(runtimeSql.replace(/^BEGIN;/m,"BEGIN;\nSELECT set_config('oomniah.local_development','oomniah-owner-review',true);")
  .replace(/^COMMIT;\s*$/m,`INSERT INTO oomniah_development.installed(path,checksum) VALUES(${sqlLiteral(runtimePath)},${sqlLiteral(checksum)});\nCOMMIT;`));
 // PostgREST refreshes its schema cache after the final committed RPC definitions.
 await localSql("NOTIFY pgrst, 'reload schema';");
 return plan.length;
}
