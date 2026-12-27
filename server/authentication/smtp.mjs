import nodemailer from 'nodemailer';
import {emailBody,senderEmail,senderName} from './mail.ts';
import {gatewayTargetAllowed} from '../runtime/target.ts';

export function productionSmtpMailer(env){
 const user=env('BREVO_SMTP_USER');
 const pass=env('BREVO_SMTP_KEY');
 const ready=env('AUTH_ENVIRONMENT')==='approved-production'&&gatewayTargetAllowed(env,'AUTH')&&Boolean(user&&pass);
 const transport=ready?nodemailer.createTransport({
  host:'smtp-relay.brevo.com',port:465,secure:true,
  auth:{user,pass},tls:{minVersion:'TLSv1.2',rejectUnauthorized:true},
  connectionTimeout:6500,greetingTimeout:6500,socketTimeout:9000,
  disableFileAccess:true,disableUrlAccess:true,logger:false,debug:false,
 }):null;

 return {async send(message){
  if(!transport||!/^\d{6}$/.test(message.code)||
   !/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/.test(message.to)||message.to.length>254||message.to.endsWith('.test')){
   throw Error('AUTH_MAIL_UNAVAILABLE');
  }
  const body=emailBody(message,env('AUTH_EMAIL_BRAND_ORIGIN')??env('AUTH_WEB_ORIGIN'));
  try{
   const receipt=await transport.sendMail({
    from:{name:senderName,address:senderEmail},to:{address:message.to,name:''},
    envelope:{from:senderEmail,to:[message.to]},
    subject:body.subject,text:body.textContent,html:body.htmlContent,
    headers:{'X-Mailin-Tag':`oomniah-auth-${message.purpose}`},
   });
   if(receipt.accepted?.length!==1||receipt.rejected?.length||!receipt.messageId)throw Error();
   return {messageId:receipt.messageId};
  }catch{throw Error('AUTH_MAIL_UNAVAILABLE');}
 }};
}
