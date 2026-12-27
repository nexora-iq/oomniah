// Display only. Never normalize gift tokens, form values or customer content.
const integer=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
export const number=(value:number|string|bigint)=>integer.format(typeof value==='bigint'?value:typeof value==='string'&&/^[+-]?\d+$/.test(value)?BigInt(value):Number(value));
export const money=(value:number|string|bigint|null|undefined)=>value==null?'غير متاح':number(value)+' د.ع';
export const date=(value:string|null|undefined)=>value?new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad',dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'—';
export const monthName=(value:string)=>new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad',month:'long',year:'numeric'}).format(new Date(value));
// Only trusted operational copy passes through this adapter; never user messages.
export const agentCopy=(text:string)=>text.replace('راجع تفاصيل طلبك دون تأكيد الاطلاع تلقائياً.','').replace('لا ينخفض الدين قبل مراجعة الإدارة وتأكيد وصول التسديد الفعلي.','').replace(/قبض المنصة/g,'تأكيد دفع أمنية').replace(/القبض/g,'الدفع').replace(/قبض/g,'استلام الدفع').replace(/المقبوضة/g,'المستلمة').replace(/المقبوض/g,'المدفوع');

export const durationLabel=(code:string)=>({daily:'24 ساعة',weekly:'7 أيام',monthly:'شهر',two_months:'شهران',three_months:'3 أشهر',four_months:'4 أشهر',five_months:'5 أشهر',six_months:'6 أشهر',seven_months:'7 أشهر',eight_months:'8 أشهر',nine_months:'9 أشهر',ten_months:'10 أشهر',eleven_months:'11 شهراً',twelve_months:'12 شهراً',yearly:'12 شهراً',permanent:'دائم',trial:'تصوير مؤقت'} as Record<string,string>)[code]??'باقة الهدية';
