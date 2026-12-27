import DateField from '../admin-experience/DateField';
import AdminSelect from '../admin-experience/AdminSelect';
import {useState,type FormEvent} from 'react';
import {WalletSelect} from './WalletContext';
import {expectedCash,validateCash} from './cashWithdrawal';
import {baghdadDay} from '../superadmin-v2/dates';
import {money} from '../agent-workspace/format';
import type {Wallet} from './api';
export default function CashWithdrawalForm({selected,busy,error,onSubmit}:{selected?:Wallet;busy:boolean;error:string;onSubmit:(input:Record<string,unknown>)=>Promise<void>}){
 const initial=selected?.method!=='cash'?selected:undefined;
 const [source,setSource]=useState(initial?.id??''),[wallet,setWallet]=useState(initial),[destination,setDestination]=useState(''),[feeBox,setFeeBox]=useState(''),[external,setExternal]=useState(false);
 const [amount,setAmount]=useState(''),[fee,setFee]=useState('0'),[cash,setCash]=useState(''),[validation,setValidation]=useState('');
 function update(a:string,f:string,e:boolean){setAmount(a);setFee(f);setCash(expectedCash(a,f,e));setValidation('');}
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const message=validateCash({amount,fee,cash,available:wallet?.balance_iqd,externalFee:external});
  if(message||!source||!destination||source===destination||external&&(!feeBox||feeBox===source)){setValidation(message||'راجع المحفظة المصدر وصندوق الكاش ومصدر الرسوم.');return;}
  const f=new FormData(e.currentTarget);
  await onSubmit({box_id:source,destination_id:destination,fee_box_id:external?feeBox:source,amount_iqd:amount,fee_iqd:fee,cash_iqd:cash,
   day:String(f.get('day')),reference:String(f.get('reference')),note:String(f.get('note')),confirmed:true});
 }
 return <form className="ad-action-form" data-testid="cash-withdrawal" onSubmit={e=>void submit(e)}><fieldset disabled={busy}>
  <WalletSelect value={source} onChange={id=>{setSource(id);setWallet(undefined);update('','0',false);setExternal(false);setFeeBox('');}} onSelect={setWallet} excludeCash label="المحفظة الإلكترونية المصدر"/>
  <p>الرصيد الموثق المتاح: <strong>{money(wallet?.balance_iqd)}</strong>. يتحقق الخادم من الرصيد مجدداً قبل تنفيذ العملية.</p>
  <WalletSelect value={destination} onChange={setDestination} cashOnly label="صندوق الكاش المستلم"/>
  <label>إجمالي الخصم من المصدر<input name="amount_iqd" value={amount} onChange={e=>update(e.target.value,fee,external)} inputMode="numeric" pattern="[1-9][0-9]{0,14}" required/></label>
  <button type="button" className="ad-button secondary" disabled={!wallet?.balance_iqd||wallet.balance_iqd==='0'} onClick={()=>update(wallet?.balance_iqd??'',fee,external)}>سحب كامل الرصيد المتاح</button>
  <label>رسوم السحب الفعلية<input name="fee_iqd" value={fee} onChange={e=>update(amount,e.target.value,external)} inputMode="numeric" pattern="(0|[1-9][0-9]{0,14})" required/></label>
  <label>مصدر دفع الرسوم<AdminSelect name="fee_source" value={external?'external':'source'} onChange={e=>{const next=e.target.value==='external';setExternal(next);setFeeBox('');update(amount,fee,next);}}><option value="source">ضمن الخصم من المحفظة المصدر</option><option value="external">مدفوعة من رصيد صندوق آخر</option></AdminSelect></label>
  {external&&<WalletSelect value={feeBox} onChange={setFeeBox} label="الصندوق الذي دفع الرسوم من رصيده"/>}
  <label>الكاش الفعلي المستلم (قبل أي رسوم مدفوعة من صندوق آخر)<input name="cash_iqd" value={cash} onChange={e=>{setCash(e.target.value);setValidation('');}} inputMode="numeric" pattern="[1-9][0-9]{0,14}" required/></label>
  <p>المعادلة: {external?'خصم المصدر = الكاش المستلم، والرسوم قيد مصروف مستقل من الصندوق المحدد.':'خصم المصدر = الكاش المستلم + الرسوم.'} الرسوم تُسجل مرة واحدة. السحب ليس بيعاً أو إيراداً جديداً.</p>
  {external&&feeBox===destination&&<p>رسوم مدفوعة من صندوق الكاش: يضاف الكاش المستلم، ثم تُخصم الرسوم من رصيد الصندوق كحركة منفصلة. يجب أن يكون رصيده السابق كافياً وفق العقد الحالي.</p>}
  <label>تاريخ العملية<DateField name="day" type="date" defaultValue={baghdadDay()} max={baghdadDay()} required/></label>
  <label>المرجع<input name="reference" minLength={3} maxLength={120} required/></label><label>الملاحظات<textarea name="note" maxLength={500}/></label>
  <label className="ad-check"><input type="checkbox" required/>تحققت من السحب الفعلي والكاش المستلم والرسوم ومصدر دفعها.</label>
  {(validation||error)&&<p role="alert" className="ad-error">{validation||error}</p>}<button className="ad-button" disabled={busy}>{busy?'جارٍ التوثيق…':'تأكيد السحب إلى الكاش'}</button>
 </fieldset></form>;
}
