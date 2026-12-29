import {createContext,useContext} from 'react';
import {supabase} from '../supabase';
import {dynamicPricingEnabled} from '../pricing/feature';
import {AuthorityError,createAuthorityApi,parseContext,type AuthorityContext} from './api';
import {supabaseRpcRequest} from '../supabase';
import {retryAfterSeconds} from '../shared/requestReliability';
export const authorityEnabled=import.meta.env.VITE_AUTHORITY_V2_ENABLED==='true';
export const authorityApi=createAuthorityApi(supabase,authorityEnabled);
export async function verifyAuthority(accessToken:string,signal:AbortSignal){
 if(!authorityEnabled)throw new AuthorityError('AUTHORITY_DISABLED');
 const response=await supabaseRpcRequest('oomniah_capabilities_v2',{},accessToken,{signal});
 const result=await response.json().catch(()=>null);
 if(!response.ok){
  const code=/^AUTH(?:ORITY)?_[A-Z_]+$/.test(result?.message)?result.message:result?.code;
  throw Object.assign(new AuthorityError(code||'AUTHORITY_REQUEST_FAILED'),{
   status:response.status,retryAfter:retryAfterSeconds(response.headers.get('Retry-After')),
  });
 }
 return parseContext(result);
}
export const manualAccountingEnabled=authorityEnabled&&import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true';
export const systemAuditEnabled=authorityEnabled&&import.meta.env.VITE_SUPERADMIN_V2==='true'&&import.meta.env.VITE_SUPERADMIN_AUDIT_V1==='true';
export const canManagePricing=(c:AuthorityContext|null)=>dynamicPricingEnabled&&c?.status==='active'&&c.authentication?.complete===true&&c.owner===true&&c.authentication.kind==='owner'&&c.aal==='aal2'&&
 c.permissions.some(p=>p.permission==='pricing.manage'&&p.scope_kind==='platform');
export const hasAdminWorkspace=(c:AuthorityContext)=>c.owner===true&&c.status==='active'&&c.authentication?.complete===true&&c.authentication.kind==='owner'&&c.aal==='aal2';
export const AuthoritySessionContext=createContext<AuthorityContext|null>(null);
export const useAuthoritySession=()=>useContext(AuthoritySessionContext);
export const AuthorityCredentialContext=createContext<string|undefined>(undefined);
export const useAuthorityCredential=()=>useContext(AuthorityCredentialContext);

export const AgentSessionRecheckContext=createContext<{error:string;retry:()=>void}|null>(null);
