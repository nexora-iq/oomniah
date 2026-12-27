export const invalidIraqiPhone='أدخل رقم هاتف عراقياً من 11 رقماً يبدأ بـ07.';
export const duplicateIraqiPhone='يجب أن يختلف الهاتف الاحتياطي عن الهاتف الأساسي.';
export function latinDigits(value:string){
 return value.replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)-(digit.charCodeAt(0)>=0x6f0?0x6f0:0x660)));
}
export function normalizeIraqiPhone(value:string){
 const compact=latinDigits(value.trim()).replace(/[\s()-]/g,'').replace(/^(?:\+964|00964)/,'0');
 return /^07[0-9]{9}$/.test(compact)?compact:null;
}
export function iraqiPhoneFields<T extends Record<string,unknown>>(input:T,guardian=false):T{
 const primary=normalizeIraqiPhone(String(input.phone??''));
 const backup=String(input.second_phone??'').trim();
 const secondary=backup?normalizeIraqiPhone(backup):'';
 const guardianPhone=String(input.guardian_phone??'').trim();
 const normalizedGuardian=guardian&&guardianPhone?normalizeIraqiPhone(guardianPhone):'';
 if(!primary||secondary===null||normalizedGuardian===null)throw Error(invalidIraqiPhone);
 if(primary===secondary)throw Error(duplicateIraqiPhone);
 return {...input,phone:primary,second_phone:secondary,...(guardianPhone&&guardian?{guardian_phone:normalizedGuardian}:{})};
}
