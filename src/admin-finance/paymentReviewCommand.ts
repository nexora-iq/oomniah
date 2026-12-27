import type {RecordRow} from './api.ts';
import {reviewInput} from './paymentReview.ts';
import {intentStore} from '../issuance/intentStore.ts';
type Transport=(name:string,args:Record<string,unknown>)=>Promise<Record<string,unknown>>;
/** One command adapter for the existing finance screen and operations center. */
export async function submitPaymentReview(row:RecordRow,form:FormData,actor:string,transport:Transport,storage:Storage){
 const {op,input}=reviewInput(row,form),store=intentStore(storage,'oomniah:admin-payment:'+actor+':'+row.id);
 try{
  const id=await store.save(crypto.randomUUID(),{op,...input},op);
  const account=await transport('oomniah_accounting_read_v2',{p_account_id:row.account_id});
  if(row.kind==='fill')await transport('oomniah_fill_finance_command_v1',{p_account:row.account_id,p_fill:row.id,p_revision:account.actor_revision,p_request:id,p_action:op==='reject_payment'?'reject_payment':'receive',p_input:op==='reject_payment'?{note:String(form.get('note'))}:{amount_iqd:input.amount_iqd,reference:input.reference,note:input.review_note,method:String(form.get('method')),treasury_box_id:input.treasury_box_id}});
  else if(op==='reject_payment'&&row.kind==='order')await transport('oomniah_agent_payment_review_v1',{p_order:row.id,p_revision:account.actor_revision,p_agent_revision:account.agent_revision,p_request:id,p_reason:input.note});
  else await transport('oomniah_accounting_command_v2',{p_account_id:row.account_id,p_actor_revision:account.actor_revision,p_agent_revision:account.agent_revision,p_request_id:id,p_operation:op,p_input:input});
  store.clear();return op;
 }catch(error){if((error as {definitiveRollback?:boolean}).definitiveRollback)store.clear();throw error;}
}
