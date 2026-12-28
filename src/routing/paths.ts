import {isCurrentGiftTheme} from '../theme-management/displayNames.ts';

export const adminRootPath = '/control/platform';
export const signInPath = '/auth/sign-in';
export const agentOverviewPath = '/workspace/agent/overview';
export const agentNotificationsPath = '/workspace/agent/notifications';
export const agentFinancePath = '/workspace/agent/finance';

export const adminSections = ['overview', 'operations-center', 'create-gift', 'customers', 'expirations', 'coupons', 'gifts', 'finance', 'agents', 'branches', 'orders', 'gift-search', 'team', 'communications', 'notifications', 'music', 'suggestions', 'themes', 'website', 'appearance', 'catalog', 'settings', 'reports', 'diagnostics', 'audit'] as const;
export const financeViews = ['treasury', 'summary', 'revenue', 'wallets', 'cash', 'owner', 'expenses', 'dues', 'liabilities', 'payments', 'ledger', 'reports', 'intelligence', 'weekly', 'manual', 'external_income', 'payroll', 'allocation', 'development', 'founder', 'subscriptions'] as const;
export type AdminSection = typeof adminSections[number];
export type FinanceView = typeof financeViews[number];

const oldSections: Readonly<Record<string, AdminSection>> = {
  dashboard: 'overview', operations: 'orders', pricing: 'catalog',
};
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const branchSlug = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const reserved = new Set([
  'about', 'account', 'agent', 'agents', 'assets', 'faq', 'how-it-works', 'prices', 'auth', 'branch', 'certificate', 'contact', 'control', 'create-message',
  'functions', 'gift-fill', 'master-dashboard', 'preview', 'privacy-policy', 'secure-portal-access',
  'staff', 'terms', 'theme-runtime', 'themes', 'verify', 'vip', 'vip-setup', 'wedding', 'workspace',
]);

