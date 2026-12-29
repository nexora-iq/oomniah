import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Check,Eye,RotateCcw} from 'lucide-react';
import {agentApi} from '../../agent-onboarding/api';
import {useAuthoritySession} from '../../authority/client';
import FinancialBinding from '../../agent-accounting/FinancialBinding';
import {Button,Card,Contacts,Empty,ErrorState,Loading,Modal,Table} from '../ui';
import {baghdadTime} from '../model';
import {call,command} from './api';
import {ApplicantSummary,ReviewDocument,ReviewRequirements} from './AgentReviewLayout';
import GuardianElectronicRequest,{type GuardianCase} from './GuardianElectronicRequest';
import PreaccountApproval from './PreaccountApproval';
import PreaccountResumeAction from './PreaccountResumeAction';
import AdminSelect from '../AdminSelect';
import EnrollmentReview from './EnrollmentReview';

export type Doc={id:string;kind:string;document_version:number;review_state:string;replacement_required:boolean;is_current?:boolean;uploaded_at?:string;reviewed_at?:string;reviewer_name?:string};
export type Application={
 id:string;user_id:string|null;full_name:string;age:number;dob:string;phone:string;state:string;
 review_revision:string;branch_id:string|null;plan:string;agent_percent:string;can_review:boolean;can_approve:boolean;
 email_verified_at?:string;manual_identity_state:string;guardian_manual_identity_state:string;guardian_manual_consent_state:string;
 guardian_case?:GuardianCase|null;status_only?:boolean;minor_mechanism?:{approved:boolean};guardian_electronic_available?:boolean;guardian_electronic_accepted?:boolean;fixed_plan?:'A'|'B'|null;guardian_name?:string;guardian_phone?:string;guardian_relationship?:string;
 activation_blockers:string[];documents:Doc[];history:{kind:string;decision:string;created_at:string;actor_name?:string}[];
};
type ReviewAction={action:string;extra:Record<string,unknown>;title:string;message?:boolean};
const blockers:Record<string,string>={
 EMAIL_UNCONFIRMED:'تأكيد البريد من صاحبه',
 ACCOUNT_BLOCKED:'إتاحة الحساب بعد إعداده',
 AGREEMENT_NOT_APPROVED:'اعتماد نسخة اتفاقية الوكالة وتسجيل موافقة الوكيل عليها',
 DOCUMENTS_INCOMPLETE:'اعتماد المستمسكات الحالية المطلوبة',
 MANUAL_IDENTITY_INCOMPLETE:'اعتماد هوية الوكيل',
 GUARDIAN_IDENTITY_INCOMPLETE:'اعتماد هوية ولي الأمر',
 MINOR_LEGAL_MECHANISM_NOT_APPROVED:'اعتماد آلية الموافقة المستقلة لولي الأمر في اتفاقية الوكالة',
 LEGAL_CONSENT_POLICY_NOT_APPROVED:'توثيق واعتماد إجراءات الموافقة المستقلة لولي الأمر',
 GUARDIAN_ELECTRONIC_CONSENT_REQUIRED:'استلام موافقة ولي الأمر واعتماد الفيديو والأدلة المطلوبة',
 GUARDIAN_INDEPENDENT_CONSENT_MISSING:'إثبات موافقة ولي الأمر المستقلة واعتماد مستندها',
 ADULT_RECONSENT_REQUIRED:'تسجيل موافقة جديدة للوكيل بعد بلوغ سن الرشد',
};
const states:Record<string,string>={
 provisioning:'المستمسكات قيد الاستكمال',submitted:'أُرسل للمراجعة',account_bound:'أُعد الحساب',resubmission_authorized:'أُصدر رابط استكمال',
 accepted:'مقبول',approved:'معتمدة',rejected:'مرفوض',pending_review:'بانتظار المراجعة',pending_admin_approval:'بانتظار الاعتماد',
 reupload_requested:'مطلوب استكمال',active:'مفعّل',suspended:'موقوف',superseded:'نسخة سابقة',
};
const reviewable=['provisioning','pending_admin_approval','reupload_requested','active'];
const finalReview=['pending_admin_approval','reupload_requested'];
const currentDoc=(doc:Doc)=>doc.is_current!==false;
const acceptedDoc=(doc:Doc)=>doc.review_state==='accepted'&&!doc.replacement_required;

