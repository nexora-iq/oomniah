import {useEffect,useState,type FormEvent} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {ArrowUpLeft,Copy,Lightbulb} from 'lucide-react';
import {Button,Card,Empty,ErrorState,Loading,Modal,Status} from '../ui';
import AdminSelect from '../AdminSelect';
import {baghdadTime} from '../model';
import {useAuthoritySession} from '../../authority/client';
import {adminFilter} from '../../routing/paths';
import {supabase} from '../../supabase';
import AccountReportsWorkspace from './AccountReportsWorkspace';
import './suggestions.css';

const labels={new:'جديد',reviewing:'قيد الدراسة',approved:'معتمد',implemented:'منفذ',declined:'غير معتمد'} as const;
type State=keyof typeof labels;
type Row={id:string;name:string;preview:string;status:State;created_at:string};
type Detail=Omit<Row,'preview'>&{idea:string;contact:string;updated_at:string;reward_at:string|null;reward_reference:string|null};
type Page={items:Row[];new_count:number;more:boolean};

function contactHref(value:string){
 const text=value.trim();
 if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)&&!/[?&#:%]/.test(text))return 'mailto:'+text;
 if(/^\+?[0-9 ()-]{7,24}$/.test(text)){
  const phone=text.replace(/[ ()-]/g,'');
  if(/^\+?\d{7,15}$/.test(phone))return 'tel:'+phone;
 }
 return null;
}
async function request<T>(rpc:string,args:Record<string,unknown>,signal=AbortSignal.timeout(8000)){
 const {data,error}=await supabase.rpc(rpc,args).abortSignal(signal);
 if(error)throw Error(error.message);
 return data as T;
}

