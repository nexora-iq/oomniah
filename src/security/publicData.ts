import {isGiftPublicToken,isIssuedGiftToken,isShortGiftToken} from '../issuance/giftToken.ts';
import {giftMusicUrl} from '../music/api';
import type { SupabaseClient } from '@supabase/supabase-js';
import { GIFT_FIELDS, type Gift } from '../theme-runtime/policy.ts';
import {isLinkMediaId,linkMediaUrl} from '../issuance/linkMediaUrl.ts';
import {runtimeAssetUrls} from '../theme-management/assets.ts';
import {approvedThemeRelease} from '../theme-management/displayNames.ts';
import {reportRecipientIssue} from '../theme-runtime/recipientDiagnostics';

export type PublicGift = Gift & { sender_gender?: string; serverValidated?: boolean; issuedAt?:string; deliverySlug?:string };
export type GiftOutcome = 'ok' | 'not_found' | 'blocked' | 'expired' | 'activation_expired' | 'maintenance';
const giftKeys = [...GIFT_FIELDS.split(','), 'sender_gender'] as const;

export function projectGift(row: Record<string, unknown>, serverValidated = false): PublicGift {
  const result: Record<string, unknown> = {};
  for (const key of giftKeys) if (Object.hasOwn(row, key)) result[key] = row[key];
  if (serverValidated) result.serverValidated = true;
  return result as PublicGift;
}

/** Delete legacy full-row caches; never read or write gift content in browser storage. */
export function purgeLegacyGiftCache(storage: Pick<Storage, 'length' | 'key' | 'removeItem'>) {
  for (let index = storage.length - 1; index >= 0; index--) {
    const key = storage.key(index);
    if (key?.startsWith('oomniah_gift_')) storage.removeItem(key);
  }
}

export async function readGiftRecord(client: SupabaseClient, shortId: string, secure: boolean,
  signal?: AbortSignal, legacyFields = GIFT_FIELDS, lifecycle = false): Promise<{ outcome: GiftOutcome; gift?: PublicGift }> {
  // Keep the existing public legacy range. Format is decided by server identity.
  if (!shortId || ((secure || lifecycle) && !isGiftPublicToken(shortId))) return { outcome: 'not_found' };
  if (secure || lifecycle) {
    const request = client.rpc(lifecycle ? 'oomniah_read_gift_v2' : 'oomniah_read_gift_v1', { p_short_id: shortId });
    const { data, error, status:requestStatus } = await (signal ? request.abortSignal(signal) : request);
    if (error || !data || !['ok','not_found','blocked','expired','maintenance',...(lifecycle ? ['activation_expired'] : [])].includes(data.outcome)) throw Object.assign(new Error('GIFT_READ_UNAVAILABLE'),{status:requestStatus});
    if (data.outcome === 'ok' && (!data.gift || !isGiftPublicToken(data.gift.short_id) ||
      (data.gift.short_id !== shortId && !(lifecycle&&isShortGiftToken(shortId)&&data.link_alias===shortId)))) throw new Error('GIFT_READ_UNAVAILABLE');
    // No fallback to the old table on RPC failure, and no trust in extra response keys.
    if (data.outcome !== 'ok') return {outcome:data.outcome};
    const gift = projectGift(data.gift, true);
    if(typeof data.gift.issued_at==='string')gift.issuedAt=data.gift.issued_at;
    if (lifecycle) {
      if (!['legacy','first_open_v1','capture_v1'].includes(data.gift.lifecycle_policy) || data.gift.server_access !== 'ok') throw new Error('GIFT_READ_UNAVAILABLE');
      gift.lifecycle_policy = data.gift.lifecycle_policy;
      gift.server_access = data.gift.server_access;
      if (typeof data.gift.theme_slug === 'string') gift.theme_slug = data.gift.theme_slug;
      if (typeof data.gift.delivery_slug === 'string') gift.deliverySlug = data.gift.delivery_slug;
      const canonicalToken=gift.short_id;
      if (['first_open_v1','capture_v1'].includes(gift.lifecycle_policy??'')&&isIssuedGiftToken(canonicalToken)) {
        if (Array.isArray(data.gift.photo_ids)&&data.gift.photo_ids.every(isLinkMediaId)) {
          gift.images=data.gift.photo_ids.map((id:string,order:number)=>({id,order,url:linkMediaUrl(canonicalToken,id,'photo')}));
        }
        if(data.gift.library_music===true)gift.song_url=giftMusicUrl(canonicalToken);
        else if(isLinkMediaId(data.gift.song_id)) gift.song_url=linkMediaUrl(canonicalToken,data.gift.song_id,'song');
      }
      if(data.gift.theme_runtime){
        if(typeof data.gift.theme_runtime.version==='string')gift.themeRuntimeVersion=data.gift.theme_runtime.version;
        const release=data.gift.theme_runtime.release;
        if(approvedThemeRelease(gift.theme_slug,release))gift.themeRuntimeRelease=release;
        gift.themeAssets=runtimeAssetUrls('gift',canonicalToken,data.gift.theme_runtime);
      }
    }
    return {outcome:'ok',gift};
  }
  const request = client.from('gift_links').select(legacyFields).eq('short_id', shortId);
  const { data, error } = await (signal ? request.abortSignal(signal) : request).maybeSingle();
  if (error) throw new Error('GIFT_READ_UNAVAILABLE');
  return data ? { outcome: 'ok', gift: projectGift(data as unknown as Record<string, unknown>) } : { outcome: 'not_found' };
}

export const PUBLIC_CATALOG_FIELDS = {
  themes: 'id,name,slug,status,gender,categories,description,img_url,is_vip,is_trending,extra_price',
  settings: 'id,marquee_text_ar,marquee_text_en',
  platform_settings: 'id,free_links_enabled,disabled_message',
  story_ads: 'id,media_url,type',
  verified_pages: 'id,name,handle,bio,platforms,payment_methods,created_at',
} as const;
export type CatalogKind = keyof typeof PUBLIC_CATALOG_FIELDS;

export async function readRecipientGift(client:SupabaseClient,token:string,secure:boolean,signal:AbortSignal,legacyFields?:string,lifecycle=false){
 for(let attempt=0;;attempt++){
  signal.throwIfAborted();
  try{
   return await readGiftRecord(client,token,secure,AbortSignal.any([signal,AbortSignal.timeout(6000)]),legacyFields,lifecycle);
  }catch(error){
   const status=(error as {status?:number}).status;
   if(attempt||signal.aborted||(status&&status>=400&&status<500&&status!==429)){
    if(!signal.aborted)reportRecipientIssue('read',status?'response':'network',status);
    throw error;
   }
   await new Promise(resolve=>setTimeout(resolve,240));
  }
 }
}
