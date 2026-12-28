import {useEffect,useState} from 'react';
import {ArrowLeft,ClipboardList,FileDown,FileText,Gift,Link2,Printer,ReceiptText} from 'lucide-react';
import {Link} from 'react-router-dom';
import {Button,ErrorState,Loading} from '../admin-experience/ui';
import {supabase} from '../supabase';
import {workingDraft} from '../issuance/workingDrafts';
import {addDays,baghdadDay} from '../superadmin-v2/dates';
import {number,money} from '../agent-workspace/format';
import {salesRpc} from './api';
import PeriodPicker from '../admin-experience/PeriodPicker';
import {usePeriod} from '../admin-experience/period';
import {Table} from '../admin-experience/ui';
import {fillEnabled} from '../customer-fill/protocol';

type Day={summary:{official_sales_count:number;sales_iqd:string;links:number;free:number;studio:number}};
type SourceTotal={source:string;confirmed:number;customers:number;links:number;net_iqd:string;received_iqd:string};
const sourceNames:Record<string,string>={instagram:'إنستغرام',tiktok:'تيك توك',other:'أخرى',unclassified:'غير مصنّف'};

function OrderSources({revision}:{revision:string}){
 const period=usePeriod(),{from,to}=period.range;
 const [rows,setRows]=useState<SourceTotal[]>(),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  let live=true;
  setRows(undefined);setFailed(false);
  void salesRpc<SourceTotal[]>('oomniah_order_source_report_v1',{p_revision:revision,p_from:from,p_to:to})
   .then(value=>{if(live)setRows(value);},()=>{if(live)setFailed(true);});
  return()=>{live=false;};
 },[revision,from,to,retry]);
 return <section className="aw-card" aria-label="مصادر الطلبات">
  <div className="ap-section-heading"><h2>مصادر الطلبات</h2><PeriodPicker state={period} options={['today','month','custom']}/></div>
  {failed?<ErrorState message="تعذّر تحميل إحصائيات مصادر الطلبات." retry={()=>setRetry(n=>n+1)}/>:rows?
   <Table headings={['المصدر','الطلبات المؤكدة','الزبائن','الروابط المبيوعة','صافي المبيعات','المحصّل المسجّل']}
    rows={rows.map(row=>[sourceNames[row.source]??row.source,number(row.confirmed),number(row.customers),number(row.links),money(row.net_iqd),money(row.received_iqd)])}/>:
   <p role="status">جارٍ تحميل مصادر الطلبات…</p>}
 </section>;
}
export default function SalesHome({owner,revision}:{owner:boolean;revision:string}){
 const day=baghdadDay(),end=addDays(day,1);
 const [data,setData]=useState<Day>(),[drafts,setDrafts]=useState<number>(),[error,setError]=useState(''),[reportError,setReportError]=useState(''),[retry,setRetry]=useState(0);
 const [busy,setBusy]=useState<'pdf'|'print'>();
 useEffect(()=>{
  if(!owner)return;
  let live=true;
  const controller=new AbortController();
  setError('');
  void salesRpc<Day>('oomniah_admin_reports_v2',{p_revision:revision,p_from:day,p_to:end,p_kind:'general',p_query:{view:'sales_day'}})
   .then(value=>{if(live)setData(value);}).catch((failure:Error)=>{if(live)setError(failure.message);});
  void workingDraft<{total:number}>({revision},'list',{},controller.signal).then(result=>{if(live)setDrafts(result.total);}).catch(()=>{});
  return()=>{live=false;controller.abort();};
 },[owner,revision,day,end,retry]);
 async function output(format:'pdf'|'print'){
  if(busy)return;
  setBusy(format);setReportError('');
  let frame:HTMLIFrameElement|undefined;
  try{
   const session=(await supabase.auth.getSession()).data.session;
   if(!session)throw Error('session');
   const response=await fetch('/functions/v1/admin-report-export',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({revision,from:day,to:end,kind:'general',query:{view:'sales_day'},format}),cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(90000)});
   if(!response.ok)throw Error('report');
   if(format==='pdf'){
    const url=URL.createObjectURL(await response.blob()),anchor=document.createElement('a');
    anchor.href=url;anchor.download='OOMNIA-sales-'+day+'.pdf';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
   }else{
    frame=document.createElement('iframe');const print=frame;
    print.className='om-report-print-frame';print.title='طباعة ملخص المبيعات';print.style.cssText='position:fixed;inset:auto 0 0 auto;width:1px;height:1px;border:0;pointer-events:none;opacity:0';
    print.setAttribute('sandbox','allow-same-origin allow-modals');
    const html=await response.text();
    await new Promise<void>((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('print')),10000);print.addEventListener('load',()=>{clearTimeout(timeout);resolve();},{once:true});print.srcdoc=html;document.body.appendChild(print);});
    await print.contentDocument?.fonts.ready;
    if(!print.contentWindow)throw Error('print');
    print.contentWindow.addEventListener('afterprint',()=>print.remove(),{once:true});
    print.contentWindow.focus();print.contentWindow.print();setTimeout(()=>print.remove(),300000);
   }
  }catch{frame?.remove();setReportError('تعذّر تجهيز ملخص اليوم. حاول مرة أخرى.');}
  finally{setBusy(undefined);}
 }
 const stats=data?.summary;
 return <section className="om-sales-home" aria-label="مبيعات أمنية">
  <header className="om-sales-mast"><div><span>مساحة المبيعات الرسمية</span><h1>مبيعات أمنية</h1><p>أنشئ هدية، تابع روابطك، واستكمل ما بدأت.</p></div>
   {owner&&<div className="om-sales-today"><ReceiptText size={22}/><div><b>نشاط اليوم</b><time dateTime={day}>{new Intl.DateTimeFormat('ar-IQ',{dateStyle:'long',timeZone:'Asia/Baghdad'}).format(new Date(day+'T12:00:00Z'))}</time></div></div>}
  </header>
  {owner&&<div className="om-sales-insights">
   {error&&<ErrorState message={error} retry={()=>setRetry(n=>n+1)}/>}
   {!stats&&!error&&<Loading/>}
   {stats&&<div className="om-sales-stats">{[['مبيعات اليوم',number(stats.official_sales_count)],['قيمة المبيعات',money(stats.sales_iqd)],['روابط اليوم',number(stats.links)]].map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>}
   {stats&&<div className="sales-actions"><Button kind="quiet" busy={busy==='print'} disabled={!!busy} onClick={()=>void output('print')}><Printer size={17}/> طباعة ملخص اليوم</Button><Button kind="quiet" busy={busy==='pdf'} disabled={!!busy} onClick={()=>void output('pdf')}><FileDown size={17}/> تنزيل PDF</Button></div>}
   {reportError&&<p role="alert">{reportError}</p>}
  </div>}
  <div className="om-sales-home-grid">
   <Link className="om-sales-home-create" to="/workspace/sales/create"><span><Gift size={28}/></span><div><h2>إنشاء هدية جديدة</h2><p>اختر الثيم وجهّز هديتك في خطوة واحدة.</p></div><ArrowLeft size={22}/></Link>
   {owner&&fillEnabled&&<Link to="/workspace/sales/fill"><span><ClipboardList size={26}/></span><div><h2>إنشاء رابط تعبئة</h2><p>خلّي الزبون يعبّي تفاصيل هديته بنفسه.</p></div><ArrowLeft size={20}/></Link>}
   <Link to="/workspace/sales/links"><span><Link2 size={26}/></span><div><h2>إدارة الروابط</h2><p>ابحث عن هدية، تابع صلاحيتها أو جدّدها.</p></div><ArrowLeft size={20}/></Link>
   {owner&&<Link to="/workspace/sales/drafts"><span><FileText size={25}/></span><div><h2>المسودات</h2><p>{drafts===undefined?'المسودات المحفوظة':number(drafts)+' مسودة محفوظة'}</p></div><ArrowLeft size={20}/></Link>}
  </div>
  {owner&&<OrderSources revision={revision}/>}
 </section>;
}
