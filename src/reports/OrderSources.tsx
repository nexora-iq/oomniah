import {useEffect,useState} from 'react';
import {supabase} from '../supabase';
import {useAuthoritySession} from '../authority/client';
import {Card,ErrorState,Loading,Table} from '../admin-experience/ui';
import PeriodPicker from '../admin-experience/PeriodPicker';
import {usePeriod} from '../admin-experience/period';
import {money,number} from '../agent-workspace/format';

type SourceTotal={source:string;source_label?:string;orders:number;sales:number;customers:number;links:number;net_iqd:string;received_iqd:string;share_pct?:number};
const sourceNames:Record<string,string>={instagram:'إنستغرام',tiktok:'تيك توك',whatsapp:'واتساب',other:'أخرى',unclassified:'غير مصنّف'};
const percentage=new Intl.NumberFormat('ar-IQ',{maximumFractionDigits:1});

export default function OrderSources({scope}:{scope:'official'|'platform'}){
 const auth=useAuthoritySession()!,period=usePeriod('month'),{from,to}=period.range;
 const [version,setVersion]=useState(0);
 const scopeKey=JSON.stringify([auth.user_id,auth.revision,scope]);
 const key=JSON.stringify([scopeKey,from,to]);
 const [state,setState]=useState<{scope:string;key:string;rows?:SourceTotal[];error?:string;pending:boolean}>();
 const data=state?.scope===scopeKey&&state.key===key?state:undefined;
 useEffect(()=>{
  const controller=new AbortController();
  setState(previous=>({scope:scopeKey,key,rows:previous?.key===key?previous.rows:undefined,pending:true}));
  const fetchRows=async()=>{
   try{
    const {data,error}=await supabase.rpc('oomniah_order_source_report_v2',{p_revision:auth.revision,p_from:from,p_to:to,p_scope:scope}).abortSignal(controller.signal);
    if(error||!Array.isArray(data))throw Error('تعذّر تحديث تقرير المصادر. تحقق من الاتصال والصلاحية.');
    if(!controller.signal.aborted)setState({scope:scopeKey,key,rows:data,pending:false});
   }catch(failure){
    if(!controller.signal.aborted)setState(previous=>({scope:scopeKey,key,rows:previous?.key===key?previous.rows:undefined,
     pending:false,error:(failure as Error).message}));
   }
  };
  void fetchRows();
  return()=>controller.abort();
 },[auth.revision,from,to,scope,scopeKey,key,version]);
 useEffect(()=>{
  const refresh=()=>setVersion(value=>value+1);
  window.addEventListener('oomniah:records-changed',refresh);
  return()=>window.removeEventListener('oomniah:records-changed',refresh);
 },[]);
 return <Card className="aw-card">
  <div className="ap-section-heading"><h2>مصادر الطلبات</h2><PeriodPicker state={period} options={['today','this_week','month','custom']}/></div>
  {data?.error&&<ErrorState message={data.rows?'تعذّر تحديث التقرير. هذه آخر بيانات محفوظة للفترة.':data.error} retry={()=>setVersion(n=>n+1)}/>}
  {data?.rows?<div aria-busy={data.pending}><Table headings={['المصدر','الطلبات','المبيعات','الزبائن الفريدون','روابط الهدايا','صافي المبيعات','المساهمة','المحصّل']}
   rows={data.rows.map(row=>[row.source_label||sourceNames[row.source]||row.source,number(row.orders),number(row.sales),number(row.customers),
    number(row.links),money(row.net_iqd),row.share_pct==null?'—':percentage.format(row.share_pct)+'٪',money(row.received_iqd)])}/></div>:
   !data?.error&&<Loading/>}
 </Card>;
}

