import {supabase} from '../supabase';
import {isOwnerReviewSupabaseOrigin} from '../development/local-supabase.ts';

export {weddingName,weddingAssets,weddingReview} from './release';
export const weddingThemeId='OI-001';
export const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const controlKey=/^[A-Za-z0-9_-]{43}$/;
export function newControlKey(){
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}

export type Details={
  groom:string; bride:string; groom_family:string; bride_family:string;
  invitation:string; welcome:string; venue:string; address:string; map_url:string;
  event_at:string; song_url:string; song_start:number; countdown:boolean;
};
export const initialDetails:Details={
  groom:'',bride:'',groom_family:'',bride_family:'',invitation:'يسرّنا أن تشاركونا فرحة زفافنا',
  welcome:'بحضوركم تكتمل فرحتنا',venue:'',address:'',map_url:'',event_at:'',
  song_url:'',song_start:0,countdown:true,
};
export const sampleDetails:Details={
  ...initialDetails,groom:'يوسف',bride:'نور',venue:'قاعة الورد · مثال للمعاينة',
  address:'بغداد',map_url:'https://www.google.com/maps/search/?api=1&query=Baghdad',
  event_at:new Date(Date.now()+30*86400000).toISOString(),
};

// The existing player accepts same-origin HTTP and HTTPS audio. Local Supabase
// runs on a separate port, so bridge only its approved public song path.
export async function weddingSongSource(raw:string,signal:AbortSignal){
  const url=new URL(raw);
  if(!import.meta.env.DEV||!isOwnerReviewSupabaseOrigin(url.origin)||!url.pathname.startsWith('/storage/v1/object/public/songs/'))return {url:raw,dispose:()=>{}};
  const mediaUrl=import.meta.env.VITE_SUPABASE_URL;
  const source=isOwnerReviewSupabaseOrigin(mediaUrl)?new URL(url.pathname+url.search,mediaUrl):url;
  const response=await fetch(source,{signal:AbortSignal.any([signal,AbortSignal.timeout(8000)]),redirect:'error',referrerPolicy:'no-referrer',credentials:'omit'});
  const length=Number(response.headers.get('Content-Length'));
  if(!response.ok||length<1||length>3*1024*1024)throw Error('Local song unavailable');
  const bytes=await response.blob();
  if(bytes.size>3*1024*1024)throw Error('Local song too large');
  const objectUrl=URL.createObjectURL(bytes);
  if(signal.aborted){URL.revokeObjectURL(objectUrl);throw Error('Local song cancelled');}
  return {url:objectUrl+'#preview.mp3',dispose:()=>URL.revokeObjectURL(objectUrl)};
}

export const dateFormatter=new Intl.DateTimeFormat('ar-IQ',{timeZone:'Asia/Baghdad',dateStyle:'full',timeStyle:'short'});
const inputFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Baghdad',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
export function baghdadInput(value:string){
  if(!Number.isFinite(Date.parse(value)))return '';
  const p=Object.fromEntries(inputFormatter.formatToParts(new Date(value)).map(x=>[x.type,x.value]));
  return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute;
}
export function eventTimestamp(value:string){
  return value?value+':00+03:00':'';
}

export type GuestReply={name:string;attending:boolean;companions:number;greeting:string};
export type GuestInvitation={details:Details;accepting:boolean};
export type Dashboard=GuestInvitation&{
  public_id:string;published:boolean;revision:number;
  totals:{views:number;yes:number;no:number;expected:number;greetings:number};
  responses:Array<GuestReply&{attempt:string;received_at:string}>;
};
export type WeddingRow={id:string;public_id:string;groom:string;bride:string;published:boolean;created_at:string;linked_order_id:string|null};
export type Delivery={id:string;public_id:string;revision:number};

