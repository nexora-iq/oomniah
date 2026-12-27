import {useEffect,useState} from 'react';
import {supabase} from '../../supabase';
import AdminSelect from '../AdminSelect';
import {Button,Card,ErrorState,Loading} from '../ui';
import './legacy-review.css';

const labels={sale:'مبيع',free:'مجاني',content:'تصوير وصناعة محتوى',test:'تجريبي',unclassified:'غير مصنّف'};
type Category=keyof typeof labels;
type Row={kind:'gift'|'vip';id:string;theme:string;created_at:string;expires_at:string|null;duration_type:string|null;status:string;classification:Category;customer?:string;amount_iqd?:number;sold_on?:string;agent_id?:string};
type Snapshot={rows:Row[];counts:Record<Category|'total'|'legacy_revenue'|'v2_revenue'|'v2'|'combined',number>;finance?:{revenue_iqd:string;costs_iqd:string;net_iqd:string};agents:{id:string;name:string}[]};
const date=(value:string|null)=>value?new Intl.DateTimeFormat('ar-IQ',{timeZone:'Asia/Baghdad',dateStyle:'medium'}).format(new Date(value)):'—';
const amount=(value:number)=>new Intl.NumberFormat('ar-IQ').format(value)+' د.ع';
const rowKey=(item:Row)=>item.kind+':'+item.id;

