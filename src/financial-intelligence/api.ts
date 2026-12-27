import {supabase} from '../supabase';
import {allRange,type Range} from '../superadmin-v2/dates';

export const intelligenceEnabled=import.meta.env.VITE_FINANCIAL_INTELLIGENCE_V1==='true';
export const financePermissions=['finance.rates.manage','finance.payroll.read','finance.payroll.manage','finance.payroll.pay','finance.weekly.read','finance.policy.close'] as const;
type Value=string|number|null;
export type Profit={state:'incomplete'|'warning'|'surplus';recognized_iqd:string|null;commission_iqd:string|null;operating_iqd:string|null;payroll_iqd:string|null;other_iqd:string|null;costs_iqd:string|null;net_iqd:string|null;cost_pct:string|null;covered_days:number;days:number;covered_net_iqd:string|null};
export type Notice={week:string;profit:Profit;initial:Profit;recorded:Record<string,string>};
export type Row={id:string;at:string|null;name:string;branch_id:string|null;details:Record<string,Value>};
export type Kind='overview'|'rates'|'rate_history'|'employees'|'salary'|'salary_payments'|'weeks'|'week_details'|'week_payments'|'week_runs'|'policies'|'closes';
export type Action='rate'|'salary_terms'|'salary_due'|'salary_pay'|'policy'|'close';
export type ReadArgs={kind:Kind;range?:Range;offset?:number;week?:string;target?:string;branch?:string;search?:string};
export type Data={rows?:Row[];has_more?:boolean;period:Range;notice?:Notice;totals?:Record<string,Value>;profit?:Profit};
const errors:Record<string,string>={
 FINANCE_USE_MONTHLY_AUTOMATION:'الفترات الشهرية الجديدة تُقفل من قسم التقارير والعمليات المجدولة وفق بيانات المركز المالي.',
 FINANCE_FORBIDDEN:'صلاحياتك الحالية لا تسمح بهذه العملية.',
 FINANCE_AMOUNT:'أدخل مبلغاً صالحاً ضمن الحد المسموح.',
 FINANCE_USE_PAYROLL:'سجّل دفعة الراتب من صفحة الرواتب.',
 FINANCE_DATE:'راجع تاريخ الحركة وموعد الاستحقاق.',
 FINANCE_TERMS_DATE:'تاريخ أول استحقاق غير صالح أو يتداخل مع شروط أو رواتب مسجلة.',
 FINANCE_TERMS_REQUIRED:'حدد شروطاً سارية للراتب ضمن نطاق الموظف.',
 FINANCE_OVERPAY:'المبلغ يتجاوز المتبقي من الراتب.',
 FINANCE_PERIOD_CLOSED:'الفترة مقفلة محاسبياً.',
 FINANCE_DUE_EXISTS:'الاستحقاق مسجل لهذه الدورة.',
 FINANCE_RATE:'أدخل نسبة مختلفة من صفر إلى 100٪.',
 FINANCE_CLOSE_RANGE:'الفترة تتداخل مع إقفال سابق أو لم تنتهِ بعد.',
 FINANCE_POLICY_REQUIRED:'اعتمد سياسة واحدة تغطي الفترة قبل إقفالها.',
 FINANCE_POLICY_INVALID:'راجع تاريخ السياسة وأساسها ووصفها.',
 FINANCE_NET_COMMISSION:'في الأساس الصافي تُستبعد العمولة المخصومة مسبقاً.',
 FINANCE_REFERENCE_REQUIRED:'أدخل مرجع المستند.',
 TREASURY_INSUFFICIENT:'رصيد الصندوق الدفتري لا يكفي.',
 TREASURY_DUPLICATE_REFERENCE:'المرجع مستخدم لهذا الصندوق.',
 AUDIT_WRITE_FAILED:'تعذّر حفظ التدقيق وتراجعت العملية.',
 AUTHORITY_STALE_REVISION:'تغيّرت الصلاحيات. حدّث الجلسة.',
};

export async function readFinance(revision:string,args:ReadArgs,signal:AbortSignal){
 const {kind,range,offset,week,target,branch,search}=args;
 const result=await supabase.rpc('oomniah_finance_read_v1',{
  p_revision:revision,p_kind:kind,p_from:range?.from===allRange.from?null:range?.from??null,
  p_to:range?.to||null,p_offset:offset??0,p_week:week??null,p_branch:branch??null,p_target:target??null,p_search:search??'',
 }).abortSignal(signal);
 if(result.error||!result.data)throw Error(errors[result.error?.message??'']??'تعذّر تحميل البيانات المالية.');
 return result.data as Data;
}

export async function writeFinance(revision:string,action:Action,request:string,input:Record<string,string|boolean>){
 const result=await supabase.rpc(action==='policy'||action==='close'?'oomniah_finance_close_v1':'oomniah_finance_command_v1',
  {p_revision:revision,p_request:request,p_action:action,p_input:input});
 if(result.error||!result.data)throw Error(errors[result.error?.message??'']??'تعذّر تأكيد العملية. أعد المحاولة بالمدخلات نفسها.');
 return result.data as {id:string};
}
