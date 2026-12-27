const legacyRead = /^[A-Za-z0-9_-]{1,128}$/;
const legacyIssued = /^[a-f0-9]{32}$/;
const base64url120 = /^[A-Za-z0-9_-]{20}$/;
export const isShortGiftToken=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9]{12}$/.test(value);

export function isGiftPublicToken(value: unknown): value is string {
  // Historical public readers accepted this bounded ASCII range, including
  // some old tokens that are indistinguishable from Base64url by shape.
  return typeof value === 'string' && legacyRead.test(value);
}

export function isIssuedGiftToken(value: unknown): value is string {
  // Controlled issuance/fill/media always used hex before format 2.
  return typeof value === 'string' && (legacyIssued.test(value) || base64url120.test(value) || isShortGiftToken(value));
}

export function giftPath(slug: unknown, token: unknown) {
  if (typeof slug !== 'string' || !legacyRead.test(slug) || !isGiftPublicToken(token)) return null;
  if(isShortGiftToken(token))return '/'+token;
  return '/' + encodeURIComponent(slug) + '/' + encodeURIComponent(token);
}
