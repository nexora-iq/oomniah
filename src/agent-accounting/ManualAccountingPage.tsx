import {usePaymentWallet} from '../admin-finance/WalletContext';
import {useRef} from 'react';
import {authorityEnabled} from '../authority/client';
import type {FinanceRecordLink} from './manualApi';
import type {Filters} from './api';
import{useMemo}from'react';import{supabase}from'../supabase';
import{createManualAccountingApi,createProofApi}from'./manualApi';import{ManualAccounting}from'./ManualAccounting';
export default function ManualAccountingPage({administrator=false,initialSearch='',initialOrder,initialRecord}:{administrator?:boolean;initialSearch?:string;initialOrder?:string;initialRecord?:FinanceRecordLink}){
 const wallet=usePaymentWallet(),walletRef=useRef(wallet);walletRef.current=wallet;
 const enabled=authorityEnabled&&import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true';
 const api=useMemo(()=>{const revs=new Map<string,string>();const raw=createManualAccountingApi(async(n,a)=>{const args={...a};if(n==='oomniah_accounting_command_v2'&&['collect','settlement_apply','withdraw_pay'].includes(String(args.p_operation)))args.p_input={...(args.p_input as Record<string,unknown>),treasury_box_id:walletRef.current||null};return await supabase.rpc(n,args);},undefined,enabled);
  const proof=createProofApi(import.meta.env.VITE_ACCOUNTING_PROOF_API||'/functions/v1/manual-accounting-proofs',async()=>{const r=await supabase.auth.getSession();if(!r.data.session)throw Error('سجّل الدخول أولاً.');return r.data.session.access_token;},a=>{const r=revs.get(a);if(!r)throw Error('حدّث سياق الحساب أولاً.');return r;});
  return{...raw,...proof,async read(a:string,filters?:Filters){const s=await raw.read(a,filters);revs.set(a,s.actor_revision);return s;}};
 },[enabled]);
 return enabled?<ManualAccounting api={api} administrator={administrator} initialSearch={initialSearch} initialOrder={initialOrder} initialRecord={initialRecord}/>:<main dir="rtl"><h1>المحاسبة اليدوية غير مفعلة في هذه البيئة</h1><p>تحتاج هذه البيئة تهيئةً واعتماداً بعد الاختبار قبل إتاحة العمليات المالية.</p></main>;
}
