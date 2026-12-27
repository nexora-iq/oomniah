import{useCallback,useEffect,useRef,useState}from'react';import{supabase}from'../../supabase';import{useAuthoritySession}from'../../authority/client';import{intentStore}from'../../issuance/intentStore';import type{Input as LegacyInput,Content}from'../../communications/api';
export type Channel='ad'|'notification';export type Choice={id:string;name:string;mode?:string};
export type Input=LegacyInput&{admin_name:string;channel:Channel;audience:{agents:'all'|'A'|'B';themes:string[];categories:string[]};gift_timing:'entry'|'during';gift_delay_seconds:number;gift_cap:number|null;public_content_confirmed?:boolean};
export type Row={id:string;name:string;admin_name:string;channel:Channel;content:Content;version:number;phase:string;state:string;created_at:string;delivery_state?:string;starts_at:string;ends_at:string;priority:number;agent_mode:'off'|'all'|'selected';agent_ids:string[];gift_mode:'off'|'all'|'selected';gift_ids:string[];site_pages:Input['site_pages'];image_id:string|null;audience:Input['audience'];gift_timing:Input['gift_timing'];gift_delay_seconds:number;gift_cap:number|null;counts:{agents:number;gifts:number};coupon?:{code:string;kind:string;value:string;valid:boolean};metrics:{views:number;clicks:number;closes:number;gift_links:number;coupon_copies:number;coupon_total_uses:number|null;coupon_attributed_uses:null;inbox:number;read:number;gift_read:number;push_accepted:number;push_failed:number}};
export type Data={rows:Row[];has_more:boolean;total:number;summary:Record<string,number>;now:string;options:{themes:Choice[];categories:Choice[];coupons:{code:string;kind:string;value:string;valid:boolean}[]};permissions:{manage:boolean;publish:boolean;cancel:boolean;recipients:boolean}};
const errors:Record<string,string>={CAMPAIGN_INVALID:'راجع الحقول والتواريخ؛ يجب أن تبدأ وجهة الزر بـ HTTPS وترافق نص الزر.',CAMPAIGN_TARGET_INVALID:'راجع مكان العرض والجمهور المحدد.',CAMPAIGN_IMAGE_INVALID:'تعذر اعتماد الصورة؛ أعد رفع ملف مسموح.',COMMUNICATION_PUBLIC_CONFIRMATION_REQUIRED:'أكد أن رسالة الهدية عامة ولا تحتوي بيانات خاصة.',COMMUNICATION_INVALID:'راجع المحتوى والتواريخ والوجهات.',COMMUNICATION_TARGET_INVALID:'اختر جمهوراً صحيحاً؛ يجب ألا يكون النطاق المختار فارغاً.',COMMUNICATION_FORBIDDEN:'لا تملك الصلاحية الحالية لهذه العملية.',CAMPAIGN_STALE:'تغيرت البيانات. حدّث القائمة ثم راجع القرار.',COMMUNICATION_CONFLICT:'تختلف المدخلات عن المحاولة المحفوظة. استعد نتيجتها أولاً.',CAMPAIGN_TARGET_CHANGED:'تغيرت أهلية بعض المستلمين. راجع الجمهور قبل النشر.',COMMUNICATION_SENT_IMMUTABLE:'أُرسل هذا الإشعار بالفعل. أنشئ رسالة جديدة بدلاً من تغيير الرسالة السابقة.',COMMUNICATION_RESUME_INVALID:'لا يمكن إعادة التفعيل بهذه الحالة أو بعد انتهاء الموعد.',CAMPAIGN_PUBLISH_INVALID:'راجع المحتوى والجمهور وموعد الانتهاء قبل النشر.',AUDIT_WRITE_FAILED:'تعذر تسجيل العملية؛ لم يعتمد التغيير.'};
export async function call<T>(name:string,args:Record<string,unknown>,signal?:AbortSignal){const r=await(signal?supabase.rpc(name,args).abortSignal(signal):supabase.rpc(name,args));if(r.error)throw Object.assign(Error(errors[r.error.message]||'تعذر إكمال الطلب. تحقق من الاتصال والصلاحيات وأعد المحاولة.'),{code:r.error.message,rollback:/^(P[0-9A-Z]{4}|22[0-9A-Z]{3}|23[0-9A-Z]{3}|42501|40001)$/.test(r.error.code||'')});return r.data as T;}
export function read<T>(revision:string,channel:Channel,section='list',query:Record<string,unknown>={},input?:Input,signal?:AbortSignal){return call<T>('oomniah_admin_communications_read_v1',{p_revision:revision,p_channel:channel,p_section:section,p_query:query,p_input:input??null},signal);}
export function useCommunications(channel:Channel,query:Record<string,unknown>,section='list'){
 const a=useAuthoritySession()!;
 const [version,setVersion]=useState(0),[state,setState]=useState<{key:string;data?:Data;error?:string}>({key:''});
 const cache=useRef(new Map<string,{data:Data;at:number}>());
 const key=JSON.stringify([a.user_id,a.revision,channel,section,query]);
 const refresh=useCallback(()=>{cache.current.clear();setVersion(v=>v+1);},[]);
 useEffect(()=>{
  const saved=cache.current.get(key);
  if(saved&&Date.now()-saved.at<15000){setState({key,data:saved.data});return;}
  const [,revision,ch,part,q]=JSON.parse(key),controller=new AbortController();
  setState(previous=>previous.key===key?{...previous,error:undefined}:{key});
  void read<Data>(revision,ch,part,q,undefined,controller.signal).then(data=>{
   if(controller.signal.aborted)return;
   if(cache.current.size>=8)cache.current.clear();
   cache.current.set(key,{data,at:Date.now()});setState({key,data});
  }).catch(error=>{if(!controller.signal.aborted)setState(previous=>({...previous,key,error:error.message}));});
  return()=>controller.abort();
 },[key,version]);
 useEffect(()=>{
  window.addEventListener('oomniah:communications-changed',refresh);
  return()=>window.removeEventListener('oomniah:communications-changed',refresh);
 },[refresh]);
 return{...(state.key===key?state:{}),refresh};
}
export async function command(actor:string,revision:string,action:string,row:Row|null,input?:Input){const store=intentStore(sessionStorage,'oomniah:admin06:'+actor+':'+(row?.id??'new')+':'+action),args={p_action:action,p_id:row?.id??null,p_version:row?.version??null,p_input:input??null};const id=await store.save(crypto.randomUUID(),args);try{const r=await call<{id:string;version:number;state:string}>('oomniah_admin_communication_command_v1',{p_revision:revision,p_request:id,...args});store.clear();window.dispatchEvent(new Event('oomniah:communications-changed'));return r;}catch(e){if((e as{rollback?:boolean}).rollback)store.clear();throw e;}}
export const stateNames:Record<string,string>={draft:'مسودة',scheduled:'مجدول',active:'فعّال',stopped:'متوقف',ended:'منتهٍ',archived:'مؤرشف'};
