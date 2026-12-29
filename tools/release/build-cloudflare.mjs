import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { basename, join } from 'node:path';
import { appendFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cloudflareSiteOrigin, productionSupabaseOrigin } from '../../src/routing/production.ts';

const featureFlags = [
  'SECURITY_RPC_V1', 'AGENT_ONBOARDING_ENABLED', 'AUTHORITY_V2_ENABLED', 'MANUAL_ACCOUNTING_V2',
  'ORDER_ISSUANCE_V1', 'GIFT_LIFECYCLE_V1', 'LINK_MAINTENANCE_V1', 'CUSTOMER_FILL_V1',
  'CUSTOMER_FILL_FINANCE_V1', 'CUSTOMER_FILL_OPERATIONS_V1', 'SUPERADMIN_V2', 'SUPERADMIN_AUDIT_V1',
  'DYNAMIC_PRICING_ENABLED', 'OPERATIONS_V1', 'TREASURY_V1', 'FINANCIAL_INTELLIGENCE_V1', 'COMMUNICATIONS_V1',
];

const env = {
  ...process.env,
  CONTEXT: 'production',
  URL: cloudflareSiteOrigin,
  VITE_SUPABASE_URL: productionSupabaseOrigin,
  VITE_WEBSITE_PUBLIC_ORIGIN: cloudflareSiteOrigin,
  WEBSITE_CANONICAL_ORIGIN: cloudflareSiteOrigin,
  WEBSITE_CMS_PUBLIC_API: productionSupabaseOrigin,
  WEBSITE_CMS_PUBLIC_KEY: process.env.VITE_SUPABASE_ANON_KEY,
  VITE_GA4_ORIGIN: cloudflareSiteOrigin,
};
for (const flag of featureFlags) env[`VITE_${flag}`] = 'true';

for (const args of [
  ['tools/pwa/verify-production-target.mjs', '--cloudflare'],
  ['node_modules/typescript/bin/tsc', '-b'],
  ['node_modules/vite/bin/vite.js', 'build', '--outDir', 'dist/cloudflare', '--emptyOutDir'],
]) {
  const command = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
  if (command.error) throw command.error;
  if (command.status !== 0) process.exit(command.status ?? 1);
}

rmSync('dist/cloudflare/_redirects', { force: true });

const output = 'dist/cloudflare';
const shareImages = [
  'brand/v1/share.jpg', 'official/first-wish/v1/share.jpg',
  ...readdirSync(join(output, 'official/final-02/share')).filter(name => name.endsWith('.jpg'))
    .map(name => 'official/final-02/share/' + name),
  ...readdirSync(join(output, 'official/launch-artwork/v1'), { recursive: true })
    .map(name => name.replaceAll('\\', '/')).filter(name => name.endsWith('/share.jpg'))
    .map(name => 'official/launch-artwork/v1/' + name),
];
const sharePaths = {};
for (const source of shareImages) {
  const bytes = readFileSync(join(output, source));
  const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 24);
  const path = `/official/share-assets/${digest}/${basename(source)}`;
  mkdirSync(join(output, 'official/share-assets', digest), { recursive: true });
  writeFileSync(join(output, path.slice(1)), bytes);
  sharePaths['/' + source] = path;
}
writeFileSync(join(output, 'pwa/share-artwork.json'), JSON.stringify(sharePaths));
appendFileSync(join(output, '_headers'), '\n/official/share-assets/*\n  Cache-Control: public, max-age=31536000, immutable\n');
