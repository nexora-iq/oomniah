const integer=/^(0|[1-9][0-9]{0,14})$/;
export function expectedCash(amount:string,fee:string,externalFee:boolean){
 if(!integer.test(amount)||!integer.test(fee))return '';
 const cash=BigInt(amount)-(externalFee?0n:BigInt(fee));return cash>0n?cash.toString():'';
}
export function validateCash(input:{amount:string;fee:string;cash:string;available:string|null|undefined;externalFee:boolean}){
 if(!integer.test(input.amount)||!integer.test(input.fee)||!integer.test(input.cash))return 'أدخل مبالغ صحيحة بالدينار دون كسور.';
 if(input.available==null||!/^\d+$/.test(input.available))return 'الرصيد الموثق غير متاح. حدّث المحفظة.';
 const debit=BigInt(input.amount),fee=BigInt(input.fee),cash=BigInt(input.cash);
 if(debit<=0n||cash<=0n)return 'المبلغ والكاش المستلم يجب أن يكونا أكبر من صفر.';
 if(debit>BigInt(input.available))return 'المبلغ المسحوب يتجاوز الرصيد الموثق المعروض.';
 if(input.externalFee?debit!==cash:debit!==cash+fee)return 'المبلغ المخصوم والكاش المستلم والرسوم غير متطابقة.';
 return '';
}
