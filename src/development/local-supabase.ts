export const defaultLocalSupabaseOrigin = 'http://127.0.0.1:54321';
export const relayLocalSupabaseOrigin = 'http://127.0.0.1:54381';
export const alternateRelayLocalSupabaseOrigin = 'http://127.0.0.1:55481';

export function isOwnerReviewSupabaseOrigin(value?: string) {
  return value === defaultLocalSupabaseOrigin || value === relayLocalSupabaseOrigin || value === alternateRelayLocalSupabaseOrigin;
}

export function isLocalSupabaseTarget(value?: string) {
  if (!value) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') return false;
    return url.origin === relayLocalSupabaseOrigin || url.origin === alternateRelayLocalSupabaseOrigin ||
      (url.port === '54321' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
  } catch {
    return false;
  }
}
