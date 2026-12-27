import {isGiftPublicToken} from '../issuance/giftToken.ts';
import {isReservedTheme} from '../routing/paths.ts';

export const publicGiftOrigin='https://oomniah.netlify.app';
const internal=/^OM(-[0-9A-HJKMNP-TV-Z]{4}){5}$/i;
const uuid=/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fullLink=/^(https?:\/\/[A-Za-z0-9.:-]+)\/([A-Za-z0-9_-]{1,128})\/([A-Za-z0-9_-]{1,128})$/i;

export type GiftSearchQuery={kind:'url'|'public'|'internal'|'order';value:string;slug?:string};
type Parsed={query:GiftSearchQuery}|{error:'invalid'|'origin'};

export function parseGiftSearch(raw:string,localOrigin?:string):Parsed{
 const value=raw.trim();
 if(!value||value.length>512)return {error:'invalid'};
 if(value.includes('/')||value.includes(':')){
  const match=fullLink.exec(value);
  if(!match)return {error:'invalid'};
  const [,origin,slug,token]=match;
  if(origin.toLowerCase()!==publicGiftOrigin&&origin!==localOrigin)return {error:'origin'};
  if(isReservedTheme(slug))return {error:'invalid'};
  return {query:{kind:'url',value:token,slug}};
 }
 if(internal.test(value))return {query:{kind:'internal',value:value.toUpperCase()}};
 if(/^OM(-[A-Z0-9]{4}){5}$/i.test(value))return {error:'invalid'};
 if(uuid.test(value))return {query:{kind:'order',value:value.toLowerCase()}};
 return isGiftPublicToken(value)?{query:{kind:'public',value}}:{error:'invalid'};
}

export function localGiftOrigin(origin:string){
 return /^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):[0-9]{1,5}$/.test(origin)?origin:undefined;
}
