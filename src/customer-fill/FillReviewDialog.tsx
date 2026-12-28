import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Copy,Eye,Gift,ShieldCheck} from 'lucide-react';
import {DataList,Modal} from '../agent-workspace/components';
import {date,money,number} from '../agent-workspace/format';
import type {FillReview,FillRow} from './FillManager';
import {giftHref,type Receipt} from './protocol';
import {channelLabel} from '../operations/channels';
import FillPaymentFields from './FillPaymentFields';
import {automaticApproval,automaticPaymentSupported,type AutoApproval} from './protocol';

type Props={
 row:FillRow;
 canIssue:boolean;
 read:(id:string)=>Promise<FillReview>;
 issue:(id:string)=>Promise<Receipt>;
 authorize:(id:string,approval:AutoApproval)=>Promise<void>;
 copy:(url:string)=>void;
 close:()=>void;
};

export default function FillReviewDialog({row,canIssue,read,issue,authorize,copy,close}:Props){
 const readCurrent=useRef(read);
 readCurrent.current=read;
 const [detail,setDetail]=useState<FillReview>(),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [retry,setRetry]=useState(0),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[authorizing,setAuthorizing]=useState(false);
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
 async function authorizeFill(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(issuing.current)return;
  const approval=automaticApproval(event.currentTarget);
  issuing.current=true;setBusy(true);setError('');
  try{
   await authorize(row.id,approval);
   setDetail(current=>current?{...current,auto_delivery:true,payment_confirmed:current.payment_confirmed||platform}:current);
   setAuthorizing(false);
  }catch(failure){setError((failure as Error).message);}
  finally{issuing.current=false;setBusy(false);}
 }
 const platform=row.quote.collection_mode==='platform_collects';
 const canAuthorize=detail?.can_authorize&&(detail.payment_confirmed||automaticPaymentSupported(row.quote.collection_mode,detail.payment_method));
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
    ['الباقة',row.quote.plan_label],
    ['المبلغ المعتمد',money(row.quote.total_iqd)],
    ['الخصم المعتمد',money(row.quote.discount_iqd??0)],
    ['الباركود',row.quote.with_barcode?'مشمول':'غير مشمول'],
    ['وسيلة الدفع',channelLabel('payment',detail.payment_method)],
    ['الصور المتفق عليها',number(row.quote.photo_limit)],
    ['الصور المرفوعة',detail.uploaded_photos===undefined?undefined:number(detail.uploaded_photos)],
    ['تاريخ الإنشاء',date(detail.created_at)],
    ['تاريخ التعبئة',detail.submitted_at?date(detail.submitted_at):'بانتظار الزبون'],
    ['اسم المرسل',fields?.sender_name],
    ['اسم المستلم',fields?.recipient_name],
    ['جنس المستلم',fields?.recipient_gender==='male'?'ذكر':fields?.recipient_gender==='female'?'أنثى':undefined],
    ['الصور',fields?number(detail.photo_count):undefined],
    ['ثانية بدء الأغنية',fields?.song_start_seconds===undefined?undefined:number(fields.song_start_seconds)],
   ]}/>
   {fields?.message&&<section><h3>رسالة الهدية</h3><p className="aw-fill-review-message">{fields.message}</p></section>}
   {!final&&detail.auto_delivery&&<p role="status">التسليم التلقائي مفعّل. يستطيع الزبون اعتماد هديته من رابط التعبئة الحالي.</p>}
   {!final&&!detail.auto_delivery&&canAuthorize&&(authorizing?<form onSubmit={authorizeFill}>
    <p>{detail.payment_confirmed?'سيُستخدم التحصيل المسجّل لهذا الحجز.':'أكّد قبض المبلغ المتفق عليه لهذا الحجز.'} تبقى الباقة والإضافات ومعلومات الزبون مرتبطة بالرابط الحالي.</p>
    {platform&&!detail.payment_confirmed&&<FillPaymentFields method={detail.payment_method??''} busy={busy}/>}
    <label className="aw-check"><input type="checkbox" required disabled={busy}/>{detail.payment_confirmed?'أؤكد استخدام الدفع المسجّل وتخويل هذا الرابط.':'أؤكد استلام المبلغ وتخويل هذا الرابط.'}</label>
    <div className="aw-row-actions"><button className="aw-button" disabled={busy}><ShieldCheck/>تأكيد تخويل هذا الرابط</button><button type="button" className="aw-button aw-secondary" disabled={busy} onClick={()=>setAuthorizing(false)}>رجوع</button></div>
   </form>:<button className="aw-button aw-secondary" type="button" disabled={busy||confirm} onClick={()=>setAuthorizing(true)}><ShieldCheck/>تخويل التسليم التلقائي</button>)}
   {final?<div className="aw-row-actions">
    <a className="aw-button aw-secondary" href={final} target="_blank" rel="noopener noreferrer"><Eye/>فتح الهدية الصادرة</a>
    <button className="aw-button" type="button" onClick={()=>copy(final)}><Copy/>نسخ رابط الهدية</button>
   </div>:detail.submitted_at&&canIssue&&!detail.auto_delivery&&!authorizing&&<div className="aw-row-actions">
    {confirm?<><p>سيُصدر رابط الهدية وفق السعر والتحصيل المعتمدين للطلب.</p>
     <button className="aw-button" type="button" disabled={busy} onClick={()=>void issueGift()}><Gift/>{busy?'جارٍ إصدار الهدية…':'تأكيد الإصدار'}</button>
     <button className="aw-button aw-secondary" type="button" disabled={busy} onClick={()=>setConfirm(false)}>رجوع</button>
    </>:<button className="aw-button" type="button" onClick={()=>setConfirm(true)}><Gift/>إصدار الهدية</button>}
   </div>}
  </>}
 </Modal>;
}
