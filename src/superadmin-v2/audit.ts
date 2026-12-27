import type {SystemEvent,DashboardClient} from './data';

export const zone='Asia/Baghdad';
export const auditKinds:Record<string,string>={
 'finance.founder_allocate':'اعتماد تخصيص الأرباح','finance.founder_allocation_reverse':'تصحيح تخصيص غير مستخدم','finance.founder_fund_spend':'صرف من صندوق التطوير','finance.founder_founder_draw':'سحب أرباح المؤسس','finance.founder_subscription_save':'حفظ اشتراك','finance.founder_subscription_pay':'تسجيل دفع اشتراك','finance.founder_category_save':'حفظ تصنيف مصروف',
 'website.suggestion_created':'اقتراح جديد',
 'website.account_report_created':'استلام بلاغ عن حساب','website.account_report_reviewed':'مراجعة بلاغ حساب','website.account_report_reward_recorded':'توثيق مكافأة بلاغ','website.suggestion_reviewed':'مراجعة اقتراح','website.maintenance':'تغيير صيانة الخدمة','notification.read':'تسجيل الاطلاع على إشعار','website.section_saved':'حفظ محتوى الموقع','website.section_preview':'معاينة محتوى الموقع',
 'link.free_extension':'تمديد هدية مجاناً','customer.contacted':'تسجيل تواصل مع زبون','customer_fill.shared':'تجهيز رابط تعبئة خاص',
 'staff.profile':'تعديل بيانات موظف','staff.role_save':'تعديل قالب دور','staff.role_assigned':'تطبيق دور موظف','staff.invite_create':'إنشاء دعوة موظف','staff.invite_cancel':'إلغاء دعوة موظف','staff.invite_accepted':'اكتمال تسجيل موظف','staff.password_recovery':'التحقق لاستعادة كلمة مرور موظف','authority.role_permission_granted':'منح صلاحية دور','authority.role_permission_revoked':'سحب صلاحية دور',
 'sales.paid.issued':'إصدار هدية مدفوعة من أمنية','sales.free.issued':'إصدار هدية مجانية','sales.studio.issued':'إنشاء رابط استوديو',
 'sales.free.edit':'تعديل هدية مجانية','sales.free.stop':'إيقاف هدية مجانية','sales.studio.edit':'تعديل رابط استوديو','sales.studio.stop':'إيقاف رابط استوديو',
 'onboarding.recovery_requested':'طلب استعادة حساب جديد',
 'agent.operation':'تنبيه تشغيلي للوكيل','agent.policy':'تعديل حدود الوكيل أو استثناء الهدف','agent.goal_exemption':'تغيير الإعفاء من الهدف الشهري','agent.basics_initialized':'تهيئة حقوق الوكيل الأساسية',
 'agent.payment.confirmed':'تأكيد دفع طلب الوكيل','agent.payment.restored':'تأكيد الدفع ومعالجة تعطيل الهدية',
 'agent.payment.rejected':'تعذر تأكيد الدفع','agent.goal.warning':'تنبيه الهدف الشهري','agent.goal.hold':'إيقاف البيع بسبب الهدف',
 'agent.pending_cap':'بلوغ حد الطلبات قيد المراجعة',
 'theme.created':'إنشاء ثيم','theme.edited':'تعديل ثيم','theme.activated':'تفعيل ثيم','theme.stopped':'إيقاف ثيم',
 'theme.asset.added':'رفع أصل ثيم','theme.asset.archived':'أرشفة أصل ثيم',
 'website.draft_created':'إنشاء مسودة الموقع','website.save':'تعديل مسودة الموقع','website.publish':'نشر محتوى الموقع',
 'website.rollback':'استعادة نسخة الموقع','website.account_added':'إضافة حساب تواصل','website.account_updated':'تعديل حساب تواصل',
 'website.account_delete':'حذف حساب تواصل','website.account_up':'تقديم حساب تواصل','website.account_down':'تأخير حساب تواصل',
 'website.asset_added':'رفع صورة للموقع','website.asset_delete':'حذف صورة من المكتبة',
 'theme.runtime.save':'حفظ مسودة تشغيل الثيم','theme.runtime.publish':'نشر إعدادات تشغيل الثيم','theme.runtime.rollback':'استعادة نسخة تشغيل الثيم',
 'financial.fill_operations_follow':'تسجيل متابعة حجز',
 'gift.search':'البحث عن هدية',
 'issuance.issued':'إصدار هدية','issuance.issuance_failed':'تعذر إصدار هدية','issuance.recipient_first_open':'الفتح الأول للهدية',
 'issuance.link_edit':'تعديل محتوى هدية','issuance.link_renew':'تجديد هدية','issuance.cancel':'إيقاف هدية',
 'issuance.customer_fill_approved':'اعتماد حجز','issuance.customer_fill_cancelled':'إلغاء حجز','issuance.customer_fill_token_prepared':'تجهيز رابط تعبئة',
 'reservation.consumed':'استخدام رابط التعبئة','financial.customer_fill_issued':'ربط إصدار التعبئة بالطلب',
 'financial.collect':'تسجيل مبلغ مستلم','financial.create_order':'إنشاء طلب مالي','financial.refund_reject':'رفض طلب رد','financial.refund_pay':'تأكيد رد',
 'financial.settlement_request':'طلب تسوية','financial.settlement_apply':'تأكيد دفعة تسوية','financial.settlement_reject':'رفض تسوية',
 'financial.withdraw_request':'طلب سحب','financial.withdraw_approve':'اعتماد سحب','financial.withdraw_reject':'رفض سحب',
 'financial.withdraw_fail':'تعذّر صرف السحب','financial.withdraw_pay':'صرف عمولة','ledger.posted':'ترحيل قيد مالي',
 'financial.fill_receive':'تأكيد دفع الحجز','financial.fill_operations_receive':'توثيق قبض حجز للمراجعة',
 'authority.grant':'منح صلاحية','authority.revoke':'إلغاء صلاحية','authority.enroll_staff':'تسجيل موظف','authority.set_status':'تغيير حالة موظف',
 'onboarding.review_identity':'مراجعة هوية وكيل','onboarding.review_guardian_identity':'مراجعة هوية ولي الأمر',
 'onboarding.review_guardian_consent':'مراجعة موافقة ولي الأمر',
 'onboarding.registration_completed':'اكتمال التسجيل','onboarding.guardian_call':'توثيق مكالمة ولي الأمر',
 'campaign.create':'إنشاء حملة','campaign.edit':'تعديل حملة','campaign.publish':'اعتماد نشر حملة',
 'campaign.stop':'إيقاف حملة','campaign.archive':'أرشفة حملة',
 'catalog.package':'حفظ باقة','catalog.theme':'حفظ رسوم ثيم','catalog.addons':'حفظ أسعار الإضافات','catalog.invalid':'طلب تسعير مرفوض',
 'catalog_price.update':'تغيير سعر','catalog_plan.update':'تغيير باقة','catalog_theme.update':'تغيير ربط ثيم','fill_settings.update':'تغيير إعدادات متابعة الحجوزات',
 'finance.rate':'تغيير حصة وكيل','finance.salary_terms':'ضبط شروط راتب','finance.salary_due':'تسجيل استحقاق راتب',
 'finance.salary_pay':'تأكيد دفع راتب','finance.policy':'اعتماد سياسة الاعتراف','finance.close':'إقفال فترة مالية',
 'treasury.open_box':'افتتاح صندوق','treasury.allocate':'تخصيص واقعة دفع','treasury.transfer':'تحويل بين صندوقين',
 'treasury.expense':'ترحيل مصروف','treasury.correct':'تصحيح مصروف','treasury.reverse':'عكس مصروف',
 'branch.insert':'إنشاء فرع','branch.update':'تعديل فرع','branch.delete':'حذف فرع',
 'profile.insert':'إنشاء ملف حساب','profile.update':'تعديل ملف حساب','profile.delete':'حذف ملف حساب',
 'theme.insert':'إضافة ثيم','theme.update':'تعديل ثيم','theme.delete':'حذف ثيم',
 'order.insert':'إنشاء طلب','order.update':'تغيير حالة الطلب',
 'application.insert':'إنشاء طلب وكيل','application.update':'تحديث طلب وكيل',
 'platform_settings.update':'تعديل إعدادات المنصة','activation_settings.update':'تغيير مهلة الفتح الأول',
 'system.diagnostics':'فحص صحة النظام','automation.completed':'اكتمال مهمة مجدولة','automation.failed':'تعثر مهمة مجدولة','automation.configure':'تغيير إعداد مهمة مجدولة','sales.confirmed':'بيع مؤكد','auth.login_completed':'اكتمال تسجيل الدخول','auth.password_changed':'تغيير كلمة المرور','auth.sessions_revoked':'إلغاء جلسات','auth.code_issued':'إصدار رمز تحقق','auth.code_verified':'اعتماد رمز تحقق','auth.code_rejected':'رفض رمز تحقق',
 'auth.login':'تسجيل الدخول','auth.logout':'تسجيل الخروج','auth.user_signedup':'إنشاء حساب',
};
export const outcomes={success:'نجاح',denied:'رفض',failure:'فشل'} as const;
export type Outcome=keyof typeof outcomes;
export type AuditEvent=SystemEvent&{actor_name?:string;
 source:string; result:Outcome; scope:'agent'|'branch'|'platform'|'unknown';
 entity_key:string|null; agent_id:string|null; reason_code:string|null; historical:boolean;
};
type Cursor={at:string;id:string};
type Window={from:string;to:string};
type Filters={search?:string;section?:string;entity?:string;sort?:string;actor?:string;event?:string;branch?:string;result?:string;reference?:string;window?:Window};
export type AuditQuery={filters:Filters;window?:Window;cursor?:Cursor};

