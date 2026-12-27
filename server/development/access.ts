import {randomBytes,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {signInLocal,type LocalAccounts} from '../../tools/development/accounts.mjs';
import {backendTargetAllowed} from '../runtime/target.ts';

const origin='http://127.0.0.1:5173';
const cookieName='oomniah_developer_access';
const ttl=5*60*1000;
const accounts={
 owner:{label:'دخول مالك المنصة',path:'/control/platform/overview'},
 'agent-a':{label:'دخول الوكيل A',path:'/workspace/agent/overview'},
 'agent-b':{label:'دخول الوكيل B',path:'/workspace/agent/overview'},
 finance:{label:'دخول الموظف المالي',path:'/control/platform/finance/manual'},
 limited:{label:'دخول الموظف محدود الصلاحيات',path:'/control/platform/orders'},
 suspended:{label:'اختبار حساب الوكيل المعطل',path:'/workspace/agent/overview'},
} as const;
type Account=keyof typeof accounts;
type Dependencies={env:(key:string)=>string|undefined;readAccounts:()=>Promise<LocalAccounts>;signIn:typeof signInLocal;now:()=>number};
const equal=(a:string,b:string)=>/^[a-f0-9]{64}$/.test(a)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const secret=()=>randomBytes(32).toString('hex');

/** Serve-only transport: no admin keys, enrollment, role changes or fake claims. */
export function createDeveloperAccessHandler(overrides:Partial<Dependencies>={}){
 const d:Dependencies={env:key=>process.env[key],
  readAccounts:async()=>JSON.parse(await readFile(new URL('../../.local-development/accounts.json',import.meta.url),'utf8')),
  signIn:signInLocal,now:Date.now,...overrides};
 const tickets=new Map<string,{csrf:string;expires:number}>();
 let authenticating=false;
 const allowed=()=>d.env('NODE_ENV')!=='production'&&d.env('OOMNIAH_LOCAL_READY')==='1'&&
  d.env('ONBOARDING_ENVIRONMENT')==='isolated-local'&&
  backendTargetAllowed('isolated-local',d.env('SUPABASE_URL')??'')&&!!d.env('SUPABASE_ANON_KEY');
 return async(request:Request,remoteAddress:string|undefined)=>{
  const headers:Record<string,string>={'Content-Type':'application/json','Cache-Control':'no-store, private',
   'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin',
   'X-Frame-Options':'DENY'};
  const reply=(value:unknown,status=200)=>Response.json(value,{status,headers});
  const url=new URL(request.url);
  if(!allowed())return reply({error:'LOCAL_ACCESS_DISABLED'},404);
  if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remoteAddress??'')||url.origin!==origin||
   request.headers.get('Host')!=='127.0.0.1:5173'||request.headers.get('Sec-Fetch-Site')!=='same-origin'||
   (request.headers.has('Origin')&&request.headers.get('Origin')!==origin))return reply({error:'LOCAL_ACCESS_DENIED'},403);
  for(const [id,ticket] of tickets)if(ticket.expires<=d.now())tickets.delete(id);
  const cookie=request.headers.get('Cookie')?.split(';').map(value=>value.trim()).find(value=>value.startsWith(cookieName+'='))?.slice(cookieName.length+1)??'';
  if(url.pathname==='/__local-access/bootstrap'&&request.method==='GET'){
   if(cookie)tickets.delete(cookie);
   if(tickets.size>=32)return reply({error:'LOCAL_ACCESS_BUSY'},429);
   const id=secret(),csrf=secret();tickets.set(id,{csrf,expires:d.now()+ttl});
   headers['Set-Cookie']=cookieName+'='+id+'; HttpOnly; SameSite=Strict; Path=/__local-access; Max-Age=300';
   const state=await d.readAccounts();
   return reply({csrf,accounts:Object.entries(accounts)
    .filter(([id])=>id!=='owner'||state.users.owner?.email.endsWith('@oomniah.test'))
    .map(([id,value])=>({id,...value}))});
  }
  if(url.pathname!=='/__local-access/sign-in'||request.method!=='POST')return reply({error:'LOCAL_ACCESS_NOT_FOUND'},404);
  const ticket=tickets.get(cookie),csrf=request.headers.get('x-oomniah-local-csrf')??'';
  if(!ticket||!equal(csrf,ticket.csrf)||request.headers.get('Origin')!==origin||
   request.headers.get('Content-Type')!=='application/json')return reply({error:'LOCAL_ACCESS_DENIED'},403);
  tickets.delete(cookie); // Single-use, including failed requests. Never replay an Auth handoff.
  if(authenticating)return reply({error:'LOCAL_ACCESS_BUSY'},409);
  authenticating=true;
  const reader=request.body?.getReader();let body='';
  try{
   if(!reader)return reply({error:'LOCAL_ACCESS_INVALID'},400);
   let size=0;for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;
    if(size>256){await reader.cancel();return reply({error:'LOCAL_ACCESS_INVALID'},413);}body+=new TextDecoder().decode(chunk.value);}
   const input=JSON.parse(body);
   if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.account!=='string'||Object.keys(input).some(key=>key!=='account')||
    !Object.hasOwn(accounts,input.account))return reply({error:'LOCAL_ACCESS_INVALID'},400);
   const name=input.account as Account;
   const state=await d.readAccounts(),account=state.users[name];
   if(!account?.id||account.email!==name+'@oomniah.test'||(['owner','finance','limited'].includes(name)&&(!account.factorId||!account.totpSecret)))
    return reply({error:'LOCAL_ACCOUNT_NOT_READY'},409);
   const client=await d.signIn({apiUrl:d.env('SUPABASE_URL')!,anonKey:d.env('SUPABASE_ANON_KEY')!},state,name);
   let handedOff=false;
   try{
    const user=await client.auth.getUser();
    const assurance=await client.auth.mfa.getAuthenticatorAssuranceLevel();
    const session=await client.auth.getSession();
    const verified=await client.rpc('oomniah_auth_session_v1');const completed=!verified.error&&(verified.data?.complete===true||name==='suspended'&&verified.data?.reason==='AUTH_ACCOUNT_BLOCKED');
    if(!completed||user.error||user.data.user?.id!==account.id||user.data.user.email!==account.email||
     user.data.user.app_metadata.oomniah_environment!=='isolated-local'||assurance.error||
     (verified.data?.requires_mfa&&assurance.data.currentLevel!=='aal2')||!session.data.session)throw Error('LOCAL_AUTH_VALIDATION_FAILED');
    handedOff=true;
    return reply({userId:account.id,destination:accounts[name].path,session:{
     access_token:session.data.session.access_token,refresh_token:session.data.session.refresh_token}});
   }finally{if(!handedOff)await client.auth.signOut({scope:'local'});}
  }catch{return reply({error:'LOCAL_SIGN_IN_FAILED'},503);}
  finally{authenticating=false;reader?.releaseLock();}
 };
}
