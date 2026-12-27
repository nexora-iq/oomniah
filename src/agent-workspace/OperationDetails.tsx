import {recipientSiteOrigin} from '../routing/production';
import DetailSheet,{DetailSkeleton} from '../admin-experience/DetailSheet';
import FinancialProof from'../admin-finance/FinancialProof';
import{useAuthoritySession}from'../authority/client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {recordPath} from '../records/api';
import {Copy,RefreshCw} from 'lucide-react';
import {DataList,Status,money,date} from './components';
import {call} from './api';
import {monthName,durationLabel} from './format';
import {giftPath} from '../issuance/giftToken';

export type OperationTarget={kind:string;id:string;noticeId?:string};
type Detail={account_id?:string;proof_id?:string;kind:string;amount_iqd?:string;paid_iqd?:string;profit_iqd?:string;created_at?:string;paid_at?:string;cancelled_at?:string;achieved_at?:string;state?:string;payment_state?:string;method?:string;theme_name?:string;duration_type?:string;plan_label?:string;sender_name?:string;recipient_name?:string;short_id?:string;theme_slug?:string;required?:number;goal?:{month?:string;count:number;minimum:number;exempt:boolean;held:boolean}};
const titles:Record<string,string>={withdrawal:'تفاصيل سحب الأرباح',settlement:'تفاصيل التسديد',order:'تفاصيل الطلب',reservation:'تفاصيل رابط التعبئة',goal:'تفاصيل الهدف الشهري',achievement:'تفاصيل الإنجاز'};
export {durationLabel} from './format';
const methods:Record<string,string>={cash:'كاش',mastercard:'ماستر كارد',zaincash:'زين كاش',asia_balance:'رصيد آسيا',other:'وسيلة أخرى'};
export default function OperationDetails({target,onClose}:{target:OperationTarget;onClose:()=>void}){
 const authority=useAuthoritySession();const [detail,setDetail]=useState<Detail|null>(),[error,setError]=useState(''),[retry,setRetry]=useState(0),[copied,setCopied]=useState(false);
 const read=useRef('');const [readError,setReadError]=useState(false);
 useEffect(()=>{let live=true;setDetail(undefined);setError('');void call<Detail|null>('oomniah_agent_operation_details_v1',{p_kind:target.kind,p_id:target.id}).then(d=>{if(live)setDetail(d);}).catch(()=>{if(live)setError('تعذر تحميل التفاصيل. حاول مرة أخرى.');});return()=>{live=false;};},[target.kind,target.id,retry]);
 useEffect(()=>{if(!detail||!target.noticeId||read.current===target.noticeId)return;let live=true;read.current=target.noticeId;void call('oomniah_agent_notifications_v1',{p_event:target.noticeId}).then(()=>{window.dispatchEvent(new Event('oomniah-notification-read'));if(live)setReadError(false);}).catch(()=>{read.current='';if(live)setReadError(true);});return()=>{live=false;};},[detail,target.noticeId,retry]);
 const rows:[string,ReactNode][]=[];
 if(detail){if(detail.theme_name)rows.push(['الثيم',detail.theme_name]);if(detail.duration_type)rows.push(['الباقة',detail.plan_label??durationLabel(detail.duration_type)]);
  if(detail.amount_iqd!=null)rows.push([detail.kind==='settlement'?'المبلغ المقدم للمراجعة':'المبلغ',money(detail.amount_iqd)]);
  if(detail.paid_iqd!=null)rows.push(['المبلغ المؤكد وصوله',money(detail.paid_iqd)]);if(detail.profit_iqd!=null)rows.push(['أرباحك المستحقة',money(detail.profit_iqd)]);
  if(detail.created_at)rows.push(['تاريخ الطلب',date(detail.created_at)]);if(detail.paid_at)rows.push([detail.kind==='withdrawal'?'تاريخ التحويل':'آخر تسديد مؤكد',date(detail.paid_at)]);
  if(detail.cancelled_at)rows.push(['تاريخ الإلغاء',date(detail.cancelled_at)]);if(detail.method)rows.push(['طريقة الاستلام',methods[detail.method]??'وسيلة موثقة']);
  if(detail.sender_name)rows.push(['المرسل',detail.sender_name]);if(detail.recipient_name)rows.push(['المستلم',detail.recipient_name]);if(detail.achieved_at)rows.push(['تاريخ الإنجاز',date(detail.achieved_at)]);
  if(detail.required)rows.push(['عدد المبيعات المطلوبة',detail.required]);if(detail.goal?.month)rows.push(['الشهر المرتبط بالإشعار',monthName(detail.goal.month)]);if(detail.goal)rows.push(['المبيعات المؤكدة للشهر',detail.goal.count],['الهدف',detail.goal.minimum],['الحالة',detail.goal.exempt?'هذا الشهر معفى من الهدف':detail.goal.held?'راجع إدارة أمنية':'البيع متاح']);
 }
 const path=detail?.short_id?giftPath(detail.theme_slug,detail.short_id):null;
 return <DetailSheet title={titles[target.kind]??'تفاصيل العملية'} onClose={onClose}>{readError&&<p role="status">تعذر تحديث حالة القراءة. <button className="aw-text-button" onClick={()=>setRetry(n=>n+1)}>إعادة المحاولة</button></p>}{error?<p role="alert" className="aw-alert">{error}<button className="aw-button aw-secondary" onClick={()=>setRetry(n=>n+1)}><RefreshCw/>إعادة المحاولة</button></p>:detail===undefined?<DetailSkeleton/>:detail===null?<p>تفاصيل هذه العملية غير متاحة لحسابك حالياً. تواصل مع إدارة أمنية عند الحاجة.</p>:<div className="aw-operation-summary">{detail.state&&<Status value={detail.state} context={detail.kind==='withdrawal'?'withdrawal':detail.kind==='settlement'?'settlement':undefined}/>} {detail.payment_state&&<Status value={detail.payment_state}/>}<DataList rows={rows}/>{['order','reservation'].includes(target.kind)&&<Link className="aw-button" to={recordPath('agent',target.kind as 'order'|'reservation',target.id)} onClick={onClose}>فتح الملف الكامل</Link>}{path&&<><label>رابط الهدية<input dir="ltr" readOnly value={recipientSiteOrigin(location.origin)+path}/></label><button className="aw-button" onClick={()=>void navigator.clipboard.writeText(recipientSiteOrigin(location.origin)+path).then(()=>setCopied(true)).catch(()=>setError('تعذر النسخ. يمكنك تحديد الرابط ونسخه يدوياً.'))}><Copy/>{copied?'تم نسخ رابط الهدية':'نسخ رابط الهدية'}</button></>}</div>}{detail?.proof_id&&detail.account_id&&authority&&<FinancialProof buttonClassName="aw-button" account={detail.account_id} proof={detail.proof_id} revision={authority.revision??''} actor={authority.user_id}/>}</DetailSheet>;
}
