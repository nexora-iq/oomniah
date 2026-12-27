import {authRequest} from '../authentication/api';
import {useEffect,useState} from 'react';
import {supabase} from '../supabase';
export default function AdminMfa({onVerified}:{onVerified:()=>void}){
 const [factor,setFactor]=useState(''),[qr,setQr]=useState(''),[code,setCode]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let stopped=false;void supabase.auth.mfa.listFactors().then(({data,error})=>{if(stopped)return;if(error)setNotice('تعذر قراءة عوامل التحقق.');else setFactor(data.totp.find(f=>f.status==='verified')?.id||'');});return()=>{stopped=true;};},[]);
 async function enroll(){setBusy(true);setNotice('');try{const data=await authRequest<{id:string;totp:{qr_code:string}}>('enroll',{});setFactor(data.id);setQr(data.totp.qr_code);}catch{setNotice('تعذر إعداد تطبيق المصادقة. أعد المحاولة.');}finally{setBusy(false);}}
 async function verify(){setBusy(true);try{const {error}=await supabase.auth.mfa.challengeAndVerify({factorId:factor,code});if(error)throw error;setQr('');setCode('');onVerified();}catch{setNotice('تعذر التحقق من الرمز. راجع الوقت والرمز ثم أعد المحاولة.');}finally{setBusy(false);}}
 return <section className="agent-card"><h3>تأكيد تطبيق المصادقة</h3>{!factor?<><p>اربط حسابك بتطبيق Google Authenticator أو تطبيق مصادقة متوافق.</p><button disabled={busy} onClick={()=>void enroll()}>{busy?'جارٍ إعداد المصادقة…':'إعداد تطبيق المصادقة'}</button></>:<form onSubmit={e=>{e.preventDefault();void verify();}}>{qr?<><p>افتح Google Authenticator على هاتفك، واضغط + ثم اختر «مسح رمز QR».</p><img src={qr} alt="رمز إعداد تطبيق المصادقة" style={{maxWidth:220}}/></>:<p>أدخل رمز أمنية الظاهر في تطبيق المصادقة على هاتفك.</p>}<label>رمز المصادقة<input value={code} onChange={e=>setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required maxLength={6}/></label><button disabled={busy}>تحقق ومتابعة</button></form>}{notice&&<p role="status">{notice}</p>}</section>;
}
