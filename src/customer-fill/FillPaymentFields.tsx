import {useState} from 'react';
import {WalletSelect} from '../admin-finance/WalletContext';

export default function FillPaymentFields({method,busy}:{method:string;busy:boolean}){
 const [wallet,setWallet]=useState('');
 return <fieldset disabled={busy}>
  <WalletSelect value={wallet} onChange={setWallet} method={method}/>
  <input type="hidden" name="treasury_box_id" value={wallet}/>
  <label>مرجع الحركة الفعلية<input name="reference" minLength={8} maxLength={160} required/></label>
 </fieldset>;
}
