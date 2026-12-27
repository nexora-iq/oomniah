import {themeDefinitions} from '../theme-management/definitions.ts';
export const KITTY_THEME = 'them-2-kitty-box';
export const PREPARED_THEMES: readonly string[] = themeDefinitions.filter(t=>t.renderer==='prepared').map(t=>t.slug);
export const GIFT_FIELDS = 'short_id,status,expires_at,sender_name,recipient_name,recipient_gender,message,song_url,song_start_seconds';

export type Gift = {
  short_id: string;
  status: string;
  expires_at: string | null;
  sender_name: string;
  recipient_name: string;
  recipient_gender: string;
  message: string;
  song_url: string;
  song_start_seconds: number;
  serverValidated?: boolean;
  lifecycle_policy?: string;
  server_access?: string;
  theme_slug?: string;
  themeRuntimeVersion?: string;
  themeRuntimeRelease?: string;
  themeAssets?: import('../theme-management/runtimeSlots').RuntimeAssets;
  images?: import('./media/types').GiftImage[];
};

export type GiftDraft=Pick<Gift,'sender_name'|'recipient_name'|'recipient_gender'|'message'|'song_url'|'song_start_seconds'>
  & {sender_gender?: string};

// Legacy deadlines stay intact. New first-open/capture links require a fresh
// server projection; null alone never means waiting or unlimited. Preparation
// and previews do not call the activation boundary.
export function giftAccessError(gift: Pick<Gift, 'status' | 'expires_at' | 'serverValidated' | 'lifecycle_policy' | 'server_access'>, now = Date.now()): string | null {
  if (gift.status === 'disabled' || gift.status === 'inactive') return 'تم إيقاف هذا الرابط من قبل الإدارة.';
  if (gift.status !== 'active') return 'هذا الرابط غير متاح حالياً.';
  if (gift.lifecycle_policy === 'first_open_v1' || gift.lifecycle_policy === 'capture_v1') return gift.server_access === 'ok' ? null : 'تعذر تأكيد حالة الرابط من الخادم.';
  if (gift.serverValidated) return null; // Fresh RPC enforced expiry using server time.
  // Legacy Viewer treated null as epoch (expired); do not turn legacy nulls into
  // newly unlimited links or interpret them as the future first-open policy.
  const expiry = gift.expires_at === null ? 0 : Date.parse(gift.expires_at);
  if (!Number.isFinite(expiry)) return 'تعذّر التحقق من صلاحية الرابط.';
  if (expiry <= now) return 'انتهت صلاحية الهدية. يمكنك التواصل مع أمنية لتجديدها.';
  return null;
}

export function isRuntimeMessage(event: Pick<MessageEvent, 'origin' | 'source' | 'data'>, source: Window | null, origin: string, channel: string) {
  return !!source && event.source === source && event.origin === origin &&
    !!event.data && event.data.protocol === 'oomniah-gift-v1' && event.data.channel === channel &&
    ['boot', 'ready', 'error', 'restart'].includes(event.data.type);
}
