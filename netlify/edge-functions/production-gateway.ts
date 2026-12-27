import {productionSiteOrigin,productionSupabaseOrigin} from '../../src/routing/production.ts';
import {continuityGatewayAllowed} from './_shared/recipient-continuity.ts';

declare const Netlify:{env:{get(name:string):string|undefined}};

const gateways=new Set([
 'authentication','agent-onboarding','manual-accounting-proofs','gift-recipient-open',
 'gift-order-media','gift-link-media','customer-gift-fill','campaign-media','theme-assets',
 'website-assets','website-suggestions','website-account-reports','music-library','system-operations','push-config',
]);
const methods=new Set(['GET','HEAD','POST','OPTIONS']);
const forwardHeaders=['accept','authorization','content-type','range','x-music-meta','x-document-kind',
 'x-application-token','x-file-name','x-pos-slug','x-request-id','x-account-id','x-authority-revision',
 'x-campaign-id','x-communication-channel','x-fill-asset','x-fill-kind','x-issuance-account','x-link-id',
 'x-media-id','x-media-kind','x-proof-purpose','x-sales-kind','x-target-user','x-theme-id','x-theme-kind',
 'x-theme-label','x-website-label'];
const noCache={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const denied=(status:number)=>Response.json({error:'GATEWAY_UNAVAILABLE'},{status,headers:noCache});

const diagnosticStages=new Set(['read','opening','assets','audio']);
const diagnosticKinds=new Set(['network','response','module','markup','style','assets','fonts','audio','activation']);
const diagnosticBrowsers=new Set(['edge','firefox','chrome','safari','other']);
const audioStates=new Set(['none','preparing','ready','paused','playing','blocked','unavailable']);
async function recipientDiagnostics(request:Request){
 if(request.method!=='POST'||new URL(request.url).origin!==productionSiteOrigin||request.headers.get('Origin')!==productionSiteOrigin||request.headers.get('Sec-Fetch-Site')==='cross-site')return denied(403);
 try{
  const reader=request.body?.getReader();if(!reader)return denied(400);
  const bytes=new Uint8Array(512);let offset=0;
  for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>bytes.length){void reader.cancel();return denied(413);}bytes.set(value,offset);offset+=value.length;}
  const {stage,kind,status,sceneReady,audioState,browser,trace}=JSON.parse(new TextDecoder().decode(bytes.subarray(0,offset)));
  if(!diagnosticStages.has(stage)||!diagnosticKinds.has(kind)||!diagnosticBrowsers.has(browser)||typeof trace!=='string'||!/^[a-f0-9-]{36}$/.test(trace))return denied(400);
  const build=Netlify.env.get('DEPLOY_ID');
  console.warn(JSON.stringify({event:'recipient_issue',time:new Date().toISOString(),stage,kind,browser,trace,build,
   status:Number.isInteger(status)&&status>=0&&status<=599?status:undefined,sceneReady:typeof sceneReady==='boolean'?sceneReady:undefined,
   audioState:audioStates.has(audioState)?audioState:undefined}));
  return new Response(null,{status:204,headers:noCache});
 }catch{return denied(400);}
}

export async function forwardProductionGateway(request:Request,enabled:boolean,send:typeof fetch=fetch){
 const route=new URL(request.url);
 if(!enabled||route.origin!==productionSiteOrigin)return denied(503);
 const [, , ,name]=route.pathname.split('/');
 if(!/^\/functions\/v1\/[a-z-]+(?:\/[a-zA-Z0-9._-]+)*\/?$/.test(route.pathname)||!gateways.has(name))return denied(404);
 if(!methods.has(request.method))return denied(405);
 const origin=request.headers.get('Origin');
 if((origin&&origin!==productionSiteOrigin)||request.headers.get('Sec-Fetch-Site')==='cross-site'||
   (request.method==='POST'&&origin!==productionSiteOrigin))return denied(403);
 const length=Number(request.headers.get('Content-Length')??0);
 if(!Number.isSafeInteger(length)||length<0||length>24*1024*1024)return denied(413);

 const headers=new Headers({Origin:productionSiteOrigin});
 for(const name of forwardHeaders){
  const value=request.headers.get(name);
  if(value!==null)headers.set(name,value);
 }
 try{
  const target=new URL(route.pathname+route.search,productionSupabaseOrigin);
  const body=request.method==='POST'?request.body:null;
  const response=await send(target,{method:request.method,headers,body,redirect:'error'});
  const outgoing=new Headers(response.headers);
  for(const name of ['set-cookie','server','location','content-length','content-encoding','access-control-allow-origin'])outgoing.delete(name);
  for(const [name,value] of Object.entries(noCache))outgoing.set(name,value);
  return new Response(response.body,{status:response.status,headers:outgoing});
 }catch{return denied(502);}
}

export const config={path:'/functions/v1/*',excludedPath:[
 '/functions/v1/admin-report-export',
]};
export default function gateway(request:Request){
 if(new URL(request.url).pathname==='/functions/v1/recipient-diagnostics')return recipientDiagnostics(request);
 if(Netlify.env.get('OOMNIAH_RECIPIENT_CONTINUITY')==='enabled'&&!continuityGatewayAllowed(request))return denied(503);
 // The official deployment may run even when Netlify omits the optional override.
 // forwardProductionGateway still pins the official origin, project and allowlists.
 const configured=Netlify.env.get('OOMNIAH_PRODUCTION_GATEWAY');
 return forwardProductionGateway(request,configured===undefined||configured==='enabled');
}
