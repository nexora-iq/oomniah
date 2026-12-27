import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {stateDir} from './paths.mjs';
import {totp} from './accounts.mjs';

try{
 const accounts=JSON.parse(await readFile(join(stateDir,'accounts.json'),'utf8'));
 if(process.argv[2]==='mail'){
  const name=process.argv[3]||'owner';
  const purpose=process.argv[4]||'login';
  if(!/^(owner|agent-a|agent-b|finance|limited|suspended)$/.test(name)||!Object.hasOwn(accounts.users,name))throw Error('Unknown local account.');
  if(purpose!=='login'&&(purpose!=='password-change'||name!=='owner'))throw Error('Unknown local mailbox purpose.');
  const filename=name+(purpose==='password-change'?'-password-change':'')+'.json';
  const received=JSON.parse(await readFile(join(stateDir,'login-mail',filename),'utf8'));
  if(received.expires<=Date.now()||!/^\d{6}$/.test(received.code))throw Error('Request a new code from the corresponding local form.');
  console.log(received.code);
 }else if(process.argv[2]==='owner-password'){
  const owner=accounts.users.owner;
  if(!owner?.id||!owner.password)throw Error('Existing local owner is unavailable.');
  console.log(owner.password);
 }else if(process.argv[2]==='otp'){
  const name=process.argv[3]||'owner',account=accounts.users[name];
  if(!account?.totpSecret)throw Error('This local account has not completed genuine MFA setup yet.');
  console.log(name+': '+totp(account.totpSecret)+' (current 30-second TOTP window)');
 }else{
  console.log('SYNTHETIC LOCAL ACCOUNTS ONLY — do not reuse these passwords elsewhere.');
  console.table(Object.entries(accounts.users).map(([name,user])=>({name,email:user.email,password:user.password,ready:!!user.factorId})));
 }
}catch(error){console.error(error.code==='ENOENT'?(process.argv[2]==='mail'?'Request an email code from the corresponding local form first.':'Run npm run dev to initialize the real local services first.'):error.message);process.exitCode=1;}
