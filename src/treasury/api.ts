import {supabase} from '../supabase';
import type {Range} from '../superadmin-v2/dates';
export const kinds=[
 ['summary','التقارير'],['expenses','المصروفات'],['boxes','الصناديق'],['payments','القبض والصرف'],
 ['movements','حركة الصناديق'],['accounts','الوكلاء والذمم'],['branches','أداء الفروع'],['ledger','الدفتر'],
 ['settlements','التسويات'],['withdrawals','السحوبات'],['refunds','الاستردادات'],
] as const;
export type Kind=typeof kinds[number][0];
export type Filters={range?:Range;branch?:string;agent?:string;status?:string;reference?:string;search?:string;group:string};
export type Cell=string|number|null;
export type Row={id:string;at:string|null;status:string;ref:string|null;branch_id:string|null;agent_id:string|null;details:Record<string,Cell>};
export type TreasuryData={
 period:Range&{zone:string;group:string};financial?:Record<string,Cell>;
 series?:Record<string,Cell>[];methods?:Record<string,Cell>[];rows?:Row[];next_offset?:number|null;
};
export type Command='open_box'|'allocate'|'transfer'|'expense'|'correct'|'reverse';
export const labels:Record<string,string>={
 cash:'نقد',mastercard:'ماستر كارد',zaincash:'زين كاش',asia_balance:'رصيد آسيا',other:'أخرى',unknown:'غير موثقة',
 operations:'تشغيل',marketing:'تسويق',hosting:'استضافة',payroll:'أجور',supplies:'مستلزمات',
 posted:'مرحّل',reversed:'معكوس',open:'مفتوح',allocated:'مخصص',unallocated:'غير مخصص',confirmed:'مؤكد',failed:'فشل',
 opening:'افتتاح',payment:'تخصيص دفع',expense:'مصروف',expense_reverse:'عكس مصروف',transfer_in:'تحويل وارد',transfer_out:'تحويل صادر',
 customer_payment:'قبض زبون',settlement_in:'قبض تسوية',refund_out:'رد منفذ',withdrawal_out:'صرف سحب',
 active:'نشط',pending:'معلّق',blocked:'محجوب',requested:'مطلوب',approved:'معتمد',rejected:'مرفوض',paid:'مدفوع',submitted:'مقدم',partial:'جزئي',
 agent_collects:'A · الوكيل',platform_collects:'B · المنصة',issued:'هدية صادرة',reservation:'حجز',exception:'قبض استثنائي',scoped:'ضمن النطاق',
 platform_due:'دين الوكيل',agent_available:'عمولة متاحة',agent_reserved:'عمولة محجوزة',refund_reserved:'محتجز للرد',
 agent_refund_due:'استرداد عمولة',agent_refund_credit:'رصيد رد للوكيل',
};
const errors:Record<string,string>={
 FINANCE_USE_PAYROLL:'سجّل الرواتب الجديدة من صفحة الرواتب.',
 FINANCE_MANAGED_SALARY:'تتم معالجة هذه الدفعة في سجل الرواتب.',
 TREASURY_FORBIDDEN:'لا تسمح صلاحيات الجلسة بهذه العملية.',OPERATIONS_FORBIDDEN:'تتطلب المالية جلسة فعالة وتحققاً ثنائياً.',
 AUTHORITY_STALE_REVISION:'تغيّرت الصلاحيات. حدّث الجلسة ثم حاول مجدداً.',
 TREASURY_INVALID:'راجع البيانات والتأكيد قبل الحفظ.',TREASURY_INVALID_DATE_OR_AMOUNT:'راجع التاريخ والمبلغ بالنسبة إلى تاريخ افتتاح الصندوق.',
 TREASURY_INSUFFICIENT:'الرصيد الدفتري للصندوق غير كافٍ. راجع التخصيصات والرصيد الافتتاحي.',
 TREASURY_PAYMENT_INELIGIBLE:'الدفعة غير مؤكدة، أو تسبق الافتتاح، أو وسيلتها تختلف عن الصندوق.',
 TREASURY_PAYMENT_ALLOCATED:'واقعة الدفع مخصصة مسبقاً.',TREASURY_SCOPE_MISMATCH:'الصندوق يتبع فرعاً مختلفاً عن واقعة الدفع.',
 TREASURY_EXPENSE_REVERSED:'المصروف معكوس سابقاً.',TREASURY_DUPLICATE_REFERENCE:'استُخدم هذا المرجع للصندوق مسبقاً.',
 AUDIT_WRITE_FAILED:'تعذّر حفظ سجل التدقيق. تراجعت الحركة المالية.',TREASURY_REFERENCE_REQUIRED:'مرجع الافتتاح أو التحويل مطلوب.',TREASURY_REQUEST_CONFLICT:'معرّف الطلب مرتبط بمدخلات مختلفة.',
 TREASURY_INVALID_WINDOW:'اختر فترة مالية صحيحة.',TREASURY_INVALID_FILTER:'راجع الفلاتر.',
};
export async function readTreasury(revision:string,kind:Kind,filters:Filters,offset:number,signal:AbortSignal){
 const {range,branch,agent,status,reference,search,group}=filters;
 const result=await supabase.rpc('oomniah_treasury_read_v1',{
  p_revision:revision,p_kind:kind,p_from:range?.from??null,p_to:range?.to||null,p_branch:branch??null,
  p_agent:agent??null,p_status:status??null,p_reference:reference??null,p_search:search??'',p_group:group,p_offset:offset,
 }).abortSignal(signal);
 if(result.error||!result.data)throw Error(errors[result.error?.message??'']??'تعذّر تحميل البيانات المالية.');
 return result.data as TreasuryData;
}
export async function treasuryAttempt(revision:string,request:string,command:string,action:'read'|'retire'){
 const {data,error}=await supabase.rpc('oomniah_treasury_attempt_v1',{p_revision:revision,p_request:request,p_command:command,p_action:action});
 if(error||!['committed','retired','unknown'].includes(data?.state))throw Error('تعذّر التحقق من المحاولة السابقة في الخزينة.');
 return data as {state:'committed'|'retired'|'unknown'};
}
export async function commandTreasury(revision:string,id:string,action:Command,input:Record<string,unknown>){
 const result=await supabase.rpc('oomniah_treasury_command_v1',{p_revision:revision,p_request:id,p_action:action,p_input:input});
 if(result.error||!result.data)throw Error(errors[result.error?.message??'']??'تعذّر تأكيد الحفظ. أعد المحاولة بالمدخلات نفسها.');
 return result.data as {id:string};
}
