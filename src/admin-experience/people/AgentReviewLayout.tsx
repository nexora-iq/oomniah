import {BadgeCheck,ClipboardCheck,FileCheck2,Mail,ShieldCheck,Users} from 'lucide-react';
import type {ReactNode} from 'react';
import {documentLabels} from '../../agent-onboarding/api';
import {baghdadTime} from '../model';
import {Card,Contacts,Status} from '../ui';
import type {Application,Doc} from './AgentReview';

export function ApplicantSummary({data,state}:{data:Application;state:string}){
 const current=data.documents.filter(doc=>doc.is_current!==false);
 const docsReady=current.length>0&&current.every(doc=>doc.review_state==='accepted'&&!doc.replacement_required)
  &&!data.activation_blockers.includes('DOCUMENTS_INCOMPLETE');
 const guardianReady=data.guardian_manual_identity_state==='approved'&&!!data.minor_mechanism?.approved
  &&!data.activation_blockers.some(value=>value.includes('GUARDIAN')||value.includes('MINOR')||value.includes('LEGAL'));
 const steps=[
  {label:'إرسال الطلب',complete:data.state!=='provisioning',icon:ClipboardCheck},
  {label:'تأكيد البريد',complete:!!data.email_verified_at,icon:Mail},
  {label:'المستمسكات',complete:docsReady,icon:FileCheck2},
  {label:'الهوية',complete:data.manual_identity_state==='approved',icon:ShieldCheck},
  ...(data.age<18?[{label:'ولي الأمر',complete:guardianReady,icon:Users}]:[]),
  {label:'الاعتماد النهائي',complete:data.state==='active',icon:BadgeCheck},
 ];
 return <>
  <div className="ap-profile-banner adm-applicant-summary">
   <div className="adm-applicant-name"><span className="ap-avatar" aria-hidden="true">{data.full_name.trim().slice(0,1)}</span>
    <div><h2>{data.full_name}</h2><p>{data.age} سنة · <bdi>{data.dob}</bdi></p></div>
    <Status tone={data.state==='active'?'green':data.state==='rejected'?'red':'amber'}>{state}</Status></div>
   <Contacts phone={data.phone}/>
  </div>
  <ol className="adm-review-steps" aria-label="مراحل الاعتماد">{steps.map(({label,complete,icon:Icon})=><li key={label} data-completed={complete}>
   <Icon size={20} aria-hidden="true"/><strong>{label}</strong><Status tone={complete?'green':'neutral'}>{complete?'مكتمل':'بانتظار الإكمال'}</Status>
  </li>)}</ol>
 </>;
}
export function ReviewRequirements({items}:{items:string[]}){
 if(!items.length)return null;
 return <Card className="ap-approval-blockers"><div className="ap-section-heading"><h3><ClipboardCheck size={18}/> متطلبات الاعتماد</h3><Status tone="amber">{items.length} بانتظار الإكمال</Status></div>
  <ul className="adm-review-requirements">{items.map((item,index)=><li key={item+index}><span>{item}</span></li>)}</ul>
 </Card>;
}
export function ReviewDocument({document:doc,state,children}:{document:Doc;state:string;children:ReactNode}){
 return <Card className="adm-review-document">
  <header className="ap-section-heading"><div><FileCheck2 size={20} aria-hidden="true"/><h3>{documentLabels[doc.kind]??'مستمسك مسجل'}</h3></div>
   <Status tone={doc.replacement_required?'amber':doc.review_state==='accepted'?'green':doc.review_state==='rejected'?'red':'neutral'}>{state}</Status></header>
  <dl><div><dt>النسخة</dt><dd>{doc.document_version} · {doc.is_current===false?'سابقة':'حالية'}</dd></div>
   {doc.uploaded_at&&<div><dt>تاريخ الرفع</dt><dd>{baghdadTime(doc.uploaded_at)}</dd></div>}
   {doc.reviewed_at&&<div><dt>المراجعة</dt><dd>{baghdadTime(doc.reviewed_at)} · {doc.reviewer_name??'مراجع مخول'}</dd></div>}</dl>
  {children}
 </Card>;
}
