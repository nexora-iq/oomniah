import {supabase} from '../supabase';
import {boundedRequest,readFailureMessage,retryRead} from '../shared/requestReliability';
import type {ManualSnapshot} from '../agent-accounting/manualApi';
export const A_WARNING='بإنشاء الهدية، تؤكد استلام المبلغ كاملاً من الزبون، وتُحتسب حصة أمنية عليك تلقائياً.';
export const B_WARNING='تأكد من استلام إثبات الدفع من الزبون. ستراجع إدارة أمنية الدفع وتبلغك بالنتيجة.';
export const CAP_WARNING='وصلت إلى الحد الأقصى للطلبات قيد مراجعة الدفع. يرجى انتظار مراجعة الإدارة لأحد طلباتك.';
export type GiftRecord={id:string;short_id:string;created_at:string;duration_type:string;is_barcode:boolean;sender_name:string;recipient_name:string;message:string;theme_id:string;theme_slug:string;theme_name:string;order_id:string|null;price:string;order_status:string;payment_review:string;customer_name:string|null;customer_contact:string|null;state:string};
export type SaleSummary={order_id:string;at:string;kind:string;theme_name?:string;sales_iqd:string;agent_iqd:string};
export type HomeSummary={sales_iqd:string;received_iqd?:string;profit_iqd:string;platform_iqd:string;confirmed_sales:number;gifts:number;active_gifts:number;open_fills:number;recent:SaleSummary[];settled_iqd:string|null;withdrawn_iqd:string|null;proofs_in_review:number|null};
export type Goal={month:string;count:number;minimum:number;exempt:boolean;held:boolean;warning:boolean;manual_exempt?:boolean;exemption_source?:string;status?:string;remaining?:number;progress?:number;previous_count:number;joined_month:string;effective_month:string};
export type Workspace={account_id:string;branch_id:string;name:string;joined_at:string;joined_label?:string;phone:string;mode:'agent_collects'|'platform_collects';agent_bps:number;state:string;branch_slug:string;agreement:{future_due_isodow:number;historical_due_isodow:number};pending:number;pending_limit:number;goal:Goal;links:GiftRecord[];financial:ManualSnapshot&{summary:ManualSnapshot['summary']&{pending_profit_iqd:string;withdraw_pending_review_iqd:string;withdraw_in_transfer_iqd:string;withdraw_in_progress_iqd?:string;has_open_withdrawal?:boolean}}};
export type Notice={manual_notice?:boolean;manual_url?:string;manual_button?:string;manual_image?:string;manual_alt?:string;id:string;event:string;occurred_at:string;read:boolean;amount_iqd?:string;operation_state?:string;title?:string;body?:string;priority?:'important'|'urgent';acknowledged?:boolean;destination?:{kind:string;id?:string}};
export type Notices={items:Notice[];unread:number;more:boolean;urgent?:Notice|null};
const messages:Record<string,string>={PEOPLE_VERSION_CHANGED:'تغيّرت بيانات المتجر. حدّثها أولاً ثم أعد التعديل.',PEOPLE_INPUT:'راجع اسم المتجر وأرقام التواصل ومعرّفات الحسابات.',AGENT_WORKSPACE_DENIED:'هذه البيانات غير متاحة لحسابك.',AGENT_PENDING_LIMIT:CAP_WARNING,AGENT_MONTHLY_GOAL_HOLD:'إمكانية البيع موقوفة بسبب الهدف الشهري. تواصل مع الإدارة؛ أرباحك وروابط زبائنك محفوظة.',AGENT_WITHDRAW_FULL_BALANCE_ONLY:'تغيّر الرصيد المتاح. حدّث البيانات ثم اطلب سحب الرصيد الكامل.',AGENT_RENEWAL_ALREADY_PENDING:'يوجد تجديد قيد مراجعة الدفع لهذه الهدية.',AGENT_IDEMPOTENCY_CONFLICT:'الطلب محفوظ بمدخلات مختلفة. استعد نتيجته قبل بدء طلب آخر.'};
const workspaceReads=new Set(['oomniah_agent_workspace_v1','oomniah_agent_home_v1','oomniah_agent_notifications_v1']);
export async function call<T>(name:string,args:Record<string,unknown>={}):Promise<T>{
 const read=async(signal?:AbortSignal)=>{
  const request=supabase.rpc(name,args);
  const {data,error,status}=await(signal?request.abortSignal(signal):request);
  if(error){
   const detail={status,code:error.code};
   throw Object.assign(Error(messages[error.message]??readFailureMessage(detail)??'تعذر إكمال العملية. أعد المحاولة بنفس الطلب.'),{status,code:error.message});
  }
  return data as T;
 };
 return workspaceReads.has(name)?retryRead(()=>boundedRequest(read,9000),{delays:[550]}):read();
}

export const FINAL_ISSUE_WARNING='لا يمكن استرجاع مبلغ الهدية بعد إصدار رابطها النهائي.';
export const FILL_WARNING='رابط التعبئة ليس رابط الهدية النهائي. يتم احتساب عملية البيع عند إصدار الهدية وفق حالة الدفع.';
