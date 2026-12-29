import {musicEndpoint} from '../music/api';
import {MAX_MP3_BYTES} from '../theme-runtime/media/validateMp3';
import {cloudflareOrigin,recipientSiteOrigin} from '../routing/production';
import {giftPath,isIssuedGiftToken} from '../issuance/giftToken.ts';
import {boundedRequest,requestFailure,retryAfterSeconds,retryRead} from '../shared/requestReliability';
export const fillEnabled=import.meta.env?.VITE_CUSTOMER_FILL_V1==='true';
export const fillFinanceEnabled=fillEnabled&&import.meta.env?.VITE_CUSTOMER_FILL_FINANCE_V1==='true';
export const fillPath='/gift-fill';
export const fillReviewEnabled=()=>cloudflareOrigin(location.origin)||import.meta.env?.DEV===true;
export const durationNames:Record<string,string>={daily:'يوم',weekly:'أسبوع',monthly:'شهر',two_months:'شهران',three_months:'ثلاثة أشهر',permanent:'دائم'};
export type Quote={theme_id:string;theme_slug:string;theme_name:string;runtime_version?:string|null;runtime_release?:string|null;duration_type:string;photo_limit:number;with_barcode:boolean;total_iqd:string;gross_iqd?:string;discount_iqd?:string;discount?:{code?:string;discount_iqd:string};pricing_revision?:string;plan_label?:string;breakdown?:Partial<Record<'package'|'theme'|'photos'|'qr',number>>;collection_mode?:string};
export type Draft={id:string;kind:'photo'|'song'};
export type Receipt={state:'issued';short_id:string;theme_slug:string;delivery?:boolean;gift_state?:string;plan_label?:string;duration_type?:string;expires_at?:string|null;unlimited?:boolean;qr_design?:import('../qr/design').QrDesign|null};
export type FillReply=Receipt|{state:string;submitted?:boolean;auto_delivery?:boolean;saved_complete?:boolean;music_saved?:boolean;quote?:Quote;drafts?:Draft[];fields?:{sender_name?:string;recipient_name?:string;recipient_gender?:string;message?:string;song_url?:string;song_start_seconds?:number;music_track_id?:string|null;photo_ids?:string[]};version?:number;id?:string;base64?:string};
const tokenPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.[a-f0-9]{64}$/;
const safeReads=new Set(['status','delivery','preview-media']);
const sessionKey='oomniah:fill-capability',deliveryKey='oomniah:fill-delivery';
let inMemoryCapability='';
const recoveryMemory=new Map<string,string>();
const recoveryKey=(token:string)=>'oomniah:fill-result:'+token.split('.')[0];
function recoverySecret(token:string,create=false){const key=recoveryKey(token);let value='';try{value=sessionStorage.getItem(key)||'';}catch{/* session memory fallback */}value=value||recoveryMemory.get(key)||'';if(!/^[a-f0-9]{64}$/.test(value)&&create){value=hex(crypto.getRandomValues(new Uint8Array(32)));try{sessionStorage.setItem(key,value);}catch{/* session memory fallback */}recoveryMemory.set(key,value);}return /^[a-f0-9]{64}$/.test(value)?value:'';}
export const hasFillRecovery=(token:string)=>!!recoverySecret(token);
export function retireFillCapability(token:string){try{sessionStorage.setItem(deliveryKey,token);}catch{/* server still protects the original link */}inMemoryCapability=token;recoveryMemory.delete(recoveryKey(token));try{if(sessionStorage.getItem(sessionKey)===token)sessionStorage.removeItem(sessionKey);sessionStorage.removeItem(recoveryKey(token));}catch{/* memory cleared */}}

export function captureFillCapability(){
 const hash=location.hash.slice(1);
 if(hash||location.search)history.replaceState(history.state,'',location.pathname);
 if(hash){
  const token=tokenPattern.test(hash)?hash:'';
  inMemoryCapability=token;
  try{if(token)sessionStorage.setItem(sessionKey,token);else sessionStorage.removeItem(sessionKey);}catch{/* The current tab can still use the in-memory token. */}
  return token;
 }
 try{const token=sessionStorage.getItem(sessionKey)||sessionStorage.getItem(deliveryKey)||inMemoryCapability;return tokenPattern.test(token)?token:'';}catch{return inMemoryCapability;}
}

