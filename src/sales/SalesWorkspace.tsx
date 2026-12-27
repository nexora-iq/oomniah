import DateField from '../admin-experience/DateField';
import {ArrowUpLeft} from 'lucide-react';
import {WorkspaceHeader} from '../agent-workspace/WorkspaceNavigation';
import {AgentWorkspaceVisualContext} from '../agent-workspace/components';
import {AdminAppearance} from '../admin-experience/appearance';
import {Button,Empty,ErrorState,Loading} from '../admin-experience/ui';
import '../admin-experience/premium.css';
import '../agent-workspace/fonts.css';
import '../agent-workspace/workspace.css';
import '../agent-workspace/operational.css';
import '../agent-workspace/experience.css';
import '../agent-workspace/final-review.css';
import '../agent-workspace/restored.css';
import '../agent-workspace/contrast.css';
import {lazy,useCallback,useEffect,useState}from'react';
import{Link,Navigate,useNavigate,useParams,useSearchParams}from'react-router-dom';
import{hasAdminWorkspace,useAuthoritySession}from'../authority/client';
import{number,date}from'../agent-workspace/format';
import{auditKinds}from'../superadmin-v2/audit';
import{Snapshot}from'../superadmin-v2/SystemAudit';import type{AuditValues}from'../superadmin-v2/data';
import RecordsWorkspace from'../records/RecordsWorkspace';import{type Section}from'../records/api';
import SalesEditor from'./SalesEditor';
import SalesHome from './SalesHome';
import SalesLinks from './SalesLinks';
import DraftWorkspace from '../issuance/DraftWorkspace';import{salesRead,type SalesData,type SalesKind}from'./api';
import {weddingReview} from '../wedding/release';

const WeddingOperator=lazy(()=>import('../wedding/WeddingPages').then(module=>({default:module.WeddingOperator})));
import'../pages/pos/workspace.css';import'../operations/operations.css';import'./sales.css';
const salesBase='/workspace/sales/';
const kinds:SalesKind[]=['paid','free','studio'];
const salesTitle:Record<string,string>={links:'إدارة الروابط',gifts:'إدارة الروابط',create:'إنشاء هدية',paid:'إنشاء هدية',free:'إنشاء هدية',studio:'إنشاء هدية',drafts:'المسودات',orders:'الطلبات',customers:'الزبائن',audit:'سجل المبيعات',weddings:'الدعوات'};
export default function SalesWorkspace(){
 const a=useAuthoritySession()!,{section='overview'}=useParams(),rev=a.revision??'';
 const [params]=useSearchParams(),navigate=useNavigate();
 const activeWedding=weddingReview&&hasAdminWorkspace(a)&&section==='weddings';
 const links=section==='links'||section==='gifts';
 const records=['orders','customers'].includes(section),editor=section==='create'||kinds.includes(section as SalesKind);
 const showsReport=section==='audit';
 const [data,setData]=useState<SalesData>(),[error,setError]=useState(''),[retry,setRetry]=useState(0),[offset,setOffset]=useState(0),[search,setSearch]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[query,setQuery]=useState<Record<string,unknown>>({});
 useEffect(()=>{setData(undefined);setError('');setOffset(0);},[section]);
 useEffect(()=>{if(!showsReport)return;let live=true;void salesRead(rev,'audit',{...query,p_offset:offset}).then(value=>{if(live){setData(value);setError('');}}).catch((failure:Error)=>{if(live)setError(failure.message);});return()=>{live=false;};},[rev,showsReport,retry,offset,query]);
 const refresh=useCallback(()=>setRetry(v=>v+1),[]);
 const draftId=params.get('draft')??undefined;
 if(section==='business')return <Navigate to={salesBase+'overview'} replace/>;
 return <AdminAppearance.Provider value="light"><AgentWorkspaceVisualContext.Provider value={true}><div className="aw-preview aw-operational aw-agent-restored sales-workspace" data-agent-theme="light" dir="rtl">
  <WorkspaceHeader home={salesBase+'overview'}>
   <Link className="aw-button aw-secondary" to="/control/platform/overview">لوحة الإدارة</Link>
  </WorkspaceHeader>
  <main className={'aw-main sales-main'+(section==='overview'?' aw-page-home':'')} id="sales-content" data-page={section==='overview'?'home':section}>
  {section==='overview'&&<SalesHome owner={a.owner} revision={rev}/>}
  {section!=='overview'&&<section className="sales-section-intro">
   <Link className="sales-breadcrumb" to={salesBase+'overview'}>مبيعات أمنية</Link>
   <h1>{salesTitle[section]??'مبيعات أمنية'}</h1>
   {section==='create'&&weddingReview&&hasAdminWorkspace(a)&&<Link className="sales-breadcrumb" to={salesBase+'weddings'}>إدارة الدعوات <ArrowUpLeft size={15}/></Link>}
  </section>}
  {section==='drafts'&&a.owner?<DraftWorkspace access={{revision:rev}} onOpen={id=>navigate(salesBase+'create?draft='+id)}/>:links&&a.owner?<SalesLinks revision={rev}/>:links?<RecordsWorkspace area="sales" section="gifts"/>:
   activeWedding?<WeddingOperator/>:records?<RecordsWorkspace key={section} area="sales" section={section as Section}/>:editor?
   hasAdminWorkspace(a)?<SalesEditor key={section+':'+(draftId??'')} kind={section==='free'||section==='studio'?section:'paid'} draftId={draftId} onChanged={refresh}/>:<p role="alert">لا تملك صلاحية إصدار الهدايا.</p>:
  showsReport&&<>{error&&<ErrorState message={error} retry={()=>setRetry(v=>v+1)}/>} {!data&&!error&&<Loading/>}
 {section==='audit'&&<><form className="sales-filters" onSubmit={e=>{e.preventDefault();setOffset(0);setQuery({p_search:search,...(from?{p_from:from+'T00:00:00+03:00'}:{}),...(to?{p_to:new Date(+new Date(to+'T00:00:00+03:00')+86400000).toISOString()}:{})});}}><label>بحث في السجل<input value={search} onChange={e=>setSearch(e.target.value)}/></label><label>من تاريخ<DateField type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>إلى تاريخ<DateField type="date" min={from} value={to} onChange={e=>setTo(e.target.value)}/></label><Button type="submit">عرض النتائج</Button></form><section className="sales-list">{data?.rows.slice(0,50).map(r=>{const e=r as unknown as{event:string;occurred_at:string;before_values:AuditValues|null;after_values:AuditValues|null};return <article className="pw-card" key={r.id}><h3>{auditKinds[e.event]??'عملية موثقة'}</h3><p>{r.actor_name} · {date(e.occurred_at)}</p><details><summary>تفاصيل العملية</summary><Snapshot label="قبل العملية" data={e.before_values}/><Snapshot label="بعد العملية" data={e.after_values}/></details></article>;})}</section>{data&&!data.rows.length&&<Empty>لا توجد سجلات مطابقة.</Empty>}<nav className="sales-actions"><button disabled={!offset} onClick={()=>setOffset(n=>n-50)}>السابق</button><span>صفحة {number(offset/50+1)}</span><button disabled={!data?.has_more} onClick={()=>setOffset(n=>n+50)}>التالي</button></nav></>}
 </>}
 </main></div></AgentWorkspaceVisualContext.Provider></AdminAppearance.Provider>;
}
