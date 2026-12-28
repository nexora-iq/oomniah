export type AuthPurpose='login'|'password_change';
export type AuthMail={to:string;code:string;purpose:AuthPurpose;id:string};
export interface AuthMailer{send(message:AuthMail):Promise<void|{messageId:string}>}
export const senderEmail='hasonyehab2010@gmail.com';
export const senderName='أمنية | OOMNIA';
export const verificationMinutes=5; // Contract in 070_session_authentication.candidate.sql.
function imageOrigin(value?:string){
 try{const u=new URL(value??'');return u.protocol==='https:'&&u.origin===value?value:'';}catch{return '';}
}
export function emailBody(message:AuthMail,brandOrigin?:string){
 if(!/^\d{6}$/.test(message.code))throw Error('AUTH_MAIL_UNAVAILABLE');
 const purpose=message.purpose==='login'?'تسجيل الدخول':'تغيير كلمة المرور';
 const origin=imageOrigin(brandOrigin);
 const brand=origin?'<img src="'+origin+'/brand/v1/wordmark-red.png" alt="أمنية | OOMNIA" width="136" style="display:block;width:136px;max-width:100%;height:auto;margin:auto">':
  '<span style="font-size:22px;font-weight:bold;color:#D71932">أمنية | OOMNIA</span>';
 const timing='صالح لمدة '+verificationMinutes+' دقائق ولمرة واحدة فقط.';
 return {subject:'رمز التحقق — '+purpose+' — أمنية',
  textContent:'رمز التحقق لإكمال '+purpose+' في أمنية: '+message.code+'\n'+timing+'\nلا تشارك الرمز مع أحد. إذا لم تطلبه فتجاهل الرسالة.\nأمنية | OOMNIA',
  htmlContent:`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body dir="rtl" style="margin:0;background:#fff2f3;color:#171717;font-family:Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;border:1px solid #f0ccd3;background:#fff;border-radius:20px;overflow:hidden">
<tr><td style="height:8px;background:#D71932;background-image:linear-gradient(100deg,#9e0820,#eb4f66,#D71932)"></td></tr>
<tr><td align="center" style="padding:30px 17px 18px">${brand}</td></tr>
<tr><td align="center" style="padding:0 20px;line-height:1.75"><h1 style="font-size:23px;margin:6px 0">رمز التحقق</h1><p style="font-size:15px;margin:0">استخدم هذا الرمز لإكمال ${purpose} في أمنية.</p></td></tr>
<tr><td align="center" style="padding:20px 16px 10px">
<div dir="ltr" style="background:#fff1f4;border:1px solid #f0ccd3;border-radius:14px;padding:12px 10px;color:#a50e29;font-family:monospace;font-size:clamp(26px,8vw,40px);font-weight:bold;letter-spacing:.15em;line-height:1.6">${message.code}</div></td></tr>
<tr><td align="center" style="padding:4px 20px 23px;font-size:14px;line-height:1.8"><p>${timing}</p><p style="color:#594a50;margin:0">لا تشارك الرمز مع أحد. إذا لم تطلبه فتجاهل الرسالة.</p></td></tr>
<tr><td align="center" style="background:#fff6f7;border-top:1px solid #f0ccd3;padding:17px 12px;color:#633944;font-size:13px">أمنية | OOMNIA<br>هدايا مبتكرة وتجارب استثنائية</td></tr>
</table></td></tr></table></body></html>`};
}
/** Reuse the configured and verified sender for transactional onboarding and authentication. */
export function brevoTransport(key:string){
 let verifiedUntil=0;
 return async(to:string,body:{subject:string;textContent:string;htmlContent?:string},tags:string[])=>{
  if(!key||to.endsWith('.test'))throw Error('AUTH_MAIL_UNAVAILABLE');
  if(Date.now()>=verifiedUntil){
   const check=await fetch('https://api.brevo.com/v3/senders',{headers:{'api-key':key,accept:'application/json'},signal:AbortSignal.timeout(15000)});
   if(!check.ok)throw Error('AUTH_MAIL_UNAVAILABLE');
   const senders=await check.json();
   if(!senders.senders?.some((s:{email:string;active:boolean})=>s.email?.toLowerCase()===senderEmail&&s.active===true))throw Error('AUTH_SENDER_UNVERIFIED');
   verifiedUntil=Date.now()+300000;
  }
  const sent=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':key,'Content-Type':'application/json',accept:'application/json'},
   body:JSON.stringify({sender:{email:senderEmail,name:senderName},to:[{email:to}],...body,tags}),signal:AbortSignal.timeout(15000)});
  if(!sent.ok)throw Error('AUTH_MAIL_UNAVAILABLE');
  const receipt=await sent.json();
  if(typeof receipt.messageId!=='string')throw Error('AUTH_MAIL_UNAVAILABLE');
  return {messageId:receipt.messageId};
 };
}
export function brevoMailer(key:string,brandOrigin?:string):AuthMailer{
 const send=brevoTransport(key);
 return {async send(message){
  return send(message.to,emailBody(message,brandOrigin),['oomniah-auth',message.purpose]);
 }};
}