export async function fillRequest(token:string,operation:string,input?:Record<string,unknown>,media?:{draft:Draft;body?:Blob}):Promise<FillReply>{
 const endpoint=new URL(import.meta.env?.VITE_CUSTOMER_FILL_API||'/functions/v1/customer-gift-fill',location.origin);
 if(endpoint.username||endpoint.password||endpoint.search||endpoint.hash||
 (endpoint.origin!==location.origin&&(endpoint.protocol!=='https:'||!/^[a-z]{20}\.supabase\.co$/.test(endpoint.hostname)||endpoint.hostname==='oqrjziudqmjkvgxydwwc.supabase.co')))throw Error('FILL_ENDPOINT_INVALID');
 const receipt=operation==='recover'?recoverySecret(token):'';
 if(operation==='recover'&&!receipt)return{state:'expired'};
 const headers:Record<string,string>={Authorization:operation==='delivery'?'Delivery '+token:operation==='recover'?'Receipt '+token.split('.')[0]+'.'+receipt:'Fill '+token};
 if(operation==='publish'&&!input?._submit_for_review)input={...input,_delivery_receipt:recoverySecret(token,true)};
 let body:BodyInit|undefined;
 if(media){
  headers['Content-Type']=media.draft.kind==='photo'?'image/png':'audio/mpeg';
  headers['x-fill-asset']=media.draft.id;headers['x-fill-kind']=media.draft.kind;body=media.body;
 }else if(input){headers['Content-Type']='application/json';body=JSON.stringify(input);}
 const send=()=>boundedRequest(async signal=>{
  const response=await fetch(endpoint.href.replace(/\/$/,'')+'/'+operation,{
   method:'POST',headers,body,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal,
  });
  const reply=await response.json().catch(()=>null);
  if([401,403,408,429].includes(response.status)||response.status>=500||!reply||typeof reply.state!=='string'){
   throw Object.assign(Error('Fill request unavailable'),{
    status:response.ok?502:response.status,retryAfter:retryAfterSeconds(response.headers.get('Retry-After')),
   });
  }
  return reply as FillReply;
 },operation==='publish'&&input?._auto_delivery===true?70000:
   operation==='preview-media'?12000:safeReads.has(operation)?10500:media?45000:25000);
 return safeReads.has(operation)?retryRead(send,{delays:[550]}):send();
}
export async function fillState(token:string){const r=await fillRequest(token,'delivery');return r.state==='missing'?fillRequest(token,'status'):r;}
export function giftHref(value:FillReply){
 const receipt=value as Receipt;
 if(value.state!=='issued'||!isIssuedGiftToken(receipt.short_id))return '';
 const path=giftPath(receipt.theme_slug,receipt.short_id);
 return path?recipientSiteOrigin(location.origin)+path:'';
}
export function fillFailureState(error:unknown):'limited'|'access'|'retry'{
 const {kind}=requestFailure(error);
 return kind==='limited'?'limited':kind==='session'||kind==='forbidden'?'access':'retry';
}
export const hex=(bytes:Uint8Array)=>Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');

export async function fillMusicRequest(path:string,token:string,signal:AbortSignal){
 return fetch(musicEndpoint()+'/'+path,{
  headers:{Authorization:'Fill '+token},cache:'no-store',credentials:'omit',redirect:'error',
  signal:typeof AbortSignal.any==='function'?AbortSignal.any([signal,AbortSignal.timeout(30000)]):signal,
  referrerPolicy:'no-referrer',
 });
}

export async function loadFillTrack(token:string,id:string,signal:AbortSignal){
 const response=await fillMusicRequest('fill-track.mp3?'+new URLSearchParams({id}),token,signal);
 if(!response.ok||response.headers.get('Content-Type')?.split(';')[0]!=='audio/mpeg')
  throw Error('تعذّر تحميل الأغنية. أعد المحاولة.');
 const blob=await response.blob();
 if(!blob.size||blob.size>MAX_MP3_BYTES)throw Error('ملف الأغنية غير متاح للمعاينة.');
 return blob;
}

export type AutoApproval={confirmed:true;treasury_box_id?:string;reference?:string};

export function automaticPaymentSupported(mode:string|undefined,method:string|undefined){
 return mode==='agent_collects'||(mode==='platform_collects'&&['cash','mastercard','zaincash','asia_balance','other'].includes(method??''));
}

export function automaticApproval(form:HTMLFormElement):AutoApproval{
 const data=new FormData(form);
 const wallet=data.get('treasury_box_id');
 const reference=data.get('reference');
 return {confirmed:true,...(typeof wallet==='string'&&wallet?{treasury_box_id:wallet}:{}),
  ...(typeof reference==='string'&&reference?{reference:reference.trim()}:{})};
}
