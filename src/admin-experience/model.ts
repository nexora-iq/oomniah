import {socialInputHref} from '../website-cms/social';
import {latinDigits,normalizeIraqiPhone} from '../shared/contactValidation';
export const navigation=['overview','operations-center','finance','agents','gifts','customers','themes','catalog','coupons','music','communications','notifications','suggestions','website','appearance','reports','audit','diagnostics','settings'] as const;
export const sectionLabels:Record<string,string>={overview:'الرئيسية',agents:'الوكلاء',audit:'سجل النظام',themes:'إدارة الثيمات',gifts:'الروابط',customers:'الزبائن',music:'مكتبة الموسيقى',coupons:'الكوبونات والخصومات',communications:'الإعلانات',notifications:'الإشعارات',diagnostics:'تشخيص النظام',settings:'الإعدادات',reports:'التقارير',website:'إدارة الموقع',appearance:'مظهر الموقع',suggestions:'الأفكار والاقتراحات',catalog:'الباقات والأسعار',finance:'المالية','operations-center':'المهام اليومية',orders:'طلبات الهدايا'};
export function money(value:unknown){
 if(typeof value==='number'&&Number.isSafeInteger(value)||typeof value==='string'&&/^-?\d+$/.test(value)){
  return BigInt(value).toLocaleString('ar-IQ-u-nu-latn')+' د.ع';
 }
 return 'غير متاح';
}
export const count=(v:unknown)=>typeof v==='number'?v.toLocaleString('ar-IQ-u-nu-latn'):typeof v==='string'&&/^-?\d+$/.test(v)?BigInt(v).toLocaleString('ar-IQ-u-nu-latn'):'—';
export const baghdadTime=(v:string)=>new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad',dateStyle:'medium',timeStyle:'medium'}).format(new Date(v));
export const labels:Record<string,string>={active:'نشط',suspended:'موقوف',blocked:'محظور',pending:'قيد الانتظار',pending_admin_approval:'بانتظار الموافقة',agent_collects:'الوكيل',platform_collects:'أمنية',cash:'نقداً',zaincash:'زين كاش',mastercard:'ماستر كارد',asia_balance:'رصيد آسيا',asia:'آسيا',ather:'أثير',other:'أخرى',instagram:'Instagram',whatsapp:'WhatsApp',facebook:'Facebook',website:'الموقع',direct:'مباشر',confirmed:'مؤكد',rejected:'مرفوض',awaiting_payment:'بانتظار الدفع'};
export function phoneNumber(value?:string){if(!value)return null;const n=latinDigits(value).replace(/[\s()-]/g,'');const iraqi=normalizeIraqiPhone(n);if(iraqi)return '+964'+iraqi.slice(1);if(/^9647\d{9}$/.test(n))return '+'+n;if(/^\+[1-9]\d{7,14}$/.test(n))return n;return null;}
export function contactLinks(person:{phone?:string;email?:string;instagram?:string;tiktok?:string}){const list:{label:string;href:string;copy:string}[]=[];const phone=phoneNumber(person.phone);if(phone)list.push({label:'واتساب',href:'https://wa.me/'+phone.slice(1),copy:phone},{label:'اتصال',href:'tel:'+phone,copy:phone});if(person.email&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(person.email))list.push({label:'البريد',href:'mailto:'+encodeURIComponent(person.email),copy:person.email});for(const k of['instagram','tiktok'] as const){const value=person[k]?.trim();const href=value&&socialInputHref(k,value);if(href)list.push({label:k==='tiktok'?'TikTok':'Instagram',href,copy:value});}return list;}
export function safeResultPath(value:string){return /^\/control\/platform\/(agents|customers|gifts|orders)\?/.test(value)&&!/[\r\n\\]/.test(value);}
