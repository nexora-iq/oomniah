import AdminSelect from '../admin-experience/AdminSelect';
import {useState} from 'react';
import type {RecordRow} from './api';
import {WalletSelect} from './WalletContext';
import {movesCash,reviewOperations} from './paymentReview';

export default function PaymentReviewFields({row,busy,allowedOperations}:{row:RecordRow;busy:boolean;allowedOperations?:string[]}){
 const options=reviewOperations(row).filter(([op])=>!allowedOperations||allowedOperations.includes(op)),[operation,setOperation]=useState(options[0]?.[0]??''),[wallet,setWallet]=useState('');
 const cash=movesCash(operation),failure=operation==='withdraw_fail';
 return <fieldset disabled={busy} style={{border:0,padding:0,minWidth:0}}>
  <label>القرار<AdminSelect name="operation" value={operation} onChange={e=>setOperation(e.target.value)}>{options.map(([key,label])=><option key={key} value={key}>{label}</option>)}</AdminSelect></label>
  {cash&&<><label>المبلغ الفعلي<input name="amount_iqd" inputMode="numeric" pattern="[1-9][0-9]*" defaultValue={row.remaining_iqd??row.amount_iqd} required/></label><WalletSelect value={wallet} onChange={setWallet} required/><input type="hidden" name="treasury_box_id" value={wallet}/></>}
  {cash&&row.kind==='fill'&&<label>وسيلة الدفع الفعلية<AdminSelect name="method"><option value="cash">كاش</option><option value="mastercard">ماستر كارد</option><option value="zaincash">زين كاش</option><option value="asia_balance">رصيد آسيا</option><option value="other">آخر</option></AdminSelect></label>}
  {(cash||failure)&&<label>{failure?'مرجع محاولة التحويل الفاشلة':'مرجع الحركة الفعلية'}<input name="reference" minLength={8} maxLength={160} required/></label>}
  {failure&&<p className="ad-warning">هذا القرار لا يسجل صرفاً أو حركة خزينة. يعيد حجز الطلب إلى الأرباح المتاحة مع الاحتفاظ بسجل المحاولة.</p>}
  <label>نتيجة المراجعة<textarea name="note" minLength={10} maxLength={500} required/></label>
  <label className="ad-check"><input type="checkbox" required/>{cash?'تحققت من المبلغ الفعلي والجهة والمحفظة.':'راجعت حالة الطلب وأؤكد القرار وأثره على حجز الأرباح أو التسديد.'}</label>
 </fieldset>;
}
