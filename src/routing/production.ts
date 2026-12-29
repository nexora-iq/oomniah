export const productionSiteOrigin='https://oomniah.netlify.app';
export const cloudflareSiteOrigin='https://oomniah.com';
export const cloudflareAnalyticsOrigin='https://www.oomniah.com';
export const cloudflareAdminOrigin='https://admin.oomniah.com';
export const salesAssetPrefix='/sales-runtime/';
export const cloudflareAgentOrigin='https://agent.oomniah.com';
export const cloudflareOrigins=[cloudflareSiteOrigin,cloudflareAdminOrigin,cloudflareAgentOrigin] as const;
export const cloudflareOrigin=(origin?:string):boolean=>cloudflareOrigins.some(value=>value===origin);
export const recipientSiteOrigin=(origin:string)=>cloudflareOrigin(origin)?cloudflareSiteOrigin:origin;
export function cloudflareWorkspaceOrigin(path:string){
  if(/^\/(?:control|master-dashboard|secure-portal-access|staff)(?:\/|$)/.test(path)||/^\/workspace\/sales(?:\/|$)/.test(path))return cloudflareAdminOrigin;
  if(/^\/(?:agent|branch)(?:\/|$)/.test(path)||/^\/workspace\/agent(?:\/|$)/.test(path))return cloudflareAgentOrigin;
}
export const cloudflareRecipientPath=(path:string)=>/^\/(?:gift-fill|gift-edit|g|p|preview|vip|them-[a-z0-9-]+)(?:\/|$)/.test(path)||/^\/[A-Za-z0-9]{12}\/?$/.test(path);
export const productionProjectRef='oqrjziudqmjkvgxydwwc';
export const productionSupabaseOrigin=`https://${productionProjectRef}.supabase.co`;
