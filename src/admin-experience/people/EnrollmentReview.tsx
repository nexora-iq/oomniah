import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Copy,Eye,IdCard,PlayCircle} from 'lucide-react';
import {agentApi,documentLabels,guardianEvidenceLabels} from '../../agent-onboarding/api';
import {useAuthoritySession} from '../../authority/client';
import {Button,Loading,Modal,Status} from '../ui';
import type {Application,Doc} from './AgentReview';

type Review={
 state:string;ready:boolean;eligible:boolean;can_correct:boolean;email:string|null;
 has_link_copy:boolean;invitation_id:string;guardian_email?:string;guardian_father?:string;guardian_state?:string;
 guardian_pending:boolean;reason?:string;
 agreement_accepted?:boolean;policy_version?:string;current_policy_version?:string;
 can_resume_link?:boolean;registered_as_minor?:boolean;required_documents?:string[];
};
type Preview={url:string;mime:string;title:string};

const fieldLabels:Record<string,string>={full_name:'الاسم الثلاثي',phone:'رقم الهاتف',...documentLabels};
const settled=(doc:Doc)=>doc.review_state==='accepted'&&!doc.replacement_required;
const ageLabel=(age:number)=>Number.isFinite(age)?age+' سنة':'—';

export default function EnrollmentReview({data,onChanged,reload}:{data:Application;onChanged?:()=>void;reload:()=>void}){
 const owner=useAuthoritySession()!;
 const [review,setReview]=useState<Review>(),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false),[panel,setPanel]=useState<'correct'|'guardian'>(),[preview,setPreview]=useState<Preview>();
 const [viewed,setViewed]=useState<string[]>([]),[refresh,setRefresh]=useState(0),[link,setLink]=useState('');
 const running=useRef(false),intent=useRef<{key:string;id:string}|undefined>(undefined);
 const scope={application_id:data.id,revision:owner.revision,expected_revision:data.review_revision};
 const current=data.documents.filter(doc=>doc.is_current!==false);
 const guardian=review?.registered_as_minor??(data.age<18||!!data.guardian_name);
 const proofs=data.guardian_case?.evidence||[];
 const documentsViewed=current.every(doc=>settled(doc)||viewed.includes(doc.id));
 const evidenceViewed=proofs.every(proof=>proof.state==='accepted'||viewed.includes(proof.id));
 useEffect(()=>{
  let active=true;
  void agentApi.call<Review>('/admin/enrollment/status',{application_id:data.id,revision:owner.revision}).then(result=>{
   if(active)setReview(result);
  }).catch(failure=>{if(active)setError(failure.message);});
  return()=>{active=false;};
 },[data.id,data.review_revision,owner.revision,refresh]);
 useEffect(()=>{
  if(!preview)return;
  const timer=setTimeout(()=>setPreview(undefined),30000);
  const hide=()=>{if(document.hidden)setPreview(undefined);};
  document.addEventListener('visibilitychange',hide);
  return()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',hide);URL.revokeObjectURL(preview.url);};
 },[preview]);

 async function perform(action:()=>Promise<void>){
  if(running.current)return;
  running.current=true;setError('');setBusy(true);
  try{await action();}
  catch(failure){setError((failure as Error).message);}
  finally{running.current=false;setBusy(false);}
 }
 function changed(){
  setRefresh(value=>value+1);reload();onChanged?.();
 }
 function decide(action:'approve'|'correct'|'guardian-channel',fields:Record<string,unknown>={}){
  const input={...scope,...fields,confirmed:true},key=JSON.stringify([action,input]);
  if(intent.current?.key!==key)intent.current={key,id:crypto.randomUUID()};
  const request_id=intent.current.id;
  void perform(async()=>{
   const response=await agentApi.call<{state?:string}>('/admin/enrollment/'+action,{...input,request_id});
   setPanel(undefined);intent.current=undefined;
   setNotice(action==='approve'?'اعتُمد الطلب. يُنشئ الوكيل حسابه من رابط التسجيل نفسه.':
    action==='correct'?response.state==='guardian_correction'?'حُفظ طلب تصحيح دليل الولي. أرسل الرابط نفسه إلى ولي الأمر للاستكمال.':
     'حُفظت ملاحظة التصحيح. يكمل الوكيل طلبه من الرابط نفسه.':'أُرسل رابط التسجيل نفسه إلى البريد المستقل المتحقق منه.');
   changed();
  });
 }
 function formAction(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const form=new FormData(event.currentTarget);
  if(panel==='correct'){
   const fields=form.getAll('fields');
   if(!fields.length){setError('حدّد الحقل أو المستمسك المطلوب تصحيحه.');return;}
   decide('correct',{reason:form.get('reason'),fields});
  }else{
   decide('guardian-channel',{email:form.get('email'),reference:form.get('reference'),verified:form.has('verified'),evidence:form.getAll('evidence')});
  }
 }
 function view(id:string,title:string,doc?:Doc){
  void perform(async()=>{
   const path=doc?'/admin/documents/view':'/admin/guardian/evidence/view';
   const input=doc?{document_id:id,document_version:doc.document_version,request_id:crypto.randomUUID()}:{id};
   const media=await agentApi.call<Blob>(path,{...scope,...input},{response:'blob'});
   setPreview({url:URL.createObjectURL(media),mime:media.type,title});
   setViewed(items=>items.includes(id)?items:[...items,id]);
  });
 }
 function copy(){
  void perform(async()=>{
   const result=await agentApi.call<{link:string}>('/admin/enrollment/link',{id:review?.invitation_id,revision:owner.revision});
   try{await navigator.clipboard.writeText(result.link);setNotice('تم نسخ رابط التسجيل.');}
   catch{setLink(result.link);}
  });
 }
 function resumeLink(){
  const key='resume:'+data.id;
  if(intent.current?.key!==key)intent.current={key,id:crypto.randomUUID()};
  const request_id=intent.current.id;
  void perform(async()=>{
   const result=await agentApi.call<{link:string}>('/admin/enrollment/resume-link',{...scope,request_id,confirmed:true});
   intent.current=undefined;
   setLink(result.link);setNotice('جهز رابط متابعة الطلب نفسه. أرسله إلى الوكيل لتأكيد بريده.');
   changed();
  });
 }
 const reviewState=review?.state==='approved'?'معتمد · بانتظار إنشاء الحساب':review?.state==='completed'?'مفعّل':
  data.state==='reupload_requested'?'بانتظار التصحيح':data.state==='provisioning'?'قيد استكمال المستمسكات':'بانتظار المراجعة';
 const missingDocuments=review?.required_documents?.filter(kind=>!current.some(doc=>doc.kind===kind&&!doc.replacement_required))??[];
 const currentAgreement=review?.agreement_accepted&&!!review.current_policy_version&&review.policy_version===review.current_policy_version;
 const missing=!review?null:review.state==='approved'||review.state==='completed'||review.state==='correction'?null:
  !data.email_verified_at?(review.can_resume_link?'جهّز رابط متابعة الطلب وأرسله للوكيل لتأكيد البريد المسجّل.':'على الوكيل تأكيد بريده من رابط التسجيل نفسه.'):
  !currentAgreement?'على الوكيل قبول نسخة الاتفاقية المنشورة من رابط التسجيل.':
  guardian&&!review.eligible?'يلزم اعتماد آلية أهلية القاصرين قبل موافقة الولي والتفعيل.':
  guardian&&review.guardian_state==='declined'?'رفض ولي الأمر الطلب. يبقى التفعيل متوقفاً.':
  guardian&&review.guardian_state==='correction'?'يلزم استكمال دليل موافقة ولي الأمر. أرسل له الرابط نفسه من هذا الملف.':
  guardian&&review.guardian_state!=='accepted'?'تنتظر الإدارة موافقة ولي الأمر عبر القناة المستقلة المتحقق منها.':
  missingDocuments.length?'المستمسكات المطلوبة: '+missingDocuments.map(kind=>documentLabels[kind]??kind).join('، '):
  !review.ready?'راجع حالة إرسال الطلب ثم حدّث التفاصيل.':
  !documentsViewed||!evidenceViewed?'افتح المستمسكات والأدلة التي لم تُعتمد بعد قبل تسجيل الموافقة.':null;
 const canSendGuardian=!!review?.eligible&&guardian&&!!data.email_verified_at&&review.has_link_copy&&
  !['accepted','declined'].includes(review.guardian_state||'');
 const facts=[
  ['البريد الإلكتروني',review?.email||'—'],['رقم الهاتف',data.phone],['تاريخ الميلاد',data.dob],['العمر',ageLabel(data.age)],
  ['نسبة الوكيل',data.agent_percent+'٪'],['النظام المالي',data.plan==='A'?'A · الوكيل يستلم':'B · أمنية تستلم'],
  ['تأكيد البريد',data.email_verified_at?'مؤكد':'بانتظار الوكيل'],
  ['الاتفاقية',currentAgreement?review?.policy_version+' · مقبولة':review?.agreement_accepted?'بانتظار قبول النسخة المنشورة':'بانتظار القبول'],
 ];

 return <section className="ap-form enrollment-review">
  <header><h3>{data.full_name}</h3><Status tone={review?.state==='approved'?'green':'amber'}>{reviewState}</Status></header>
  {!review&&!error&&<Loading/>}
  {missing&&<p className="enrollment-review-note" role="status">{missing}</p>}
  {guardian&&!review?.eligible&&review&&!data.email_verified_at&&<p>يبقى التفعيل بانتظار اعتماد آلية أهلية القاصرين وموافقة الولي. المستمسكات المقبولة محفوظة.</p>}
  {error&&!panel&&<div className="ap-error" role="alert">{error} <Button kind="quiet" onClick={changed}>تحديث التفاصيل</Button></div>}
  {notice&&<p className="ap-toast" role="status">{notice}</p>}
  <dl className="enrollment-review-facts">{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd><bdi>{value}</bdi></dd></div>)}</dl>
  <section><h4>مستمسكات الوكيل</h4><div className="enrollment-review-docs">
   {current.filter(doc=>doc.kind.startsWith('agent_')).map(doc=><Button kind="quiet" key={doc.id} disabled={busy}
    onClick={()=>view(doc.id,documentLabels[doc.kind],doc)}><IdCard size={23}/>{documentLabels[doc.kind]}<small>{settled(doc)?'مقبول':doc.replacement_required?'مطلوب تصحيح':viewed.includes(doc.id)?'تمت المعاينة':'معاينة'}</small></Button>)}
  </div></section>
  {guardian&&<section><h4>ولي الأمر والموافقة</h4>
   <dl className="enrollment-review-facts">
    {([['اسم الأب',review?.guardian_father],['اسم ولي الأمر',data.guardian_name],['الصفة',data.guardian_relationship],['رقم ولي الأمر',data.guardian_phone],
      ['بريد ولي الأمر',review?.guardian_email],['الاتفاقية',data.guardian_case?.version],
      ['حالة الموافقة',review?.guardian_state==='accepted'?'أُرسلت للمراجعة':review?.guardian_state==='declined'?'مرفوضة':review?.guardian_pending?'بانتظار ولي الأمر':'بانتظار الإرسال']] as const)
     .filter(([,value])=>value).map(([label,value])=><div key={label}><dt>{label}</dt><dd><bdi>{value}</bdi></dd></div>)}
   </dl>
   <div className="enrollment-review-docs">
    {current.filter(doc=>doc.kind.startsWith('guardian_')).map(doc=><Button kind="quiet" key={doc.id} disabled={busy}
     onClick={()=>view(doc.id,documentLabels[doc.kind],doc)}>{doc.kind==='guardian_consent_video'?<PlayCircle size={23}/>:<IdCard size={23}/>}
     {documentLabels[doc.kind]}<small>{settled(doc)?'مقبول':viewed.includes(doc.id)?'تمت المعاينة':'معاينة'}</small></Button>)}
    {proofs.map(proof=><Button kind="quiet" key={proof.id} disabled={busy} onClick={()=>view(proof.id,guardianEvidenceLabels[proof.kind])}>
     <Eye size={17}/>{guardianEvidenceLabels[proof.kind]}<small>{proof.state==='accepted'?'مقبول':viewed.includes(proof.id)?'تمت المعاينة':'معاينة'}</small></Button>)}
   </div>
   {canSendGuardian&&<Button kind="quiet" disabled={busy} onClick={()=>setPanel('guardian')}>إرسال رابط موافقة ولي الأمر</Button>}
  </section>}
  {review?.has_link_copy?<Button kind="quiet" disabled={busy} onClick={copy}><Copy size={16}/> نسخ رابط التسجيل</Button>:
   review?.can_resume_link?<Button disabled={busy} onClick={resumeLink}>{busy?'جارٍ تجهيز الرابط…':'تجهيز رابط متابعة الطلب'}</Button>:
   review&&!data.email_verified_at&&<p className="ap-muted">يستكمل الوكيل الطلب من رابط الدعوة الأصلي.</p>}
  {link&&<label>رابط التسجيل<input value={link} readOnly dir="ltr" onFocus={e=>e.target.select()}/></label>}
  {review?.reason&&<p className="enrollment-review-note">{review.reason}</p>}
  <div className="enrollment-review-decisions">
   <Button kind="danger" disabled={busy||!review?.can_correct} onClick={()=>{setError('');setPanel('correct');}}>غير موافق</Button>
   <Button disabled={busy||!review?.ready||!documentsViewed||!evidenceViewed||review.state==='approved'} onClick={()=>decide('approve')}>موافق</Button>
  </div>
  {panel&&<Modal title={panel==='correct'?'طلب تصحيح':'إرسال رابط موافقة ولي الأمر'} center closeDisabled={busy} onClose={()=>setPanel(undefined)}>
   <form className="ap-form" onSubmit={formAction}>
    {panel==='correct'?<>
     <label>سبب التصحيح الظاهر للوكيل<textarea name="reason" required minLength={3} maxLength={500} rows={3}/></label>
     <fieldset className="enrollment-correction-options"><legend>المطلوب تصحيحه</legend>
      {['full_name','phone',...current.filter(doc=>doc.kind!=='guardian_consent_video').map(doc=>doc.kind)].map(key=>
       <label className="ap-check" key={key}><input name="fields" value={key} type="checkbox"/>{fieldLabels[key]}</label>)}
      {review?.guardian_state==='accepted'&&current.some(doc=>doc.kind==='guardian_consent_video')&&<label className="ap-check">
       <input name="fields" value="guardian_consent_video" type="checkbox"/>فيديو موافقة ولي الأمر</label>}
      {review?.guardian_state==='accepted'&&proofs.map(proof=><label key={proof.id} className="ap-check">
       <input name="fields" value={'guardian_evidence:'+proof.id} type="checkbox"/>{guardianEvidenceLabels[proof.kind]}</label>)}
     </fieldset>
    </>:<>
     <label>بريد ولي الأمر المستقل<input name="email" required type="email" dir="ltr" defaultValue={review?.guardian_email} readOnly={!!review?.guardian_email}/></label>
     <label>مرجع التحقق المستقل من الهوية والصفة والقناة<input name="reference" required minLength={6} maxLength={240}/></label>
     <label className="ap-check"><input type="checkbox" name="verified" required/>تحققت بصورة مستقلة من هوية ولي الأمر وصفته وبريده.</label>
     {Object.entries(guardianEvidenceLabels).map(([kind,label])=><label className="ap-check" key={kind}><input type="checkbox" name="evidence" value={kind}/>{label}</label>)}
    </>}
    {error&&<p className="ap-error" role="alert">{error}</p>}
    <Button type="submit" disabled={busy}>{busy?'جارٍ الحفظ…':panel==='correct'?'إرسال طلب التصحيح':'إرسال الرابط'}</Button>
   </form>
  </Modal>}
  {preview&&<Modal title={preview.title} wide center onClose={()=>setPreview(undefined)}>
   {preview.mime.startsWith('video/')?<video className="enrollment-review-media" controls src={preview.url}/>:preview.mime==='application/pdf'?
    <iframe className="enrollment-review-pdf" src={preview.url} title={preview.title}/>:<img className="enrollment-review-media" src={preview.url} alt={preview.title}/>}
  </Modal>}
 </section>;
}
