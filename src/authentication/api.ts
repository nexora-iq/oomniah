import {supabase} from '../supabase';
import {authenticationEndpoint} from './endpoint';
import {retryAfterSeconds} from '../shared/requestReliability';
export type AuthContext={user_id?:string;kind?:'owner'|'staff'|'agent';status?:string;complete:boolean;reason?:string;email_verified?:boolean;requires_mfa?:boolean;native_aal?:'aal1'|'aal2';surfaces?:Array<'admin'|'sales'|'agents'>};
export const authMessages:Record<string,string>={AUTH_LOGIN_REQUIRED:'سجّل الدخول أولاً.',AUTH_EMAIL_REQUIRED:'أكمل رمز التحقق المرسل إلى بريدك.',AUTH_MFA_REQUIRED:'أكمل رمز تطبيق المصادقة.',AUTH_ACCOUNT_BLOCKED:'هذا الحساب موقوف. تواصل مع إدارة أمنية.',AUTH_ACCOUNT_UNAVAILABLE:'الحساب غير مخوّل للدخول إلى المنصة.',AUTH_PASSWORD_LOGIN_REQUIRED:'سجّل الدخول بالبريد وكلمة المرور أولاً.',AUTH_SESSION_REVOKED:'انتهت الجلسة أو أُلغيت. سجّل الدخول من جديد.',AUTH_CODE_INVALID:'الرمز غير صحيح أو منتهي أو مستخدم. تحقق منه قبل المحاولة مجدداً.',AUTH_RATE_LIMITED:'وصلت إلى حد المحاولات. انتظر 15 دقيقة ثم حاول مجدداً.',AUTH_RESEND_WAIT:'انتظر قبل إعادة إرسال الرمز.',AUTH_MAIL_UNAVAILABLE:'تعذر إرسال البريد حالياً. لم يُستكمل التحقق؛ أعد المحاولة لاحقاً.',AUTH_SENDER_UNVERIFIED:'خدمة البريد تحتاج اعتماد المرسل. تواصل مع الإدارة.',AUTH_BACKEND_UNAVAILABLE:'خدمة المصادقة غير متاحة حالياً.',AUTH_CURRENT_PASSWORD_INVALID:'كلمة المرور الحالية غير صحيحة.',AUTH_PASSWORD_INVALID:'اختر كلمة مرور بين 12 و72 بايت، وأعد تأكيدها.',AUTH_PASSWORD_APPROVAL_REQUIRED:'أعد تأكيد تغيير كلمة المرور برمز بريد جديد.',AUTH_MFA_ENROLL_FAILED:'تعذر إعداد تطبيق المصادقة. أعد المحاولة.',AUTH_MFA_RECOVERY_DENIED:'لا تملك صلاحية استعادة مصادقة هذا الحساب.',AUTH_SURFACE_FORBIDDEN:'هذا الحساب غير مخوّل لفتح هذه المساحة.'};
export async function authRequest<T=AuthContext>(path:string,input?:Record<string,unknown>,signal?:AbortSignal,accessToken?:string):Promise<T>{
 if(!accessToken){
  const {data,error}=await supabase.auth.getSession();
  if(error)throw error;
  if(!data.session)throw Object.assign(Error(authMessages.AUTH_LOGIN_REQUIRED),{code:'AUTH_LOGIN_REQUIRED'});
  accessToken=data.session.access_token;
 }
 let endpoint:string;
 try{endpoint=authenticationEndpoint(import.meta.env.VITE_AUTHENTICATION_API_URL,location.origin,import.meta.env.VITE_SUPABASE_URL);}catch{throw Error(authMessages.AUTH_BACKEND_UNAVAILABLE);}
 const response=await fetch(endpoint+'/'+path,{method:input===undefined?'GET':'POST',headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},body:input===undefined?undefined:JSON.stringify(input),cache:'no-store',referrerPolicy:'no-referrer',signal});
 const data=await response.json().catch(()=>({error:'AUTH_BACKEND_UNAVAILABLE'}));
 if(!response.ok)throw Object.assign(Error(authMessages[data.error]??'تعذرت العملية بأمان. راجع الجلسة وأعد المحاولة.'),{
  code:data.error,status:response.status,retryAfter:retryAfterSeconds(response.headers.get('Retry-After'),data.retry_after),
 });
 return data as T;
}
export function destination(context:AuthContext){
 if(!context.complete)return null;
 if(context.kind==='agent'&&context.surfaces?.includes('agents'))return '/workspace/agent/overview';
 if(context.surfaces?.includes('admin'))return context.kind==='owner'?'/control/platform/overview':'/control/platform';
 if(context.surfaces?.includes('sales'))return '/workspace/sales/overview';
 return null;
}
