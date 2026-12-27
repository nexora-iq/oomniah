import {useEffect,useState} from 'react';
import {supabase} from '../supabase';
import {createProofApi} from '../agent-accounting/manualApi';
import {trustedProofUrl} from './proofUrl';
export default function FinancialProof({account,proof,revision,actor,buttonClassName='ad-button secondary'}:{account:string;proof:string;revision:string;actor:string;buttonClassName?:string}){
 const [url,setUrl]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let live=true,timer:ReturnType<typeof setTimeout>|undefined;setUrl('');setError('');setLoading(true);
  void Promise.resolve().then(()=>{
   const api=createProofApi(import.meta.env.VITE_ACCOUNTING_PROOF_API||'/functions/v1/manual-accounting-proofs',async()=>{const r=await supabase.auth.getSession();if(!r.data.session)throw Error('أعد تسجيل الدخول.');return r.data.session.access_token;},()=>revision);
   return api.proofUrl!(account,proof);
  }).then(value=>{const safe=trustedProofUrl(value,import.meta.env.VITE_SUPABASE_URL);if(live){setUrl(safe);timer=setTimeout(()=>{setUrl('');setError('انتهت مهلة عرض الإثبات. أعد تحميله عند الحاجة.');},25000);}}).catch(()=>{if(live)setError('تعذر عرض الإثبات الخاص. تحقق من الصلاحية أو أعد المحاولة.');}).finally(()=>{if(live)setLoading(false);});
  return()=>{live=false;if(timer)clearTimeout(timer);};
 },[account,proof,revision,actor,attempt]);
 return <section aria-label="إثبات التسديد"><h3>إثبات التسديد الخاص</h3>{loading&&<p role="status">جارٍ تحميل الإثبات…</p>}{url&&<img src={url} alt="صورة إثبات التسديد المقدمة للمراجعة" referrerPolicy="no-referrer" style={{display:'block',maxWidth:'100%',maxHeight:420,objectFit:'contain'}} onError={()=>{setUrl('');setError('تعذر تحميل صورة الإثبات، أو أن نوعه غير قابل لعرض الصور.');}}/>}{error&&<p role="alert">{error}</p>}<button type="button" className={buttonClassName} disabled={loading} onClick={()=>setAttempt(v=>v+1)}>إعادة تحميل الإثبات</button></section>;
}
