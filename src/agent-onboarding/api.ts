import {invalidIraqiPhone,duplicateIraqiPhone} from '../shared/contactValidation';
import { supabase } from '../supabase';
import {boundedRequest,readFailureMessage,retryAfterSeconds,retryRead} from '../shared/requestReliability';
export interface AgentApi { call<T=any>(path:string,data?:unknown,options?:{body?:Blob;kind?:string;capability?:string;mime?:string;response?:'blob'}):Promise<T> }
export const onboardingEnabled=import.meta.env.VITE_AGENT_ONBOARDING_ENABLED==='true';
export class AgentApiError extends Error {code:string;constructor(message:string,code='REQUEST_FAILED'){super(message);this.code=code;}}
const messages:Record<string,string>={INVALID_IRAQI_PHONE:invalidIraqiPhone,DUPLICATE_IRAQI_PHONE:duplicateIraqiPhone,AUTH_PASSWORD_INVALID:'اختر كلمة مرور بين 12 و72 بايت وأعد تأكيدها.',
 ENROLLMENT_SESSION_REQUIRED:'انتهت جلسة التحقق. افتح رابط الدعوة وأكّد البريد مجدداً.',
 ENROLLMENT_CODE_INVALID:'الرمز غير صحيح أو انتهت صلاحيته. راجعه أو اطلب رمزاً جديداً.',
 ENROLLMENT_CODE_COOLDOWN:'انتظر دقيقة من آخر إرسال ثم اطلب الرمز مجدداً.',
 ENROLLMENT_AGE_NOT_ELIGIBLE:'التسجيل غير متاح لتاريخ الميلاد المدخل بموجب شروط الأهلية الحالية.',
 ENROLLMENT_PASSWORD_INVALID:'استخدم 12 حرفاً على الأقل مع حرف ورقم ورمز، ثم أكّد كلمة المرور.',
 ORIGINAL_INVITE_REQUIRED:'استخدم رابط الدعوة الأصلي المحفوظ لدى صاحب الطلب.',
 ENROLLMENT_EVIDENCE_NOT_VIEWED:'افتح معاينة كل مستمسك لم يُعتمد بعد قبل تسجيل الموافقة.',
 ENROLLMENT_REVIEW_INCOMPLETE:'المراجعة غير جاهزة. حدّث حالة الطلب وتحقّق من المتطلبات.',
 ENROLLMENT_CORRECTION_SCOPE:'حدّد حقلاً أو مستمسكاً حالياً للتصحيح.',
 INVALID_REGISTRATION:'تحقّق من الاسم الثلاثي ورقم الهاتف والبيانات المطلوبة.',
 ISSUING_CONTEXT_REVIEW_REQUIRED:'تعذر تحديد جهة الإصدار المعتمدة. يلزم مراجعة إعدادات الحساب قبل المتابعة.',
 RECOVERY_ISSUE_IN_PROGRESS:'يجري إصدار الرابط أو استخدامه الآن. أعد المحاولة بعد قليل.',
 RECOVERY_VERIFICATION_REQUIRED:'تعذرت مطابقة الحساب المسجل أو لا تتوفر الصلاحية لإصدار الرابط.',
 RECOVERY_UNAVAILABLE:'هذا الطلب غير متاح أو استُخدم. افتح إجراء استعادة جديداً من ملف الوكيل.',
 AUTHORITY_V2_NOT_CONNECTED:'ربط صلاحيات authority v2 غير مكتمل. العمليات الإدارية مقفلة بأمان.',
 AUTHORITY_DENIED:'لا تملك الصلاحية الحالية لهذه العملية.',
 REVIEW_REVISION_CONFLICT:'تغير الطلب أثناء المراجعة. حدّث التفاصيل قبل اتخاذ قرار جديد.',
 DOCUMENT_VERSION_CONFLICT:'استُبدل المستمسك. افتح النسخة الحالية وأعد مراجعتها.',
 DOCUMENT_REPLACEMENT_REQUIRED:'هذه النسخة مطلوب استبدالها. لا يمكن اعتمادها؛ انتظر رفع نسخة جديدة.',
 DOCUMENTS_INCOMPLETE:'يلزم قبول جميع نسخ المستمسكات الحالية قبل إكمال مراجعة الهوية.',
 REJECTION_REASON_REQUIRED:'اكتب سبباً واضحاً للرفض أو طلب إعادة الرفع.',
 BRANCH_NOT_ALLOWED:'اختر فرعاً نشطاً ضمن صلاحياتك ونطاق الطلب.',
 SELF_REVIEW_FORBIDDEN:'لا يمكنك اعتماد طلبك أو مراجعة مستمسكاتك بنفسك.',
 AGENT_AGREEMENT_CHANGED:'تغيرت نسخة الاتفاقية. أعد فتح رابط الاستكمال لعرض النسخة الحالية.',
 INVITE_TERMS_MISMATCH:'النظام المالي والنسبة والبريد مقترنة بالدعوة.',
 GUARDIAN_LINK_UNAVAILABLE:'رابط موافقة ولي الأمر منتهٍ أو غير صالح. اطلب رابطًا من إدارة أمنية.',
 GUARDIAN_PROCEDURE_UNAPPROVED:'إجراء موافقة ولي الأمر بانتظار الاعتماد.',
 GUARDIAN_VERIFICATION_REQUIRED:'أكّد بريد ولي الأمر برمز التحقق. إذا انتهت الجلسة، افتح الرابط مرة أخرى.',
 GUARDIAN_CODE_INVALID:'الرمز غير صحيح أو انتهت صلاحيته. تحقّق منه أو اطلب رمزًا جديدًا.',
 GUARDIAN_CODE_COOLDOWN:'أُرسل رمز مؤخرًا. انتظر دقيقة قبل طلب رمز جديد.',
 GUARDIAN_APPROVAL_REQUIRED:'تحتاج موافقة ولي الأمر وأدلتها إلى اعتماد الإدارة قبل إعداد الحساب.',
 GUARDIAN_IDENTITY_INCOMPLETE:'اعتمد هوية ولي الأمر ووجهي مستمسكه الحاليين أولًا.',
 GUARDIAN_CONSENT_ALREADY_RECORDED:'سُجّلت موافقة ولي الأمر على هذه النسخة. يمكنك مراجعة أدلتها من الطلب.',
 GUARDIAN_CONSENT_DECLINED:'رفض ولي الأمر الطلب. يبقى التفعيل متوقفًا.',
 GUARDIAN_EVIDENCE_PRESENT:'هذا الدليل محفوظ. أعد فتح جلسة التحقق لعرض حالته.',
 GUARDIAN_DECISION_REQUIRED:'أكّد قرارك بعد مراجعة الاتفاقية الحالية.',
 MINOR_PLAN_B_REQUIRED:'تسجيل القاصر متاح بالنظام B فقط. اطلب من الإدارة دعوة بالنظام B.',
 GUARDIAN_CHANNEL_REQUIRED:'أكمل التحقق من صفة ولي الأمر وأدخل بريده المستقل ومرجع التحقق.',
 GUARDIAN_EVIDENCE_REQUIRED:'أكمل الأدلة المطلوبة وراجع حالة كل مستمسك.',
 AUTH_MAIL_UNAVAILABLE:'تعذّر إرسال البريد. يمكنك إعادة المحاولة بعد قليل.',
 CONFIRMATION_DELIVERY_UNAVAILABLE:'تعذّر إرسال البريد. يمكنك إعادة المحاولة بعد قليل.',
 MINOR_INDEPENDENT_CONSENT_REQUIRED:'يلزم إجراء قانوني معتمد وإثبات مستقل لموافقة ولي الأمر.',
 APPLICATION_LOCKED:'حالة الطلب الحالية لا تسمح بهذا الإجراء. حدّث التفاصيل وراجع حالة الاستكمال.',
 APPLICATION_UPLOAD_UNAVAILABLE:'انتهت صلاحية رابط الاستكمال. اطلب رابط استكمال للطلب الحالي من إدارة أمنية.',
 PRIVATE_VIEW_FAILED:'تعذّر عرض المستمسك الخاص. أعد فتح المعاينة.',
 ONBOARDING_NOT_CONFIGURED:'خدمة الانضمام غير متاحة حالياً.',
 WEBSITE_AGENT_LEGAL_UNAVAILABLE:'النسخ المعتمدة لهذه الدعوة غير متاحة حالياً. تواصل مع إدارة أمنية قبل إكمال التسجيل.',
 INVITE_UNAVAILABLE:'الدعوة غير صالحة أو منتهية أو استُخدمت أو أُلغيت. اطلب دعوة جديدة من الإدارة.',
 INVITE_RESERVED:'هذه الدعوة قيد التسجيل. أعد المحاولة من الصفحة نفسها أو تواصل مع الإدارة.',
 INVITE_ACCOUNT_ALREADY_EXISTS:'هذا البريد مرتبط بحساب موجود. استخدم إدارة الحساب أو الاسترجاع بدلاً من دعوة جديدة.',
 INVALID_INVITE:'أدخل بريداً صحيحاً ونسبة لكل نظام بين 0 و100.',
 INVITE_APPLICATION_IN_PROGRESS:'يوجد طلب انضمام لهذا البريد. افتحه من طلبات الانضمام لمتابعته.',
 INVITE_ALREADY_PENDING:'لهذا البريد دعوة فعّالة. شارك الرابط السابق إذا كان لديك.',
 INVITE_REQUEST_CONFLICT:'المحاولة السابقة تخص بيانات مختلفة. ابدأ دعوة جديدة.',
 INVITE_SCOPE_CONFLICT:'توجد دعوة لهذا البريد في نطاق آخر. راجع الطلب قبل إرسال دعوة جديدة.',
 GUARDIAN_DETAILS_REQUIRED:'يلزم الاسم الثلاثي لولي الأمر ورقمه وصلته وإقرار الموافقة. يبقى التحقق المستقل مطلوباً.',
 ADMIN_MFA_REQUIRED:'يلزم حساب إدارة موثوق مع تحقق ثنائي لمراجعة المستمسكات والاسترجاع.',
 ACTIVATION_REQUIREMENTS_NOT_MET:'لا يمكن التفعيل: البريد والمستمسكات والتحقق الموثوق والاتفاقية ومتطلبات القاصر شروط إلزامية.',
 RATE_LIMITED:'طلبات كثيرة خلال فترة قصيرة. حاول لاحقاً.',CHALLENGE_REQUIRED:'أكمل فحص مكافحة الإساءة ثم أعد المحاولة.',
 CONFIRMED_EMAIL_REQUIRED:'أكّد بريدك وسجّل الدخول قبل رفع المستمسكات.',LOGIN_REQUIRED:'سجّل الدخول بحسابك أولاً.',
 INVALID_DOCUMENT:'الملف غير صالح. اختر صورة واضحة، بحجم أقصى 5 MiB.',
 INVALID_GUARDIAN_PDF:'ملف PDF غير صالح. اختر نسخة PDF مكتملة بحجم أقصى 5 MiB.',
 UNSUPPORTED_DOCUMENT_IMAGE:'الصورة غير مدعومة أو كبيرة الأبعاد. اختر صورة أصغر وواضحة.',
 RECOVERY_LINK_UNAVAILABLE:'رابط الاسترجاع منتهٍ أو استُخدم. اطلب رابطاً جديداً من الدعم.',
 REGISTRATION_REQUIRES_SUPPORT:'تعذر تأكيد إنشاء الحساب. لا تكرر التسجيل ببريد آخر؛ تواصل مع الإدارة.',
};
const safeReads=new Set(['/enrollment/open','/enrollment/age','/enrollment/status','/admin/enrollment/status','/admin/application/details','/admin/invites','/me']);
export const agentApi:AgentApi={async call(path,data,options){
 if(!onboardingEnabled)throw new AgentApiError(messages.ONBOARDING_NOT_CONFIGURED);
 const endpoint=new URL(import.meta.env.VITE_AGENT_ONBOARDING_API_URL||'/functions/v1/agent-onboarding',location.origin);
 if(endpoint.username||endpoint.password||endpoint.search||endpoint.hash||endpoint.pathname!=='/functions/v1/agent-onboarding'||
  (endpoint.origin!==location.origin&&(endpoint.protocol!=='https:'||!/^([a-z]{20})\.supabase\.co$/.test(endpoint.hostname)||endpoint.hostname==='oqrjziudqmjkvgxydwwc.supabase.co')))
  throw new AgentApiError(messages.ONBOARDING_NOT_CONFIGURED);
 const headers:Record<string,string>={};
 if(!['/invite/open','/preaccount/','/guardian/','/enrollment/'].some(route=>path.startsWith(route))){
  const {data:{session},error}=await supabase.auth.getSession();
  if(error)throw error;
  if(session)headers.Authorization='Bearer '+session.access_token;
 }
 if(options?.body){headers['Content-Type']=options.mime||'image/png';headers['x-document-kind']=options.kind||'';if(options.capability)headers['x-application-token']=options.capability;}else headers['Content-Type']='application/json';
 if(options?.response==='blob')headers.Accept='application/octet-stream';
 const send=()=>boundedRequest(async signal=>{
  const response=await fetch(endpoint.href+path,{method:data!==undefined||options?.body?'POST':'GET',headers,
   body:options?.body||(data!==undefined?JSON.stringify(data):undefined),cache:'no-store',referrerPolicy:'no-referrer',signal});
  if(response.ok&&options?.response==='blob')return response.blob();
  const result=await response.json().catch(()=>null);
  if(!response.ok||!result){
   const detail={status:response.ok?502:response.status,code:result?.error,retryAfter:retryAfterSeconds(response.headers.get('Retry-After'))};
   throw Object.assign(new AgentApiError(messages[detail.code]||readFailureMessage(detail)||'تعذر إكمال الطلب. تحقق من البيانات ثم أعد المحاولة.',detail.code),detail);
  }
  return result;
 },options?.body||options?.response==='blob'?45000:safeReads.has(path)?12000:25000);
 try{return await (safeReads.has(path)?retryRead(send,{delays:[550]}):send());}
 catch(error){
  if(error instanceof AgentApiError)throw error;
  throw new AgentApiError(readFailureMessage(error)||'تعذر الاتصال بالخدمة. حاول مجدداً.');
 }
}};
export const documentLabels:Record<string,string>={agent_identity_front:'هوية الوكيل — الوجه الأمامي',agent_identity_back:'هوية الوكيل — الوجه الخلفي',agent_additional_proof:'مستمسك إضافي للنظام A',guardian_identity_front:'هوية ولي الأمر — الوجه الأمامي',guardian_identity_back:'هوية ولي الأمر — الوجه الخلفي',guardian_consent_video:'فيديو موافقة ولي الأمر'};
export const guardianEvidenceLabels={relationship_proof:'دليل الولاية أو الوصاية',official_permission:'الإذن الرسمي المطلوب',formal_signature:'المحرر أو التوقيع المطلوب قانونيًا'};
export type GuardianEvidenceKind=keyof typeof guardianEvidenceLabels;
/** Normalize camera JPEG/PNG to a bounded PNG. Nothing persists on the device.
 * The backend independently validates the PNG; this is not a security boundary. */
export async function prepareDocument(file:File):Promise<Blob>{
 if(!['image/jpeg','image/png'].includes(file.type)||file.size>5*1024*1024)throw new Error('اختر JPEG أو PNG بحجم لا يتجاوز 5 MiB.');
 const bitmap=await createImageBitmap(file);try{
  const ratio=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  const context=canvas.getContext('2d');if(!context)throw new Error('تعذر تجهيز الصورة.');context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const result=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('تعذر تجهيز الصورة.')),'image/png'));
  if(result.size>5*1024*1024)throw new Error('الصورة بعد التجهيز أكبر من 5 MiB. التقط صورة أوضح وأصغر.');return result;
 }finally{bitmap.close();}
}
