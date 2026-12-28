import {useEffect,useRef,useState,type FormEvent} from 'react';
import {agentApi,guardianEvidenceLabels,type GuardianEvidenceKind} from '../../agent-onboarding/api';
import {useAuthoritySession} from '../../authority/client';
import {baghdadTime} from '../model';
import {Button,Modal} from '../ui';

export type GuardianCase={
 status:'prepared'|'sent'|'mail_failed'|'expired'|'accepted'|'declined'|'correction_requested';
 mail_at?:string;expires_at:string;responded_at?:string;version:string;terms_version:string;privacy_version:string;
 mechanism:string;email:string;reference:string;guardian_name:string;guardian_relationship:string;percent:number;
 video_id?:string;required:GuardianEvidenceKind[];correction_kind?:GuardianEvidenceKind;
 evidence:{id:string;kind:GuardianEvidenceKind;state:'pending'|'accepted'|'replacement_requested'}[];
};
const statuses={
 prepared:'جُهّز الرابط للإرسال',sent:'أُرسل الرابط إلى ولي الأمر',mail_failed:'تعذّر إرسال البريد',expired:'انتهت صلاحية الرابط',
 accepted:'أُرسلت الموافقة للمراجعة',declined:'رفض ولي الأمر الطلب',correction_requested:'طُلب تصحيح دليل',
};
const kinds=Object.keys(guardianEvidenceLabels) as GuardianEvidenceKind[];

