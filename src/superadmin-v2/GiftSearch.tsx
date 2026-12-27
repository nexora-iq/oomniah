import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {Copy,Search} from 'lucide-react';
import {supabase} from '../supabase';
import {giftPath} from '../issuance/giftToken';
import {auditTime} from './audit';
import {localGiftOrigin,parseGiftSearch,publicGiftOrigin} from './giftSearchQuery';
import {adminLink} from '../routing/paths';
import LinkMaintenanceActions from '../issuance/LinkMaintenanceActions';
import './gift-search.css';

type Gift={
 gift_id:string;public_token:string|null;delivery_slug:string|null;internal_code:string|null;
 status:string;issued_at:string|null;first_open_at:string|null;expires_at:string|null;
 package:string|null;order_id:string|null;agent_id:string|null;payment_status:string|null;stopped:boolean;cancelled:boolean|null;
 maintenance?:{edit:boolean;renew:boolean};
};
const kinds={url:'رابط هدية',public:'رمز عام',internal:'رمز تعريف داخلي',order:'معرّف طلب'};
const messages={
 invalid:'أدخل رابط هدية كاملاً أو رمزاً صالحاً أو معرّف طلب.',
 origin:'نطاق الرابط غير معتمد للبحث.',
 missing:'لم يُعثر على هدية ضمن نطاق صلاحيتك.',
 forbidden:'لا تملك صلاحية البحث عن الهدايا.',
 stale:'تغيّرت الصلاحيات. حدّث الصفحة ثم أعد البحث.',
 failed:'تعذّر إكمال البحث. حاول مرة أخرى.',
};
const labels:Record<string,string>={
 waiting:'بانتظار أول فتح',ok:'نشطة',blocked:'موقوفة',expired:'منتهية',
 activation_expired:'انتهت مهلة التفعيل',unavailable:'غير متاحة',daily:'يوم',weekly:'أسبوع',
 monthly:'شهر',two_months:'شهران',three_months:'ثلاثة أشهر',permanent:'دائمة',trial:'تصوير',
 pending:'بانتظار التأكيد',agent_attested:'أقرّ الوكيل بالاستلام',verified_full:'قبض مؤكد بالكامل',
 verified_partial:'قبض مؤكد جزئياً',approved_free:'لا يتطلب دفعاً',reversed:'معكوس',
};
const date=(value:string|null)=>value&&Number.isFinite(Date.parse(value))?auditTime(value):'—';

