import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {reviewedMigrationSources} from '../development/migrations.mjs';
import {prepareCatalogAndInvites} from './final08-catalog-invites.mjs';

const root=fileURLToPath(new URL('../..',import.meta.url));
const base='supabase/candidates/launch-catalog/';
const invitePath=base+'331_agent_invitation_retry_guard.candidate.sql';
const financePath=base+'334_production_launch_marker.candidate.sql';
const themePath=base+'335_production_five_theme_defaults.candidate.sql';
const storagePath='supabase/candidates/task18b/003_private_proofs.candidate.sql';
const sessionPath='supabase/candidates/task27b/070_session_authentication.candidate.sql';
const digest=source=>createHash('sha256').update(source.replaceAll('\r\n','\n')).digest('hex');
const ledger='oomniah_production_migrations.installed';
const literal=value=>`'${value.replaceAll("'","''")}'`;

async function productionFinanceSource(){
 const source=await readFile(resolve(root,financePath),'utf8');
 const fingerprint='AND md5(p.prosrc)=target.body_fingerprint';
 if(source.split(fingerprint).length!==2)throw Error('Finance migration fingerprint guard changed');
 // The reviewed database stored two function bodies with CRLF line endings.
 // Match the exact reviewed body even when PostgreSQL receives LF source files.
 return source.replace(fingerprint,`AND target.body_fingerprint IN (
     md5(p.prosrc),md5(replace(replace(p.prosrc,chr(13)||chr(10),chr(10)),chr(10),chr(13)||chr(10)))
   )`);
}

function productionStorageSource(source,path){
 const session=path===sessionPath;
 const statement=session?"EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY',t.nspname,t.relname);":
  'ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;';
 if(source.split(statement).length!==2)throw Error('Storage RLS precondition changed');
 const assertRls=`IF NOT EXISTS (SELECT FROM pg_catalog.pg_class WHERE oid='storage.objects'::regclass AND relrowsecurity)
 THEN RAISE EXCEPTION 'PRODUCTION_STORAGE_RLS_REQUIRED'; END IF;`;
 return source.replace(statement,session?`IF t.nspname='storage' THEN
  ${assertRls}
 ELSE
  ${statement}
 END IF;`:`DO $storage_rls$ BEGIN
 ${assertRls}
END $storage_rls$;`);
}

export const migrationLedgerSql=`CREATE SCHEMA oomniah_production_migrations;
REVOKE ALL ON SCHEMA oomniah_production_migrations FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE ${ledger}(
 path text PRIMARY KEY, checksum text NOT NULL CHECK(checksum~'^[a-f0-9]{64}$'), applied_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE ${ledger} ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ${ledger} FROM PUBLIC,anon,authenticated,service_role;`;

async function migrationOrder(list,adaptations,financeSource){
 const files=[];
 for(const {path,source,sha256_lf,group,dependsOn,approvalSettings} of list){
  if(path.endsWith('/332_gift_issue_date.candidate.sql')){
   files.push({path:invitePath,checksum:adaptations.inviteChecksum,group:'production_agent_invite_guard',
    dependsOn:[base+'310_launch_catalog.candidate.sql','supabase/candidates/admin09/298_owner_agent_password_recovery.candidate.sql',
     'supabase/candidates/website-experience-02/326_private_website_account_reports.candidate.sql'],approvalSettings:['oomniah.production_migration_reviewed']});
  }
  const adapted=path.endsWith('/310_launch_catalog.candidate.sql');
  const checksum=adapted?adaptations.catalogChecksum:
   path===storagePath||path===sessionPath?digest(productionStorageSource(source,path)):sha256_lf;
  files.push({path,checksum,group,dependsOn,
   approvalSettings:adapted?['oomniah.production_migration_reviewed']:approvalSettings});
 }
 for(const [path,dependsOn] of [[financePath,[base+'332_gift_issue_date.candidate.sql']],
  [themePath,[financePath,base+'310_launch_catalog.candidate.sql']]]){
  const source=path===financePath?financeSource:await readFile(resolve(root,path),'utf8');
  files.push({path,checksum:digest(source),group:'production_launch',dependsOn,approvalSettings:[]});
 }
 const observed=new Set();
 for(const entry of files){
  if(observed.has(entry.path)||entry.dependsOn.some(dependency=>!observed.has(dependency))){
   throw Error(`Invalid production dependency ordering: ${entry.path}`);
  }
  observed.add(entry.path);
 }
 return files.map((entry,index)=>({...entry,order:index+1}));
}

export async function final08MigrationOrder(){
 return migrationOrder(await reviewedMigrationSources(),await prepareCatalogAndInvites(),await productionFinanceSource());
}

