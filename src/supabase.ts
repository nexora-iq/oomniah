import { createClient } from '@supabase/supabase-js';
import {assertDevelopmentTarget} from './development/target.ts';

const supabaseUrl = import.meta.env.MODE==='first-wish-review'?location.origin:import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
if(import.meta.env.DEV)assertDevelopmentTarget(supabaseUrl,supabaseAnonKey);

export function supabaseRpcRequest(name:string,args:Record<string,unknown>,accessToken:string,options:Pick<RequestInit,'signal'|'keepalive'>={}){
 return fetch(new URL('/rest/v1/rpc/'+name,supabaseUrl),{
  method:'POST',headers:{apikey:supabaseAnonKey,Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},
  body:JSON.stringify(args),cache:'no-store',referrerPolicy:'no-referrer',...options,
 });
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Email confirmation still returns to the existing agent account URL.
    detectSessionInUrl: (url, params) =>
      url.pathname.replace(/\/$/, '').toLowerCase() === '/agent/account' &&
      Boolean(params.access_token || params.error || params.error_description || params.error_code),
  },
});
