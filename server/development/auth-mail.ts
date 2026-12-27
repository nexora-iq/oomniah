import {writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {stateDir} from '../../tools/development/paths.mjs';
import type {AuthMail,AuthMailer} from '../authentication/mail.ts';
import {isOwnerReviewSupabaseOrigin} from '../../src/development/local-supabase.ts';
const fixtures=/^(owner|agent-a|agent-b|finance|limited|suspended)@oomniah\.test$/;
const messages=new Map<string,{code:string;expires:number}>();
/** Never imported by the hosted authentication function. No HTTP mailbox exists. */
export function localAuthMail(env:(name:string)=>string|undefined,fallback?:AuthMailer,terminalMailbox=false):AuthMailer&{take(id:string):string}{
 const valid=env('AUTH_ENVIRONMENT')==='isolated-local'&&env('OOMNIAH_LOCAL_READY')==='1'&&isOwnerReviewSupabaseOrigin(env('SUPABASE_URL'));
 if(!valid)throw Error('AUTH_LOCAL_PROVIDER_FORBIDDEN');
 return {async send(message:AuthMail){
  if(!message.to.endsWith('@oomniah.test')){if(fallback)return fallback.send(message);throw Error('AUTH_TEST_RECIPIENT_FORBIDDEN');}
  const account=fixtures.exec(message.to)?.[1];
  for(const [id,value]of messages)if(value.expires<Date.now())messages.delete(id);
  if(messages.size>=128)throw Error('AUTH_LOCAL_MAIL_BUSY');
  const value={code:message.code,expires:Date.now()+300000};
  if(terminalMailbox&&account&&(message.purpose==='login'||account==='owner')){
   const directory=join(stateDir,'login-mail');await mkdir(directory,{recursive:true,mode:0o700});
   const filename=account+(message.purpose==='password_change'?'-password-change':'')+'.json';
   await writeFile(join(directory,filename),JSON.stringify(value),{mode:0o600});
  }
  messages.set(message.id,value);
 },take(id){const value=messages.get(id);messages.delete(id);if(!value||value.expires<Date.now())throw Error('AUTH_LOCAL_MAIL_EXPIRED');return value.code;}};
}
