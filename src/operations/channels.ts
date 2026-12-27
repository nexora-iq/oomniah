export const sources = { instagram: 'إنستغرام', tiktok: 'تيك توك', whatsapp: 'واتساب', other: 'أخرى' };
export const payments = { mastercard: 'ماستر كارد', zaincash: 'زين كاش', asia_balance: 'رصيد آسيا', atheer_balance: 'رصيد أثير', cash: 'نقداً' };

export type OrderChannelsValue = { source: string; source_other: string; payment_method: string; payment_other: string };
export const defaultChannels = { source: 'tiktok', source_other: '', payment_method: 'zaincash', payment_other: '' };
export const channelsPayload = (channels: OrderChannelsValue) => ({
  source: channels.source, payment_method: channels.payment_method,
  ...(channels.source === 'other' && { source_other: channels.source_other.trim() }),
  ...(channels.payment_method === 'other' && { payment_other: channels.payment_other.trim() }),
});
export function channelsValid(channels: OrderChannelsValue) {
  const valid = (value: string) => value.trim().length > 0 && value.trim().length <= 120;
  return Object.hasOwn(sources, channels.source) && Object.hasOwn(payments, channels.payment_method) &&
    (channels.source !== 'other' || valid(channels.source_other)) &&
    (channels.payment_method !== 'other' || valid(channels.payment_other));
}
export function channelLabel(kind: 'source' | 'payment', value?: string, details?: string) {
  if (!value) return '—';
  if (value === 'other' && details) return details;
  if (kind === 'source' && value === 'whatsapp') return 'واتساب';
  return (kind === 'source' ? sources[value as keyof typeof sources] : payments[value as keyof typeof payments]) ?? value;
}
