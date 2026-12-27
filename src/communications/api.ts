import {supabase} from '../supabase';

export const communicationsEnabled=import.meta.env.VITE_COMMUNICATIONS_V1==='true';
export const campaignPermissions=['communications.view','communications.manage','communications.publish'] as const;
export const notificationPermissions=['notifications.view','notifications.manage','notifications.send','notifications.cancel','notifications.recipients.read'] as const;
export const kinds={notice:'إشعار إداري',message:'رسالة من إدارة أمنية',ad:'إعلان',important:'تنويه مهم'};
export const states={draft:'مسودة',scheduled:'مجدولة',active:'فعالة',ended:'منتهية',stopped:'موقوفة',archived:'مؤرشفة'};
export const pages={'*':'جميع صفحات الموقع',home:'الرئيسية',privacy:'الخصوصية',terms:'الشروط',message:'إنشاء رسالة'};
export type State=keyof typeof states;
export type SitePage=Exclude<keyof typeof pages,'*'>;
export type Surface='agent'|'agent_archive'|'gift'|'site'|'admin';
export type Mode='off'|'all'|'selected';
export type Content={coupon_code?:string;banner_id?:string;title:string;body:string;kind:keyof typeof kinds;alt:string;button:string;url:string;
 placement:'modal'|'inline';frequency:'once'|'repeat'|'visit';delay_hours:number;prominent:boolean};
export type Input=Content&{starts_at:string;ends_at:string;priority:number;agent_mode:Mode;gift_mode:Mode;
 agent_ids:string[];gift_ids:string[];site_pages:(keyof typeof pages)[];image_id:string|null};
export type Campaign=Omit<Input,keyof Content>&{id:string;content:Content;version:number;phase:string;published_counts:Counts|null};
export type Card=Content&{id:string;priority:number;image_id:string|null;published_at:string;valid_until:string;read_at?:string|null;hidden_at?:string|null};
export type Counts={agents:number;gifts:number;site_pages:(keyof typeof pages)[]};
export type ListRow={id:string;title:string;kind:keyof typeof kinds;state:State;phase:string;version:number;starts_at:string;ends_at:string;counts:Counts|null};
export type Target={id:string;label:string;branch?:string;date?:string;type?:string;pending_open?:boolean};
export type Action='create'|'edit'|'publish'|'stop'|'archive';
export type History={id:string;actor:string;actor_label?:string;at:string;action:Action;version:number;
 changes:{before:Campaign|null;after:Campaign;target_changed:boolean}};
