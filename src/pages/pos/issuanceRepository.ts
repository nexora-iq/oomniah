import type{SupabaseClient}from'@supabase/supabase-js';
import{dateRanges,filterRange,PAGE_SIZE,type Context,type DeliveryDetails,type IssuedReceipt,type Filters,type LinkRow}from'./workspaceModel';
import{intentStore}from'../../issuance/intentStore';
import{cloudflareOrigin}from'../../routing/production';
export function createIssuanceRepository(client:SupabaseClient){
 let active:Context|null=null;const contexts=new Map<string,Promise<Context>>();
 const call=async<T,>(name:string,args:Record<string,unknown>,signal?:AbortSignal):Promise<T>=>{const rpc=client.rpc(name,args);const r=await (signal?rpc.abortSignal(signal):rpc);if(r.error||!r.data){const labels:Record<string,string>={GIFT_MAINTENANCE_ACTIVE:'روابط الهدايا تحت الصيانة. لم تُنفذ العملية؛ أعد المحاولة بعد انتهائها.',AGENT_MAINTENANCE_ACTIVE:'مساحة الوكلاء تحت الصيانة مؤقتاً.',PLATFORM_MAINTENANCE_ACTIVE:'مساحة البيع متوقفة مؤقتاً للصيانة.',PLATFORM_MAINTENANCE_BUSY:'يجري تغيير حالة الصيانة. أعد المحاولة نفسها.',AGENT_THEME_BLOCKED:'لا يمكنك إنشاء روابط من هذا الثيم',SALES_USE_FREE_PERMISSION:'الخصم يجعل الطلب مجانياً. لا يمكن إصداره من مسار البيع المدفوع؛ راجع الإدارة.',AUTHORITY_AAL2_REQUIRED:'أكمل التحقق الثنائي لإصدار الهدايا.',AGENT_PENDING_LIMIT:'وصلت إلى الحد الأقصى للطلبات قيد مراجعة الدفع. يرجى انتظار مراجعة الإدارة لأحد طلباتك.',AGENT_MONTHLY_GOAL_HOLD:'إمكانية البيع موقوفة. تواصل مع الإدارة لمراجعة الهدف الشهري.'};throw Object.assign(Error(labels[r.error?.message??'']??'تعذر إكمال الطلب الموثوق. حدّث الصلاحيات وتحقق من الاتصال.'),{code:r.error?.message??'REQUEST_FAILED',definitive:r.error?.message==='SALES_USE_FREE_PERMISSION'||/MAINTENANCE_(ACTIVE|BUSY)$/.test(r.error?.message??'')});}return r.data as T;};
 const args=(c:Context)=>({p_account:c.accountId,p_revision:c.authorityRevision});
 const store=(c:Context)=>intentStore(sessionStorage,'oomniah:issuance:intent:'+c.userId+':'+c.accountId);
 const recoverStatus=async(c:Context):Promise<{outcome:string;result?:IssuedReceipt;barcode:boolean}>=>{
  const pending=store(c).read();if(!pending||pending.delivered)return {outcome:'none' as const,barcode:pending?.barcode??false};
  for(let attempt=0;attempt<3;attempt++){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4000);
   try{const r=await call<{outcome:string;result?:IssuedReceipt}>('oomniah_issuance_status_v1',{...args(c),p_request:pending.id},controller.signal);if(['issued','failed'].includes(r.outcome))return {...r,barcode:pending.barcode};}
   catch{/* Read the original request only. Never issue or charge from recovery. */}finally{clearTimeout(timer);}
   if(attempt<2)await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)));
  }
  return {outcome:'unknown' as const,barcode:pending.barcode};
 };
 const history=async(c:Context,f:Filters,offset:number,stats=false)=>call<{rows:LinkRow[]}>('oomniah_issuance_history_v1',{...args(c),p_from:filterRange(f).start||'-infinity',p_to:filterRange(f).end,p_offset:offset,p_search:f.search.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,128),p_status:f.status,p_theme:f.theme,p_stats:stats});
 return{
  async context(slug:string):Promise<Context>{const {data}=await client.auth.getSession();const user=data.session?.user.id;if(!user)throw Error('سجل الدخول أولاً.');const key=user+':'+slug,old=contexts.get(key);if(old)return old;const pendingContext=(async()=>{const c=await call<Context>('oomniah_issuance_context_v1',{p_slug:slug});if(c.userId!==user||!c.accountId||!c.quoteRevision)throw Error('تغيّر الحساب أو لم يصل سياق إصدار صالح.');const pending=store(c).read();if(pending&&!pending.delivered){
    c.issueRecovery='pending';
    try{
     const r=await recoverStatus(c);
     if(r.outcome==='issued'&&r.result){
      c.recoveredIssue={...r.result,barcode:pending.barcode};
      delete c.issueRecovery;
     }else if(r.outcome==='failed')c.issueRecovery='failed';
    }catch{/* The authorized POS context remains usable. The saved key is still required to retry. */}
   }
   active=c;return c;})().finally(()=>contexts.delete(key));contexts.set(key,pendingContext);return pendingContext;},
  async recover(c:Context){
   return recoverStatus(c);
  },
  hasPending:(c:Context)=>{const pending=store(c).read();return !!pending&&!pending.delivered;},
  markDelivered:(c:Context)=>store(c).markDelivered(),
  async delivery(c:Context,id:string){
   const {data,error}=await client.rpc('oomniah_pos_delivery_v1',{...args(c),p_order:id});
   if(error||!data||data.order_id!==id)throw Error('تعذّر تحميل تفاصيل الطلب. أعد التحقق.');
   return data as DeliveryDetails;
  },
  async beginNew(c:Context){const pending=store(c).read();if(pending){const r=await call<{outcome:string}>('oomniah_issuance_status_v1',{...args(c),p_request:pending.id});if(!['issued','failed'].includes(r.outcome))throw Error('تعذر عرض نتيجة طلبك السابق. يمكنك متابعة الطلب دون إنشائه مرة أخرى.');store(c).clear();}},
  async links(c:Context,f:Filters,page:number){const r=await history(c,f,page*PAGE_SIZE);return{rows:r.rows.slice(0,PAGE_SIZE),hasMore:r.rows.length>PAGE_SIZE,historicalThemes:[]};},
  async stats(c:Context){const range=dateRanges();const start=new Date(Math.min(+range.previousMonth,+range.previousWeek));const r=await call<{rows:LinkRow[]}>('oomniah_issuance_history_v1',{...args(c),p_from:start.toISOString(),p_to:new Date().toISOString(),p_stats:true});return{rows:r.rows,capped:r.rows.length>=501};},
  coupon(code:string,theme:string){if(!active)throw Error('حمّل سياق الحساب أولاً.');return call<any>('oomniah_issuance_discount_v2',{...args(active),p_code:code,p_theme:theme});},
  async upload(file:File,requestId:string){
   if(!active)throw Error('حمّل سياق الحساب أولاً.');
   const {data}=await client.auth.getSession();if(!data.session)throw Error('سجل الدخول أولاً.');
   const response=await fetch((import.meta.env.VITE_ISSUANCE_MEDIA_API||'/functions/v1/gift-order-media')+'/upload',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'audio/mpeg','x-file-name':encodeURIComponent(file.name),'x-pos-slug':active.branchSlug||'','x-request-id':requestId},body:file,cache:'no-store'});
   const r=await response.json();if(!response.ok||!r.url)throw Error('تعذر رفع MP3 بأمان. تحقق من الملف والصلاحية.');return r.url as string;
  },
  async create(c:Context,payload:Record<string,unknown>){const {request_id,...input}=payload;const id=await store(c).save(String(request_id),input);
   try{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);const rpc=cloudflareOrigin(globalThis.location?.origin)?'oomniah_issue_order_cloudflare_v1':'oomniah_issue_order_v1';const r=await call<IssuedReceipt & {outcome:string;error?:string}>(rpc,{p_request:id,...args(c),p_input:input},controller.signal).finally(()=>clearTimeout(timer));if(r.outcome!=='issued'){if(r.error==='ISSUANCE_QUOTE_CHANGED')store(c).clear();throw Object.assign(Error(r.error==='ISSUANCE_QUOTE_CHANGED'?'تغيّرت الأسعار. راجع المبلغ قبل طلب جديد.':'لم يصدر الرابط وتراجعت آثاره المالية. أعد المحاولة بنفس الطلب دون تغيير المدخلات.'),{code:r.error,definitive:true});}return{id:r.id,order_id:r.order_id,short_id:r.short_id,theme_slug:r.theme_slug,price:r.price,duration_type:r.duration_type};}
   catch(e){if((e as{code?:string}).code==='ORDER_SOURCE_AND_HANDLE_REQUIRED'){store(c).clear();throw Object.assign(Error('اختر مصدر الطلب وأدخل يوزر الزبون أو معرّف التواصل.'),{code:'ORDER_SOURCE_AND_HANDLE_REQUIRED'});}if((e as {definitive?:boolean}).definitive){if((e as{code?:string}).code==='SALES_USE_FREE_PERMISSION')store(c).clear();throw e;}const recovered=await recoverStatus(c);if(recovered.outcome==='issued'&&'result' in recovered&&recovered.result)return recovered.result;throw Object.assign(Error('تعذر عرض نتيجة طلبك السابق. يمكنك متابعة الطلب دون إنشائه مرة أخرى.'),{needsFollowup:recovered.outcome!=='failed'});}
  },
  async logout(){const r=await client.auth.signOut();if(r.error)throw Error('تعذر تسجيل الخروج.');active=null;},
 };
}
