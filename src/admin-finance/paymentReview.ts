import type {RecordRow} from './api';

export function reviewOperations(row:RecordRow):Array<[string,string]> {
 if(row.kind==='withdrawal')return row.state==='requested'
  ? [['withdraw_approve','اعتماد طلب السحب — دون صرف'],['withdraw_reject','رفض طلب السحب وإتاحة الأرباح']]
  : row.state==='approved'?[['withdraw_pay','تأكيد التحويل الفعلي'],['withdraw_fail','تعذر التحويل نهائياً وإعادة الأرباح المتاحة']]:[];
 if(row.kind==='settlement')return [['settlement_apply','تأكيد استلام التسديد الفعلي'],['settlement_reject','رفض إثبات التسديد']];
 return row.kind==='order'||row.kind==='fill'?[['collect','تأكيد القبض الفعلي'],['reject_payment','تعذر تأكيد القبض']]:[];
}
export const movesCash=(operation:string)=>['collect','settlement_apply','withdraw_pay'].includes(operation);
export function reviewInput(row:RecordRow,form:FormData){
 const op=String(form.get('operation'));
 if(!reviewOperations(row).some(([allowed])=>allowed===op))throw Error('قرار غير متاح لحالة العملية الحالية. حدّث السجل.');
 const input:Record<string,unknown>={[row.kind==='withdrawal'?'withdrawal_id':row.kind==='settlement'?'settlement_id':'order_id']:row.id};
 const note=String(form.get('note')??'');
 if(op==='reject_payment')input.note=note;
 else if(op.endsWith('_reject'))input.reason=note;
 else if(op!=='withdraw_approve'){
  Object.assign(input,{amount_iqd:op==='withdraw_fail'?row.amount_iqd:String(form.get('amount_iqd')),reference:String(form.get('reference')),review_note:note});
  if(op==='withdraw_fail')input.reason=note;
  if(movesCash(op))input.treasury_box_id=String(form.get('treasury_box_id'));
 }
 return {op,input};
}
