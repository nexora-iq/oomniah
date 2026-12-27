import {readFile} from 'node:fs/promises';
import {authenticationService} from '../authentication/service.ts';
import {localAuthMail} from './auth-mail.ts';
import {isOwnerReviewSupabaseOrigin} from '../../src/development/local-supabase.ts';
/** Node-only automation for the existing six synthetic developer accounts. It
 * creates and consumes the same real, atomic email challenge as the normal UI. */
export async function completeLocalEmail(client:any,apiUrl:string){
 if(!isOwnerReviewSupabaseOrigin(apiUrl))throw Error('AUTH_LOCAL_PROVIDER_FORBIDDEN');
 const runtime=JSON.parse(await readFile(new URL('../../.local-development/runtime.json',import.meta.url),'utf8'));
 const secrets=JSON.parse(await readFile(new URL('../../.local-development/backend-secrets.json',import.meta.url),'utf8'));
 const configured=process.env.OOMNIAH_LOCAL_READY==='1'&&process.env.AUTH_ENVIRONMENT==='isolated-local'
  ?process.env.SUPABASE_URL:runtime.apiUrl;
 if(!isOwnerReviewSupabaseOrigin(runtime.apiUrl)||apiUrl!==configured||!secrets.AUTH_OTP_HMAC_KEY)throw Error('AUTH_LOCAL_MAIL_NOT_CONFIGURED');
 const user=await client.auth.getUser(),session=await client.auth.getSession();
 const account=user.data.user;
 if(user.error||!account?.email?.endsWith('@oomniah.test')||account.app_metadata.oomniah_environment!=='isolated-local'||!session.data.session)throw Error('AUTH_LOCAL_ACCOUNT_REQUIRED');
 const values:Record<string,string>={SUPABASE_URL:apiUrl,SUPABASE_ANON_KEY:runtime.anonKey,SUPABASE_SERVICE_ROLE_KEY:runtime.serviceKey,AUTH_OTP_HMAC_KEY:secrets.AUTH_OTP_HMAC_KEY,AUTH_ENVIRONMENT:'isolated-local',OOMNIAH_LOCAL_READY:'1'};
 const env=(name:string)=>values[name],mail=localAuthMail(env),service=authenticationService(env,mail);
 const actor=await service.actor(new Request('http://127.0.0.1:5173/functions/v1/authentication/session',{headers:{Authorization:'Bearer '+session.data.session.access_token}}));
 if(actor.context.complete||actor.context.reason==='AUTH_ACCOUNT_BLOCKED')return actor.context;
 const challenge=await service.requestCode(actor,'login','local-developer-access');
 return (await service.verify(actor,challenge.id,'login',mail.take(challenge.id),'local-developer-access')).context;
}
