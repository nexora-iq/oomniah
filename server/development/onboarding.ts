import {supabaseDependencies} from '../agent-onboarding/supabaseAdapter.ts';
import {backendTargetAllowed} from '../runtime/target.ts';

/** Official provider test keys only, isolated from the deployed adapter.
 * Cloudflare's dummy verifier returns example.com and no action/cdata.
 * Auth, MFA, invitations and all database authority checks remain unchanged. */
export function localOnboardingDependencies(env:(key:string)=>string|undefined){
 const dependencies=supabaseDependencies(env);
 if(env('OOMNIAH_LOCAL_CAPTCHA_TEST')==='1'&&
    backendTargetAllowed('isolated-local',env('SUPABASE_URL')||'')&&
    env('TURNSTILE_SECRET_KEY')==='1x0000000000000000000000000000000AA'){
  dependencies.captcha=async(token,action)=>{
   if(token!=='XXXX.DUMMY.TOKEN.XXXX'||!['agent_registration','agent_recovery','staff_registration'].includes(action))return false;
   const response=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST',body:new URLSearchParams({secret:env('TURNSTILE_SECRET_KEY')!,response:token}),
    signal:AbortSignal.timeout(10000),
   });
   if(!response.ok)return false;
   const result=await response.json();
   return result.success===true&&result.hostname==='example.com';
  };
 }
 return dependencies;
}
