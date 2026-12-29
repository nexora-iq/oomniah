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
import {lazy,Suspense,useCallback,useEffect,useState}from'react';
import{Link,Navigate,useLocation,useNavigate,useParams,useSearchParams}from'react-router-dom';
import{hasAdminWorkspace,useAuthoritySession}from'../authority/client';
import{number,date}from'../agent-workspace/format';
import{auditKinds}from'../superadmin-v2/audit';
import type{AuditValues}from'../superadmin-v2/data';
import type{Section}from'../records/api';
import SalesDraftVersions from './SalesDraftVersions';
import SalesHome from './SalesHome';
import DraftWorkspace from '../issuance/DraftWorkspace';import{salesRead,type SalesData,type SalesKind}from'./api';
import {weddingReview} from '../wedding/release';
import {fillEnabled} from '../customer-fill/protocol';
import {salesRpc} from './api';
import {loadSalesModule} from './load';
import'../pages/pos/workspace.css';import'../operations/operations.css';import'./sales.css';

const RecordsWorkspace=lazy(()=>loadSalesModule(()=>import('../records/RecordsWorkspace')));
const SalesEditor=lazy(()=>loadSalesModule(()=>import('./SalesEditor')));
const SalesLinks=lazy(()=>loadSalesModule(()=>import('./SalesLinks')));
const FillManagerEntry=lazy(()=>loadSalesModule(()=>import('../customer-fill/FillManagerEntry')));
const Snapshot=lazy(()=>loadSalesModule(()=>import('../superadmin-v2/SystemAudit').then(module=>({default:module.Snapshot}))));
const WeddingOperator=lazy(()=>loadSalesModule(()=>import('../wedding/WeddingPages').then(module=>({default:module.WeddingOperator}))));
const salesBase='/workspace/sales/';
const kinds:SalesKind[]=['paid','free','studio'];
const salesTitle:Record<string,string>={links:'إدارة الروابط',gifts:'إدارة الروابط',fill:'إنشاء رابط تعبئة',create:'إنشاء هدية',paid:'إنشاء هدية',free:'إنشاء هدية',studio:'إنشاء هدية',drafts:'المسودات',orders:'الطلبات',customers:'الزبائن',audit:'سجل المبيعات',weddings:'الدعوات'};

