import {isLocalSupabaseTarget} from './local-supabase.ts';

/** Development must fail closed before the first Auth or data request. */
export function assertDevelopmentTarget(url:string|undefined,key:string|undefined){
 if(!isLocalSupabaseTarget(url)){
  throw Error('Development is restricted to the configured Supabase loopback origins. Hosted databases are refused.');
 }
 if(!key||key.startsWith('sb_secret_'))throw Error('A local anonymous browser key is required.');
 try{
  const payload=JSON.parse(atob(key.split('.')[1].replaceAll('-','+').replaceAll('_','/')));
  if(payload.role!=='anon')throw Error();
 }catch{throw Error('Only the local anonymous browser key is allowed; private and service credentials are refused.');}
}
