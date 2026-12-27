import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverThemeSources } from '../development/theme-registry.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const catalogPath = 'supabase/candidates/launch-catalog/310_launch_catalog.candidate.sql';
const invitePath = 'supabase/candidates/launch-catalog/331_agent_invitation_retry_guard.candidate.sql';
const ledger = 'oomniah_production_migrations.installed';
const literal = value => `'${value.replaceAll("'", "''")}'`;
const digest = value => createHash('sha256').update(value).digest('hex');

async function source(path, expected) {
 const sql = (await readFile(resolve(root, path), 'utf8')).replaceAll('\r\n', '\n');
 if (digest(sql) !== expected) throw Error(`Source checksum changed: ${path}`);
 return sql;
}

function receipt(path, checksum) {
 return `EXISTS (SELECT 1 FROM ${ledger} WHERE path=${literal(path)} AND checksum=${literal(checksum)})`;
}

function replaceGuard(sql, guard) {
 const initialGuard = /^BEGIN;\nSET LOCAL lock_timeout='3s';\nDO (\$\$|\$guard\$) BEGIN\n[\s\S]*?END \1;/;
 if (!initialGuard.test(sql)) throw Error('Expected the original migration guard');
 return sql.replace(initialGuard, () => `BEGIN;\nSET LOCAL lock_timeout='3s';\nDO $production$ BEGIN\n${guard}\nEND $production$;`);
}

function record(sql,path){
 const end=/\nCOMMIT;\n?$/;
 if(!end.test(sql))throw Error(`Missing transaction end: ${path}`);
 const row=`INSERT INTO ${ledger}(path,checksum) VALUES(${literal(path)},${literal(digest(sql))});`;
 return {sql:sql.replace(end, `\n${row}\nCOMMIT;\n`),checksum:digest(sql)};
}

const requireLedger = ` IF current_setting('oomniah.production_migration_reviewed',true) IS DISTINCT FROM 'approved-production'
    OR to_regclass('${ledger}') IS NULL
    OR has_schema_privilege('anon','oomniah_production_migrations','USAGE')
    OR has_schema_privilege('authenticated','oomniah_production_migrations','USAGE')
    OR has_schema_privilege('service_role','oomniah_production_migrations','USAGE')
 THEN RAISE EXCEPTION 'PRODUCTION_REVIEW_AND_LEDGER_REQUIRED'; END IF;`;

export async function prepareCatalogAndInvites() {
 const catalog = await source(catalogPath, '75f9ecf48eeeaaa82332f9ba5bfa35f05a7eea053dc711298af79a5e3077d5ba');
 const invites = await source(invitePath, '6cfe467d5a425a24366705a1f5785153fdd6ea57cfa388829c15ab0c59ae8c10');
 const requiredSlugs = new Set([
  'them-1-hello-kitty','them-2-kitty-box','them-9-wenter-wendow-final','them-3-mekasa',
  'them-8-love-me1','them-6-happy-birthday','them-5-stars','them-4-kromi','them-10-arrow-letter',
 ]);
 const requiredSources = discoverThemeSources(root).filter(item => requiredSlugs.has(item.slug));
 if (requiredSources.length !== requiredSlugs.size || requiredSources.some(item => !item.supported)) {
  throw Error('Release catalog renderer missing');
 }
 const expected = requiredSources.map(({slug,source_revision})=>`(${literal(slug)},${literal(source_revision)})`).join(',\n        ');
 const catalogGuard = `${requireLedger}
 IF NOT ${receipt('supabase/candidates/oi001/309_wedding_invitations.candidate.sql','7ca36ed46d51b6e43cd479e72e7e272ac041be882c8cddccd41e0a0b97928cd7')}
 THEN RAISE EXCEPTION 'PRODUCTION_CATALOG_DEPENDENCY_REQUIRED'; END IF;
 IF EXISTS (SELECT FROM (VALUES ${expected}) AS expected(slug, revision)
    LEFT JOIN oomniah_issuance.theme_sources s USING (slug)
    WHERE s.supported IS DISTINCT FROM true OR s.source_revision IS DISTINCT FROM expected.revision)
 THEN RAISE EXCEPTION 'PRODUCTION_CATALOG_SOURCE_MISMATCH'; END IF;`;
 const inviteGuard = `${requireLedger}
 IF NOT ${receipt('supabase/candidates/website-experience-02/326_private_website_account_reports.candidate.sql','bd6d3908f590037f89b9cfecbd0b423cc1328ec8ed7951a2281dbd59b5087127')}
    OR NOT ${receipt('supabase/candidates/admin09/298_owner_agent_password_recovery.candidate.sql','c859bc82dcc61995001cc4f01d05600692271cb34fd77c3f2e58b60e67beb2fe')}
    OR to_regprocedure('public.oomniah_agent_review_before_release02(text,jsonb)') IS NOT NULL
    OR NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=to_regprocedure('public.oomniah_agent_review_v2(text,jsonb)')
      AND p.prosecdef AND strpos(p.prosrc,'public.oomniah_agent_review_before_admin10_final')>0)
 THEN RAISE EXCEPTION 'PRODUCTION_INVITE_DEPENDENCY_MISMATCH'; END IF;`;
 const productionCatalog = replaceGuard(catalog,catalogGuard)
  .replaceAll('oomniah_development.launch_catalog_before','oomniah_production_migrations.launch_catalog_before')
  .replace(`REVOKE ALL ON oomniah_production_migrations.launch_catalog_before`,
   `ALTER TABLE oomniah_production_migrations.launch_catalog_before ENABLE ROW LEVEL SECURITY;\nREVOKE ALL ON oomniah_production_migrations.launch_catalog_before`);
 const productionInvites=record(replaceGuard(invites,inviteGuard),invitePath);
 const productionCatalogReceipt=record(productionCatalog,catalogPath);
 return {
  sources: requiredSources,
  catalog: productionCatalogReceipt.sql,
  invites: productionInvites.sql,
  catalogChecksum: productionCatalogReceipt.checksum,
  inviteChecksum: productionInvites.checksum,
 };
}
