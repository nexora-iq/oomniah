import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import {createAuthenticationHandler} from '../../../server/authentication/handler.ts';
import {authenticationService} from '../../../server/authentication/service.ts';

const service=authenticationService(name=>Deno.env.get(name));
const configured=Deno.env.get('AUTH_WEB_ORIGIN')??'';
let origin='';
try{
 const url=new URL(configured);
 if(url.origin===configured&&(url.protocol==='https:'||
  Deno.env.get('AUTH_ENVIRONMENT')==='isolated-local'&&url.protocol==='http:'&&
  ['127.0.0.1','localhost','[::1]'].includes(url.hostname)))origin=url.origin;
}catch{/* Missing origin keeps the hosted gateway closed. */}

Deno.serve(request=>{
 const requestOrigin=hostedRequestEnv(request,Deno.env.get.bind(Deno.env),'AUTH_WEB_ORIGIN')('AUTH_WEB_ORIGIN');
 const allowed=requestOrigin===configured?origin:requestOrigin;
 return allowed?createAuthenticationHandler(service,allowed)(request):Response.json({error:'AUTH_BACKEND_UNAVAILABLE'},{status:503});
});
