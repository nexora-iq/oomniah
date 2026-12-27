import {useNavigate,useSearchParams} from 'react-router-dom';
import GiftRecord from '../records/GiftRecord';
import {recordPath} from '../records/api';
import {useEffect,useState} from 'react';
import {Search} from 'lucide-react';
import {Button,Empty,ErrorState,Loading} from '../admin-experience/ui';
import {ChoiceDialog} from '../issuance/GiftFormControls';
import {GiftCard,type Action} from '../admin-experience/records/Cards';
import {RecordActions} from '../admin-experience/records/LinksWorkspace';
import {parsedSearch} from '../admin-experience/records/model';
import type {Data,Row} from '../admin-experience/records/api';
import '../admin-experience/records/records.css';
import {salesRpc} from './api';

const filters=[['','جميع الروابط'],['active','النشطة'],['waiting','غير المفتوحة'],['hour','تنتهي خلال ساعة'],['day','تنتهي خلال 24 ساعة'],['expired','المنتهية'],['disabled','الموقوفة'],['permanent','الدائمة']];
const kinds=[['','كل التصنيفات'],['paid','هدية للبيع'],['free','مجانية'],['studio','للتصوير']];
const options=(items:string[][])=>items.map(([value,label])=>({value,label}));
export default function SalesLinks({revision}:{revision:string}){
 const navigate=useNavigate();
 const [params,setParams]=useSearchParams();
 const [search,setSearch]=useState(''),[input,setInput]=useState(''),[filter,setFilter]=useState(''),[kind,setKind]=useState(''),[offset,setOffset]=useState(0),[retry,setRetry]=useState(0);
 const [data,setData]=useState<Data>(),[loading,setLoading]=useState(true),[error,setError]=useState(''),[note,setNote]=useState('');
 const [selected,setSelected]=useState<Row>(),[action,setAction]=useState<Action>();
 const linkedId=params.get('recordKind')==='gift'?params.get('record'):null;
 const detailId=linkedId??selected?.id;
 const detail=data?.rows.find(row=>row.id===detailId)??(selected?.id===detailId?selected:undefined);
 function closeDetail(){
  setSelected(undefined);
  if(linkedId)setParams(current=>{const next=new URLSearchParams(current);next.delete('record');next.delete('recordKind');return next;},{replace:true});
 }
 useEffect(()=>{
  let live=true;setLoading(true);setError('');
  void salesRpc<Data>('oomniah_sales_links_v1',{p_revision:revision,p_query:{search,filter,kind,offset}})
   .then(value=>{if(live)setData(value);}).catch((failure:Error)=>{if(live)setError(failure.message);}).finally(()=>{if(live)setLoading(false);});
  return()=>{live=false;};
 },[revision,search,filter,kind,offset,retry]);
 useEffect(()=>{
  const receive=(event:Event)=>setNote((event as CustomEvent<string>).detail);
  const refresh=()=>setRetry(n=>n+1);
  window.addEventListener('oomniah:record-notice',receive);
  window.addEventListener('oomniah:records-changed',refresh);
  return()=>{window.removeEventListener('oomniah:record-notice',receive);window.removeEventListener('oomniah:records-changed',refresh);};
 },[]);
 return <section className="admin-premium ap-records om-sales-links">
  <form className="sales-filters" onSubmit={event=>{event.preventDefault();setSearch(parsedSearch(input));setOffset(0);}}>
   <label>البحث عن رابط<input type="search" value={input} onChange={event=>setInput(event.target.value)} placeholder="اسم الزبون، وسيلة التواصل أو الرابط" maxLength={512}/></label>
   <Button type="submit"><Search size={17}/> بحث</Button>
  </form>
  <div className="om-link-filters"><ChoiceDialog label="حالة الرابط" value={filter} options={options(filters)} onChange={value=>{setFilter(value);setOffset(0);}}/><ChoiceDialog label="تصنيف الهدية" value={kind} options={options(kinds)} onChange={value=>{setKind(value);setOffset(0);}}/></div>
  {note&&<p role="status">{note}</p>}{error&&<ErrorState message={error} retry={()=>setRetry(n=>n+1)}/>}
  {loading&&!data&&<Loading/>}
  {data&&<div className="ap-gift-grid" aria-busy={loading}>
   {data.rows.slice(0,25).map(row=><GiftCard key={row.id} row={row} asOf={data.as_of} onAction={setAction} onDetail={setSelected} allowReminder/>)}
  </div>}
  {data&&!loading&&!error&&!data.rows.length&&<Empty>لا توجد روابط تطابق البحث الحالي.</Empty>}
  {(offset>0||data?.has_more)&&<nav className="sales-actions"><Button kind="quiet" disabled={loading||!offset} onClick={()=>setOffset(n=>n-25)}>السابق</Button><Button kind="quiet" disabled={loading||!data?.has_more} onClick={()=>setOffset(n=>n+25)}>التالي</Button></nav>}
  {detailId&&<GiftRecord area="sales" key={detailId} id={detailId} row={detail} onClose={closeDetail} onChanged={()=>setRetry(n=>n+1)} go={(kind,id)=>navigate(recordPath('sales',kind,id))} onAccess={detail&&(detail.can_disable||detail.can_enable)?()=>setAction({type:'access',row:detail}):undefined} onRenew={detail?.can_renew?()=>setAction({type:'renew',row:detail}):undefined}/>}
  {action&&<RecordActions action={action} onClose={()=>setAction(undefined)} onDone={()=>{setAction(undefined);setRetry(n=>n+1);setNote('حُفظ الإجراء بنجاح.');}} onChange={setAction}/>}
 </section>;
}
