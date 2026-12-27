import WebsiteChoice from './WebsiteChoice';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ArrowRight,Flag} from 'lucide-react';
import Turnstile from '../../agent-onboarding/Turnstile';
import {canonicalReportedAccount,reportEvidenceUrl,reportPlatforms,type ReportedAccount,type ReportPlatform} from '../../website-cms/accountReport';

const endpoint=(import.meta.env.DEV?location.origin:import.meta.env.VITE_SUPABASE_URL)+'/functions/v1/website-account-reports';
const messages:Record<string,string>={
 INPUT:'تأكد من رابط الحساب والمنصة والتفاصيل.',
 CHALLENGE:'أكمل التحقق ثم أعد المحاولة.',
 LIMIT:'وصلت بلاغات كثيرة خلال فترة قصيرة. حاول لاحقاً.',
 UNAVAILABLE:'استلام البلاغات غير متاح حالياً. حاول لاحقاً.',
};

export default function AccountReportForm({source,onBack}:{source?:ReportedAccount|null;onBack:()=>void}){
 const [account,setAccount]=useState(source?.url??''),[platform,setPlatform]=useState<ReportPlatform|''>(source?.platform??'');
 const [details,setDetails]=useState(''),[evidence,setEvidence]=useState(''),[contact,setContact]=useState('');
 const [token,setToken]=useState(''),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false);
 const [sent,setSent]=useState(false),[error,setError]=useState('');
 const pending=useRef<{body:string;id:string}>(undefined),request=useRef<AbortController>(undefined);
 const title=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{title.current?.focus({preventScroll:true});return()=>request.current?.abort();},[]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!token||request.current)return;
  const target=canonicalReportedAccount(account),proof=evidence.trim()?reportEvidenceUrl(evidence):'';
  if(!target||target.platform!==platform||proof===null||details.trim().length<15){
   setError('اكتب رابط الحساب بصيغة HTTPS، واختر المنصة المطابقة. اكتب تفاصيل توضّح ما لاحظته، وأضف رابط دليل صالحاً عند توفره.');return;
  }
  const input={account:target.url,platform,details:details.trim(),evidence:proof,contact:contact.trim()};
  const body=JSON.stringify(input);
  if(pending.current?.body!==body)pending.current={body,id:crypto.randomUUID()};
  const controller=new AbortController();request.current=controller;setBusy(true);setError('');
  try{
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...input,requestId:pending.current.id,token}),
    signal:AbortSignal.any([controller.signal,AbortSignal.timeout(22000)])});
   const result=await response.json();
   if(!response.ok||result.accepted!==true){setError(messages[result.error]??messages.UNAVAILABLE);return;}
   pending.current=undefined;setContact('');setDetails('');setEvidence('');setAccount('');setSent(true);
  }catch{if(!controller.signal.aborted)setError('تعذّر تأكيد الاستلام. أعد المحاولة.');}
  finally{request.current=undefined;if(!controller.signal.aborted){setBusy(false);setToken('');setAttempt(value=>value+1);}}
 }
 return <section className="omx-report" aria-labelledby="account-report-heading">
  <button type="button" className="omh-text-link" onClick={onBack} disabled={busy}><ArrowRight size={17} aria-hidden/> العودة إلى الدليل</button>
  <h3 id="account-report-heading" ref={title} tabIndex={-1}>الإبلاغ عن حساب</h3>
  {sent?<p className="of-feedback" role="status">وصل البلاغ. يراجعه فريق أمنية بسرية، ويتواصل معك عند الحاجة إذا تركت وسيلة تواصل.</p>:<>
   <p>إذا كان الحساب يعرض هدايا أمنية للبيع، أرسل ما لاحظته حتى نتحقق منه. تبقى بياناتك خاصة بالمؤسس.</p>
   <form onSubmit={submit} aria-busy={busy}>
    <fieldset disabled={busy}>
     <label>رابط الحساب<input type="url" required dir="ltr" maxLength={1000} value={account} onChange={event=>{
      const value=event.target.value;setAccount(value);const found=canonicalReportedAccount(value);if(found)setPlatform(found.platform);
     }} placeholder="https://…" autoComplete="off"/></label>
     <WebsiteChoice label="المنصة" value={platform} disabled={busy}
      options={Object.entries(reportPlatforms).map(([value,label])=>({value,label}))} onChange={value=>setPlatform(value as ReportPlatform)}/>
     <label>التفاصيل<textarea required minLength={15} maxLength={1500} rows={4} value={details} onChange={event=>setDetails(event.target.value)}
      placeholder="اشرح أين شاهدت عرض البيع وما الذي يحتاج إلى تحقق."/></label>
     <label>رابط الدليل <small>اختياري</small><input type="url" dir="ltr" maxLength={1000} value={evidence} onChange={event=>setEvidence(event.target.value)} placeholder="https://…" autoComplete="off"/></label>
     <label>وسيلة للتواصل معك <small>اختيارية</small><input maxLength={180} value={contact} onChange={event=>setContact(event.target.value)} autoComplete="off" aria-describedby="account-report-privacy"/></label>
     <p id="account-report-privacy">تُستخدم وسيلة التواصل للتحقق أو لمتابعة مكافأة يقرّرها المؤسس بعد المراجعة. تجنّب إدخال كلمات مرور أو بيانات دفع.</p>
    </fieldset>
    <Turnstile key={attempt} compact action="website_account_report" onToken={setToken} unavailable="التحقق غير متاح حالياً."/>
    {error&&<p role="alert">{error}</p>}
    <button className="omh-button" disabled={busy||!token}><Flag size={17} aria-hidden/> {busy?'جارٍ الإرسال…':'إرسال البلاغ'}</button>
   </form>
  </>}
 </section>;
}
