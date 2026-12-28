// Pure authority transport. App/onboarding wiring lives in client/session; POS and finance remain locked.
export const permissions=['links.suspend','links.fill.suspend','themes.playback.manage','links.extend','links.followup','finance.external_income.post','finance.proofs.read','agents.themes.manage','staff.documents.read','staff.documents.manage','staff.view','customers.view','customers.manage','sales.view','sales.free','sales.studio','authority.manage','communications.manage','communications.publish','communications.view','notifications.view','notifications.manage','notifications.send','notifications.cancel','notifications.recipients.read','agents.invite','agents.review_identity','agents.approve','agents.suspend','finance.view','finance.treasury.read','finance.expenses.post','finance.cash.manage','finance.wallets.manage','finance.cash.withdraw','finance.wallets.reconcile','finance.owner.read','finance.owner.post','finance.rates.manage','finance.payroll.read','finance.payroll.manage','finance.payroll.pay','finance.weekly.read','finance.policy.close','finance.confirm_receipt','finance.review_settlements','finance.confirm_settlement','finance.review_withdrawals','finance.confirm_payout','finance.adjustments','support.review_recovery','support.issue_reset_link','audit.view','audit.system.read','branches.manage','staff.manage','orders.view','gifts.search','links.manage','links.issue','links.cancel','links.edit','links.renew','links.fill.manage','links.fill.cancel','finance.fill.receive','finance.fill.refund.request','finance.fill.refund.review','finance.fill.refund.pay','finance.refunds','finance.refund.request','finance.refund.approve','finance.refund.pay','themes.manage','themes.usage.read','pricing.manage','catalog.view','catalog.usage.read','coupons.manage','system.settings.read','system.diagnostics.read','system.diagnostics.run','reports.view','platform.manage','content.manage','content.policies.manage','content.reviews.manage','content.maintenance.view','content.maintenance.reports','content.view','content.publish','content.media.manage','content.restore','content.maintenance','reports.agents','reports.comprehensive','operations.schedule.manage'] as const;
export type Permission=typeof permissions[number];
export type Scope={scope_kind:'platform'|'branch'|'agent';branch_id:string|null;agent_user_id:string|null};
export interface EffectivePermission extends Scope {permission:Permission;section:string;expires_at:string|null}
export interface AuthorityContext {contract_version:'authority-v2';user_id:string;status:'legacy_unmanaged'|'pending'|'active'|'suspended'|'blocked';revision:string|null;owner:boolean;aal:'aal1'|'aal2';authentication:{complete:boolean;kind:'owner'|'staff'|'agent';email_verified:boolean;requires_mfa:boolean};permissions:EffectivePermission[];sections:string[];pos_capabilities:{issue_gift:boolean;withdraw:false;reason:'integration_pending'|'trusted_coordinator'|'financial_binding_or_issuance_permission_required'}}
export interface RpcTransport {rpc(name:string,args?:Record<string,unknown>):PromiseLike<{data:unknown;error:unknown}>}
export type AuthorityCommand=
 |{action:'enroll_staff';input:{user_id:string}}
 |{action:'set_status';input:{user_id:string;status:'pending'|'active'|'suspended';expected_target_revision:string}}
 |{action:'grant';input:{user_id:string;permission:Exclude<Permission,'authority.manage'>;scope_kind:Scope['scope_kind'];branch_id?:string|null;agent_user_id?:string|null;expires_at?:string|null;expected_target_revision:string}}
 |{action:'revoke';input:{grant_id:string;expected_target_revision:string}};
