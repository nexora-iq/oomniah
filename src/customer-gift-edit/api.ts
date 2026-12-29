import {boundedRequest, retryRead} from '../shared/requestReliability';
import {cloudflareOrigin,cloudflareSiteOrigin} from '../routing/production';

export type EditBalance={used:number;remaining:number;paid_used:number;paid_ready:boolean};
export type EditAdminState=EditBalance&{state:string;needs_review?:boolean;issued?:boolean};
export type GiftEditContent={
 sender_name:string;recipient_name:string;recipient_gender:string;message:string;
 song_url:string;song_start_seconds:number;song_id:string|null;photo_ids:string[];
};
export type CustomerEditState=EditBalance&{
 state:string;version:number;slug:string;delivery_slug:string;short_id:string;
 content:GiftEditContent;photo_limit:number;library_song:string|null;
};
export const editMessages:Record<string,string>={
 missing:'رابط التعديل غير صالح أو استبدلته إدارة أمنية.',
 closed:'التعديل غير متاح لحالة الهدية الحالية.',
 ineligible:'تعديل الزبون متاح للهدايا الدائمية المدعومة.',
 review:'ثبّت عدد التعديلات المجانية المستخدمة أولاً.',
 not_payable:'التفعيل المدفوع متاح بعد انتهاء المجاني، وبحد تعديل مدفوع واحد في كل مرة.',
 payment_required:'استُخدمت التعديلات المجانية. تواصل مع أمنية لتأكيد استلام ٥٬٠٠٠ دينار وتفعيل تعديل واحد.',
 no_change:'ماكو تغييرات جديدة للحفظ.',
 stale:'تغيّرت الهدية من تبويب آخر. يمكنك الإبقاء على مدخلاتك أو إعادة فتح أحدث نسخة.',
 conflict:'هذه المحاولة مرتبطة ببيانات مختلفة. أعد فتح صفحة التعديل للتحقق.',
 invalid:'راجع الأسماء والرسالة وثانية بدء الأغنية.',
 invalid_song:'اختر ملف MP3 صالحاً أو رابط YouTube مدعوماً.',
 invalid_photo:'راجع الصور والعدد المسموح للهدية.',
 upload_invalid:'تعذّر تجهيز الملف. اختر صورة PNG أو JPEG، أو ملف MP3 حتى ٣ ميغابايت.',
 media_missing:'لم تعد إحدى الوسائط جاهزة. أعد اختيار الملف الذي تعذّر رفعه.',
 upload_limit:'وصلت إلى حد الرفع المؤقت. تواصل مع أمنية إذا استمر الخطأ.',
 maintenance:'تعديل الهدايا متوقف مؤقتاً للصيانة. جرّب بعد قليل.',
 busy:'التعديل قيد التنفيذ في تبويب آخر. أعد المحاولة بعد قليل.',
 unavailable:'تعذّر الاتصال. بقيت مدخلاتك في الصفحة.',
};
const tokenPattern=/^[a-f0-9]{64}$/;
const sessionKey='oomniah:customer-edit';
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export const generateEditToken=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
export async function hashEditToken(token:string){
 return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
}
export function editLink(token:string){
 return (cloudflareOrigin(location.origin)?cloudflareSiteOrigin:location.origin)+'/gift-edit#'+token;
}
export function captureEditToken(){
 const fragment=location.hash.slice(1);
 if(fragment){
  if(tokenPattern.test(fragment)){
   try{sessionStorage.setItem(sessionKey,fragment);history.replaceState(history.state,'',location.pathname);}catch{/* The fragment remains usable without client storage. */}
   return fragment;
  }
  try{sessionStorage.removeItem(sessionKey);}catch{/* The invalid fragment still takes precedence. */}
  return '';
 }
 try{const saved=sessionStorage.getItem(sessionKey)??'';return tokenPattern.test(saved)?saved:'';}catch{return '';}
}
const endpoint='/functions/v1/customer-gift-edit/';
function send(token:string,operation:string,input:Record<string,unknown>,signal:AbortSignal,file?:{id:string;kind:'photo'|'song';body:Blob}){
 const headers:Record<string,string>={Authorization:'Edit '+token,'Content-Type':file?.body.type??'application/json'};
 if(file){headers['x-media-id']=file.id;headers['x-media-kind']=file.kind;}
 return fetch(endpoint+operation,{method:'POST',headers,body:file?.body??JSON.stringify(input),
  cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal});
}
export function editRequest(token:string,operation:'open'|'save'|'upload',input:Record<string,unknown>={},file?:{id:string;kind:'photo'|'song';body:Blob}){
 const request=()=>boundedRequest(async signal=>{
  const response=await send(token,operation,input,signal,file);
  const reply=await response.json().catch(()=>null);
  if(!reply?.state||response.status>=500||response.status===429)throw Object.assign(Error(editMessages.unavailable),{status:response.status});
  return reply as CustomerEditState;
 },operation==='open'?13000:68000);
 return operation==='open'?retryRead(request,{delays:[450]}):request();
}
export function editMedia(token:string,id:string,signal:AbortSignal){
 return boundedRequest(async child=>{
  const response=await send(token,'media',{id},child);
  if(!response.ok||!/^(?:audio\/mpeg|image\/png)\b/.test(response.headers.get('Content-Type')??''))throw Error(editMessages.media_missing);
  return await response.blob();
 },15000,signal);
}
