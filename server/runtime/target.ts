import {isLocalSupabaseTarget} from '../../src/development/local-supabase.ts';
import {cloudflareOrigin,productionProjectRef,productionSiteOrigin,productionSupabaseOrigin} from '../../src/routing/production.ts';

export function backendTargetAllowed(mode: string | undefined, base: string, ref = '', siteOrigin = ''): boolean {
  try {
    const url = new URL(base);
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return false;
    if (url.hostname === `${productionProjectRef}.supabase.co`) {
      return mode === 'approved-production' && ref === productionProjectRef &&
        url.origin === productionSupabaseOrigin && (siteOrigin === productionSiteOrigin||cloudflareOrigin(siteOrigin));
    }
    if (mode === 'isolated-local') {
      return isLocalSupabaseTarget(base);
    }
    return mode === 'approved-staging' && /^[a-z]{20}$/.test(ref) &&
      url.origin === `https://${ref}.supabase.co`;
  } catch { return false; }
}

export function gatewayTargetAllowed(env:(key:string)=>string|undefined,prefix:string,siteOrigin=env(prefix+'_WEB_ORIGIN')) {
  const mode=env(prefix+'_ENVIRONMENT');
  const ref=mode==='approved-production'?env('OOMNIAH_PRODUCTION_PROJECT_REF'):env(prefix+'_STAGING_PROJECT_REF');
  return backendTargetAllowed(mode,env('SUPABASE_URL')??'',ref,siteOrigin);
}
