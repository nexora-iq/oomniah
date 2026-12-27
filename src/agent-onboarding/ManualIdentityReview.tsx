import {useInlineDecision} from '../admin-experience/useInlineDecision';
import DateField from '../admin-experience/DateField';
import AdminSelect from '../admin-experience/AdminSelect';
import {useCallback,useEffect,useRef,useState} from 'react';
import {AgentApiError,documentLabels,type AgentApi} from './api';
import AdminMfa from './AdminMfa';
import GuardianCalls,{type GuardianCall,type CallPolicy} from './GuardianCalls';
import FinancialBinding from '../agent-accounting/FinancialBinding';

import {operationsEnabled} from '../operations/feature';
import {useAuthoritySession} from '../authority/client';

type Doc={id:string;kind:string;document_version:number;review_state:string;replacement_required?:boolean;is_current?:boolean;uploaded_at?:string;reviewed_at?:string;reviewer_name?:string;reviewer_id?:string};
type ReviewEvent={id:string;kind:string;decision:string;actor_id:string;actor_name?:string;created_at:string;document_version?:number;note:string;reason:string;review_revision:string};
type Application={guardian_call_policy?:CallPolicy;guardian_calls?:GuardianCall[];id:string;full_name:string;state:string;manual_identity_state:string;guardian_manual_identity_state:string;guardian_manual_consent_state:string;
 review_revision:string;age:number;phone:string;dob:string;plan:string;agent_percent:string;email_verified_at?:string;guardian_name?:string;guardian_phone?:string;guardian_relationship?:string;guardian_declared:boolean;
 status_only?:boolean;can_suspend?:boolean;can_reactivate?:boolean;agent_authority_revision?:string;can_review:boolean;can_approve:boolean;activation_blockers:string[];documents:Doc[];history:ReviewEvent[];minor_mechanism:{approved:boolean;version?:string}};
const labels:Record<string,string>={requested:'طلب عرض',suspend:'إيقاف الحساب',reactivate:'إعادة التفعيل',pending:'بانتظار المراجعة',pending_admin_approval:'قيد المراجعة الإدارية',active:'نشط إدارياً',suspended:'موقوف',approved:'مقبول',accepted:'مقبول',rejected:'مرفوض',reupload_requested:'مطلوب إعادة الرفع',pending_review:'بانتظار المراجعة',
 EMAIL_UNCONFIRMED:'البريد غير مؤكد',ACCOUNT_BLOCKED:'الحساب محظور',AGREEMENT_NOT_APPROVED:'نسخة الاتفاقية غير معتمدة',DOCUMENTS_INCOMPLETE:'مراجعة مستمسكات الوكيل غير مكتملة',
 MANUAL_IDENTITY_INCOMPLETE:'المراجعة النهائية لهوية الوكيل غير مكتملة',GUARDIAN_IDENTITY_INCOMPLETE:'مراجعة هوية ولي الأمر غير مكتملة',MINOR_LEGAL_MECHANISM_NOT_APPROVED:'آلية موافقة ولي الأمر لم تُعتمد قانونياً — تفعيل القاصر مقفل',
 GUARDIAN_CALL_DECLINED:'ولي الأمر رفض في آخر مكالمة',GUARDIAN_CALL_NO_ANSWER:'لم يجب ولي الأمر',GUARDIAN_CALL_FOLLOW_UP:'متابعة الاتصال مطلوبة',GUARDIAN_CALL_CURRENT_REQUIREMENTS_MISSING:'موافقة مذكورة دون اكتمال الشروط الحالية',GUARDIAN_CALL_MISSING:'لم تُوثق مكالمة ولي الأمر',
 LEGAL_CONSENT_POLICY_NOT_APPROVED:'إجراءات الموافقة القانونية لولي الأمر غير معتمدة',GUARDIAN_CALL_NOT_SUFFICIENT:'يلزم توثيق مكالمة مستوفية للشروط دون تجاوز القفل القانوني',
 GUARDIAN_INDEPENDENT_CONSENT_MISSING:'لا توجد موافقة مستقلة مثبتة لولي الأمر',ADULT_RECONSENT_REQUIRED:'بلغ الوكيل سن الرشد؛ يحتاج موافقة جديدة على أساس قانوني محدث'};
