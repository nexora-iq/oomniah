import AdminSelect from '../admin-experience/AdminSelect';
import{supabase}from'../supabase';
import {createContext,useContext,useEffect,useState} from 'react';import {readFinance,type Wallet} from './api';import {useAuthoritySession} from '../authority/client';
export const WalletContext=createContext('');
export const usePaymentWallet=()=>useContext(WalletContext);
export function WalletSelect({value,onChange,disabled=false,required=true,cashOnly=false,excludeCash=false,method,includeUnavailable=false,label='المحفظة الفعلية',onSelect}:{value:string;onChange:(id:string)=>void;disabled?:boolean;required?:boolean;cashOnly?:boolean;excludeCash?:boolean;method?:string;includeUnavailable?:boolean;label?:string;onSelect?:(w:Wallet)=>void}){
 const a=useAuthoritySession(),[rows,setRows]=useState<Wallet[]>([]),[error,setError]=useState(''),[offset,setOffset]=useState(0),[more,setMore]=useState(false);
 const load=async(n:number)=>{try{const d=await readFinance(a?.revision??'','wallets',undefined,n);setRows(old=>n===0?d.rows.slice(0,50) as unknown as Wallet[]:[...old,...d.rows.slice(0,50) as unknown as Wallet[]]);setMore(d.has_more);setOffset(n);setError('');}catch(e){try{const r=await supabase.rpc('oomniah_finance_payment_sources_v1',{p_revision:a?.revision});if(r.error)throw e;setRows(r.data);setMore(false);setOffset(0);setError('');}catch{setError((e as Error).message);}}};
 useEffect(()=>{void load(0);},[a?.revision]);
 return <label>{label}<AdminSelect value={value} disabled={disabled} required={required} onChange={e=>{onChange(e.target.value);const w=rows.find(x=>x.id===e.target.value);if(w)onSelect?.(w);}}><option value="">اختر محفظة موثقة</option>{rows.filter(w=>(includeUnavailable||w.active&&(w.balance_iqd!==null||w.ready===true))&&(!cashOnly||w.method==='cash')&&(!excludeCash||w.method!=='cash')&&(!method||w.method===method)).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</AdminSelect>{more&&<button className="ap-button ap-quiet" type="button" onClick={()=>void load(offset+50)}>تحميل محافظ إضافية</button>}{error&&<span role="alert">{error} <button type="button" onClick={()=>void load(0)}>إعادة المحاولة</button></span>}</label>;
}
