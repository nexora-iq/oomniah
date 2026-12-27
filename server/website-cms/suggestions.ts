import {backendTargetAllowed,gatewayTargetAllowed} from '../runtime/target.ts';

type Input={p_request:string;p_name:string;p_idea:string;p_contact:string};
type Dependencies={enabled:boolean;origin:string;verify:(token:string)=>Promise<boolean>;submit:(input:Input)=>Promise<void>};
export const suggestionAction='website_suggestion';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createSuggestionHandler(deps:Dependencies){
 return async(request:Request)=>{
  const origin=request.headers.get('Origin');
  const headers=new Headers({'Cache-Control':'no-store','Content-Type':'application/json',Vary:'Origin'});
  function respond(status:number,body:Record<string,unknown>){
   return new Response(JSON.stringify(body),{status,headers});
  }
  if(origin!==deps.origin)return respond(403,{error:'ORIGIN'});
  headers.set('Access-Control-Allow-Origin',deps.origin);
  headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
  headers.set('Access-Control-Allow-Headers','Content-Type');
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return respond(405,{error:'METHOD'});
  if(!deps.enabled)return respond(503,{error:'UNAVAILABLE'});
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')??''))return respond(415,{error:'INPUT'});
  let input:Record<string,unknown>;
  try{
   const reader=request.body?.getReader();
   if(!reader)throw Error();
   const decoder=new TextDecoder('utf-8',{fatal:true});let text='',total=0;
   for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    total+=value.length;
    if(total>16384){await reader.cancel();return respond(413,{error:'INPUT'});}
    text+=decoder.decode(value,{stream:true});
   }
   input=JSON.parse(text+decoder.decode());
   if(!input||Array.isArray(input)||typeof input!=='object')throw Error();
  }catch{return respond(400,{error:'INPUT'});}
  const {requestId,name,idea,contact,token}=input;
  if(typeof requestId!=='string'||!uuid.test(requestId)||typeof idea!=='string'||!idea.trim()||idea.length>2000||
   typeof name!=='string'||name.length>100||typeof contact!=='string'||contact.length>180||
   /[\u0000-\u001f\u007f]/.test(name+contact)||idea.includes('\0'))return respond(400,{error:'INPUT'});
  if(typeof token!=='string'||!token||token.length>2048)return respond(403,{error:'CHALLENGE'});
  try{
   if(!await deps.verify(token))return respond(403,{error:'CHALLENGE'});
   await deps.submit({p_request:requestId,p_name:name.trim(),p_idea:idea.trim(),p_contact:contact.trim()});
   return respond(200,{accepted:true});
  }catch(error){
   const reason=(error as Error).message;
   if(reason==='SUGGESTION_LIMIT')return respond(429,{error:'LIMIT'});
   if(reason==='SUGGESTION_INVALID')return respond(400,{error:'INPUT'});
   return respond(503,{error:'UNAVAILABLE'});
  }
 };
}

export function suggestionDependencies(env:(key:string)=>string|undefined,localGateway=false):Dependencies{
 const url=env('SUPABASE_URL')??'',role=env('SUPABASE_SERVICE_ROLE_KEY'),secret=env('TURNSTILE_SECRET_KEY');
 const origin=env('SUGGESTIONS_WEB_ORIGIN')??env('ONBOARDING_WEB_ORIGIN')??'http://127.0.0.1:5173';
 const local=localGateway&&backendTargetAllowed('isolated-local',url);
 const hosted=gatewayTargetAllowed(env,'SUGGESTIONS',origin);
 const localProviderTest=local&&env('OOMNIAH_LOCAL_CAPTCHA_TEST')==='1'&&secret==='1x0000000000000000000000000000000AA';
 return {enabled:!!role&&!!secret&&(local||hosted),origin,
  async verify(token){
   const response=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST',body:new URLSearchParams({secret:secret??'',response:token}),signal:AbortSignal.timeout(8000),
   });
   if(!response.ok)throw Error('CAPTCHA_UNAVAILABLE');
   const result=await response.json();
   return result.success===true&&(localProviderTest?token==='XXXX.DUMMY.TOKEN.XXXX'&&result.hostname==='example.com':
    result.action===suggestionAction&&result.hostname===new URL(origin).hostname);
  },
  async submit(input){
   const response=await fetch(new URL('/rest/v1/rpc/oomniah_suggestion_submit_v1',url),{
    method:'POST',headers:{apikey:role??'',Authorization:'Bearer '+role,'Content-Type':'application/json'},
    body:JSON.stringify(input),signal:AbortSignal.timeout(9000),
   });
   if(!response.ok)throw Error((await response.json().catch(()=>null))?.message??'SUGGESTION_UNAVAILABLE');
   if((await response.json()).accepted!==true)throw Error('SUGGESTION_UNAVAILABLE');
  },
 };
}