export default function GiftSearch({revision}:{revision:string}){
 const {state}=useLocation();
 const postedOrder=typeof state?.orderId==='string'?state.orderId:'';
 const [input,setInput]=useState(()=>{
  const parsed=parseGiftSearch(postedOrder);
  return 'query' in parsed&&parsed.query.kind==='order'?parsed.query.value:'';
 });
 const [gift,setGift]=useState<Gift|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState<keyof typeof messages|null>(null);
 const [feedback,setFeedback]=useState('');
 const active=useRef<AbortController|null>(null);
 const local=import.meta.env.DEV?localGiftOrigin(location.origin):undefined;
 const parsed=parseGiftSearch(input,local);
 useEffect(()=>()=>active.current?.abort(),[]);

 async function search(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(active.current)return;
  setGift(null);setMessage(null);setFeedback('');
  if('error' in parsed){setMessage(parsed.error);return;}
  const request=new AbortController();
  active.current=request;setBusy(true);
  try{
   const query=parsed.query;
   const {data,error}=await supabase.rpc('oomniah_admin_gift_search_v1',{
    p_revision:revision,p_kind:query.kind,p_value:query.value,p_slug:query.slug??null,
   }).abortSignal(request.signal);
   if(request.signal.aborted)return;
   if(error){setMessage(error.code==='42501'?'forbidden':'failed');return;}
   switch(data?.outcome){
    case 'found': if(data.gift?.gift_id){setGift(data.gift);break;} setMessage('failed');break;
    case 'not_found':setMessage('missing');break;
    case 'forbidden':setMessage('forbidden');break;
    case 'stale':setMessage('stale');break;
    case 'invalid':setMessage('invalid');break;
    default:setMessage('failed');
   }
  }catch{if(!request.signal.aborted)setMessage('failed');}
  finally{active.current=null;if(!request.signal.aborted)setBusy(false);}
 }

 async function copy(value:string,label:string){
  try{await navigator.clipboard.writeText(value);setFeedback('تم نسخ '+label+'.');}
  catch{setFeedback('تعذّر النسخ. يمكنك تحديد القيمة ونسخها يدوياً.');}
 }

 const path=gift&&giftPath(gift.delivery_slug,gift.public_token);
 const href=path?(local??publicGiftOrigin)+path:null;
 const code=gift?.internal_code;
 return <section className="sa-gift-search" dir="rtl" aria-labelledby="gift-search-title">
  <h1 id="gift-search-title">البحث عن الهدايا</h1>
  <form className="sa-surface sa-gift-form" onSubmit={search}>
   <label htmlFor="gift-search-input">رابط الهدية أو رمزها أو معرّف الطلب</label>
   <div className="sa-gift-controls">
    <input id="gift-search-input" name="gift-search" value={input} onChange={event=>{
     setInput(event.target.value);setMessage(null);setGift(null);setFeedback('');
    }} required maxLength={512} autoComplete="off" spellCheck={false} dir="ltr" disabled={busy}/>
    <button type="submit" className="sa-button sa-primary" disabled={busy}><Search size={17}/> بحث</button>
   </div>
   {'query' in parsed&&<p className="sa-muted">{kinds[parsed.query.kind]}</p>}
  </form>
  {busy&&<p role="status">جارٍ البحث…</p>}
  {!gift&&feedback&&<p role="status">{feedback}</p>}
  {message&&<p role={message==='missing'?'status':'alert'}>{messages[message]}</p>}
  {gift&&<article className="sa-surface sa-gift-result" aria-label="نتيجة البحث">
   <h2>تفاصيل الهدية</h2>
   <dl>
    <div><dt>رابط الهدية</dt><dd>{href?<><bdi>{href}</bdi> <button type="button" className="sa-button" onClick={()=>void copy(href,'الرابط')}><Copy size={15}/> نسخ الرابط</button></>:'مسار الهدية غير موثّق.'}</dd></div>
    <div><dt>رمز التعريف الداخلي</dt><dd>{code?<><bdi>{code}</bdi> <button type="button" className="sa-button" onClick={()=>void copy(code,'رمز التعريف الداخلي')}><Copy size={15}/> نسخ رمز التعريف الداخلي</button></>:'بانتظار استكمال الهوية.'}</dd></div>
    <div><dt>الثيم</dt><dd><bdi>{gift.delivery_slug??'—'}</bdi></dd></div>
    <div><dt>حالة الهدية</dt><dd>{labels[gift.status]??'غير معروفة'}</dd></div>
    <div><dt>تاريخ الإصدار</dt><dd>{date(gift.issued_at)}</dd></div>
    <div><dt>أول فتح</dt><dd>{date(gift.first_open_at)}</dd></div>
    <div><dt>انتهاء الاشتراك</dt><dd>{date(gift.expires_at)}</dd></div>
    <div><dt>الباقة</dt><dd>{gift.package?(labels[gift.package]??gift.package):'—'}</dd></div>
    <div><dt>رقم الطلب</dt><dd><bdi>{gift.order_id??'—'}</bdi></dd></div>
    <div><dt>معرّف الوكيل</dt><dd><bdi>{gift.agent_id??'—'}</bdi></dd></div>
    {gift.payment_status&&<div><dt>حالة الدفع</dt><dd>{labels[gift.payment_status]??gift.payment_status}</dd></div>}
    <div><dt>الإيقاف أو الإلغاء</dt><dd>{gift.stopped&&gift.cancelled?'أُلغي الرابط وأُوقف':gift.stopped?'موقوفة':gift.cancelled?'أُلغي الرابط':'—'}</dd></div>
   </dl>
   {gift.order_id&&gift.agent_id&&gift.payment_status&&import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true'&&
    <Link className="sa-button" to={adminLink('finance',new URLSearchParams({financeAgent:gift.agent_id,financeOrder:gift.order_id}),'manual')}>فتح المحاسبة اليدوية للوكيل</Link>}
   {gift.maintenance&&<LinkMaintenanceActions key={gift.gift_id} gift={gift.gift_id} preview edit={gift.maintenance.edit} renew={gift.maintenance.renew}
    onChanged={()=>{setGift(null);setFeedback('حُفظ التغيير. ابحث مجدداً لعرض حالة الهدية.');}}/>}
   {feedback&&<p role="status">{feedback}</p>}
  </article>}
 </section>;
}