export class AuthorityError extends Error {code:string;constructor(code:string){super(code==='AUTHORITY_DISABLED'?'واجهة الصلاحيات غير مربوطة بعد.':code==='AUTHORITY_AAL2_REQUIRED'?'أكمل التحقق الثنائي.':code.includes('REVISION')?'تغيرت الصلاحيات؛ حدّث السياق ثم راجع العملية.':'تعذر تنفيذ العملية بالصلاحية الحالية.');this.code=code;}}
const id=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
const revision=(x:unknown):x is string=>typeof x==='string'&&/^[1-9]\d{0,18}$/.test(x)&&BigInt(x)<=9223372036854775807n;
export function parseContext(value:unknown):AuthorityContext{
 const c=value as AuthorityContext;
 if(!c||c.authentication?.complete!==true||c.authentication.email_verified!==true||!['owner','staff','agent'].includes(c.authentication.kind)||c.authentication.requires_mfa&&(c.authentication?.requires_mfa&&c.aal!=='aal2')||c.contract_version!=='authority-v2'||!id(c.user_id)||!['legacy_unmanaged','pending','active','suspended','blocked'].includes(c.status)||
  (c.revision!==null&&!revision(c.revision))||typeof c.owner!=='boolean'||!['aal1','aal2'].includes(c.aal)||!Array.isArray(c.permissions)||!Array.isArray(c.sections)||
  typeof c.pos_capabilities?.issue_gift!=='boolean'||c.pos_capabilities?.withdraw!==false||!['integration_pending','trusted_coordinator','financial_binding_or_issuance_permission_required'].includes(c.pos_capabilities?.reason))throw new AuthorityError('AUTHORITY_INVALID_RESPONSE');
 if(c.permissions.some(p=>!p||!permissions.includes(p.permission)||typeof p.section!=='string'||!['platform','branch','agent'].includes(p.scope_kind)||
  (p.scope_kind==='platform'&&(p.branch_id!==null||p.agent_user_id!==null))||
  (p.scope_kind==='branch'&&(!id(p.branch_id)||p.agent_user_id!==null))||
  (p.scope_kind==='agent'&&(!id(p.branch_id)||!id(p.agent_user_id)))||
  (p.expires_at!==null&&(typeof p.expires_at!=='string'||!Number.isFinite(Date.parse(p.expires_at)))))||c.sections.some(s=>typeof s!=='string')||
  ((c.status!=='active'||(c.authentication?.requires_mfa&&c.aal!=='aal2'))&&c.permissions.length))throw new AuthorityError('AUTHORITY_INVALID_RESPONSE');
 if(c.pos_capabilities.issue_gift&&(c.status!=='active'||(c.authentication?.requires_mfa&&c.aal!=='aal2')||c.pos_capabilities.reason!=='trusted_coordinator'||!c.permissions.some(p=>p.permission==='links.issue')))throw new AuthorityError('AUTHORITY_INVALID_RESPONSE');
 if(!c.pos_capabilities.issue_gift&&c.pos_capabilities.reason==='trusted_coordinator')throw new AuthorityError('AUTHORITY_INVALID_RESPONSE');
 const expected=[...new Set(c.permissions.map(p=>p.section))].sort();
 if(JSON.stringify(expected)!==JSON.stringify([...c.sections].sort()))throw new AuthorityError('AUTHORITY_INVALID_RESPONSE');
 return c;
}
export function createAuthorityApi(transport:RpcTransport,enabled=false){
 async function call(name:string,args?:Record<string,unknown>){if(!enabled)throw new AuthorityError('AUTHORITY_DISABLED');const r=await transport.rpc(name,args);
  if(r.error){const raw=typeof r.error==='object'&&r.error!==null&&'message'in r.error?String(r.error.message):'';throw new AuthorityError(/^AUTHORITY_[A-Z_]+$/.test(raw)?raw:'AUTHORITY_REQUEST_FAILED');}return r.data;}
 return{
  // Deliberately uncached. UI visibility is advisory; SQL rechecks each action.
  async context(){return parseContext(await call('oomniah_capabilities_v2'));},
  async inspect(userId:string,actorRevision:string){
   if(!id(userId)||!revision(actorRevision))throw new AuthorityError('AUTHORITY_INVALID_REQUEST');
   const raw=await call('oomniah_authority_inspect_v2',{p_user:userId,p_actor_revision:actorRevision}) as {subject:null|{user_id:string;kind:'owner'|'staff'|'agent';status:'pending'|'active'|'suspended';revision:string};grants:unknown[];audit:unknown[]};
   if(!raw||!Array.isArray(raw.grants)||!Array.isArray(raw.audit)||(raw.subject!==null&&(raw.subject.user_id!==userId||!revision(raw.subject.revision))))throw new AuthorityError('AUTHORITY_INVALID_RESPONSE');return raw;
  },
  async command(requestId:string,actorRevision:string,command:AuthorityCommand){
   if(!id(requestId)||!revision(actorRevision)||!id('user_id'in command.input?command.input.user_id:command.input.grant_id))throw new AuthorityError('AUTHORITY_INVALID_REQUEST');
   const raw=await call('oomniah_authority_command_v2',{p_request:requestId,p_action:command.action,p_input:command.input,p_actor_revision:actorRevision}) as {replayed:boolean;receipt:{target_id:string;revision:string;changed:boolean;grant_id:string|null};current_context:unknown;current_target:{user_id:string;status:string;revision:string}};
   if(!raw||typeof raw.replayed!=='boolean'||!id(raw.receipt?.target_id)||!revision(raw.receipt?.revision)||typeof raw.receipt?.changed!=='boolean'||(raw.receipt.grant_id!==null&&!id(raw.receipt.grant_id))||
    raw.current_target?.user_id!==raw.receipt.target_id||!revision(raw.current_target?.revision)||!['pending','active','suspended'].includes(raw.current_target?.status))throw new AuthorityError('AUTHORITY_INVALID_RESPONSE');
   return{...raw,current_context:parseContext(raw.current_context)};
  },
 };
}
