import {CalendarClock,FileDown,Filter,Printer} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {Line,LineChart,Legend,ResponsiveContainer,Tooltip,XAxis,YAxis,Bar,BarChart} from 'recharts';
import {supabase} from '../supabase';
import {useAuthoritySession} from '../authority/client';
import {Button,Card,Empty,ErrorState,Loading,Table} from '../admin-experience/ui';
import AdminSelect from '../admin-experience/AdminSelect';
import PeriodPicker from '../admin-experience/PeriodPicker';
import {usePeriod} from '../admin-experience/period';
import {recordPath} from '../records/api';
import BrandLogo from '../brand/BrandLogo';
import {reportKinds,reportGrains,reportOperations,reportPresentation,reportScopes,reportValue,scopedReports,type Report,type ReportFormat,type ReportGrain,type ReportQuery,type ReportScope} from './model';
import ScheduledOperations from './ScheduledOperations';
import OrderSources from './OrderSources';
import './reports.css';

const pageSize=25;

export default function ReportsWorkspace(){
 const account=useAuthoritySession()!, [params]=useSearchParams();
 const [tab,setTab]=useState(params.get('tab')==='schedule'?'schedule':params.get('tab')==='sources'?'sources':'reports');
 const [kind,setKind]=useState(params.get('kind')??'general');
 const [scope,setScope]=useState<ReportScope>('platform'),[agents,setAgents]=useState<string[]>([]);
 const [agentSearch,setAgentSearch]=useState(''),[operation,setOperation]=useState<ReportQuery['operation']>('');
 const [grain,setGrain]=useState<ReportGrain|''>('');
 const [offset,setOffset]=useState(0),[attempt,setAttempt]=useState(0);
 const [report,setReport]=useState<{key:string;data:Report}>(),[choices,setChoices]=useState<{revision:string|null;user:string;rows:Report['agents']}>();
 const [error,setError]=useState(''),[exportError,setExportError]=useState(''),[exporting,setExporting]=useState<ReportFormat>();
 const activeDownload=useRef<AbortController|null>(null);
 const period=usePeriod(),{from,to}=period.range;
 const has=(p:string)=>account.owner||account.permissions.some(g=>g.permission===p);
 const canSchedule=has('operations.schedule.manage');
 const ops=has('reports.view')||has('finance.treasury.read');
 const allowed=Object.entries(reportKinds).filter(([k])=>['finance','months'].includes(k)?has('finance.treasury.read'):k==='agents'?has('reports.agents'):k==='coupons'?has('catalog.usage.read'):k==='ads'?has('communications.view'):k==='notifications'?has('notifications.view'):k==='maintenance'?has('content.maintenance.reports'):k==='customers'?ops&&has('customers.view'):ops);
 const selected=allowed.some(([k])=>k===kind)?kind:allowed[0]?.[0];
 const scoped=!!selected&&scopedReports.includes(selected);
 const agentsOnly=selected==='agents'||selected==='agent_goals';
 const canOperation=selected==='sales'||selected==='catalog';
 const hasSeries=!!selected&&['general','sales','finance','catalog','agents'].includes(selected);
 const query:ReportQuery={scope:scoped?scope:'platform',agents:scoped&&scope==='selected'?agents:[],operation:canOperation?operation:'',...(hasSeries&&grain?{grain}:{})};
 const queryKey=JSON.stringify(query);
 const ready=query.scope!=='selected'||query.agents.length>0;
 const key=JSON.stringify([account.user_id,account.revision,from,to,selected,queryKey,offset]);
 const data=report?.key===key?report.data:undefined;
 const agentOptions=choices?.revision===account.revision&&choices.user===account.user_id?choices.rows:[];
 useEffect(()=>{
  if(tab!=='reports'||!selected||!ready)return;
  const controller=new AbortController();
  setError('');
  void supabase.rpc('oomniah_admin_reports_v2',{p_revision:account.revision,p_from:from,p_to:to,p_kind:selected,p_query:JSON.parse(queryKey),p_offset:offset}).abortSignal(controller.signal).then(result=>{
   if(controller.signal.aborted)return;
   if(result.error||!result.data){setError('تعذّر تحميل التقرير. راجع الفترة والصلاحية ثم أعد المحاولة.');return;}
   const next=result.data as Report;
   if(scoped&&Array.isArray(next.agents))setChoices({revision:account.revision,user:account.user_id,rows:next.agents});
   setReport(previous=>({key,data:offset>0&&!next.series&&previous?.data.series?{...next,series:previous.data.series}:next}));
  });
  return()=>controller.abort();
 },[account.revision,account.user_id,selected,scoped,from,to,queryKey,offset,ready,tab,key,attempt]);
 useEffect(()=>{
  const refresh=()=>setAttempt(value=>value+1);
  window.addEventListener('oomniah:records-changed',refresh);
  return()=>window.removeEventListener('oomniah:records-changed',refresh);
 },[]);
 useEffect(()=>()=>{activeDownload.current?.abort();},[]);
 async function download(format:ReportFormat){
  if(!data||activeDownload.current)return;
  const controller=new AbortController();
  activeDownload.current=controller;setExporting(format);setExportError('');
  let printFrame:HTMLIFrameElement|undefined;
  try{
   const session=(await supabase.auth.getSession()).data.session;
   if(!session)throw Error('session');
   const response=await fetch('/functions/v1/admin-report-export',{method:'POST',
    headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({revision:account.revision,from,to,kind:selected,query,format}),
    cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(90000)])});
   if(!response.ok)throw Error('export');
   if(format==='print'){
    const html=await response.text();
    printFrame=document.createElement('iframe');
    printFrame.className='om-report-print-frame';
    printFrame.title='نسخة الطباعة من تقرير أمنية';
    printFrame.setAttribute('sandbox','allow-same-origin allow-modals');
    const frame=printFrame;
    await new Promise<void>((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('print')),10000);
     frame.addEventListener('load',()=>{clearTimeout(timer);resolve();},{once:true});
     frame.srcdoc=html;
     document.body.append(frame);
    });
    if(controller.signal.aborted||!frame.contentWindow)throw Error('print');
    await frame.contentDocument?.fonts.ready;
    frame.contentWindow.addEventListener('afterprint',()=>frame.remove(),{once:true});
    frame.contentWindow.focus();frame.contentWindow.print();
    setTimeout(()=>frame.remove(),300000);
   }else{
    const url=URL.createObjectURL(await response.blob()),link=document.createElement('a');
    link.href=url;link.download='OOMNIA-'+selected+'-'+from+'.'+format;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
   }
  }catch{printFrame?.remove();if(!controller.signal.aborted)setExportError('تعذّر تجهيز المستند. راجع الجلسة أو اختر فترة أصغر ثم أعد المحاولة.');}
  finally{activeDownload.current=null;if(!controller.signal.aborted)setExporting(undefined);}
 }
 function destination(row:Record<string,unknown>){
  const id=typeof row.id==='string'&&/^[a-f0-9-]{36}$/i.test(row.id)?row.id:undefined;
  if(!id)return null;
  if(selected==='customers'&&has('customers.view'))return recordPath('admin','customer',id);
  if(selected==='agents'&&has('agents.view'))return '/control/platform/agents?agentProfile='+id;
  if(selected==='ads'&&has('communications.view'))return '/control/platform/communications?campaign='+id;
  if(selected==='notifications'&&has('notifications.view'))return '/control/platform/notifications?notice='+id;
  return null;
 }
 const summary=data&&selected?reportPresentation(data,selected,query):undefined;
 const rows=data?.rows.slice(0,pageSize),links=rows?.map(destination),linked=links?.some(Boolean);
 return <section className="reports-workspace om-reports" dir="rtl" data-testid="admin08-reports">
  <header className="ap-page-heading"><div><h1>{tab==='schedule'?'العمليات المجدولة':tab==='sources'?'تقارير المبيعات':'التقارير'}</h1></div>
   <div className="ap-actions">{tab!=='reports'?<Button kind="quiet" onClick={()=>setTab('reports')}>العودة إلى التقارير</Button>:<>
    {account.owner&&<Button kind="quiet" onClick={()=>setTab('sources')}>مصادر الطلبات</Button>}
    {canSchedule&&<Button kind="quiet" onClick={()=>setTab('schedule')}><CalendarClock size={17}/> العمليات المجدولة</Button>}
   </>}</div>
  </header>
  {tab==='sources'?(account.owner?<OrderSources scope="platform"/>:<Empty>تقرير المصادر متاح للمؤسس.</Empty>):tab==='schedule'?(canSchedule?<ScheduledOperations/>:<Empty>لا تملك صلاحية الجدولة.</Empty>):selected?<>

   <Card className="om-report-filters">
    <div className="om-report-filter-grid">
     <label><span><Filter size={16}/> نوع التقرير</span><AdminSelect value={selected} onChange={event=>{setKind(event.target.value);setOffset(0);setScope('platform');setAgents([]);setOperation('');setGrain('');setAgentSearch('');setError('');}}>{allowed.map(([key,label])=><option key={key} value={key}>{label}</option>)}</AdminSelect></label>
     <PeriodPicker state={{...period,change:(preset,range)=>{period.change(preset,range);setOffset(0);}}}/>
     {scoped&&<label>نطاق التقرير<AdminSelect value={agentsOnly&&scope==='platform'?'agents':scope} onChange={event=>{setScope(event.target.value as ReportScope);setOffset(0);setError('');}}>
      {Object.entries(reportScopes).filter(([value])=>!agentsOnly||value!=='official'&&value!=='platform').map(([value,label])=><option key={value} value={value}>{label}</option>)}
     </AdminSelect></label>}
     {hasSeries&&<label>تجميع الرسم البياني<AdminSelect value={grain} onChange={event=>{setGrain(event.target.value as ReportGrain|'');setOffset(0);}}>
      <option value="">حسب الفترة</option>{Object.entries(reportGrains).map(([id,label])=><option key={id} value={id}>{label}</option>)}
     </AdminSelect></label>}
     {canOperation&&<label>النشاط<AdminSelect value={operation} onChange={event=>{setOperation(event.target.value as ReportQuery['operation']);setOffset(0);}}>{Object.entries(reportOperations).map(([value,label])=><option key={value} value={value}>{label}</option>)}</AdminSelect></label>}
    </div>
    {scoped&&scope==='selected'&&<fieldset className="om-report-agents">
     <legend>اختيار الوكلاء · {agents.length} محدد</legend>
     <label>البحث بالاسم<input type="search" value={agentSearch} onChange={event=>setAgentSearch(event.target.value)}/></label>
     <div>{agentOptions.filter(agent=>agent.name.toLowerCase().includes(agentSearch.trim().toLowerCase())).map(agent=><label key={agent.id} className="ap-check">
      <input type="checkbox" checked={agents.includes(agent.id)} disabled={agents.length>=100&&!agents.includes(agent.id)} onChange={event=>{setAgents(previous=>event.target.checked?[...previous,agent.id]:previous.filter(id=>id!==agent.id));setOffset(0);}}/>{agent.name}
     </label>)}</div>
     {!agentOptions.length&&<p>لا توجد خيارات متاحة بعد. اعرض تقرير جميع الوكلاء أولاً لتحميل القائمة المصرح بها.</p>}
    </fieldset>}
    <div className="ap-actions">
     <Button kind="quiet" disabled={!ready} onClick={()=>setAttempt(n=>n+1)}>تحديث النتائج</Button>
     {(['pdf','xlsx','docx','print'] as const).map(format=><Button key={format} kind={format==='pdf'?'primary':'quiet'} busy={exporting===format} disabled={!data||!!exporting} onClick={()=>void download(format)}>
      {format==='print'?<Printer size={16}/>:<FileDown size={16}/>} {({pdf:'تصدير PDF',xlsx:'تصدير Excel',docx:'تصدير Word',print:'طباعة'})[format]}
     </Button>)}
    </div>
    {exportError&&<p className="ap-error" role="alert">{exportError}</p>}
   </Card>
   {error&&<ErrorState message={data?'تعذّر التحديث. هذه آخر نتائج الفترة المختارة.':error} retry={()=>setAttempt(n=>n+1)}/>}
   {!ready?<Empty>اختر وكيلاً واحداً أو عدة وكلاء لعرض النتائج.</Empty>:!data||!summary?(!error&&<Loading/>):<>
    <Card className="om-report-summary">
     <header><BrandLogo width={102} height={35}/><div><h2>{data.title}</h2><p>{summary.scope} · <bdi>{summary.range}</bdi>{query.operation&&' · '+summary.operation}</p></div></header>
     {!!summary.metrics.length&&<div className="om-report-kpis">{summary.metrics.map(({label,value})=><dl key={label}><dt>{label}</dt><dd>{value}</dd></dl>)}</div>}
     {!!summary.comparisons.length&&<dl className="om-report-comparison">{summary.comparisons.map(({label,value})=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
    </Card>
    {!!summary.chartColumns.length&&<Card><h2>تطوّر الأداء خلال الفترة</h2><div className="report-chart" dir="ltr">
     <ResponsiveContainer width="100%" height="100%"><LineChart data={summary.series.map(row=>({...row,...Object.fromEntries(summary.chartColumns.map(col=>[col.key,row[col.key]==null?undefined:Number(row[col.key])]))}))}>
      <XAxis dataKey="day" minTickGap={30}/><YAxis yAxisId="money"/>{summary.chartColumns.some(col=>col.key==='count')&&<YAxis yAxisId="count" orientation="right" allowDecimals={false}/>}<Tooltip/><Legend/>
      {summary.chartColumns.map(col=><Line key={col.key} type="monotone" yAxisId={col.key==='count'?'count':'money'} dataKey={col.key} name={col.label} stroke={col.color} dot={summary.series.length===1} isAnimationActive={false}/>)}
     </LineChart></ResponsiveContainer>
    </div></Card>}
    {(selected==='agents'||selected==='catalog')&&!!rows?.length&&<Card><h2>{selected==='agents'?'مقارنة مبيعات الوكلاء':'مقارنة مبيعات الثيمات والباقات'}</h2>
     <p className="ap-muted">أول عشرة نتائج في الصفحة الحالية</p>
     <div className="report-chart" dir="ltr"><ResponsiveContainer width="100%" height="100%"><BarChart data={rows.slice(0,10).map(row=>({name:selected==='catalog'?String(row.name)+' · '+String(row.package):String(row.name),sales:Number(row.sales_iqd)}))} margin={{bottom:18}}>
      <XAxis dataKey="name" tickFormatter={name=>String(name).length>14?String(name).slice(0,14)+'…':String(name)}/><YAxis/><Tooltip/><Bar dataKey="sales" name="المبيعات" fill="#b51945" isAnimationActive={false}/>
     </BarChart></ResponsiveContainer></div>
    </Card>}
    <Card className="om-report-results"><header className="ap-section-heading"><h2>تفاصيل التقرير</h2><span className="ap-muted">صفحة {offset/pageSize+1}</span></header>
     {rows?.length?<Table headings={[...data.columns.map(c=>c.label),...(linked?['العملية المرتبطة']:[])]} rows={rows.map((row,index)=>[
      ...data.columns.map(c=>reportValue(row[c.key],c.type)),...(linked?[links?.[index]?<Link key="record" className="ap-button ap-quiet" to={links[index]!}>فتح السجل</Link>:'—']:[]),
     ])}/>:<Empty>لا توجد نتائج لهذه الفترة والنطاق.</Empty>}
     {(!!offset||data.more)&&<div className="ap-pagination"><Button kind="quiet" disabled={!offset} onClick={()=>setOffset(n=>Math.max(0,n-pageSize))}>السابق</Button><Button kind="quiet" disabled={!data.more} onClick={()=>setOffset(n=>n+pageSize)}>التالي</Button></div>}
    </Card>
   </>}
  </>:<Empty>لا توجد تقارير متاحة لهذا الحساب.</Empty>}
 </section>;
}
