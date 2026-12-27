import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {randomBytes,randomUUID,createHmac} from 'node:crypto';
import {join} from 'node:path';
import {createClient} from '@supabase/supabase-js';
import {stateDir,requireLocalUrl} from './paths.mjs';
import {isLocalSupabaseTarget} from '../../src/development/local-supabase.ts';

export const clientOptions={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const file=join(stateDir,'accounts.json');
export async function saveAccounts(accounts){
 await mkdir(stateDir,{recursive:true});
 await writeFile(file,JSON.stringify(accounts,null,2)+'\n',{mode:0o600});
}
export async function prepareAccounts(runtime){
 requireLocalUrl(runtime.apiUrl,54321);
 let accounts;
 try{accounts=JSON.parse(await readFile(file,'utf8'));}
 catch(error){if(error.code!=='ENOENT')throw error;}
 if(!accounts){
  accounts={version:1,pageId:randomUUID(),users:Object.fromEntries(['owner','agent-a','agent-b','finance','limited','suspended'].map(name=>[name,{
   email:name+'@oomniah.test',password:randomBytes(24).toString('base64url')+'aA1!',id:null,
  }]))};
  // Persist before calling Auth so a lost response can be reconciled on restart.
  await saveAccounts(accounts);
 }
 const admin=createClient(runtime.apiUrl,runtime.serviceKey,clientOptions);
 const listed=await admin.auth.admin.listUsers({page:1,perPage:1000});
 if(listed.error)throw Error('Local Auth is not ready');
 for(const [name,account] of Object.entries(accounts.users)){
  const existing=listed.data.users.find(user=>user.email===account.email);
  if(existing){
   if(account.id&&account.id!==existing.id)throw Error('Local account identity mismatch; no account was changed.');
   account.id=existing.id;
  }else{
   if(account.id)throw Error('A development account was removed; no automatic recreation was attempted.');
   // Agent Auth accounts must be created AFTER the real invitation/reservation
   // RPCs. Precreating them would correctly trigger INVITE_ACCOUNT_ALREADY_EXISTS.
   if(['agent-a','agent-b','suspended'].includes(name))continue;
   const result=await admin.auth.admin.createUser({email:account.email,password:account.password,email_confirm:true,
    app_metadata:{oomniah_environment:'isolated-local'},user_metadata:{full_name:'حساب تطوير اصطناعي'}});
   if(result.error||!result.data.user)throw Error('Could not create synthetic local Auth account');
   account.id=result.data.user.id;
  }
  await saveAccounts(accounts);
 }
 return accounts;
}

export function totp(secret,now=Date.now()){
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let value=0,bits=0;const bytes=[];
 for(const character of secret.toUpperCase().replaceAll('=','')){
  const digit=alphabet.indexOf(character);if(digit<0)throw Error('Invalid TOTP seed');
  value=(value<<5)|digit;bits+=5;
  if(bits>=8){bytes.push((value>>>(bits-8))&255);bits-=8;}
 }
 const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(now/30000)));
 const digest=createHmac('sha1',Buffer.from(bytes)).update(counter).digest();const offset=digest.at(-1)&15;
 return String((digest.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');
}

export async function signInLocal(runtime,accounts,name,{enroll=false}={}){
 if(!isLocalSupabaseTarget(runtime.apiUrl))throw Error('Local sign-in requires the local Supabase API.');
 const account=accounts.users[name];
 if(!account)throw Error('Unknown local account');
 if(name==='owner'&&!account.email.endsWith('@oomniah.test'))
  throw Error('Complete local owner sign-in using the email and authenticator on the sign-in page.');
 const client=createClient(runtime.apiUrl,runtime.anonKey,clientOptions);
 const signed=await client.auth.signInWithPassword({email:account.email,password:account.password});
 if(signed.error)throw Object.assign(Error('Local credential sign-in failed: '+name),{cause:signed.error});
 const boot=await client.rpc('oomniah_auth_session_v1');if(boot.error&&!['PGRST202','42883'].includes(boot.error.code))throw Error('Local session authentication is unavailable');const modern=!boot.error&&typeof boot.data?.complete==='boolean';
 if(modern&&boot.data.reason!=='AUTH_ACCOUNT_BLOCKED'){const {completeLocalEmail}=await import('../../server/development/verify-email.ts');await completeLocalEmail(client,runtime.apiUrl);}
 if(!account.factorId&&enroll&&(!modern||boot.data.requires_mfa)){
  const factors=await client.auth.mfa.listFactors();
  if(factors.error||factors.data.totp.length)throw Error('Existing MFA factor requires manual local review; it was not replaced.');
  const factor=await client.auth.mfa.enroll({factorType:'totp',friendlyName:'Owner review local TOTP'});
  if(factor.error||!factor.data.totp)throw Object.assign(Error('Real local MFA enrollment failed'),{cause:factor.error});
  account.factorId=factor.data.id;account.totpSecret=factor.data.totp.secret;
  await saveAccounts(accounts);
 }
 if(account.factorId&&(!modern||boot.data.requires_mfa)){
  const result=await client.auth.mfa.challengeAndVerify({factorId:account.factorId,code:totp(account.totpSecret)});
  if(result.error)throw Object.assign(Error('Real local MFA verification failed: '+name),{cause:result.error});
 }
 return client;
}