const label=(key:string)=>labels[key]||key;
export default function ManualIdentityReview({api,initialApplication=null,embedded=false}:{api:AgentApi;initialApplication?:string|null;embedded?:boolean}){
 const authority=useAuthoritySession();
 const [rows,setRows]=useState<Array<Pick<Application,'id'|'full_name'|'state'|'manual_identity_state'>>>([]),[detail,setDetail]=useState<Application|null>(null);
 const [filter,setFilter]=useState(''),[offset,setOffset]=useState(0),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[mfa,setMfa]=useState(false);
 const [view,setView]=useState('');
 const lock=useRef(false),epoch=useRef(0),retry=useRef<{fingerprint:string;request_id:string}|null>(null),viewer=useRef<HTMLDialogElement>(null);
 const fail=useCallback((e:unknown)=>{setNotice((e as Error).message);setView('');setMfa(e instanceof AgentApiError&&e.code==='ADMIN_MFA_REQUIRED');},[]);
 const load=useCallback(async()=>{const current=++epoch.current;setNotice('');setDetail(null);setView('');
  try{const [list,selected]=await Promise.all([api.call<typeof rows>('/admin/applications?state='+encodeURIComponent(filter)+'&offset='+offset),
    initialApplication?api.call<Application>('/admin/application/details',{application_id:initialApplication}):Promise.resolve(null)]);
   if(current===epoch.current){setRows(list);setDetail(selected);setMfa(false);}}
  catch(e){if(current===epoch.current){setRows([]);fail(e);}}
 },[api,filter,offset,fail,initialApplication]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{if(!view)return;const dialog=viewer.current;dialog?.showModal();const timeout=setTimeout(()=>setView(''),30000);
  const visibility=()=>{if(document.hidden)setView('');};document.addEventListener('visibilitychange',visibility);
  return()=>{clearTimeout(timeout);document.removeEventListener('visibilitychange',visibility);dialog?.close();};
 },[view]);
 const {ask,confirmation,decisionPending}=useInlineDecision();
 async function open(id:string){if(lock.current||decisionPending)return;lock.current=true;setBusy(true);setNotice('');const current=++epoch.current;setView('');setDetail(null);
  try{const value=await api.call<Application>('/admin/application/details',{application_id:id});if(current===epoch.current)setDetail(value);}
  catch(e){fail(e);}finally{lock.current=false;setBusy(false);}}
 async function command(path:string,data:Record<string,unknown>,confirmed=false){if(!detail||lock.current)return;if(!confirmed&&operationsEnabled&&['/admin/review','/admin/lifecycle'].includes(path)){ask('هل تريد اعتماد هذا الإجراء للوكيل؟',()=>void command(path,data,true));return;}lock.current=true;setBusy(true);setNotice('');setView('');
  const current=epoch.current,id=detail.id,payload={...data,application_id:id,expected_revision:detail.review_revision};
  const fingerprint=JSON.stringify({path,payload});if(retry.current?.fingerprint!==fingerprint)retry.current={fingerprint,request_id:crypto.randomUUID()};
  try{const result=await api.call<{url?:string}>(path,{...payload,request_id:retry.current.request_id});
   if(current!==epoch.current)return;
   if(result.url){const url=new URL(result.url,location.origin);if(url.origin!==location.origin&&!(url.origin===new URL(import.meta.env.VITE_SUPABASE_URL).origin&&(url.protocol==='https:'||import.meta.env.DEV&&url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname))))throw Error('تعذر عرض المستمسك من مصدر موثوق.');setView(url.href);}
   else{retry.current=null;const value=await api.call<Application>('/admin/application/details',{application_id:id});if(current===epoch.current){setDetail(value);setRows(r=>r.map(a=>a.id===id?{...a,state:value.state,manual_identity_state:value.manual_identity_state}:a));setNotice('حُفظ القرار في سجل المراجعة.');}}
  }catch(e){if(current===epoch.current){fail(e);setDetail(null);}}
  finally{lock.current=false;setBusy(false);}
 }
 function decisionForm(path:string,title:string,disabled:boolean,extra?:Record<string,unknown>,replacementRequired=false){return <form className="agent-review-form" onSubmit={e=>{e.preventDefault();void command(path,{...Object.fromEntries(new FormData(e.currentTarget)),...extra});}}>
  <h4>{title}</h4><label>القرار<AdminSelect name="decision" defaultValue={replacementRequired?'reupload_requested':extra?'accepted':'approved'}><option value={extra?'accepted':'approved'} disabled={replacementRequired}>قبول بعد المراجعة</option><option value="rejected">رفض</option><option value="reupload_requested">طلب إعادة الرفع</option></AdminSelect></label>
  <label>ملاحظات المراجعة — دون أرقام هوية<textarea name="note" maxLength={1000}/></label><label>سبب الرفض أو إعادة الرفع<input name="reason" maxLength={500}/></label>
  <button disabled={disabled||busy}>حفظ {title}</button></form>;}
 const documentLocked=busy||!detail||!['pending_admin_approval','reupload_requested','active'].includes(detail.state);
 const locked=busy||!detail||!['pending_admin_approval','reupload_requested'].includes(detail.state);
 return <section className="agent-manual-review" aria-label="مراجعة هوية الوكلاء يدوياً">{confirmation}
  <p>راجع المستمسكات ثم اعتمد الطلب عند اكتمال الشروط.</p>
  {mfa&&<AdminMfa onVerified={()=>void load()}/>}{notice&&<p className="agent-notice" role="status">{notice}</p>}
  {!embedded&&<div className="agent-grid"><label>فلتر حالة الطلب<AdminSelect value={filter} disabled={busy} onChange={e=>{setFilter(e.target.value);setOffset(0);}}><option value="">كل الحالات</option><option value="pending_admin_approval">قيد المراجعة</option><option value="reupload_requested">إعادة الرفع</option><option value="rejected">مرفوض</option><option value="active">نشط إدارياً</option>{import.meta.env.VITE_AUTHORITY_V2_ENABLED==='true'&&<option value="suspended">موقوف</option>}</AdminSelect></label><button className="secondary" disabled={busy} onClick={()=>void load()}>تحديث القائمة</button></div>}
  <div className="agent-review-layout">{!embedded&&<div className="agent-request-list" aria-label="قائمة الطلبات">
   {!rows.length&&<p>لا توجد طلبات متاحة ضمن صلاحياتك.</p>}{rows.map(row=><button className="secondary" key={row.id} disabled={busy} aria-pressed={detail?.id===row.id} onClick={()=>void open(row.id)}>{row.full_name}<small>{label(row.state)} · {label(row.manual_identity_state)}</small></button>)}
   <div className="agent-actions"><button disabled={busy||!offset} onClick={()=>setOffset(o=>Math.max(0,o-50))}>السابق</button><button disabled={busy||rows.length<50} onClick={()=>setOffset(o=>o+50)}>التالي</button></div>
  </div>}{detail&&<article data-review-revision={detail.review_revision} className="agent-card agent-review-detail" aria-label="تفاصيل طلب الوكيل"><h3>{detail.full_name}</h3>
   {!detail.status_only&&<>
   <div className="agent-details"><span>العمر: {detail.age}</span><span>الميلاد: {detail.dob}</span><span>الهاتف: {detail.phone}</span><span>النظام: {detail.plan}</span><span>حصة الوكيل: {detail.agent_percent}%</span><span>البريد: {detail.email_verified_at?'مؤكد':'غير مؤكد'}</span></div>
   <p>مراجعة هوية الوكيل: {label(detail.manual_identity_state)} · الحالة: {label(detail.state)}</p>
   <div className="agent-warning"><strong>شروط منع التفعيل</strong>{detail.activation_blockers.length?<ul>{detail.activation_blockers.map(k=><li key={k}>{label(k)}</li>)}</ul>:<p>شروط الهوية مكتملة. الجاهزية المالية تحتاج عقداً وربطاً مستقلاً، ولا يصدر الرابط بمجرد هذا القرار.</p>}</div>
   {detail.state==='suspended'&&<p>عرض النسخ الخاصة متاح. الحساب الموقوف لا يستطيع رفع بديل وفق سياسة المصادقة؛ استعد الحالة عبر إجراءات إعادة التفعيل المصرح بها قبل طلب الاستبدال.</p>}{detail.documents.map(doc=><details className="agent-upload" key={doc.id}><summary>{documentLabels[doc.kind]} · النسخة {doc.document_version} · {label(doc.replacement_required?'reupload_requested':doc.review_state)}</summary><p>{doc.is_current===false?'نسخة سابقة — للعرض التاريخي فقط':'النسخة الحالية'} · التقديم: {doc.uploaded_at?new Date(doc.uploaded_at).toLocaleString('ar-IQ',{timeZone:'Asia/Baghdad'}):'غير موثق'} · المراجعة: {doc.reviewed_at?new Date(doc.reviewed_at).toLocaleString('ar-IQ',{timeZone:'Asia/Baghdad'}):'لم تُراجع'} · المراجع: {doc.reviewer_name||'لم يُراجع'}</p>
    <button className="secondary" disabled={busy||!detail.can_review} onClick={()=>void command('/admin/documents/view',{document_id:doc.id,document_version:doc.document_version})}>عرض خاص — 30 ثانية</button>
    {decisionForm('/admin/documents/review','قرار المستمسك',documentLocked||!detail.can_review||doc.is_current===false,{document_id:doc.id,document_version:doc.document_version},doc.replacement_required)}</details>)}
   {decisionForm('/admin/identity/review','مراجعة هوية الوكيل',documentLocked||!detail.can_review)}
   {detail.age<18&&detail.can_review&&<section className="agent-warning"><h4>ولي الأمر — مراجعتان منفصلتان</h4><p>{detail.guardian_name} · {detail.guardian_phone} · {detail.guardian_relationship}</p>
    <p>إقرار الطالب: {detail.guardian_declared?'موجود':'غير موجود'} — لا يُثبت موافقة مستقلة.</p><p>مراجعة هوية الولي: {label(detail.guardian_manual_identity_state)} · الموافقة المستقلة: {label(detail.guardian_manual_consent_state)}</p>
    {decisionForm('/admin/guardian/identity','مراجعة هوية ولي الأمر',documentLocked||!detail.can_review)}
    {detail.can_review&&detail.guardian_call_policy?<GuardianCalls phone={detail.guardian_phone} policy={detail.guardian_call_policy} calls={detail.guardian_calls||[]} disabled={documentLocked||!detail.can_review} onSubmit={data=>void command('/admin/guardian/call',data)}/>:<>
    {!detail.minor_mechanism.approved&&<p>لم تعتمد آلية قانونية لموافقة ولي الأمر. قبول الموافقة والتفعيل مقفلان.</p>}
    <form onSubmit={e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));void command('/admin/guardian/consent',{...data,mechanism_version:detail.minor_mechanism.version,occurred_at:data.occurred_at?new Date(String(data.occurred_at)).toISOString():undefined});}}>
     <label>نتيجة مراجعة الموافقة المستقلة<AdminSelect name="decision"><option value="rejected">غير مثبتة — رفض</option><option value="reupload_requested">طلب استكمال الإجراء</option><option value="approved" disabled={!detail.minor_mechanism.approved}>قبول بعد الإجراء المستقل المعتمد</option></AdminSelect></label>
     <label>مرجع إجراء مستقل — دون بيانات مستمسك<input name="evidence_ref" maxLength={200}/></label><label>وقت الإجراء المحلي<DateField name="occurred_at" type="datetime-local"/></label><label>ملاحظات<textarea name="note" maxLength={1000}/></label><label>السبب<input name="reason" maxLength={500}/></label><button disabled={documentLocked||!detail.can_review}>حفظ مراجعة الموافقة المستقلة</button>
    </form></> }</section>}
   <form className="agent-review-form" onSubmit={e=>{e.preventDefault();void command('/admin/review',Object.fromEntries(new FormData(e.currentTarget)));}}><h4>القرار الإداري النهائي</h4>

    <label>قرار الطلب<AdminSelect name="decision"><option value="resubmit" disabled={!detail.can_review}>طلب إعادة الرفع</option><option value="reject" disabled={!detail.can_approve}>رفض الطلب</option><option value="approve" disabled={!detail.can_approve||!!detail.activation_blockers.length}>موافقة نهائية عند اكتمال الشروط</option></AdminSelect></label>
    <label>السبب<input name="reason" maxLength={500}/></label><label>ملاحظة<textarea name="note" maxLength={1000}/></label><button disabled={locked||(!detail.can_review&&!detail.can_approve)}>حفظ قرار الطلب</button></form>
   {detail.can_approve&&import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true'&&authority?.permissions.some(p=>p.permission==='finance.adjustments')&&<FinancialBinding key={detail.id} applicationId={detail.id} reviewRevision={detail.review_revision}/>}

   <h4>سجل قرارات المراجعة — آخر 100 حدث</h4><ol className="agent-review-history">{detail.history.map(event=><li key={event.id}><strong>{({document:'المستمسك',document_view:'عرض مستمسك',identity:'الهوية',guardian_identity:'هوية ولي الأمر',guardian_consent:'موافقة ولي الأمر',application:'حالة الطلب',superseded:'استبدال مستمسك'} as Record<string,string>)[event.kind]||'مراجعة'}: {label(event.decision)}</strong><p>المراجع: {event.actor_name||'مسؤول سابق'} · {new Date(event.created_at).toLocaleString('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad'})} · النسخة: {event.document_version??'—'}</p>{event.note&&<p>{event.note}</p>}{event.reason&&<p>السبب: {event.reason}</p>}</li>)}</ol></>}
   {detail.status_only&&<p>الحالة: {label(detail.state)}. صلاحية الإيقاف لا تمنح عرض بيانات الهوية أو المستمسكات.</p>}
   {detail.can_suspend&&['active','suspended'].includes(detail.state)&&<form className="agent-lifecycle" onSubmit={e=>{e.preventDefault();void command('/admin/lifecycle',{...Object.fromEntries(new FormData(e.currentTarget)),expected_authority_revision:detail.agent_authority_revision});}}><h4>إيقاف الوكيل وإعادة تفعيله</h4><p>إعادة التفعيل تتطلب اكتمال مراجعة الهوية والصلاحيات.</p><label>الإجراء<AdminSelect key={detail.state} defaultValue={detail.state==='active'?'suspend':'reactivate'} name="decision"><option value="suspend" disabled={detail.state!=='active'}>إيقاف</option><option value="reactivate" disabled={detail.state!=='suspended'||!detail.can_reactivate}>إعادة تفعيل بعد مراجعة الشروط</option></AdminSelect></label><label>سبب الإجراء<input name="reason" required minLength={3} maxLength={500}/></label><button disabled={busy||(detail.state==='suspended'&&!detail.can_reactivate)}>حفظ حالة الوكيل</button></form>}
  </article>}</div>
  {view&&<dialog ref={viewer} className="agent-document-dialog" onCancel={()=>setView('')} aria-label="مستمسك خاص للمراجعة"><button autoFocus onClick={()=>setView('')}>إغلاق العرض</button><p>عرض مؤقت لمدة 30 ثانية. لا تحفظ المستمسك أو تشاركه.</p><img src={view} alt="مستمسك خاص للمراجعة" referrerPolicy="no-referrer" draggable={false}/></dialog>}
 </section>;
}