function SalesFill({revision,reservation,requests}:{revision:string;reservation?:string;requests:boolean}){
 const [account,setAccount]=useState<string>(),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{
  let live=true;
  setError('');
  void salesRpc<{account_id?:string;ready:boolean}>('oomniah_admin_selling_account_v1',{p_revision:revision,p_prepare:false})
   .then(value=>{if(live){if(value.ready&&value.account_id)setAccount(value.account_id);else setError('حساب المبيعات غير جاهز لإنشاء روابط التعبئة.');}})
   .catch((failure:Error)=>{if(live)setError(failure.message);});
  return()=>{live=false;};
 },[revision,retry]);
 if(error)return <ErrorState message={error} retry={()=>setRetry(value=>value+1)}/>;
 if(!account)return <Loading/>;
 return <FillManagerEntry account={account} expanded workspace reservation={reservation} requests={requests}/>;
}
export default function SalesWorkspace(){
 const a=useAuthoritySession()!,{section='overview'}=useParams(),rev=a.revision??'';
 const [params]=useSearchParams(),navigate=useNavigate(),location=useLocation();
 const activeWedding=weddingReview&&hasAdminWorkspace(a)&&section==='weddings';
 const links=section==='links'||section==='gifts';
 const records=['orders','customers'].includes(section),editor=section==='create'||kinds.includes(section as SalesKind);
 const showsReport=section==='audit';
 const [data,setData]=useState<SalesData>(),[error,setError]=useState(''),[retry,setRetry]=useState(0),[offset,setOffset]=useState(0),[search,setSearch]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[query,setQuery]=useState<Record<string,unknown>>({});
 useEffect(()=>{setData(undefined);setError('');setOffset(0);},[section]);
 useEffect(()=>{if(!showsReport)return;let live=true;void salesRead(rev,'audit',{...query,p_offset:offset}).then(value=>{if(live){setData(value);setError('');}}).catch((failure:Error)=>{if(live)setError(failure.message);});return()=>{live=false;};},[rev,showsReport,retry,offset,query]);
 const refresh=useCallback(()=>setRetry(v=>v+1),[]);
 const draftId=params.get('draft')??undefined;
 const openDraft=(id:string)=>navigate(salesBase+'create?draft='+id);
 const issueDraft=(id:string,quote?:number)=>navigate(salesBase+'create?draft='+id,{state:{issueDraft:id,quote}});
 const issueFromDraft=!!draftId&&location.state?.issueDraft===draftId;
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
  <Suspense fallback={<Loading/>}>
  {section==='fill'?(a.owner&&fillEnabled?<SalesFill revision={rev} reservation={params.get('reservation')??undefined} requests={params.get('view')==='requests'}/>:<p role="alert">لا تملك صلاحية إدارة روابط التعبئة.</p>):
   section==='drafts'&&a.owner?<DraftWorkspace access={{revision:rev}} onOpen={openDraft} onIssue={issueDraft} history={row=><SalesDraftVersions row={row} revision={rev} onOpen={openDraft}/>}/>:links&&a.owner?<><Link className="aw-button aw-secondary" to={salesBase+'fill?view=requests'}>إدارة روابط التعبئة</Link><SalesLinks revision={rev}/></>:links?<RecordsWorkspace area="sales" section="gifts"/>:
   activeWedding?<WeddingOperator/>:records?<RecordsWorkspace key={section} area="sales" section={section as Section}/>:editor?
   hasAdminWorkspace(a)?<SalesEditor key={a.user_id+':'+section+':'+(draftId??'')} kind={section==='free'||section==='studio'?section:'paid'} draftId={draftId} issueFromDraft={issueFromDraft} confirmedDraftQuote={location.state?.quote} onIssueDecision={()=>navigate(location.pathname+location.search,{replace:true,state:null})} onChanged={refresh} onNew={()=>navigate(salesBase+section,{replace:true})}/>:<p role="alert">لا تملك صلاحية إصدار الهدايا.</p>:
  showsReport&&<>{error&&<ErrorState message={error} retry={()=>setRetry(v=>v+1)}/>} {!data&&!error&&<Loading/>}
 {section==='audit'&&<><form className="sales-filters" onSubmit={e=>{e.preventDefault();setOffset(0);setQuery({p_search:search,...(from?{p_from:from+'T00:00:00+03:00'}:{}),...(to?{p_to:new Date(+new Date(to+'T00:00:00+03:00')+86400000).toISOString()}:{})});}}><label>بحث في السجل<input value={search} onChange={e=>setSearch(e.target.value)}/></label><label>من تاريخ<DateField type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>إلى تاريخ<DateField type="date" min={from} value={to} onChange={e=>setTo(e.target.value)}/></label><Button type="submit">عرض النتائج</Button></form><section className="sales-list">{data?.rows.slice(0,50).map(r=>{const e=r as unknown as{event:string;occurred_at:string;before_values:AuditValues|null;after_values:AuditValues|null};return <article className="pw-card" key={r.id}><h3>{auditKinds[e.event]??'عملية موثقة'}</h3><p>{r.actor_name} · {date(e.occurred_at)}</p><details><summary>تفاصيل العملية</summary><Snapshot label="قبل العملية" data={e.before_values}/><Snapshot label="بعد العملية" data={e.after_values}/></details></article>;})}</section>{data&&!data.rows.length&&<Empty>لا توجد سجلات مطابقة.</Empty>}<nav className="sales-actions"><button disabled={!offset} onClick={()=>setOffset(n=>n-50)}>السابق</button><span>صفحة {number(offset/50+1)}</span><button disabled={!data?.has_more} onClick={()=>setOffset(n=>n+50)}>التالي</button></nav></>}
 </>}
 </Suspense>
 </main></div></AgentWorkspaceVisualContext.Provider></AdminAppearance.Provider>;
}