const labels:Record<string,string>={
  WEDDING_INVALID_DETAILS:'تحقّق من حقول الدعوة والأسماء والوقت.',
  WEDDING_INVALID_TIME:'اختر تاريخاً ووقتاً صالحين بتوقيت بغداد.',
  WEDDING_INVALID_MAP:'استخدم رابط خرائط Google أو Apple أو OpenStreetMap.',
  WEDDING_INVALID_SONG:'اختر رابط YouTube صالحاً أو رابط MP3 من التخزين المعتمد.',
  WEDDING_NOT_FOUND:'هذا الرابط غير متاح حالياً.',
  WEDDING_ACCESS_DENIED:'إنشاء طلب العرس غير متاح لصلاحية هذا الحساب.',
  WEDDING_ORDER_NOT_FOUND:'الطلب المرجعي غير متاح ضمن نطاق حسابك.',
  WEDDING_REQUEST_CONFLICT:'سبق استخدام هذه المحاولة لطلب آخر.',
  WEDDING_REVISION:'تغيّرت الدعوة في نافذة أخرى. حدّث الصفحة ثم أعد المحاولة.',
  WEDDING_RESPONSES_CLOSED:'توقف استقبال الردود على هذه الدعوة.',
  WEDDING_INVALID_RESPONSE:'تحقّق من الاسم وعدد المرافقين والتهنئة.',
  PLATFORM_MAINTENANCE_ACTIVE:'عمليات الطلبات متوقفة مؤقتاً للصيانة.',
  '23505':'هذا الطلب مرتبط بدعوة أخرى.',
};
function failure(message?:string,code?:string){return Error(labels[message??'']??labels[code??'']??'تعذّر إكمال العملية. تحقّق من الاتصال أو الصلاحية وأعد المحاولة.');}

// Dedicated unauthenticated transport. The fragment never enters a URL sent to the server.
async function anonymous<T>(name:string,body:object):Promise<T>{
  const base=import.meta.env.VITE_SUPABASE_URL;
  const response=await fetch(new URL('/rest/v1/rpc/'+name,base),{
    method:'POST',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000),
    headers:{apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),
  }).catch(()=>{throw failure();});
  const payload=await response.json().catch(()=>null);
  if(!response.ok||!payload)throw failure(payload?.message,payload?.code);
  return payload as T;
}

export const publicLink=(id:string)=>new URL('/wedding/'+id,location.origin).href;
export const dashboardLink=(key:string)=>new URL('/wedding/manage#'+key,location.origin).href;
export const loadInvitation=(id:string)=>anonymous<GuestInvitation>('oomniah_wedding_guest_v1',{p_id:id,p_action:'read'});
export const viewInvitation=(id:string,visit:string)=>anonymous('oomniah_wedding_guest_v1',{p_id:id,p_action:'view',p_attempt:visit});
export const sendRsvp=(id:string,attempt:string,response:GuestReply)=>anonymous<{accepted:boolean;attending:boolean}>('oomniah_wedding_guest_v1',{p_id:id,p_action:'respond',p_attempt:attempt,p_response:response});
export const customer=(key:string,action:'read'|'save'|'publish'|'accept',args:object={})=>anonymous<Dashboard>('oomniah_wedding_control_v1',{p_key:key,p_action:action,...args});
export async function operator<T>(revision:string,action:string,args:object={}):Promise<T>{
  const {data,error}=await supabase.rpc('oomniah_wedding_operator_v1',{p_revision:revision,p_action:action,...args}).abortSignal(AbortSignal.timeout(10000));
  if(error||!data)throw failure(error?.message,error?.code);
  return data as T;
}

export async function copyLink(link:string){
  try{await navigator.clipboard.writeText(link);return 'تم نسخ الرابط.';}
  catch{return 'لم يتوفر النسخ التلقائي. يمكنك تحديد الرابط ونسخه.';}
}
export async function shareLink(link:string){
  if(navigator.share)try{await navigator.share({title:'دعوة زفاف · أمنية',url:link});return '';}
  catch(error){if((error as Error).name==='AbortError')return '';}
  return copyLink(link);
}

