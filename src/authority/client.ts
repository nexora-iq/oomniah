import {createContext,useContext} from 'react';
import {supabase} from '../supabase';
import {dynamicPricingEnabled} from '../pricing/feature';
import {createAuthorityApi,type AuthorityContext} from './api';
export const authorityEnabled=import.meta.env.VITE_AUTHORITY_V2_ENABLED==='true';
export const authorityApi=createAuthorityApi(supabase,authorityEnabled);
export const manualAccountingEnabled=authorityEnabled&&import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true';
export const systemAuditEnabled=authorityEnabled&&import.meta.env.VITE_SUPERADMIN_V2==='true'&&import.meta.env.VITE_SUPERADMIN_AUDIT_V1==='true';
export const canManagePricing=(c:AuthorityContext|null)=>dynamicPricingEnabled&&c?.status==='active'&&c.authentication?.complete===true&&c.owner===true&&c.authentication.kind==='owner'&&c.aal==='aal2'&&
 c.permissions.some(p=>p.permission==='pricing.manage'&&p.scope_kind==='platform');
export const hasAdminWorkspace=(c:AuthorityContext)=>c.owner===true&&c.status==='active'&&c.authentication?.complete===true&&c.authentication.kind==='owner'&&c.aal==='aal2';
export const AuthoritySessionContext=createContext<AuthorityContext|null>(null);
export const useAuthoritySession=()=>useContext(AuthoritySessionContext);

export const AgentSessionRecheckContext=createContext<{error:string;retry:()=>void}|null>(null);
