import {loadEnv} from 'vite';
import {cloudflareSiteOrigin,productionSiteOrigin,productionSupabaseOrigin} from '../../src/routing/production.ts';

const env={...loadEnv('production',process.cwd(),''),...process.env};
const errors=[];
const cloudflare=process.argv.includes('--cloudflare');
const siteOrigin=cloudflare?cloudflareSiteOrigin:productionSiteOrigin;
const requireValue=(name,value)=>{if(env[name]!==value)errors.push(name);};
requireValue('CONTEXT','production');
requireValue('URL',siteOrigin);
requireValue('VITE_SUPABASE_URL',productionSupabaseOrigin);
requireValue('WEBSITE_CMS_PUBLIC_API',productionSupabaseOrigin);
requireValue('WEBSITE_CANONICAL_ORIGIN',siteOrigin);
requireValue('VITE_WEBSITE_PUBLIC_ORIGIN',siteOrigin);
const featureFlags=['SECURITY_RPC_V1','AGENT_ONBOARDING_ENABLED','AUTHORITY_V2_ENABLED','MANUAL_ACCOUNTING_V2',
 'ORDER_ISSUANCE_V1','GIFT_LIFECYCLE_V1','LINK_MAINTENANCE_V1','CUSTOMER_FILL_V1','CUSTOMER_FILL_FINANCE_V1',
 'CUSTOMER_FILL_OPERATIONS_V1','SUPERADMIN_V2','SUPERADMIN_AUDIT_V1','DYNAMIC_PRICING_ENABLED','OPERATIONS_V1',
 'TREASURY_V1','FINANCIAL_INTELLIGENCE_V1','COMMUNICATIONS_V1'];
for(const flag of featureFlags)requireValue('VITE_'+flag,'true');
const gatewayOverrides={
 VITE_AUTHENTICATION_API_URL:'authentication',
 VITE_AGENT_ONBOARDING_API_URL:'agent-onboarding',
 VITE_ACCOUNTING_PROOF_API:'manual-accounting-proofs',
 VITE_RECIPIENT_OPEN_API:'gift-recipient-open',
 VITE_ISSUANCE_MEDIA_API:'gift-order-media',
 VITE_LINK_MEDIA_API:'gift-link-media',
 VITE_CUSTOMER_FILL_API:'customer-gift-fill',
 VITE_CAMPAIGN_MEDIA_API:'campaign-media',
 VITE_THEME_ASSETS_API:'theme-assets',
 VITE_WEBSITE_ASSETS_API:'website-assets',
};
for(const [name,gateway] of Object.entries(gatewayOverrides)){
 const path='/functions/v1/'+gateway;
 const allowed=cloudflare?[path]:[path,siteOrigin+path];
 if(env[name]&&!allowed.includes(env[name]))errors.push(name);
}
if(!env.VITE_SUPABASE_ANON_KEY||env.WEBSITE_CMS_PUBLIC_KEY!==env.VITE_SUPABASE_ANON_KEY)errors.push('VITE_SUPABASE_ANON_KEY / WEBSITE_CMS_PUBLIC_KEY');
const key=env.VITE_SUPABASE_ANON_KEY??'';
let anonRole=false;
try{
 const claims=JSON.parse(Buffer.from(key.split('.')[1],'base64url'));
 anonRole=claims.role==='anon'&&(!cloudflare||claims.ref===new URL(productionSupabaseOrigin).hostname.split('.')[0]);
}catch{}
if(!anonRole&&!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))errors.push('PUBLIC_KEY_ROLE');
if(env.VITE_LOCAL_INTEGRATION_TEST==='1'||env.OOMNIAH_LOCAL_READY==='1'||env.OOMNIAH_LOCAL_CAPTCHA_TEST==='1')errors.push('LOCAL_TEST_CONFIGURATION');
if(!/^0x[A-Za-z0-9_-]+$/.test(env.VITE_TURNSTILE_SITE_KEY??''))errors.push('VITE_TURNSTILE_SITE_KEY');
for(const [name,value] of Object.entries(env)){
 if(!name.startsWith('VITE_')||!value)continue;
 if(/(?:SERVICE_ROLE|SECRET|PASSWORD|PRIVATE_KEY)/.test(name))errors.push(name);
 if(/^https?:\/\//i.test(value)&&/(?:API|SUPABASE|UPLOAD|GATEWAY|STORAGE|ORIGIN|ENDPOINT)/.test(name)){
  if(![siteOrigin,productionSupabaseOrigin].some(origin=>value===origin||value.startsWith(origin+'/')))errors.push(name);
  if(value.startsWith(productionSupabaseOrigin+'/functions/'))errors.push(name);
 }
}
if(errors.length){console.error('Production build refused. Verify configuration names: '+[...new Set(errors)].join(', '));process.exitCode=1;}