export default function GuardianElectronicRequest({application,revision,record,eligible,canSend,canReview,approved,videoNeedsReplacement,onChanged}:{
 application:string;revision:string;record?:GuardianCase|null;eligible:boolean;canSend:boolean;canReview:boolean;
 approved:boolean;videoNeedsReplacement:boolean;onChanged:()=>void;
}){
 const authority=useAuthoritySession()!;
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [issueOpen,setIssueOpen]=useState(false),[preview,setPreview]=useState<{url:string;pdf:boolean}>();
 const request=useRef<{data:string;id:string}|null>(null),locked=useRef(false);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.url);},[preview]);
 const canIssue=canSend&&!approved&&record?.status!=='declined'&&(record?.status!=='accepted'||videoNeedsReplacement);
 const scope={application_id:application,revision:authority.revision,expected_revision:revision};

 async function perform(action:()=>Promise<void>){
  if(locked.current)return;
  locked.current=true;setBusy(true);setError('');setNotice('');
  try{await action();}
  catch(failure){setError((failure as Error).message);}
  finally{locked.current=false;setBusy(false);}
 }
 function dispatch(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  const input={...scope,email:String(data.get('email')??'').trim().toLowerCase(),
   verification_reference:String(data.get('reference')??'').trim(),verified:data.has('verified'),evidence:data.getAll('evidence')};
  const encoded=JSON.stringify(input);
  if(request.current?.data!==encoded)request.current={data:encoded,id:crypto.randomUUID()};
  const id=request.current.id;
  void perform(async()=>{
   await agentApi.call('/admin/guardian/electronic',{...input,request_id:id});
   setIssueOpen(false);request.current=null;
   setNotice('أُرسل رابط الموافقة إلى البريد المتحقق منه.');
   onChanged();
  });
 }
 function view(id:string){
  void perform(async()=>{
   const media=await agentApi.call<Blob>('/admin/guardian/evidence/view',{...scope,id},{response:'blob'});
   setPreview({url:URL.createObjectURL(media),pdf:media.type==='application/pdf'});
  });
 }
 function review(id:string,decision:'accepted'|'replacement_requested'){
  void perform(async()=>{
   await agentApi.call('/admin/guardian/evidence/review',{...scope,id,decision});
   setNotice(decision==='accepted'?'اعتمد الدليل الحالي.':'سُجل طلب التصحيح. أرسل رابط استكمال إلى ولي الأمر.');
   onChanged();
  });
 }

 return <div className="ap-form">
  <p role="status">{approved?'اعتمدت إدارة أمنية الموافقة والأدلة.':record?statuses[record.status]:'لم يُرسل رابط موافقة بعد.'}</p>
  {!eligible&&<p>يلزم اعتماد الإجراء القانوني ونطاق العمر والأدلة المطلوبة، وقبول الاتفاقية الحالية بالنظام B.</p>}
  {eligible&&!canSend&&!record&&<p>أرسل الطلب للمراجعة واعتمد هوية ولي الأمر ووجهي مستمسكه قبل إرسال الرابط.</p>}
  {record&&<>
   <dl className="ap-link-facts">
    <div><dt>بريد ولي الأمر المتحقق منه</dt><dd><bdi>{record.email}</bdi></dd></div>
    <div><dt>مرجع إثبات الهوية والصفة</dt><dd><bdi>{record.reference}</bdi></dd></div>
    <div><dt>نسخة الاتفاقية والآلية</dt><dd><bdi>{record.version} · {record.mechanism}</bdi></dd></div>
    <div><dt>الشروط والخصوصية</dt><dd><bdi>{record.terms_version} · {record.privacy_version}</bdi></dd></div>
    <div><dt>النظام والحصة</dt><dd><bdi>B · {record.percent}٪</bdi></dd></div>
    {record.mail_at&&<div><dt>وقت الإرسال</dt><dd>{baghdadTime(record.mail_at)}</dd></div>}
    {record.responded_at&&<div><dt>وقت القرار</dt><dd>{baghdadTime(record.responded_at)}</dd></div>}
    {!record.responded_at&&<div><dt>انتهاء الرابط</dt><dd>{baghdadTime(record.expires_at)}</dd></div>}
   </dl>
   {!record.video_id&&record.status!=='declined'&&<p>فيديو ولي الأمر بانتظار الرفع.</p>}
   {record.required.map(kind=>{
    const evidence=record.evidence.find(item=>item.kind===kind);
    return <section key={kind} className="ap-card">
     <h4>{guardianEvidenceLabels[kind]}</h4>
     <p>{!evidence?'مطلوب الرفع':evidence.state==='accepted'?'مقبول':evidence.state==='replacement_requested'?'مطلوب استبدال النسخة':'بانتظار المراجعة'}</p>
     {evidence&&<div className="ap-actions">
      <Button kind="quiet" disabled={busy} onClick={()=>view(evidence.id)}>معاينة الدليل</Button>
      {canReview&&!approved&&record.responded_at&&record.status!=='declined'&&evidence.state!=='replacement_requested'&&<>
       {evidence.state!=='accepted'&&<Button kind="quiet" disabled={busy} onClick={()=>review(evidence.id,'accepted')}>اعتماد الدليل</Button>}
       <Button kind="quiet" disabled={busy} onClick={()=>review(evidence.id,'replacement_requested')}>طلب دليل مصحح</Button>
      </>}
     </div>}
    </section>;
   })}
  </>}
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {canIssue&&!issueOpen&&<Button kind="quiet" onClick={()=>setIssueOpen(true)}>
   {record&&record.status!=='mail_failed'?'إرسال رابط موافقة ولي الأمر مجددًا':'إرسال رابط موافقة ولي الأمر'}
  </Button>}
  {canIssue&&issueOpen&&<form className="ap-form" onSubmit={dispatch}>
   <label>بريد ولي الأمر المتحقق منه<input name="email" type="email" dir="ltr" required maxLength={254} defaultValue={record?.email}/></label>
   <label>مرجع التحقق من الهوية والصفة والبريد<input name="reference" required minLength={6} maxLength={160} defaultValue={record?.reference}/></label>
   <fieldset><legend>أدلة إضافية مطلوبة لهذه الحالة</legend>
    {kinds.map(kind=><label className="ap-check" key={kind}><input name="evidence" type="checkbox" value={kind}
     defaultChecked={record?.required.includes(kind)}/>{guardianEvidenceLabels[kind]}</label>)}
   </fieldset>
   <label className="ap-check"><input name="verified" type="checkbox" required/>تحققت بصورة مستقلة من هوية ولي الأمر وصفته وبريده.</label>
   <div className="ap-actions"><Button type="submit" busy={busy}>إرسال رابط موافقة ولي الأمر</Button>
    <Button type="button" kind="quiet" disabled={busy} onClick={()=>setIssueOpen(false)}>إلغاء</Button></div>
  </form>}
  {preview&&<Modal title="معاينة دليل ولي الأمر" onClose={()=>setPreview(undefined)}>
   {preview.pdf?<a className="ap-button" href={preview.url} download="oomniah-guardian-document.pdf">تنزيل المستند للمعاينة</a>:
    <img className="ap-private-image" src={preview.url} alt="دليل ولي الأمر الخاص"/>}
  </Modal>}
 </div>;
}
