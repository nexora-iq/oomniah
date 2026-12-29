import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {FileUp} from 'lucide-react';
import {agentApi,guardianEvidenceLabels,prepareDocument,type AgentApi,type GuardianEvidenceKind} from './api';
import {latinDigits} from '../shared/contactValidation';

type Decision='accepted'|'declined';
type ConsentDetails={
 application_id:string;applicant_name:string;guardian_name:string;guardian_relationship:string;
 version:string;text:string;terms_version:string;privacy_version:string;financial_contract:string;
 mechanism_version:string;plan:'B';percent:number;required:GuardianEvidenceKind[];video_present:boolean;uploaded:GuardianEvidenceKind[];
};
type Receipt=ConsentDetails&{
 consent_id:string;date:string;decision:Decision;
 video:{id:string;version:number;sha256:string}|null;
 evidence:{id:string;kind:GuardianEvidenceKind;sha256:string}[];
};

export default function GuardianConsent({token,api=agentApi,sameLink=false}:{token:string;api?:AgentApi;sameLink?:boolean}){
 const [challenge,setChallenge]=useState(false),[review,setReview]=useState<ConsentDetails>(),[session,setSession]=useState('');
 const [receipt,setReceipt]=useState<Receipt>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [confirmed,setConfirmed]=useState(false),[code,setCode]=useState('');
 const [email,setEmail]=useState('');
 const running=useRef(false);
 useEffect(()=>{if(!sameLink)history.replaceState(history.state,'',location.pathname);},[sameLink]);

 async function perform(action:()=>Promise<void>){
  if(running.current)return;
  running.current=true;setBusy(true);setError('');
  try{await action();}
  catch(failure){setError((failure as Error).message);}
  finally{running.current=false;setBusy(false);}
 }
 function sendCode(){
  void perform(async()=>{
   await api.call(sameLink?'/enrollment/guardian/challenge':'/guardian/challenge',{token,email});
   setChallenge(true);setCode('');
  });
 }
 function verify(){
  void perform(async()=>{
   const verified=await api.call<{session:string}>(sameLink?'/enrollment/guardian/verify':'/guardian/verify',{token,email,code});
   setSession(verified.session);setCode('');
   setReview(await api.call<ConsentDetails>('/guardian/open',{session:verified.session}));
  });
 }
 function upload(kind:GuardianEvidenceKind|'guardian_consent_video',file:File){
  void perform(async()=>{
   const video=kind==='guardian_consent_video',pdf=!video&&file.type==='application/pdf';
   if(video&&(!['video/mp4','video/webm'].includes(file.type)||file.size>20*1024*1024))throw Error('اختر فيديو MP4 أو WebM بحجم أقصى 20 MiB.');
   if(pdf&&file.size>5*1024*1024)throw Error('اختر ملف PDF بحجم أقصى 5 MiB.');
   const body=video||pdf?file:await prepareDocument(file);
   await api.call('/guardian/evidence',undefined,{body,kind,capability:session,mime:body.type});
   setReview(current=>current&&(kind==='guardian_consent_video'?{...current,video_present:true}:{...current,uploaded:[...current.uploaded,kind]}));
  });
 }
 function respond(decision:Decision){
  if(!review||!confirmed)return;
  void perform(async()=>{
   const result=await api.call<{receipt:Receipt}>('/guardian/respond',{session,version:review.version,decision,confirmed});
   setReceipt(result.receipt);
  });
 }
 function downloadReceipt(record:Receipt){
  const content=[
   'أمنية | موافقة ولي الأمر',record.decision==='accepted'?'موافقة أُرسلت للمراجعة':'قرار رفض',
   'مرجع الموافقة '+record.consent_id,'مرجع الطلب '+record.application_id,'تاريخ القرار '+record.date,
   'اسم الوكيل '+record.applicant_name,'ولي الأمر '+record.guardian_name,'الصفة '+record.guardian_relationship,
   'النظام B · حصة الوكيل '+record.percent+'٪','أمنية تستلم مبالغ الزبائن وتحتسب حصة الوكيل. الانضمام دون رسوم تسجيل أو اشتراك.',
   'إصدار الاتفاقية '+record.version,'إصدار الشروط '+record.terms_version,'إصدار الخصوصية '+record.privacy_version,
   'إصدار العقد المالي '+record.financial_contract,'إصدار الآلية '+record.mechanism_version,record.text,
   ...(record.video?['مرجع الفيديو '+record.video.id,'بصمة الفيديو '+record.video.sha256]:[]),
   ...record.evidence.map(item=>guardianEvidenceLabels[item.kind]+' · '+item.id+' · '+item.sha256),
   'تراجع إدارة أمنية الأدلة والأذونات المطلوبة قبل الاعتماد.',
  ].join('\n');
  const url=URL.createObjectURL(new Blob(['\ufeff',content],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download='OOMNIA-guardian-'+record.consent_id+'.txt';link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),10000);
 }
 const complete=review?.video_present&&review.required.every(kind=>review.uploaded.includes(kind));

 return <section className="agent-card agent-guardian">
  {error&&<p role="alert" className="agent-warning">{error}</p>}
  {receipt?<div className="agent-guardian-receipt">
   <h2 role="status">{receipt.decision==='accepted'?'تم إرسال موافقتك بنجاح، وستراجعها إدارة أمنية':'تم تسجيل رفضك للطلب'}</h2>
   <p>مرجع القرار <bdi>{receipt.consent_id}</bdi></p>
   <button type="button" onClick={()=>downloadReceipt(receipt)}>تنزيل نسخة من القرار</button>
  </div>:review?<div className="agent-guardian-content">
   <dl className="agent-guardian-facts">
    <div><dt>اسم الوكيل</dt><dd>{review.applicant_name}</dd></div>
    <div><dt>اسم ولي الأمر</dt><dd>{review.guardian_name}</dd></div>
    <div><dt>الصفة</dt><dd>{review.guardian_relationship}</dd></div>
    <div><dt>نظام العمل</dt><dd><bdi>B</bdi> · أمنية تستلم مبالغ الزبائن</dd></div>
    <div><dt>حصة الوكيل</dt><dd><bdi>{review.percent}٪</bdi></dd></div>
    <div><dt>حصة أمنية</dt><dd><bdi>{100-review.percent}٪</bdi></dd></div>
   </dl>
   <div className="agent-guardian-terms">
    <details><summary>قراءة اتفاقية الوكالة <bdi>{review.version}</bdi></summary><p>{review.text}</p></details>
    <p>تحتسب أمنية حصة الوكيل وفق النسبة المتفق عليها، وتُستحق وفق العقد المالي بعد إصدار الطلب وتأكيد الدفع. الانضمام دون رسوم تسجيل أو اشتراك.</p>
    <p><Link to={'/agents/terms?version='+encodeURIComponent(review.terms_version)} target="_blank" rel="noopener noreferrer">الشروط والأحكام</Link>
     {' · '}<Link to={'/agents/privacy?version='+encodeURIComponent(review.privacy_version)} target="_blank" rel="noopener noreferrer">سياسة الخصوصية</Link></p>
    <small>الإصدار <bdi>{review.version}</bdi> · العقد المالي <bdi>{review.financial_contract}</bdi></small>
   </div>
   <div>
    <h2>دليل الموافقة</h2>
    <p>ترفق المستندات أو الأذونات التي تتطلبها حالتك. تراجع الإدارة الدليل والتوقيع الرسمي عند انطباقه.</p>
    {(['guardian_consent_video',...review.required] as const).map(kind=>{
     const video=kind==='guardian_consent_video',saved=video?review.video_present:review.uploaded.includes(kind);
     return <label key={kind} className="agent-upload enrollment-upload"><FileUp size={22} aria-hidden="true"/>{video?'إرفاق فيديو الموافقة':guardianEvidenceLabels[kind]}
      {saved?<small>حُفظ في الطلب</small>:<>
       <small>{video?'MP4 أو WebM حتى 20 MiB':'PDF أو صورة واضحة حتى 5 MiB'}</small>
       <input type="file" disabled={busy} accept={video?'video/mp4,video/webm':'application/pdf,image/png,image/jpeg'}
        onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)upload(kind,file);}}/>
      </>}
     </label>;
    })}
   </div>
   <label className="agent-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
    اطّلعت على الاتفاقية والتزاماتها وأقر بأنني ولي الأمر القانوني، وأتخذ هذا القرار بنفسي.</label>
   <div className="agent-actions">
    <button className="enrollment-primary" type="button" disabled={busy||!confirmed||!complete} onClick={()=>respond('accepted')}>إرسال الموافقة</button>
    <button className="enrollment-quiet" type="button" disabled={busy||!confirmed} onClick={()=>respond('declined')}>لا أوافق</button>
   </div>
  </div>:session?<button type="button" disabled={busy} onClick={()=>void perform(async()=>{setReview(await api.call('/guardian/open',{session}));})}>إعادة تحميل تفاصيل الموافقة</button>:
   <div className="agent-guardian-start">
    <h2>التحقق من بريد ولي الأمر</h2>
    <p>سنرسل رمزًا إلى البريد الذي تحققت منه إدارة أمنية.</p>
    {sameLink&&<label>بريد ولي الأمر<input type="email" dir="ltr" autoComplete="email" maxLength={254} disabled={busy||challenge}
     required value={email} onChange={e=>setEmail(e.target.value)}/></label>}
    {challenge&&<form onSubmit={e=>{e.preventDefault();verify();}}>
     <label>رمز التحقق<input value={code} onChange={e=>setCode(latinDigits(e.target.value).replace(/\D/g,'').slice(0,6))} dir="ltr"
      maxLength={6} inputMode="numeric" autoComplete="one-time-code" required/></label>
     <button disabled={busy||code.trim().length!==6}>تأكيد الرمز</button>
    </form>}
    <button type="button" className={challenge?'secondary':undefined} disabled={busy||sameLink&&!email.includes('@')} onClick={sendCode}>{challenge?'إعادة إرسال الرمز':'إرسال رمز التحقق'}</button>
   </div>}
 </section>;
}

