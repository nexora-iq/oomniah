import {cloudflareOrigin} from '../../src/routing/production.ts';

type Env=(key:string)=>string|undefined;

// Select an existing handler's exact origin from the production allowlist.
// An unknown origin falls through to the existing handler's rejection path.
export function hostedRequestEnv(request:Request,env:Env,...originKeys:string[]):Env {
 const origin=request.headers.get('Origin')??undefined;
 if(!origin||env('OOMNIAH_CLOUDFLARE_ENABLED')!=='true'||!cloudflareOrigin(origin))return env;
 return key=>originKeys.includes(key)?origin:env(key);
}