// Render the existing candidates for an offline rehearsal. The caller must
// supply a synthetic owner and a database isolated from production.
export async function final08RehearsalPlan(ownerId){
 if(!/^00000000-0000-4000-8000-[0-9a-f]{12}$/.test(ownerId))throw Error('Synthetic owner required for rehearsal');
 return renderPlan(ownerId);
}

export async function final08AtomicRehearsal(ownerId){
 const plan=await final08RehearsalPlan(ownerId);
 return atomicStatements(plan);
}

// Render only. The operator must supply the confirmed founder and the count
// from the inventory taken after V1 issuance is paused.
export async function final08ProductionTransaction({ownerId,activePaidCount,inventoryDigest}){
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(ownerId)||
    /^00000000-0000-4000-8000-/.test(ownerId)||!Number.isSafeInteger(activePaidCount)||activePaidCount<0||
    !/^[a-f0-9]{64}:[a-f0-9]{64}$/.test(inventoryDigest)){
  throw Error('A production owner and final paid-gift inventory are required');
 }
 const body=atomicStatements(await renderPlan(ownerId));
 return `BEGIN;
SET LOCAL lock_timeout='3s';
LOCK TABLE public.gift_links,public.user_pages IN SHARE ROW EXCLUSIVE MODE;
DO $release_preflight$ BEGIN
 IF to_regnamespace('oomniah_production_migrations') IS NOT NULL OR to_regnamespace('oomniah_release') IS NOT NULL
 THEN RAISE EXCEPTION 'FINAL08_ALREADY_APPLIED_OR_INCOMPLETE'; END IF;
 IF (SELECT count(*) FROM public.gift_links WHERE status='active' AND price>0 AND (expires_at IS NULL OR expires_at>statement_timestamp()))<>${activePaidCount}
 THEN RAISE EXCEPTION 'FINAL08_PAID_GIFT_INVENTORY_CHANGED'; END IF;
 IF NOT EXISTS (SELECT FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE p.id=${literal(ownerId)}::uuid
   AND p.role='super_admin' AND p.is_blocked IS FALSE AND u.email_confirmed_at IS NOT NULL
   AND COALESCE(u.banned_until,'-infinity')<statement_timestamp())
 THEN RAISE EXCEPTION 'FINAL08_FOUNDER_NOT_CONFIRMED'; END IF;
END $release_preflight$;
CREATE TEMP TABLE final08_original_gifts ON COMMIT DROP AS
 SELECT gift.id,to_jsonb(gift) AS body
 FROM public.gift_links AS gift WHERE status='active' AND (expires_at IS NULL OR expires_at>statement_timestamp());
CREATE TEMP TABLE final08_original_legacy_pages ON COMMIT DROP AS
 SELECT page.id,to_jsonb(page) AS body FROM public.user_pages AS page;
DO $inventory$ BEGIN
 IF (SELECT encode(extensions.digest(coalesce(string_agg(body::text,E'\\n' ORDER BY id),''),'sha256'),'hex')
    FROM final08_original_gifts)||':'||
    (SELECT encode(extensions.digest(coalesce(string_agg(body::text,E'\\n' ORDER BY id),''),'sha256'),'hex')
    FROM final08_original_legacy_pages)
   IS DISTINCT FROM ${literal(inventoryDigest)}
 THEN RAISE EXCEPTION 'FINAL08_GIFT_INVENTORY_CHANGED'; END IF;
END $inventory$;
${body}
DO $verify_release$ BEGIN
 IF (SELECT count(*) FROM ${ledger})<>336 OR (SELECT count(*) FROM oomniah_release.catalog_before)<>5
   OR EXISTS (SELECT FROM oomniah_release.launch) OR has_any_column_privilege('anon','public.gift_links','SELECT')
 THEN RAISE EXCEPTION 'FINAL08_RELEASE_VERIFICATION_FAILED'; END IF;
 IF EXISTS (SELECT FROM final08_original_gifts old LEFT JOIN public.gift_links new USING(id)
  WHERE (SELECT jsonb_object_agg(field.key,to_jsonb(new)->field.key) FROM jsonb_each(old.body) AS field)
   IS DISTINCT FROM old.body)
 OR EXISTS (SELECT FROM final08_original_legacy_pages old LEFT JOIN public.user_pages new USING(id)
  WHERE (SELECT jsonb_object_agg(field.key,to_jsonb(new)->field.key) FROM jsonb_each(old.body) AS field)
   IS DISTINCT FROM old.body)
 THEN RAISE EXCEPTION 'FINAL08_HISTORICAL_GIFT_CHANGED'; END IF;
END $verify_release$;
COMMIT;`;
}

