import {zone} from './dates';
export const counts=new Intl.NumberFormat('ar-IQ-u-nu-latn');
export const money=(value:string)=>counts.format(BigInt(value));
export const cashText=(amount:string|number|null|undefined)=>amount==null?'غير متاح':money(String(amount))+' د.ع';
const calendar=new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{timeZone:zone,day:'numeric',month:'short',year:'numeric'});
export const dateText=(date:string)=>calendar.format(new Date(date.length===10?date+'T12:00:00Z':date));