export function isAdminSection(value: string): value is AdminSection {
  return value!=='team'&&(adminSections as readonly string[]).includes(value);
}
export function isFinanceView(value: string): value is FinanceView {
  return value!=='payroll'&&(financeViews as readonly string[]).includes(value);
}
export function adminPath(section: AdminSection, view?: FinanceView) {
  return adminRootPath + '/' + section + (section === 'finance' && view ? '/' + view : '');
}
export function agentPosPath(slug: string | undefined) {
  return slug && branchSlug.test(slug) ? '/workspace/agent/branches/' + encodeURIComponent(slug) + '/pos' : null;
}
export function isReservedTheme(slug: string | undefined) {
  return !slug || reserved.has(slug.toLowerCase());
}
export function adminFilter(params: URLSearchParams, key: string) {
  const value = params.get(key);
  return value && uuid.test(value) ? value : null;
}
/** Canonical record routes accept opaque ids only; grants are checked by the server. */
export function recordParams(params:URLSearchParams,section:string,admin=false){
 const safe=new URLSearchParams();const kinds:Record<string,string[]>={orders:['order','reservation'],gifts:admin?['gift','reservation','order']:['gift'],customers:['customer'],'gift-search':['gift'],expirations:['gift']};
 if(!kinds[section])return safe;
 const alias=section==='orders'?(adminFilter(params,'reservation')?'reservation':adminFilter(params,'orderId')?'order':null):null;
 const id=adminFilter(params,'record')??(alias?adminFilter(params,alias==='reservation'?'reservation':'orderId'):null),kind=params.get('recordKind')??alias;
 if(id&&kind&&kinds[section].includes(kind)){safe.set('record',id);safe.set('recordKind',kind);}
 if(admin&&section==='gifts'&&['gifts','fills'].includes(params.get('tab')??''))safe.set('tab',params.get('tab')!);
 if(section==='gifts'&&params.get('expiring')==='1')safe.set('expiring','1');
 if(!admin&&section==='orders'&&params.get('type')==='fill')safe.set('type','fill');
 const customer=adminFilter(params,'customer');if(customer&&section!=='customers')safe.set('customer',customer);
 return safe;
}
export function adminLink(section: AdminSection, params: URLSearchParams, view?: FinanceView) {
  const key = section === 'agents' ? 'application' : section === 'team' ? 'staff' :
    section === 'orders' ? 'agent' : section === 'finance' && (!view || ['manual','dues','liabilities'].includes(view)) ? 'financeAgent' : null;
  const value = key && adminFilter(params, key);
  const safe=recordParams(params,section,true);
  if(section==='overview'||section==='operations-center'){
   if(params.get('homeTab')==='tasks')safe.set('homeTab','tasks');
   const queue=params.get('queue');if(queue&&['payments','fill_payments','settlements','withdrawals','applications','documents','recoveries','followups','salaries','expirations'].includes(queue))safe.set('queue',queue);
  }
  if(key&&value)safe.set(key,value);
  if(section==='audit'&&['success','denied','failure'].includes(params.get('result')??''))safe.set('result',params.get('result')!);
  if(section==='team'&&['invites','roles','payroll'].includes(params.get('tab')??''))safe.set('tab',params.get('tab')!);
  const order=section==='finance'&&(!view||view==='manual')&&adminFilter(params,'financeOrder');
  if(order)safe.set('financeOrder',order);
  const wallet=section==='finance'&&view==='ledger'&&adminFilter(params,'wallet');if(wallet)safe.set('wallet',wallet);
  const agentTab=params.get('tab');
  if(section==='agents'&&agentTab&&['finance','performance','gifts','applications','invites','recoveries'].includes(agentTab))safe.set('tab',agentTab);
  if(section==='suggestions'&&params.get('tab')==='account-reports')safe.set('tab','account-reports');
  if(section==='website'&&params.get('tab')==='reviews')safe.set('tab','reviews');
  const preview=params.get('preview');
  if(section==='themes'&&preview&&isCurrentGiftTheme(preview))safe.set('preview',preview);
  if(section==='settings'&&params.get('tab')==='security')safe.set('tab','security');
  if(section==='notifications'&&params.get('settings')==='1')safe.set('settings','1');
  const extra=section==='agents'?['recovery','agentProfile']:section==='orders'?['reservation']:section==='communications'?['campaign']:section==='notifications'?['notice']:section==='suggestions'?['suggestion']:
    section==='finance'&&(!view||view==='manual')?['settlement','withdrawal']:[];
  for(const filter of extra){const id=adminFilter(params,filter);if(id)safe.set(filter,id);}
  return adminPath(section,view)+(safe.size?'?'+safe:'');
}
export function agentWorkspaceParams(search:string,area:'account'|'notifications'|'finance'|'pos'){
  const params=new URLSearchParams(search),safe=new URLSearchParams();
  const views=area==='account'?['business','links','performance','account','drafts','fill']:area==='finance'?['sales','settlements','withdrawals']:area==='pos'?['fill','method','themes']:[];
  const view=params.get('view');if(view&&views.includes(view))safe.set('view',view);
  const keys=area==='pos'?['reservation']:area==='finance'?['financeOrder','settlement','withdrawal']:[];
  for(const key of keys){const id=adminFilter(params,key);if(id){safe.set(key,id);break;}}
  return safe.size?'?'+safe.toString():'';
}
export function legacyAdminLink(search: string) {
  const params = new URLSearchParams(search);
  const requested = params.get('section');
  if (requested === null) return adminRootPath;
  const section = Object.hasOwn(oldSections, requested) ? oldSections[requested] : requested;
  if (!isAdminSection(section)) return null;
  const view = params.get('financeView') ?? (adminFilter(params,'financeAgent')||adminFilter(params,'financeOrder')?'manual':'');
  if (section === 'finance' && view && !isFinanceView(view)) return null;
  return adminLink(section, params, section === 'finance' && isFinanceView(view) ? view : undefined);
}
