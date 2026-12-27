/** Build-time configuration only. Never send a bearer to an unrelated host. */
export function authenticationEndpoint(configured:string|undefined,siteOrigin:string,projectUrl:string){
 const endpoint=new URL(configured||'/functions/v1/authentication',siteOrigin);
 if(endpoint.username||endpoint.password||endpoint.search||endpoint.hash||endpoint.pathname!=='/functions/v1/authentication')throw Error('AUTH_BACKEND_UNAVAILABLE');
 if(endpoint.origin!==siteOrigin){
  const project=new URL(projectUrl);
  if(endpoint.protocol!=='https:'||endpoint.origin!==project.origin||
   !/^[a-z]{20}\.supabase\.co$/.test(endpoint.hostname)||endpoint.hostname==='oqrjziudqmjkvgxydwwc.supabase.co')throw Error('AUTH_BACKEND_UNAVAILABLE');
 }
 return endpoint.href;
}