export default function AgentReview({application,onChanged,compact=false,mode='all'}:{
 application:string;onChanged?:()=>void;compact?:boolean;mode?:'all'|'documents'|'agreement';
}){
 const authority=useAuthoritySession()!;
 const showDocs=mode!=='agreement',showAgreement=mode!=='documents';
 const inFlight=useRef(false),intent=useRef<{payload:string;id:string}|null>(null);
 const [data,setData]=useState<Application>(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [retry,setRetry]=useState(0),[preview,setPreview]=useState<{url:string;video:boolean}>();
 const [confirm,setConfirm]=useState<ReviewAction>();
 const load=()=>agentApi.call<Application>('/admin/application/details',{application_id:application});
 useEffect(()=>{
  let live=true;
  setError('');
  void load().then(detail=>{if(live)setData(detail);},error=>{if(live)setError(error.message);});
  return()=>{live=false;};
 // Application and authority revision govern the review snapshot.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[application,retry,authority.revision]);
 useEffect(()=>{
  if(!preview)return;
  const timer=setTimeout(()=>setPreview(undefined),30000);
  const hide=()=>{if(document.hidden)setPreview(undefined);};
  document.addEventListener('visibilitychange',hide);
  return()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',hide);URL.revokeObjectURL(preview.url);};
 },[preview]);

 function select(action:ReviewAction){
  setError('');setNotice('');setConfirm(action);intent.current=null;
 }
 async function act(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!data||!confirm||inFlight.current)return;
  const input={application_id:application,expected_revision:data.review_revision,confirmed:true,
   ...(confirm.action==='approve'&&data.branch_id?{branch_id:data.branch_id}:{}),...confirm.extra,
   message:String(new FormData(event.currentTarget).get('message')??'').trim()};
  const payload=JSON.stringify([confirm.action,input]);
  if(intent.current?.payload!==payload)intent.current={payload,id:crypto.randomUUID()};
  inFlight.current=true;setBusy(true);setError('');
  try{
   await call('oomniah_admin_review_action_v2',{p_revision:authority.revision,p_action:confirm.action,
    p_data:{...input,request_id:intent.current.id}});
   setConfirm(undefined);intent.current=null;
   if(confirm.action==='document_review'){
    setData({...data,documents:data.documents.map(doc=>doc.id===confirm.extra.document_id
     ?{...doc,review_state:confirm.extra.decision==='accepted'?'accepted':'rejected',replacement_required:confirm.extra.decision!=='accepted'}:doc)});
   }
   // The write succeeded. A brief refresh failure must never invite a second decision.
   if(confirm.action==='approve')setNotice('تم تفعيل حساب الوكيل.');
   else setNotice(confirm.action==='document_review'&&confirm.extra.decision==='accepted'?'اعتُمد المستمسك الحالي.':'حُفظ قرار المراجعة.');
   onChanged?.();
   try{setData(await load());}catch{setError('حُفظ القرار. حدّث التفاصيل لجلب حالة الطلب.');}
  }catch(failure){setError((failure as Error).message);}
  finally{inFlight.current=false;setBusy(false);}
 }
 async function view(doc:Doc){
  if(!data||inFlight.current)return;
  inFlight.current=true;setBusy(true);setError('');
  try{
   const media=await agentApi.call<Blob>('/admin/documents/view',{application_id:application,expected_revision:data.review_revision,
    document_id:doc.id,document_version:doc.document_version,request_id:crypto.randomUUID()},{response:'blob'});
   setPreview({url:URL.createObjectURL(media),video:media.type.startsWith('video/')});
  }catch(failure){setError((failure as Error).message);}
  finally{inFlight.current=false;setBusy(false);}
 }

 if(data?.status_only)return <Card><h3>{data.full_name}</h3><p>{states[data.state]??'قيد الإكمال'}</p></Card>;
 if(data&&!data.user_id&&authority.owner&&mode==='all'){
  return <EnrollmentReview key={data.id} data={data} reload={()=>setRetry(value=>value+1)} onChanged={onChanged}/>;
 }
 const pending=data&&finalReview.includes(data.state);
 const minors=data&&data.age<18;
 const consentReady=data&&minors&&data.minor_mechanism?.approved
  &&!data.activation_blockers.some(item=>['MINOR_LEGAL_MECHANISM_NOT_APPROVED','LEGAL_CONSENT_POLICY_NOT_APPROVED'].includes(item));
 const current=data?.documents.filter(currentDoc)??[];
 const guardianVideo=current.find(doc=>doc.kind==='guardian_consent_video');
 const guardianIdentityReady=['guardian_identity_front','guardian_identity_back'].every(kind=>current.some(doc=>doc.kind===kind&&acceptedDoc(doc)));
 const refreshReview=()=>{setRetry(value=>value+1);onChanged?.();};
 const agentKinds=['agent_identity_front','agent_identity_back',...(data?.plan==='A'?['agent_additional_proof']:[])];
 const identityDocsAccepted=agentKinds.every(kind=>current.some(doc=>doc.kind===kind&&acceptedDoc(doc)));
 const canPrepare=data?.can_approve&&data.state==='pending_admin_approval'&&!data.user_id
  &&data.activation_blockers.every(item=>['EMAIL_UNCONFIRMED','ACCOUNT_BLOCKED'].includes(item));
 return <section className="ap-form ap-agent-review">
  {error&&!confirm&&<ErrorState message={error} retry={()=>setRetry(n=>n+1)}/>}
  {!data&&!error&&<Loading/>}
  {notice&&<p className="ap-toast" role="status">{notice}</p>}
  {data&&<>
   <ApplicantSummary data={data} state={states[data.state]??'قيد الإكمال'}/>
   <ReviewRequirements items={data.activation_blockers.map(key=>blockers[key]??'متطلب اعتماد يحتاج مراجعة')}/>
   {showDocs&&<>
    <div className="ap-doc-grid">{data.documents.map(doc=><ReviewDocument key={doc.id} document={doc}
      state={doc.replacement_required?'مطلوب تحديث':states[doc.review_state]??'قيد المراجعة'}>
     <div className="ap-actions">
      {data.can_review&&currentDoc(doc)&&<Button kind="quiet" disabled={busy} onClick={()=>void view(doc)}><Eye size={15}/>معاينة</Button>}
      {data.can_review&&currentDoc(doc)&&reviewable.includes(data.state)&&<>
       <Button kind="quiet" disabled={busy||doc.replacement_required||acceptedDoc(doc)} onClick={()=>select({
        action:'document_review',extra:{document_id:doc.id,document_version:doc.document_version,decision:'accepted'},title:'اعتماد المستمسك الحالي',
       })}><Check size={14}/>قبول</Button>
       <Button kind="quiet" disabled={busy||doc.replacement_required} onClick={()=>select({
        action:'document_review',extra:{document_id:doc.id,document_version:doc.document_version,decision:'reupload_requested'},
        title:'طلب نسخة مصححة',message:true,
       })}><RotateCcw size={14}/>طلب تصحيح</Button>
      </>}
     </div>
    </ReviewDocument>)}</div>
    {!data.documents.length&&<Empty>لم تُرفع مستمسكات قابلة للمراجعة.</Empty>}
    {data.can_review&&(pending||data.state==='active')&&<div className="ap-actions">
     <Button kind="quiet" disabled={busy||!identityDocsAccepted||data.manual_identity_state==='approved'} onClick={()=>select({
      action:'identity_review',extra:{decision:'approved'},title:'اعتماد هوية الوكيل',
     })}>اعتماد هوية الوكيل</Button>
     {minors&&<Button kind="quiet" disabled={busy||data.guardian_manual_identity_state==='approved'
      ||!['guardian_identity_front','guardian_identity_back'].every(kind=>current.some(doc=>doc.kind===kind&&acceptedDoc(doc)))}
      onClick={()=>select({action:'guardian_identity_review',extra:{decision:'approved'},title:'اعتماد هوية ولي الأمر'})}>اعتماد هوية ولي الأمر</Button>}
    </div>}
    {minors&&<Card>
     <h3>موافقة ولي الأمر</h3>
     <p>{data.guardian_name??'لم يُسجل الاسم'} · {data.guardian_relationship??'لم تُسجل الصفة'}</p>
     <Contacts phone={data.guardian_phone}/>
     {data.can_review&&<GuardianElectronicRequest application={application} revision={data.review_revision}
      record={data.guardian_case} eligible={data.guardian_electronic_available===true} approved={data.guardian_manual_consent_state==='approved'}
      canSend={data.guardian_electronic_available===true&&!!pending&&data.guardian_manual_identity_state==='approved'&&guardianIdentityReady}
      canReview={!!pending} videoNeedsReplacement={guardianVideo?.replacement_required===true} onChanged={refreshReview}/>}
     {data.guardian_case?.video_id&&guardianVideo?.id===data.guardian_case.video_id&&<div className="ap-actions">
      <span>فيديو ولي الأمر {acceptedDoc(guardianVideo)?'مقبول':guardianVideo.replacement_required?'مطلوب التصحيح':'بانتظار الاعتماد'}</span>
      {data.can_review&&<Button kind="quiet" disabled={busy} onClick={()=>void view(guardianVideo)}>معاينة الفيديو</Button>}
     </div>}
     {data.can_review&&consentReady&&data.guardian_electronic_accepted&&data.guardian_manual_consent_state!=='approved'&&<Button kind="quiet"
      disabled={busy||!pending||data.guardian_manual_identity_state!=='approved'
       ||!current.some(doc=>doc.kind==='guardian_consent_video'&&acceptedDoc(doc))}
      onClick={()=>select({action:'guardian_consent_review',extra:{decision:'approved'},title:'اعتماد موافقة ولي الأمر الموثّقة'})}>اعتماد الموافقة الموثّقة</Button>}
    </Card>}
   </>}
   {showAgreement&&!data.user_id&&data.can_review&&['provisioning','reupload_requested'].includes(data.state)&&
    <PreaccountResumeAction application={data.id}/>}
   {showAgreement&&canPrepare&&
    <PreaccountApproval application={data.id} revision={data.review_revision} plan={data.plan} percent={data.agent_percent} fixedPlan={minors?'B':data.fixed_plan}
     onChanged={()=>{setRetry(n=>n+1);onChanged?.();}}/>}
   {showAgreement&&pending&&<Card>
    <h3>قرار طلب الانضمام</h3>
    {data.user_id&&!minors&&!data.fixed_plan&&data.can_approve&&(authority.owner||authority.permissions.some(p=>p.permission==='finance.adjustments'))&&
     <form className="ap-form" onSubmit={async event=>{
      event.preventDefault();setBusy(true);setError('');
      const form=new FormData(event.currentTarget);
      try{await command(authority.user_id,authority.revision??'',data.user_id!,'terms',{plan:form.get('plan'),percent:form.get('percent')});setRetry(n=>n+1);}
      catch(failure){setError((failure as Error).message);}finally{setBusy(false);}
     }}>
      <div className="ap-fields">
       <label>نظام الوكيل<AdminSelect name="plan" defaultValue={data.plan}><option value="A">الوكيل يستلم الأموال</option><option value="B">أمنية تستلم الأموال</option></AdminSelect></label>
       <label>حصة الوكيل %<input name="percent" type="number" min="0" max="100" step="0.01" required defaultValue={data.agent_percent}/></label>
      </div>
      <Button type="submit" disabled={busy}>حفظ النظام والنسبة</Button>
     </form>}
    <div className="ap-actions">
     {data.user_id&&data.can_approve&&<Button disabled={busy||!!data.activation_blockers.length}
      onClick={()=>select({action:'approve',extra:{},title:'اعتماد وتفعيل الوكيل'})}>تفعيل الوكيل</Button>}
     {data.can_approve&&<Button kind="danger" disabled={busy}
      onClick={()=>select({action:'application_reject',extra:{},title:'رفض طلب الانضمام',message:true})}>رفض الطلب</Button>}
     {data.can_review&&!minors&&data.user_id&&<Button kind="quiet" disabled={busy}
      onClick={()=>select({action:'application_resubmit',extra:{},title:'طلب استكمال الطلب',message:true})}>طلب استكمال</Button>}
    </div>
   </Card>}
   {showAgreement&&!compact&&data.user_id&&data.can_approve&&authority.permissions.some(p=>p.permission==='finance.adjustments')&&
    <Card><FinancialBinding applicationId={application} reviewRevision={data.review_revision}/></Card>}
   {showDocs&&<details className="ap-card"><summary>سجل مراجعة المستمسكات</summary>
    <Table headings={['المراجعة','النتيجة','المراجع','الوقت']} rows={data.history.map(item=>[
     ({document:'مستمسك',document_view:'معاينة مستمسك',application:'طلب الانضمام',guardian_identity:'هوية ولي الأمر',guardian_consent:'موافقة ولي الأمر'} as Record<string,string>)[item.kind]??'مراجعة الهوية',
     states[item.decision]??'قرار مسجل',item.actor_name??'مراجع مخول',baghdadTime(item.created_at),
    ])}/>
   </details>}
  </>}
  {preview&&<Modal title="معاينة المستمسك الخاص" onClose={()=>setPreview(undefined)}>
   {preview.video?<video className="ap-private-image" src={preview.url} controls preload="metadata" controlsList="nodownload"/>
    :<img className="ap-private-image" alt="المستمسك المطلوب للمراجعة" src={preview.url} referrerPolicy="no-referrer"
     onError={()=>{setPreview(undefined);setError('تعذر عرض المستمسك أو انتهت مهلة الرابط.');}}/>}
  </Modal>}
  {confirm&&<Modal title={confirm.title} closeDisabled={busy} onClose={()=>{setConfirm(undefined);setError('');}}>
   <form className="ap-form" onSubmit={act}>
    {confirm.message&&<label>{confirm.action==='document_review'?'التصحيح المطلوب':'رسالة لصاحب الطلب'}<textarea name="message" required minLength={3} maxLength={500}/></label>}
    {error&&<p className="ap-error" role="alert">{error}</p>}
    <Button busy={busy} type="submit">تأكيد القرار</Button>
   </form>
  </Modal>}
 </section>;
}