function Suggestions(){
 const authority=useAuthoritySession(),revision=String(authority?.revision??'');
 const [params,setParams]=useSearchParams(),selected=adminFilter(params,'suggestion');
 const [page,setPage]=useState<Page>(),[item,setItem]=useState<Detail>(),[refresh,setRefresh]=useState(0),[offset,setOffset]=useState(0);
 const [status,setStatus]=useState<State|''>(''),[search,setSearch]=useState(''),[draft,setDraft]=useState('');
 const [next,setNext]=useState<State>('new'),[reward,setReward]=useState(''),[busy,setBusy]=useState(false);
 const [error,setError]=useState(false),[detailError,setDetailError]=useState(false),[notice,setNotice]=useState(''),[saveError,setSaveError]=useState('');
 useEffect(()=>{
  if(!authority?.owner)return;
  const ctl=new AbortController();
  setPage(undefined);setError(false);
  void request<Page>('oomniah_suggestions_admin_v1',{p_revision:revision,p_query:search,p_status:status,p_offset:offset},ctl.signal)
   .then(value=>{if(!ctl.signal.aborted)setPage(value);}).catch(()=>{if(!ctl.signal.aborted)setError(true);});
  return()=>ctl.abort();
 },[authority?.owner,revision,search,status,offset,refresh]);
 useEffect(()=>{
  setItem(undefined);setDetailError(false);setSaveError('');
  if(!selected||!authority?.owner)return;
  const ctl=new AbortController();
  void request<{item:Detail|null}>('oomniah_suggestions_admin_v1',{p_revision:revision,p_id:selected},ctl.signal)
   .then(value=>{if(!ctl.signal.aborted){if(value.item){setItem(value.item);setNext(value.item.status);setReward('');}else setDetailError(true);}})
   .catch(()=>{if(!ctl.signal.aborted)setDetailError(true);});
  return()=>ctl.abort();
 },[selected,revision,authority?.owner,refresh]);
 function open(id?:string){
  const value=new URLSearchParams(params);
  if(id)value.set('suggestion',id);else value.delete('suggestion');
  setNotice('');setParams(value);
 }
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!item||busy)return;
  setBusy(true);setNotice('');setSaveError('');
  try{
   const value=await request<Detail>('oomniah_suggestion_review_v1',{
    p_revision:revision,p_id:item.id,p_expected:item.updated_at,p_status:next,p_reward_reference:reward.trim()||null,
   });
   setItem(value);setNotice('حُفظ الاقتراح.');setReward('');setRefresh(n=>n+1);
  }catch(error){setSaveError((error as Error).message==='SUGGESTION_CONFLICT'?'تغيّر الاقتراح. حدّث التفاصيل قبل الحفظ.':'تعذّر تأكيد الحفظ. أعد المحاولة.');}
  finally{setBusy(false);}
 }
 const contact=item?.contact?contactHref(item.contact):null;
 if(!authority?.owner)return null;
 return <section className="ap-suggestions" dir="rtl">
  <header className="ap-page-heading"><div><h1><Lightbulb aria-hidden="true" size={24}/> الأفكار والاقتراحات</h1>
   <p aria-live="polite">{page?'الجديدة: '+page.new_count.toLocaleString('ar-IQ'):'راجع أفكار زوّار الموقع.'}</p></div>
   <Button kind="quiet" onClick={()=>setRefresh(n=>n+1)}>تحديث</Button></header>
  <Card><form className="ap-suggestion-controls" onSubmit={event=>{event.preventDefault();setOffset(0);setSearch(draft.trim());}}>
   <label>البحث بالاسم أو الفكرة<input value={draft} onChange={event=>setDraft(event.target.value)} maxLength={100}/></label>
   <label>الحالة<AdminSelect value={status} onChange={event=>{setOffset(0);setStatus(event.target.value as State|'');}}>
    <option value="">كل الحالات</option>{Object.entries(labels).map(([value,label])=><option value={value} key={value}>{label}</option>)}
   </AdminSelect></label><Button type="submit">بحث</Button></form></Card>
  {error?<ErrorState message="تعذّر تحميل الاقتراحات." retry={()=>setRefresh(n=>n+1)}/>:!page?<Loading/>:
   page.items.length?<div className="ap-suggestion-results">{page.items.slice(0,20).map(row=><Card key={row.id}>
    <div><button className="ap-text-button" onClick={()=>open(row.id)}>{row.name||'اقتراح بدون اسم'} <ArrowUpLeft size={15}/></button>
     <p>{row.preview}</p></div><div><Status>{labels[row.status]}</Status><time dateTime={row.created_at}>{baghdadTime(row.created_at)}</time></div>
   </Card>)}</div>:<Empty>لا توجد اقتراحات مطابقة.</Empty>}
  {page&&(offset>0||page.more)&&<nav className="ap-actions" aria-label="صفحات الاقتراحات">
   <Button disabled={offset===0} onClick={()=>setOffset(n=>Math.max(0,n-20))}>السابق</Button>
   <Button disabled={!page.more} onClick={()=>setOffset(n=>n+20)}>التالي</Button>
  </nav>}
  {selected&&<Modal key={selected} title="تفاصيل الاقتراح" onClose={()=>open()} closeDisabled={busy}>
   {detailError?<ErrorState message="تعذّر فتح الاقتراح." retry={()=>setRefresh(n=>n+1)}/>:!item?<Loading/>:
    <><dl className="ap-suggestion-detail">
     <div><dt>الاسم</dt><dd>{item.name||'غير مذكور'}</dd></div>
     <div><dt>تاريخ الإرسال</dt><dd>{baghdadTime(item.created_at)}</dd></div>
     <div><dt>الفكرة</dt><dd>{item.idea}</dd></div>
     <div><dt>وسيلة التواصل</dt><dd>{item.contact||'غير مذكورة'}</dd></div>
    </dl>
    {item.contact&&<div className="ap-actions">{contact&&<a className="ap-button ap-quiet" href={contact}>تواصل مع صاحب الفكرة</a>}
     <Button kind="quiet" onClick={()=>void navigator.clipboard.writeText(item.contact).then(()=>setNotice('نُسخت وسيلة التواصل.')).catch(()=>setNotice('حدّد وسيلة التواصل وانسخها يدوياً.'))}><Copy size={15}/> نسخ وسيلة التواصل</Button></div>}
    <form className="ap-suggestion-review" onSubmit={save}>
     <label>حالة الاقتراح<AdminSelect disabled={busy||!!item.reward_at} value={next} onChange={event=>setNext(event.target.value as State)}>
      {Object.entries(labels).map(([value,label])=><option value={value} key={value}>{label}</option>)}
     </AdminSelect></label>
     {item.reward_at?<p>سُلّمت المكافأة في {baghdadTime(item.reward_at)}. المرجع: {item.reward_reference}</p>:next==='implemented'&&<>
      <p>سلّم المكافأة من مساحة الهدايا المجانية، ثم سجّل مرجعها هنا.</p>
      <Link className="ap-text-button" to="/workspace/sales/free" target="_blank" rel="noopener noreferrer">فتح الهدايا المجانية <ArrowUpLeft size={16}/></Link>
      <label>مرجع المكافأة بعد التسليم <small>اختياري</small><input value={reward} onChange={event=>setReward(event.target.value)} maxLength={200} disabled={busy}/></label>
     </>}
     {!item.reward_at&&<Button type="submit" busy={busy} disabled={next===item.status&&!reward.trim()}>حفظ الاقتراح</Button>}
     {saveError&&<div role="alert">{saveError} <Button kind="quiet" onClick={()=>setRefresh(n=>n+1)}>تحديث التفاصيل</Button></div>}
     {notice&&<p role="status">{notice}</p>}
    </form></>}
  </Modal>}
 </section>;
}


export default function SuggestionsWorkspace(){
 const authority=useAuthoritySession();
 const [params,setParams]=useSearchParams(),reports=params.get('tab')==='account-reports';
 if(!authority?.owner)return null;
 return <>
  <nav className="ap-profile-tabs" aria-label="اقتراحات وبلاغات الموقع">
   <button type="button" aria-current={reports?undefined:'page'} onClick={()=>setParams({})}>الأفكار والاقتراحات</button>
   <button type="button" aria-current={reports?'page':undefined} onClick={()=>setParams({tab:'account-reports'})}>بلاغات الحسابات</button>
  </nav>
  {reports?<AccountReportsWorkspace/>:<Suggestions/>}
 </>;
}
