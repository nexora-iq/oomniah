export const certificateTitle='شهادة وكيل معتمد';
export const certificateStatement='تشهد إدارة أمنية بأن صاحب هذه الشهادة وكيل معتمد لدى أمنية، ومخول بتقديم خدماتها وفق شروط وسياسة الوكالة المعتمدة.';
export const certificateDisclaimer='شهادة صادرة عن علامة أمنية. تحقق من حالة الوكالة الحالية عبر الرابط الرسمي.';
export const certificateBrand='إدارة أمنية';
export const certificateStates={
 active:'وكيل معتمد لدى أمنية',
 suspended:'هذه الوكالة غير فعالة حالياً',
 revoked:'هذه الوكالة لم تعد معتمدة لدى أمنية',
 not_found:'لم يتم العثور على شهادة معتمدة بهذا الرابط',
 unavailable:'التحقق غير متاح حالياً',
} as const;

export type AgentCertification={
 code:string;
 state:'active'|'suspended'|'revoked';
 approved_at:string;
 name:string|null;
};
export const certificateCode=(value:string)=>value.trim().toUpperCase();
export const isCertificateCode=(value:string)=>/^OM-AG-[A-F0-9]{24}$/.test(certificateCode(value));

export function parseCertificate(value:unknown,expected:string):AgentCertification|'not_found'{
 if(!value||typeof value!=='object')throw Error('CERTIFICATE_RESPONSE');
 const record=value as Record<string,unknown>;
 if(record.state==='not_found')return 'not_found';
 if(record.code!==certificateCode(expected)||!isCertificateCode(String(record.code))||
    (record.state!=='active'&&record.state!=='suspended'&&record.state!=='revoked')||
    typeof record.approved_at!=='string'||!Number.isFinite(Date.parse(record.approved_at))||
    (record.name!==null&&typeof record.name!=='string'))throw Error('CERTIFICATE_RESPONSE');
 return {code:record.code as string,state:record.state,approved_at:record.approved_at,name:record.name as string|null};
}

export const certificatePath=(code:string)=>'/verify/'+encodeURIComponent(certificateCode(code));
export function certificateUrl(code:string,siteOrigin:string,configuredOrigin?:string){
 const current=new URL(siteOrigin);
 if(current.hostname==='localhost'||current.hostname==='127.0.0.1'||current.hostname==='[::1]')return new URL(certificatePath(code),current).href;
 if(configuredOrigin){
  try{
   const configured=new URL(configuredOrigin);
   if(configured.protocol==='https:'&&!configured.username&&!configured.password&&configured.pathname==='/'&&!configured.search&&!configured.hash)
    return new URL(certificatePath(code),configured).href;
  }catch{/* The site currently serving the app remains canonical. */}
 }
 return new URL(certificatePath(code),current).href;
}
export const certificateDate=(date:string)=>new Intl.DateTimeFormat('ar-IQ',{
 calendar:'gregory',dateStyle:'long',timeZone:'Asia/Baghdad',
}).format(Date.parse(date));