export default function LegacyReview({revision}:{revision:string}){
 const [data,setData]=useState<Snapshot>(),[query,setQuery]=useState(''),[search,setSearch]=useState('');
 const [filter,setFilter]=useState(''),[offset,setOffset]=useState(0),[attempt,setAttempt]=useState(0);
 const [selected,setSelected]=useState<Row[]>([]),[category,setCategory]=useState<Category>('unclassified');
 const [customer,setCustomer]=useState(''),[saleAmount,setSaleAmount]=useState(''),[soldOn,setSoldOn]=useState(''),[agent,setAgent]=useState('');
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();setError('');setData(undefined);
  void supabase.rpc('oomniah_legacy_review_v1',{p_revision:revision,p_action:'read',p_input:{classification:filter,search,offset}})
   .abortSignal(AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]))
   .then(({data:result,error:failure})=>{if(controller.signal.aborted)return;if(failure||!result)setError('تعذّر تحميل سجل مراجعة الروابط.');else setData(result);});
  return()=>controller.abort();
 },[revision,filter,search,offset,attempt]);
 function choose(rows:Row[]){
  setSelected(rows);setNotice('');const [row]=rows;
  setCategory(rows.length===1?row.classification:'unclassified');setCustomer(rows.length===1?row.customer??'':'');
  setSaleAmount(rows.length===1?String(row.amount_iqd??''):'');setSoldOn(rows.length===1?row.sold_on??'':'');setAgent(rows.length===1?row.agent_id??'':'');
 }
 async function save(){
  if(busy||!selected.length)return;
  setBusy(true);setError('');
  try{
   const {error:failure}=await supabase.rpc('oomniah_legacy_review_v1',{p_revision:revision,p_action:'save',p_input:{classification:category,
    links:selected.map(({kind,id})=>({kind,id})),...(category==='sale'?{customer,amount:saleAmount,sold_on:soldOn,agent_id:agent}:{})}}).abortSignal(AbortSignal.timeout(12000));
   if(failure)throw failure;
   choose([]);setNotice('حُفظ التصنيف في المراجعة التاريخية.');setAttempt(x=>x+1);
  }catch{setError('تعذّر حفظ التصنيف. راجع البيانات وأعد المحاولة.');}finally{setBusy(false);}
 }
 return <section className="ap-legacy-review" dir="rtl"><h2>مراجعة روابط V1</h2>
  {notice&&<p role="status">{notice}</p>}{error&&<ErrorState message={error} retry={()=>setAttempt(x=>x+1)}/>}
  {!data?!error&&<Loading/>:<><Card><dl className="ap-legacy-counts">
   {Object.entries({total:'إجمالي الروابط',...labels,v2:'مبيعات V2',combined:'المبيعات المراجعة والمثبتة'}).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{data.counts[key as keyof Snapshot['counts']]}</dd></div>)}
   <div><dt>مبالغ المبيعات المدققة في V1</dt><dd>{amount(data.counts.legacy_revenue)}</dd></div><div><dt>قيمة مبيعات V2</dt><dd>{amount(data.counts.v2_revenue)}</dd></div>
   {data.finance&&<><div><dt>إيرادات أمنية من V2</dt><dd>{amount(Number(data.finance.revenue_iqd))}</dd></div><div><dt>مصروفات V2</dt><dd>{amount(Number(data.finance.costs_iqd))}</dd></div><div><dt>صافي أرباح V2</dt><dd>{amount(Number(data.finance.net_iqd))}</dd></div></>}
  </dl>
  <p>صافي أرباح V1 غير محسوب لعدم توفر مصروفات موثوقة.</p></Card>
  <form className="ap-legacy-controls" onSubmit={event=>{event.preventDefault();choose([]);setOffset(0);setSearch(query.trim());}}>
   <label>البحث<input value={query} onChange={event=>setQuery(event.target.value)} maxLength={140} placeholder="الثيم، الزبون أو المعرّف"/></label>
   <label>التصنيف<AdminSelect value={filter} onChange={event=>{choose([]);setOffset(0);setFilter(event.target.value);}}><option value="">الكل</option>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</AdminSelect></label><Button type="submit">بحث</Button>
  </form>
  {selected.length>0&&<Card><form className="ap-legacy-controls" onSubmit={event=>{event.preventDefault();void save();}}>
   <p>{selected.length} محددة</p><label>التصنيف الجديد<AdminSelect value={category} onChange={event=>setCategory(event.target.value as Category)}>{Object.entries(labels).filter(([key])=>key!=='sale'||selected.length===1).map(([key,label])=><option key={key} value={key}>{label}</option>)}</AdminSelect></label>
   {category==='sale'&&<><label>اسم الزبون<input value={customer} onChange={event=>setCustomer(event.target.value)} maxLength={140}/></label><label>المبلغ الفعلي (د.ع)<input required inputMode="numeric" pattern="[1-9][0-9]{0,11}" value={saleAmount} onChange={event=>setSaleAmount(event.target.value)}/></label><label>تاريخ البيع<input type="date" required value={soldOn} onChange={event=>setSoldOn(event.target.value)}/></label><label>الوكيل<AdminSelect value={agent} onChange={event=>setAgent(event.target.value)}><option value="">بدون وكيل</option>{data.agents.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</AdminSelect></label></>}
   <Button type="submit" busy={busy}>حفظ التصنيف</Button><Button kind="quiet" disabled={busy} onClick={()=>choose([])}>إلغاء التحديد</Button>
  </form></Card>}
  <div className="ap-legacy-list">{data.rows.slice(0,25).map(row=><Card key={rowKey(row)}><label><input type="checkbox" checked={selected.some(item=>rowKey(item)===rowKey(row))} onChange={event=>choose(event.target.checked?[...selected,row]:selected.filter(item=>rowKey(item)!==rowKey(row)))}/> {row.theme}</label><span>{labels[row.classification]}</span><span>{date(row.created_at)} · {row.duration_type??'—'}</span><span>{({active:'فعّال',expired:'منتهي',disabled:'موقوف'} as Record<string,string>)[row.status]??row.status} · {date(row.expires_at)}</span><Button kind="quiet" onClick={()=>choose([row])}>مراجعة</Button></Card>)}</div>
  {!data.rows.length&&<p>لا توجد روابط تطابق البحث.</p>}
  <div className="ap-actions"><Button kind="quiet" disabled={!offset} onClick={()=>{choose([]);setOffset(x=>x-25);}}>السابق</Button><Button kind="quiet" disabled={data.rows.length<=25} onClick={()=>{choose([]);setOffset(x=>x+25);}}>التالي</Button></div></>}
 </section>;
}
