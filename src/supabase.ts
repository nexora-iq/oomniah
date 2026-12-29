import { createClient } from '@supabase/supabase-js';
import {assertDevelopmentTarget} from './development/target.ts';
import {boundedRequest} from './shared/requestReliability';

const supabaseUrl = import.meta.env.MODE==='first-wish-review'?location.origin:import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
if(import.meta.env.DEV)assertDevelopmentTarget(supabaseUrl,supabaseAnonKey);

export function supabaseRpcRequest(name:string,args:Record<string,unknown>,accessToken=supabaseAnonKey,options:Pick<RequestInit,'signal'|'keepalive'>={}){
 return fetch(new URL('/rest/v1/rpc/'+name,supabaseUrl),{
  method:'POST',headers:{apikey:supabaseAnonKey,Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},
  body:JSON.stringify(args),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',...options,
 });
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: {fetch: (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, location.origin);
    if (url.pathname === '/auth/v1/token' || url.pathname === '/auth/v1/user') {
      return boundedRequest(signal => fetch(input, {...init, signal}), 12000, init?.signal ?? undefined);
    }
    return fetch(input, init);
  }},
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Email confirmation still returns to the existing agent account URL.
    detectSessionInUrl: (url, params) =>
      url.pathname.replace(/\/$/, '').toLowerCase() === '/agent/account' &&
      Boolean(params.access_token || params.error || params.error_description || params.error_code),
  },
});