export type Scope={surface:Surface;key?:string;revision?:string};
export type Feed={rows:Card[];now:string;has_more?:boolean;unread?:number;prominent?:Card|null};
export type Detail={campaign:Campaign;state:State;counts:Counts;now:string};
export type Page<T>={rows:T[];has_more:boolean;now:string};
const errors:Record<string,string>={
 CAMPAIGN_INVALID:'راجع الحقول والتواريخ. رابط الزر يجب أن يبدأ بـ HTTPS.',
 CAMPAIGN_TARGET_INVALID:'راجع اختيارات الجهات والصفحات المستهدفة.',
 CAMPAIGN_TARGET_CHANGED:'تغيّرت أهلية بعض المستهدفين. حدّث الاختيار وأعد المعاينة.',
 CAMPAIGN_STALE:'تغيّرت الحملة في جلسة أخرى. افتح أحدث نسخة.',
 CAMPAIGN_FORBIDDEN:'هذه العملية تحتاج صلاحية الحملات وتحققاً ثنائياً.',
 OPERATIONS_FORBIDDEN:'تعذّر التحقق من صلاحية الجلسة.',
 AUTHORITY_STALE_REVISION:'تغيّرت صلاحيات الجلسة. حدّث الصفحة.',
 CAMPAIGN_PUBLISH_INVALID:'تأكد من المحتوى والوجهات وأن موعد الانتهاء لم يمر.',
 CAMPAIGN_DRAFT_REQUIRED:'التعديل متاح للمسودة.',
 CAMPAIGN_IMAGE_DENIED:'الصورة غير متاحة أو لم يكتمل رفعها.',
 CAMPAIGN_IMAGE_INVALID:'تعذّر قبول الصورة. جرّب صورة JPEG أو PNG ثابتة وصغيرة.',
 CAMPAIGN_IMAGE_LIMIT:'بلغت حد رفع الصور اليومي.',
 AUDIT_WRITE_FAILED:'تعذّر حفظ التدقيق وتراجعت العملية.',
};
export const safeUrl=(text:string)=>{
 try{const url=new URL(text);
  return url.protocol==='https:'&&!url.username&&!url.password&&!text.includes('\\')&&(!url.port||url.port==='443')?url.href:null;
 }catch{return null;}
};
function fail(message?:string,fallback='تعذّرت العملية. حاول مجدداً.'):never{throw Error(errors[message??'']??fallback);}
export async function adminRead<T>(revision:string,kind:string,opts:{id?:string;input?:Input;query?:string;offset?:number;filter?:string}={},signal?:AbortSignal){
 const query=supabase.rpc('oomniah_campaign_admin_v1',{p_revision:revision,p_kind:kind,p_id:opts.id??null,
  p_input:opts.input??null,p_query:opts.query??'',p_offset:opts.offset??0,p_filter:opts.filter??''});
 const result=await (signal?query.abortSignal(signal):query);
 if(result.error||!result.data)fail(result.error?.message);
 return result.data as T;
}
export async function campaignCommand(revision:string,request:string,action:Action,id:string|null,version:number|null,input:Input|null){
 const result=await supabase.rpc('oomniah_campaign_command_v1',{p_revision:revision,p_request:request,p_action:action,
  p_id:id,p_version:version,p_input:input});
 if(result.error||!result.data)fail(result.error?.message,'تعذّر تأكيد الحفظ. أعد المحاولة بالمدخلات نفسها.');
 return result.data as {id:string;version:number;state:State};
}
export async function readFeed(surface:'site'|'gift'|'agent',key:string,signal:AbortSignal,offset=0,archive=false){
 const result=await supabase.rpc('oomniah_campaign_feed_v1',{p_surface:surface,p_key:key,p_offset:offset,p_archive:archive}).abortSignal(signal);
 if(result.error||!result.data)fail(result.error?.message);
 return result.data as Feed;
}
export async function setAgentState(id:string,action:'read'|'hide'){
 const result=await supabase.rpc('oomniah_campaign_agent_state_v1',{p_id:id,p_action:action});
 if(result.error)fail(result.error.message);
}
function mediaEndpoint(){
 const url=new URL(import.meta.env.VITE_CAMPAIGN_MEDIA_API||'/functions/v1/campaign-media',location.origin);
 const supabaseUrl=import.meta.env.VITE_SUPABASE_URL;
 if(url.username||url.password||url.search||url.hash||
  (url.origin!==location.origin&&(!supabaseUrl||url.protocol!=='https:'||url.origin!==new URL(supabaseUrl).origin)))
  fail('CAMPAIGN_MEDIA_DISABLED');
 return url.href.replace(/\/$/,'');
}
async function media(path:string,body:BodyInit,contentType:string,privateView:boolean,revision?:string,extra?:Record<string,string>,signal?:AbortSignal){
 const headers:Record<string,string>={'content-type':contentType,...extra};
 if(privateView){
  const {data}=await supabase.auth.getSession();
  if(!data.session)fail('CAMPAIGN_FORBIDDEN');headers.authorization='Bearer '+data.session.access_token;
 }
 if(revision)headers['x-authority-revision']=revision;
 const response=await fetch(mediaEndpoint()+path,{method:'POST',body,headers,cache:'no-store',referrerPolicy:'no-referrer',signal,credentials:'omit'});
 if(!response.ok){
  const error=await response.json().catch(()=>null);
  fail(error?.error,'تعذّر تحميل الصورة.');
 }
 return response;
}
export async function campaignImage(id:string,scope:Scope,signal:AbortSignal){
 const result=await media('/image',JSON.stringify({id,surface:scope.surface,key:scope.key??''}),'application/json',
  !['site','gift'].includes(scope.surface),scope.revision,undefined,signal);
 if(!['image/png','video/mp4'].includes(result.headers.get('content-type')??''))fail('CAMPAIGN_IMAGE_INVALID');
 return result.blob();
}
export async function uploadImage(file:File,revision:string,channel:'ad'|'notification'='ad'){
 if(file.type==='video/mp4'){if(channel!=='ad'||!file.size||file.size>5*1024*1024)fail('CAMPAIGN_IMAGE_INVALID');const response=await media('/upload',file,'video/mp4',true,revision,{'x-campaign-id':crypto.randomUUID(),'x-communication-channel':channel});return(await response.json()).id as string;}
 if(!['image/png','image/jpeg'].includes(file.type)||file.size===0||file.size>6*1024*1024)
  fail('CAMPAIGN_IMAGE_INVALID');
 const bitmap=await createImageBitmap(file);
 try{
  if(bitmap.width*bitmap.height>24000000)fail('CAMPAIGN_IMAGE_INVALID');
  const ratio=Math.min(1,1200/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  const ctx=canvas.getContext('2d');if(!ctx)fail('CAMPAIGN_IMAGE_INVALID');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const image=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('تعذّر تجهيز الصورة.')),'image/png'));
  if(image.size>2*1024*1024)fail('CAMPAIGN_IMAGE_INVALID');
  const id=crypto.randomUUID();
  const response=await media('/upload',image,'image/png',true,revision,{'x-campaign-id':id,'x-communication-channel':channel});
  return (await response.json()).id as string;
 }finally{bitmap.close();}
}
export async function cleanupImages(revision:string,id?:string){
 const response=await media('/cleanup',JSON.stringify({id}),'application/json',true,revision);
 return response.json() as Promise<{removed:number;pending:number}>;
}
