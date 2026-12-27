import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {join} from 'node:path';
import {stateDir} from './paths.mjs';
import {isLocalSupabaseTarget} from '../../src/development/local-supabase.ts';
import {parseEnv} from 'node:util';

const flags=['SECURITY_RPC_V1','AGENT_ONBOARDING_ENABLED','AUTHORITY_V2_ENABLED','MANUAL_ACCOUNTING_V2',
 'ORDER_ISSUANCE_V1','GIFT_LIFECYCLE_V1','LINK_MAINTENANCE_V1','CUSTOMER_FILL_V1','CUSTOMER_FILL_FINANCE_V1',
 'CUSTOMER_FILL_OPERATIONS_V1','SUPERADMIN_V2','SUPERADMIN_AUDIT_V1','DYNAMIC_PRICING_ENABLED','OPERATIONS_V1',
 'TREASURY_V1','FINANCIAL_INTELLIGENCE_V1','COMMUNICATIONS_V1'];

export async function localEnvironment(runtime){
 if(!isLocalSupabaseTarget(runtime.apiUrl))throw Error('Development requires the local Supabase API.');
 const path=join(stateDir,'backend-secrets.json');let secrets;
 try{secrets=JSON.parse(await readFile(path,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
 if(!secrets){
  secrets={ONBOARDING_ENCRYPTION_KEY:randomBytes(32).toString('base64'),ONBOARDING_RATE_KEY:randomBytes(32).toString('hex'),ISSUANCE_OPEN_SIGNING_SECRET:randomBytes(48).toString('base64url')};
  await writeFile(path,JSON.stringify(secrets,null,2)+'\n',{mode:0o600});
 }
 if(!secrets.AUTH_OTP_HMAC_KEY){secrets.AUTH_OTP_HMAC_KEY=randomBytes(32).toString('base64url');await writeFile(path,JSON.stringify(secrets,null,2)+'\n',{mode:0o600});}
 let privateEnv={};try{privateEnv=parseEnv(await readFile(new URL('../../.env.local',import.meta.url),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
 let vapid={};try{vapid=JSON.parse(await readFile(join(homedir(),'.codex','private','oomniah-vapid-local.json'),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
 const env={
  OOMNIAH_BUILD_REF:execFileSync('git',['rev-parse','--short','HEAD'],{encoding:'utf8'}).trim(),OOMNIAH_BUILD_MODIFIED:execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim()?'true':'false',OOMNIAH_PACKAGE_VERSION:JSON.parse(await readFile(new URL('../../package.json',import.meta.url),'utf8')).version,
  SUPABASE_URL:runtime.apiUrl,SUPABASE_ANON_KEY:runtime.anonKey,SUPABASE_SERVICE_ROLE_KEY:runtime.serviceKey,...secrets,...vapid,
  AUTH_ENVIRONMENT:'isolated-local',AUTH_WEB_ORIGIN:'http://127.0.0.1:5173',BREVO_API_KEY:privateEnv.BREVO_API_KEY??process.env.BREVO_API_KEY??'',
  VITE_SUPABASE_URL:runtime.apiUrl,VITE_SUPABASE_ANON_KEY:runtime.anonKey,VITE_LOCAL_INTEGRATION_TEST:'1',
  VITE_SECURITY_SONG_BUCKET:'songs',CUSTOMER_FILL_ENABLED:'true',
  VITE_TURNSTILE_SITE_KEY:'1x00000000000000000000AA',
  TURNSTILE_SECRET_KEY:'1x0000000000000000000000000000000AA',OOMNIAH_LOCAL_CAPTCHA_TEST:'1',
 };
 for(const prefix of ['ONBOARDING','ACCOUNTING','ISSUANCE','CAMPAIGN','THEME_ASSETS','WEBSITE_ASSETS']){
  env[prefix+'_ENVIRONMENT']='isolated-local';env[prefix+'_WEB_ORIGIN']='http://127.0.0.1:5173';
 }
 for(const flag of flags)env['VITE_'+flag]='true';
 // Official public test keys are not production secrets. Verification still
 // calls Cloudflare; the local-only wrapper accounts for its documented response.
 if(process.env.OOMNIAH_LOCAL_TURNSTILE_SITE_KEY)env.VITE_TURNSTILE_SITE_KEY=process.env.OOMNIAH_LOCAL_TURNSTILE_SITE_KEY;
 if(process.env.OOMNIAH_LOCAL_TURNSTILE_SECRET_KEY)env.TURNSTILE_SECRET_KEY=process.env.OOMNIAH_LOCAL_TURNSTILE_SECRET_KEY;
 return env;
}
