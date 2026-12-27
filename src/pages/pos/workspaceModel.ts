import {giftPath} from '../../issuance/giftToken.ts';
import type { Addons, Plan } from '../../pricing/catalog';

export const PACKAGES = {
  daily: { label: 'يومي' }, weekly: { label: 'أسبوعي' }, monthly: { label: 'شهري' },
  two_months: { label: 'شهران' }, three_months: { label: '3 أشهر' }, permanent: { label: 'دائمي' }, trial: { label: 'تصوير · 5 دقائق' },
};
export type Duration = string;
export interface GiftForm { theme_id: string; sender_name: string; recipient_name: string; recipient_gender: string; message: string; song_url: string; song_start_seconds: number; duration_type: Duration }
export const EMPTY_FORM: GiftForm = { theme_id: '', sender_name: '', recipient_name: '', recipient_gender: 'female', message: '', song_url: '', song_start_seconds: 0, duration_type: 'daily' };
export interface Theme { description?:string; categories?:string[]; agent_blocked?:boolean; id: string; name: string; slug: string; img_url?: string; cover_id?:string|null; gender?: string; allowed_pages?: string[]; price?: number; fee_mode?: 'free' | 'paid'; is_multiplayer?: boolean }
export type DeliveryDetails={internal_code:string|null;order_id:string;payment_status:string;collection_mode:string};
export type IssuedReceipt = {id:string;order_id?:string;short_id:string;theme_slug:string;price:string;duration_type?:string};
export interface Context { userId: string; branchId: string; branchName: string; employeeName: string; percentage: number; themes: Theme[]; accountId?:string; authorityRevision?:string; branchSlug?:string; collectionMode?:'agent_collects'|'platform_collects'; packagePrices?:Record<string,number>; plans?:Plan[];addons?:Addons; quoteRevision?:string;qrPrice?:number;issueRecovery?:'pending'|'failed';recoveredIssue?:IssuedReceipt & {barcode:boolean} }
export function availablePlans(context?: Context | null) {
  if (context?.plans) return context.plans;
  return Object.entries(context?.packagePrices ?? {}).map(([code, amount_iqd]) => ({
    code, amount_iqd, label: PACKAGES[code as keyof typeof PACKAGES]?.label ?? code,
  }));
}
export interface LinkRow { id: string; short_id: string; theme_id: string; theme_slug?:string|null; price: number; created_at: string; expires_at: string | null; status: string; sender_name?: string; recipient_name?: string; lifecycle_policy?:string; lifecycle_state?:string;order_status?:string;mode?:string }
export interface Filters { search: string; period: string; from: string; to: string; status: string; theme: string }
export const EMPTY_FILTERS: Filters = { search: '', period: 'month', from: '', to: '', status: '', theme: '' };
export const PAGE_SIZE = 20;
export const formatMoney = (n: number) => Number(n).toLocaleString('ar-IQ');
export const formatDate = (value: string|null) => value===null?'بانتظار أول فتح':new Date(value).toLocaleString('ar-IQ', { timeZone: 'Asia/Baghdad', dateStyle: 'medium', timeStyle: 'short' });
const DAY = 86400000;
const localDay = (now: Date) => new Date(Math.floor((now.getTime() + 10800000) / DAY) * DAY - 10800000);
export function dateRanges(now = new Date()) {
  const today = localDay(now), shifted = new Date(today.getTime() + 10800000);
  const month = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1) - 10800000);
  const previousMonth = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() - 1, 1) - 10800000);
  const week = new Date(+today - ((shifted.getUTCDay() + 1) % 7) * DAY);
  return { today, tomorrow: new Date(+today + DAY), yesterday: new Date(+today - DAY), week, previousWeek: new Date(+week - 7 * DAY), month, previousMonth };
}
export function filterRange(filters: Filters, now = new Date()) {
  const r = dateRanges(now);
  if (filters.period === 'custom') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(filters.from) || !/^\d{4}-\d{2}-\d{2}$/.test(filters.to) || filters.from > filters.to) throw new Error('اختر فترة صحيحة: البداية قبل النهاية.');
    return { start: new Date(filters.from + 'T00:00:00+03:00').toISOString(), end: new Date(+new Date(filters.to + 'T00:00:00+03:00') + DAY).toISOString() };
  }
  return { start: filters.period === 'all' ? undefined : (filters.period === 'today' ? r.today : filters.period === 'week' ? r.week : r.month).toISOString(), end: r.tomorrow.toISOString() };
}
export function summarize(rows: Pick<LinkRow, 'price' | 'created_at' | 'expires_at' | 'status'>[], capped: boolean, now = new Date()) {
  if (capped) return null;
  const r = dateRanges(now);
  const measure = (start: Date, end: Date) => { const selected = rows.filter(x => +new Date(x.created_at) >= +start && +new Date(x.created_at) < +end); return { count: selected.length, value: selected.reduce((s, x) => s + Number(x.price), 0) }; };
  return { today: measure(r.today, now), yesterday: measure(r.yesterday, r.today), week: measure(r.week, now), previousWeek: measure(r.previousWeek, r.week), month: measure(r.month, now), previousMonth: measure(r.previousMonth, r.month), followup: rows.filter(x => x.status === 'active' && x.expires_at!==null && +new Date(x.expires_at) <= +now + DAY).length, days: Array.from({ length: 7 }, (_, i) => { const start = new Date(+r.today - (6 - i) * DAY); return { date: start.toISOString(), ...measure(start, new Date(+start + DAY)) }; }) };
}
export function giftUrl(theme: Pick<Theme,'slug'> | undefined, shortId: string, origin: string) { const path=giftPath(theme?.slug,shortId); return path ? origin+path : null; }
export function formErrors(form: GiftForm) {
  const errors: Record<string, string> = {};
  if (!form.theme_id) errors.theme_id = 'اختر ثيماً متاحاً.';
  if (!form.recipient_name.trim()) errors.recipient_name = 'اسم المستلم مطلوب.';
  if (form.song_url && !/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?|shorts\/|embed\/)|youtu\.be\/)/i.test(form.song_url.trim())) errors.song_url = 'أدخل رابط YouTube آمناً أو ارفق MP3.';
  if (!Number.isFinite(form.song_start_seconds) || form.song_start_seconds < 0) errors.song_start_seconds = 'وقت البداية صفر أو أكثر.';
  return errors;
}