// Store only the reviewed SQL in the managed database's private staging schema.
// The Management API cannot accept the entire migration in a single request.
export function final08ManagementRequests(transaction){
 const match=/^BEGIN;\n([\s\S]+)\nCOMMIT;$/.exec(transaction);
 if(!match)throw Error('Expected the complete FINAL-08 transaction');
 const staging='oomniah_final08_staging.statements';
 const source=match[1].replaceAll('\r\n','\n');
 const checksum=digest(source);
 const chunks=[];
 for(let offset=0;offset<source.length;){
  let end=Math.min(offset+100_000,source.length);
  if(end<source.length&&/[\uD800-\uDBFF]/.test(source.charAt(end-1)))end--;
  chunks.push(source.slice(offset,end));
  offset=end;
 }
 const setup=`BEGIN;
CREATE SCHEMA oomniah_final08_staging;
REVOKE ALL ON SCHEMA oomniah_final08_staging FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE ${staging}(part integer PRIMARY KEY CHECK(part>0),body text NOT NULL);
ALTER TABLE ${staging} ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ${staging} FROM PUBLIC,anon,authenticated,service_role;
COMMIT;`;
 const upload=chunks.map((chunk,index)=>`INSERT INTO ${staging}(part,body) VALUES(${index+1},${literal(chunk)});`);
 const apply=`BEGIN;
DO $final08_install$
DECLARE migration text;
BEGIN
 SELECT string_agg(body,'' ORDER BY part) INTO migration FROM ${staging};
 IF (SELECT count(*) FROM ${staging})<>${chunks.length} OR migration IS NULL
  OR encode(extensions.digest(migration,'sha256'),'hex')<>${literal(checksum)}
 THEN RAISE EXCEPTION 'FINAL08_STAGED_SQL_CHECKSUM_MISMATCH'; END IF;
 EXECUTE migration;
END $final08_install$;
DROP TABLE ${staging};
DROP SCHEMA oomniah_final08_staging;
COMMIT;`;
 return {setup,upload,apply};
}

function atomicStatements(plan){
 const statements=plan.map(({path,sql})=>{
  if((sql.match(/^BEGIN;|^COMMIT;|^ROLLBACK;/gm)??[]).length!==2){
   throw Error(`Unexpected transaction boundary: ${path}`);
  }
  return sql.replace(/^BEGIN;/m,'').replace(/^COMMIT;\s*$/m,'');
 });
 return ['SET LOCAL search_path = pg_catalog, public, auth, extensions;',migrationLedgerSql,...statements].join('\n');
}

async function renderPlan(ownerId){
 const list=await reviewedMigrationSources();
 const sourceByPath=new Map(list.map(entry=>[entry.path,entry.source]));
 const financeSource=await productionFinanceSource();
 sourceByPath.set(financePath,financeSource);
 for(const path of [storagePath,sessionPath])sourceByPath.set(path,productionStorageSource(sourceByPath.get(path),path));
 const adaptations=await prepareCatalogAndInvites();
 const order=await migrationOrder(list,adaptations,financeSource);
 return Promise.all(order.map(async entry=>{
  const {path,approvalSettings}=entry;
  const catalog=path===base+'310_launch_catalog.candidate.sql';
  const invite=path===invitePath;
  const source=(catalog?adaptations.catalog:invite?adaptations.invites:sourceByPath.get(path)??await readFile(resolve(root,path),'utf8')).replaceAll('\r\n','\n');
  const settings=approvalSettings.map(name=>{
   const guard=[...source.matchAll(/current_setting\('([^']+)',\s*true\)\s+IS DISTINCT FROM '([^']+)'/gi)].find(match=>match[1]===name);
   const value=name.endsWith('_id')?ownerId:guard?.[2];
   if(!value)throw Error(`Missing rehearsal setting: ${name}`);
   return `SELECT set_config(${literal(name)},${literal(value)},true);`;
  });
  if(catalog){
   settings.push(`SELECT set_config('request.jwt.claims','{"role":"service_role"}',true);`,
    `SELECT public.oomniah_sync_theme_sources_v1(${literal(JSON.stringify(adaptations.sources))}::jsonb);`,
    `SELECT set_config('request.jwt.claims','{}',true);`);
  }
  const recorded=catalog||invite?source:source.replace(/^COMMIT;\s*$/m,
   `INSERT INTO ${ledger}(path,checksum) VALUES(${literal(path)},${literal(entry.checksum)});\nCOMMIT;`);
  return {...entry,sql:recorded.replace(/^BEGIN;/m,()=>`BEGIN;\n${settings.join('\n')}`)};
 }));
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const planned=await final08MigrationOrder();
 console.log(JSON.stringify({executable:false,scope:'candidate 310/331 replacements, 334/335 and existing dependency order',entries:planned},null,2));
}
