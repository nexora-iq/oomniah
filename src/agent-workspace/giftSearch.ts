import {isGiftPublicToken} from '../issuance/giftToken';
import {isReservedTheme} from '../routing/paths';
import {publicGiftOrigin,localGiftOrigin} from '../superadmin-v2/giftSearchQuery';

/** Parse locally; never fetch, follow redirects, or change token case. */
export function agentGiftQuery(raw:string,localOrigin?:string):string{
 const value=raw.trim();if(value.length>512)throw Error('أدخل رابط هدية أو كلمات بحث أقصر.');
 if(!/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)){if(value.length>200)throw Error('استخدم كلمات بحث أقصر.');return value;}
 let url:URL;try{url=new URL(value);}catch{throw Error('رابط الهدية غير صالح.');}
 const allowed=url.origin===publicGiftOrigin||(!!localOrigin&&localGiftOrigin(localOrigin)===url.origin);
 if(!allowed||url.username||url.password)throw Error('استخدم رابط هدية من نطاق أمنية المعتمد.');
 const parts=url.pathname.replace(/\/+$/,'').split('/');if(parts.length!==3)throw Error('أدخل رابط الهدية الكامل.');
 let token:string,slug:string;try{token=decodeURIComponent(parts[2]);slug=decodeURIComponent(parts[1]);}catch{throw Error('رمز رابط الهدية غير صالح.');}
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(slug)||isReservedTheme(slug))throw Error('أدخل رابط الهدية الكامل.');
 if(!isGiftPublicToken(token))throw Error('رمز رابط الهدية غير صالح.');
 return token;
}