export type AuditPage=Window&{zone:typeof zone;events:AuditEvent[];next_cursor:Cursor|null};
const uuid=/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const eventCode=/^[a-z][a-z0-9_]{0,40}(\.[a-z][a-z0-9_]{0,40})?\.[a-z][a-z0-9_]{0,60}$/;
const localDate=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
export function auditFilters(form:FormData):Filters{
 const field=(key:string)=>String(form.get(key)??'').trim()||undefined;
 const from=field('from'),to=field('to'),actor=field('actor'),branch=field('branch'),reference=field('reference'),event=field('event'),result=field('result');
 if([actor,branch,reference].some(value=>value&&!uuid.test(value)))throw Error('رقم المرجع غير صحيح. انسخه من تفاصيل العملية.');
 if(event&&!eventCode.test(event))throw Error('اختر نوع العملية من القائمة.');
 if(result&&!Object.hasOwn(outcomes,result))throw Error('اختر نتيجة صالحة.');
 if((from||to)&&(!from||!to||!localDate.test(from)||!localDate.test(to)||from.padEnd(19,':00')>=to.padEnd(19,':00')))
  throw Error('حدد بداية ونهاية مرتبتين بتوقيت بغداد.');
 const search=field('search'),section=field('section'),entity=field('entity'),sort=field('sort');if((search?.length??0)>100)throw Error('البحث طويل.');
 return {search,section,entity,sort,actor,branch,reference,event,result,window:from&&to?{from:from+' '+zone,to:to+' '+zone}:undefined};
}
export async function readAudit(client:DashboardClient,revision:string,query:AuditQuery,signal:AbortSignal):Promise<AuditPage>{
 const {filters,window=filters.window,cursor}=query;
 const args:Record<string,string>={p_revision:revision};
 if(window){args.p_from=window.from;args.p_to=window.to;}
 if(cursor){args.p_cursor_at=cursor.at;args.p_cursor_id=cursor.id;}
 for(const field of ['actor','event','branch','result','reference'] as const){
  const value=filters[field];if(value)args['p_'+field]=value;
 }
 args.p_query=JSON.stringify({search:filters.search,section:filters.section,entity:filters.entity,sort:filters.sort});
 const response=await client.rpc('oomniah_system_audit_v2',{...args,p_query:JSON.parse(args.p_query)}).abortSignal(signal);
 if(response.error||!response.data)throw Error('AUDIT_UNAVAILABLE');
 const data=response.data as AuditPage;
 if(data.zone!==zone||!data.from||!data.to||!Array.isArray(data.events))throw Error('AUDIT_INVALID_RESPONSE');
 return data;
}
const formatter=new Intl.DateTimeFormat('ar-IQ',{timeZone:zone,dateStyle:'medium',timeStyle:'medium'});
export const auditTime=(value:string)=>formatter.format(new Date(value));
