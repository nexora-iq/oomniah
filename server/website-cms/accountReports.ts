import {backendTargetAllowed,gatewayTargetAllowed} from '../runtime/target.ts';
import {canonicalReportedAccount,reportEvidenceUrl} from '../../src/website-cms/accountReport.ts';

const action='website_account_report';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
type Submission={p_request:string;p_account:string;p_platform:string;p_details:string;p_evidence:string;p_contact:string};
type Dependencies={enabled:boolean;origin:string;verify:(token:string)=>Promise<boolean>;submit:(data:Submission)=>Promise<void>};

export function createAccountReportHandler(deps:Dependencies){
 return async(request:Request)=>{
  const headers=new Headers({'Cache-Control':'no-store','Content-Type':'application/json',Vary:'Origin'});
  const respond=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers});
  if(request.headers.get('Origin')!==deps.origin)return respond(403,{error:'ORIGIN'});
  headers.set('Access-Control-Allow-Origin',deps.origin);
  headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
  headers.set('Access-Control-Allow-Headers','Content-Type');
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return respond(405,{error:'METHOD'});
  if(!deps.enabled)return respond(503,{error:'UNAVAILABLE'});
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')??''))return respond(415,{error:'INPUT'});
  let input;
  try{
   const reader=request.body?.getReader();
   if(!reader)throw Error();
   const decoder=new TextDecoder('utf-8',{fatal:true});
   let raw='',total=0;
   for(;;){
    const chunk=await reader.read();
    if(chunk.done)break;
    total+=chunk.value.byteLength;
    if(total>16384){void reader.cancel().catch(()=>{});return respond(413,{error:'INPUT'});}
    raw+=decoder.decode(chunk.value,{stream:true});
   }
   input=JSON.parse(raw+decoder.decode());
   if(!input||typeof input!=='object'||Array.isArray(input))throw Error();
  }catch{return respond(400,{error:'INPUT'});}
  const {requestId,account,platform,details,evidence,contact,token}=input;
  if(typeof requestId!=='string'||!uuid.test(requestId)||typeof account!=='string'||typeof details!=='string'||details.length>1500||
   details.trim().length<15||details.includes('\0')||typeof evidence!=='string'||typeof contact!=='string'||contact.length>180||
   Array.from(contact).some(char=>char.charCodeAt(0)<32||char.charCodeAt(0)===127))return respond(400,{error:'INPUT'});
  const target=canonicalReportedAccount(account),proof=evidence.trim()?reportEvidenceUrl(evidence):'';
  if(!target||target.platform!==platform||proof===null)return respond(400,{error:'INPUT'});
  if(typeof token!=='string'||!token||token.length>2048)return respond(403,{error:'CHALLENGE'});
  try{
   if(!await deps.verify(token))return respond(403,{error:'CHALLENGE'});
   await deps.submit({p_request:requestId,p_account:target.url,p_platform:target.platform,p_details:details.trim(),p_evidence:proof,p_contact:contact.trim()});
   return respond(200,{accepted:true});
  }catch(error){
   const code=(error as Error).message;
   if(code==='ACCOUNT_REPORT_LIMIT')return respond(429,{error:'LIMIT'});
   if(code==='ACCOUNT_REPORT_INVALID')return respond(400,{error:'INPUT'});
   return respond(503,{error:'UNAVAILABLE'});
  }
 };
}

export function accountReportDependencies(env:(key:string)=>string|undefined,localGateway=false):Dependencies{
 const url=env('SUPABASE_URL')??'',role=env('SUPABASE_SERVICE_ROLE_KEY'),secret=env('TURNSTILE_SECRET_KEY');
 const origin=env('ACCOUNT_REPORTS_WEB_ORIGIN')??'http://127.0.0.1:5173';
 const local=localGateway&&backendTargetAllowed('isolated-local',url);
 const hosted=gatewayTargetAllowed(env,'ACCOUNT_REPORTS',origin);
 const localProviderTest=local&&env('OOMNIAH_LOCAL_CAPTCHA_TEST')==='1'&&secret==='1x0000000000000000000000000000000AA';
 return {enabled:!!role&&!!secret&&(local||hosted),origin,
  async verify(token){
   const response=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST',body:new URLSearchParams({secret:secret??'',response:token}),signal:AbortSignal.timeout(8000),
   });
   if(!response.ok)throw Error('CAPTCHA_UNAVAILABLE');
   const result=await response.json();
   return result.success===true&&(localProviderTest?token==='XXXX.DUMMY.TOKEN.XXXX'&&result.hostname==='example.com':
    result.action===action&&result.hostname===new URL(origin).hostname);
  },
  async submit(input){
   const response=await fetch(new URL('/rest/v1/rpc/oomniah_account_report_submit_v1',url),{
    method:'POST',headers:{apikey:role??'',Authorization:'Bearer '+role,'Content-Type':'application/json'},
    body:JSON.stringify(input),signal:AbortSignal.timeout(9000),
   });
   if(!response.ok)throw Error((await response.json().catch(()=>null))?.message??'ACCOUNT_REPORT_UNAVAILABLE');
   if((await response.json()).accepted!==true)throw Error('ACCOUNT_REPORT_UNAVAILABLE');
  },
 };
}
