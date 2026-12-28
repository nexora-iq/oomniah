import {useEffect,useRef,useState} from 'react';
import {Copy,Eye,Gift} from 'lucide-react';
import {DataList,Modal} from '../agent-workspace/components';
import {date,number} from '../agent-workspace/format';
import type {FillReview,FillRow} from './FillManager';
import {giftHref,type Receipt} from './protocol';

type Props={
 row:FillRow;
 canIssue:boolean;
 read:(id:string)=>Promise<FillReview>;
 issue:(id:string)=>Promise<Receipt>;
 copy:(url:string)=>void;
 close:()=>void;
};

export default function FillReviewDialog({row,canIssue,read,issue,copy,close}:Props){
 const readCurrent=useRef(read);
 readCurrent.current=read;
 const [detail,setDetail]=useState<FillReview>(),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [retry,setRetry]=useState(0),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false);
 const issuing=useRef(false);
 useEffect(()=>{
  let live=true;
  setLoading(true);setError('');
  void readCurrent.current(row.id).then(value=>{if(live)setDetail(value);},(failure:Error)=>{if(live)setError(failure.message);})
   .finally(()=>{if(live)setLoading(false);});
  return()=>{live=false;};
 },[row.id,retry]);
 async function issueGift(){
  if(issuing.current||!detail?.submitted_at||!canIssue)return;
  issuing.current=true;setBusy(true);setError('');
  try{
   const result=await issue(row.id);
   setDetail(current=>current?{...current,result}:current);
   setConfirm(false);
  }catch(failure){setError((failure as Error).message);}
  finally{issuing.current=false;setBusy(false);}
 }
 const fields=detail?.fields;
 const final=detail?.result&&giftHref(detail.result);
 return <Modal title="تفاصيل التعبئة" onClose={()=>{if(!issuing.current)close();}}>
  {loading&&<p role="status">جارٍ تحميل التفاصيل…</p>}
  {error&&<p className="aw-alert" role="alert">{error}</p>}
  {error&&!detail&&!loading&&<button type="button" className="aw-button aw-secondary" onClick={()=>setRetry(value=>value+1)}>إعادة المحاولة</button>}
  {detail&&<>
   <DataList rows={[
    ['الثيم',row.quote.theme_name],
    ['صاحب الطلب',row.customer_name],
    ['تاريخ الإنشاء',date(detail.created_at)],
    ['تاريخ التعبئة',detail.submitted_at?date(detail.submitted_at):'بانتظار الزبون'],
    ['اسم المرسل',fields?.sender_name],
    ['اسم المستلم',fields?.recipient_name],
    ['جنس المستلم',fields?.recipient_gender==='male'?'ذكر':fields?.recipient_gender==='female'?'أنثى':undefined],
    ['الصور',fields?number(detail.photo_count):undefined],
    ['ثانية بدء الأغنية',fields?.song_start_seconds===undefined?undefined:number(fields.song_start_seconds)],
   ]}/>
   {fields?.message&&<section><h3>رسالة الهدية</h3><p className="aw-fill-review-message">{fields.message}</p></section>}
   {final?<div className="aw-row-actions">
    <a className="aw-button aw-secondary" href={final} target="_blank" rel="noopener noreferrer"><Eye/>فتح الهدية الصادرة</a>
    <button className="aw-button" type="button" onClick={()=>copy(final)}><Copy/>نسخ رابط الهدية</button>
   </div>:detail.submitted_at&&canIssue&&<div className="aw-row-actions">
    {confirm?<><p>سيُصدر رابط الهدية وفق السعر والتحصيل المعتمدين للطلب.</p>
     <button className="aw-button" type="button" disabled={busy} onClick={()=>void issueGift()}><Gift/>{busy?'جارٍ إصدار الهدية…':'تأكيد الإصدار'}</button>
     <button className="aw-button aw-secondary" type="button" disabled={busy} onClick={()=>setConfirm(false)}>رجوع</button>
    </>:<button className="aw-button" type="button" onClick={()=>setConfirm(true)}><Gift/>إصدار الهدية</button>}
   </div>}
  </>}
 </Modal>;
}
