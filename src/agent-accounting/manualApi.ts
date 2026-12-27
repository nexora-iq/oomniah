import type {AttemptAction,AttemptState} from './financialAttempt';
import type{AccountingApi,Snapshot,RpcTransport,Filters}from './api';
export type FinanceRecordLink={kind:'order'|'settlement'|'withdrawal';id:string};
export type FinanceRecordTarget=FinanceRecordLink&{account_id:string;status:string;amount_iqd:string};
export type FinanceOrderTarget={order_id:string;account_id:string;branch_id:string;mode:string;status:string;total_iqd:string;remaining_iqd:string};
export type RefundAction='request'|'approve'|'reject'|'pay';
export type RefundRecord={id:string;order_id:string;state:'requested'|'approved'|'rejected'|'paid';amount_iqd:string;stop_link:boolean;reason?:string;requested_at?:string};
export interface ManualSnapshot extends Snapshot{
 actor_id?:string;actor_revision:string;agent_revision:string;financial_ready:boolean;actions:Record<string,boolean>;link_maintenance_owner?:boolean;
 issuance_intents:{order_id:string;gift_reference:string;link_issued:boolean}[];
 issued_gifts?:{order_id:string;short_id:string;theme_slug:string;status:string}[];
 issued_review_actions?:{cancel:boolean;refund_request:boolean};
 refund_actions?:{request:boolean;approve:boolean;pay:boolean;stop:boolean};
 refund_orders?:{order_id:string;kind:'issue'|'edit'|'renew';gift_id:string;cap_iqd:string}[];
 refunds?:RefundRecord[];
}
export interface ManualApi extends AccountingApi{
 read(account:string,filters?:Filters):Promise<ManualSnapshot>;
 recordTarget?:(target:FinanceRecordLink)=>Promise<FinanceRecordTarget|null>;
 attempt?:(account:string,operation:string,request:string,action:AttemptAction)=>Promise<{state:AttemptState}>;
 orderTarget?:(id:string)=>Promise<FinanceOrderTarget|null>;
 reviewIssuedOrder?:(account:string,order:string,action:'cancel'|'refund_request',amount:string|null,reason:string,request:string)=>Promise<unknown>;
 refund?:(account:string,action:RefundAction,input:Record<string,unknown>,request:string)=>Promise<RefundRecord>;
 refundStatus?:(account:string,request:string)=>Promise<RefundRecord|{state:'unknown'}>;
}
export function createManualAccountingApi(rpc:RpcTransport,proof?:Pick<AccountingApi,'uploadProof'|'proofUrl'>,enabled=false):ManualApi{
 const revisions=new Map<string,{actor:string;agent:string}>();
 async function call<T>(name:string,args:Record<string,unknown>):Promise<T>{if(!enabled)throw Error('المحاسبة الجديدة غير مفعلة في هذه البيئة.');const r=await rpc(name,args);if(r.error){const e=r.error as{message?:string};if(/MAINTENANCE_(ACTIVE|BUSY)$/.test(e.message||''))throw Error('العملية المرتبطة بالهدية مؤجلة أثناء الصيانة. لم تُعتمد تغييراتها؛ أعد المحاولة بعد انتهائها.');throw Error(/^(AC_|ACCOUNTING_|AUTHORITY_)[A-Z_]+$/.test(e.message||'')?e.message:'تعذر إكمال العملية بأمان. حدّث الصلاحيات ثم أعد المحاولة بنفس معرف الطلب.');}return r.data as T;}
 return{
  recordTarget:target=>call('oomniah_notification_finance_target_v1',{p_kind:target.kind,p_id:target.id}),
  orderTarget:id=>call('oomniah_finance_order_target_v1',{p_order:id}),
  myAccounts:()=>call('oomniah_accounting_my_accounts_v2',{}),
  async read(account,filters={}){const s=await call<ManualSnapshot>('oomniah_accounting_read_v2',{p_account_id:account,p_from:filters.from||'-infinity',p_to:filters.to||'infinity',p_offset:filters.offset||0});
   if(!s||!/^\d+$/.test(s.actor_revision)||!/^\d+$/.test(s.agent_revision)||typeof s.actions!=='object')throw Error('استجابة محاسبية غير صالحة.');revisions.set(account,{actor:s.actor_revision,agent:s.agent_revision});return s;},
  overview:(f={})=>call('oomniah_accounting_overview_v2',{p_from:f.from||'-infinity',p_to:f.to||'infinity',p_mode:f.mode||null,p_search:f.search||'',p_offset:f.offset||0}),
  attempt(account,operation,request,action){
   const rev=revisions.get(account);if(!rev)throw Error('حمّل الحساب والصلاحيات الحالية أولاً.');
   return call('oomniah_accounting_attempt_v1',{p_account:account,p_operation:operation,p_request:request,
    p_revision:rev.actor,p_agent_revision:rev.agent,p_action:action});
  },
  async command(account,operation,input,requestId){const rev=revisions.get(account);if(!rev)throw Error('حمّل الحساب والصلاحيات الحالية أولاً.');return call('oomniah_accounting_command_v2',{p_request_id:requestId,p_account_id:account,p_operation:operation,p_input:input,p_actor_revision:rev.actor,p_agent_revision:rev.agent});},
  async reviewIssuedOrder(account,order,action,amount,reason,request){const rev=revisions.get(account);if(!rev)throw Error('حمّل الحساب والصلاحيات الحالية أولاً.');return call('oomniah_issuance_review_v1',{p_request:request,p_order:order,p_action:action,p_amount:amount,p_reason:reason,p_revision:rev.actor,p_agent_revision:rev.agent});},
  async refund(account,action,input,request){
   const rev=revisions.get(account);
   if(!enabled||!rev)throw Error('حمّل الحساب والصلاحيات الحالية أولاً.');
   const r=await rpc('oomniah_refund_command_v1',{p_account:account,p_action:action,p_input:input,p_request:request,p_revision:rev.actor,p_agent_revision:rev.agent});
   if(r.error){
    const e=r.error as {code?:string;message?:string};
    const labels:Record<string,string>={REFUND_EXCEEDS_COLLECTED:'المبلغ يتجاوز المقبوض المتبقي القابل للاسترجاع.',REFUND_STATE_INVALID:'تغيرت حالة الطلب. حدّث السجل.',REFUND_ALREADY_OPEN:'يوجد طلب استرجاع مفتوح لهذا الطلب.',REFUND_CONFIRMATION_REQUIRED:'طابق المبلغ المعتمد وأكد الصرف الفعلي.',REFUND_REFERENCE_REQUIRED:'أدخل مرجع صرف مستقل من 8 أحرف على الأقل.', '23505':'المرجع أو الطلب مستخدم بالفعل.'};
    throw Object.assign(Error(labels[e.message||'']||labels[e.code||'']||'تعذر إكمال الاسترجاع. تحقق من الصلاحية والحالة ثم أعد المحاولة.'),{definitive:/^[A-Z0-9]{5}$/.test(e.code||'')&&!e.code?.startsWith('08')});
   }
   return r.data as RefundRecord;
  },
  refundStatus(account,request){const rev=revisions.get(account);if(!rev)throw Error('حمّل الحساب أولاً.');return call('oomniah_refund_status_v1',{p_account:account,p_revision:rev.actor,p_request:request});},
  ...proof,
 };
}
export function createProofApi(endpoint:string,bearer:()=>Promise<string>,revision:(account:string)=>string):Pick<AccountingApi,'uploadProof'|'proofUrl'>{
 const url=trustedProofEndpoint(endpoint);
 async function request(path:string,body:BodyInit,headers:Record<string,string>={}){const response=await fetch(url.href.replace(/\/$/,'')+path,{method:'POST',headers:{...headers,Authorization:'Bearer '+await bearer()},body,cache:'no-store',referrerPolicy:'no-referrer'});const data=await response.json();if(!response.ok)throw Error(data.error||'تعذر رفع الإثبات.');return data;}
 return{
  async uploadProof(account,file,requestId){const blob=await normalizeProofImage(file);return(await request('/upload',blob,{'Content-Type':'image/png','x-account-id':account,'x-request-id':requestId,'x-authority-revision':revision(account)})).id;
  },
  async proofUrl(_account,proofId){return(await request('/view',JSON.stringify({proof_id:proofId}),{'Content-Type':'application/json'})).url;},
 };
}

export async function normalizeProofImage(file:File):Promise<Blob>{if(!['image/png','image/jpeg'].includes(file.type)||!file.size||file.size>5242880)throw Error('اختر JPEG أو PNG بحجم أقصى 5 MiB؛ PDF غير مدعوم في الرفع الفعلي الحالي.');const bitmap=await createImageBitmap(file);let blob:Blob;
   try{const ratio=Math.min(1,1600/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));const ctx=canvas.getContext('2d');if(!ctx)throw Error('تعذر تجهيز الصورة.');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('تعذر تجهيز الصورة.')),'image/png'));}finally{bitmap.close();}
   if(blob.size>5242880)throw Error('الصورة المجهزة أكبر من الحد.');return blob;}

export function trustedProofEndpoint(endpoint:string){ const url=new URL(endpoint,location.origin);if(url.username||url.password||url.search||url.hash||(url.origin!==location.origin&&(url.protocol!=='https:'||!/^([a-z]{20})\.supabase\.co$/.test(url.hostname)||url.hostname==='oqrjziudqmjkvgxydwwc.supabase.co')))throw Error('عنوان خدمة الإثباتات غير معتمد.');return url;}
