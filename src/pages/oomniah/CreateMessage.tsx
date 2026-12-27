import {useEffect,useState,type FormEvent} from 'react';
import {ArrowUpLeft,Copy,ExternalLink,Mail} from 'lucide-react';
import {Link} from 'react-router-dom';
import {supabase} from '../../supabase';
import {SECURITY_RPC_V1,readPublicRow} from '../../security/client';
import {ShellHeading} from './storefront';

const deviceKey='_oomniah_free_created';
const colors=[
 {label:'فحمي',hex:'#171717'},{label:'أحمر',hex:'#a41733'},{label:'وردي',hex:'#974467'},
 {label:'نيلي',hex:'#303569'},{label:'أخضر',hex:'#255544'},
];
const validColor=(value:string)=>/^#[0-9a-f]{6}$/i.test(value);

export default function CreateMessage({embedded=false}:{embedded?:boolean}={}){
 const [service,setService]=useState<{enabled:boolean;message:string}|null>();
 const [hasCreated,setHasCreated]=useState(false),[message,setMessage]=useState(''),[color,setColor]=useState('#0f172a');
 const [loading,setLoading]=useState(false),[successLink,setSuccessLink]=useState(''),[feedback,setFeedback]=useState('');
 useEffect(()=>{
  let active=true;
  void readPublicRow('platform_settings').then(({data,error})=>{
   if(active)setService(error||!data?null:{enabled:data.free_links_enabled===true,message:data.disabled_message??''});
  }).catch(()=>{if(active)setService(null);});
  try{setHasCreated(localStorage.getItem(deviceKey)!==null);}catch{/* Optional device preference. */}
  return()=>{active=false;};
 },[]);
 async function create(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!service?.enabled||loading||hasCreated||!validColor(color))return;
  setLoading(true);setFeedback('');
  try{
   const {data,error}=SECURITY_RPC_V1
    ?await supabase.rpc('oomniah_create_free_vip_v1',{p_message:message,p_color:color})
    :await supabase.from('user_pages').insert([{
     access_token:'FREE_'+crypto.randomUUID().replaceAll('-',''),is_premium:false,price:0,
     allowed_features:{font:false,background:false,youtube:false},page_type:'vip_message',
     content:{message,fontFamily:'Tajawal',background:{type:'color',value:color},youtube:null,hideFooter:false},
    }]).select('id').single();
   if(error||!data?.id)throw Error();
   setSuccessLink(new URL('/vip/'+data.id,location.origin).href);
   setHasCreated(true);
   try{localStorage.setItem(deviceKey,'true');}catch{/* The server still controls issuance. */}
  }catch{setFeedback('تعذّر إنشاء الرابط. أعد المحاولة.');}
  finally{setLoading(false);}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(successLink);setFeedback('تم نسخ الرابط.');}
  catch{setFeedback('حدّد الرابط وانسخه يدوياً.');}
 }
 const panel=<section className="of-message-panel">
    {!embedded&&<h2>أنشئ رسالتك مجاناً</h2>}
    {service===null?<p className="of-feedback" role="alert">تعذّر التحقق من إتاحة الخدمة.</p>:!service?<p className="of-loading" role="status">جارٍ التحميل…</p>:!service.enabled?<div className="of-feedback" role="status">
     <h3>{embedded?'الخدمة غير متاحة حالياً':'الخدمة متوقفة مؤقتاً'}</h3>{embedded?<p>تقدر تشوف الهدايا المتاحة وتجرّبها قبل الطلب.</p>:service.message&&<p>{service.message}</p>}
    </div>:successLink?<div className="of-message-form">
     <label htmlFor="free-gift-link">رابط رسالتك</label>
     <input id="free-gift-link" readOnly dir="ltr" value={successLink} onFocus={event=>event.currentTarget.select()}/>
     <div className="of-actions"><button type="button" className="of-button" onClick={()=>void copy()}><Copy size={16}/> نسخ الرابط</button>
      <a className="of-button of-button-outline" href={successLink} target="_blank" rel="noreferrer">فتح الرسالة <ExternalLink size={16}/></a></div>
    </div>:hasCreated?<div className="of-feedback" role="status"><p>سبق أن أنشأت رسالة مجانية من هذا الجهاز.</p></div>:
     <form className="of-message-form" onSubmit={create}>
      <label htmlFor="free-gift-message">رسالتك</label>
      <textarea id="free-gift-message" required value={message} onChange={event=>setMessage(event.target.value)} rows={4} placeholder="رسالة من القلب…"/>
      <fieldset><legend>لون الخلفية</legend>
       <div className="of-color-choices">{colors.map(item=><button key={item.hex} type="button" aria-label={item.label}
        aria-pressed={color.toLowerCase()===item.hex} style={{background:item.hex}} onClick={()=>setColor(item.hex)}/>)}</div>
       <label className="of-custom-color" htmlFor="free-gift-color">لون مخصص
        <input id="free-gift-color" value={color} dir="ltr" maxLength={7} aria-invalid={!validColor(color)} onChange={event=>setColor(event.target.value)}/>
       </label>
      </fieldset>
      <div className="of-actions"><button className="of-button" type="submit" disabled={loading||!validColor(color)}>{loading?'جارٍ إنشاء الرابط…':'إنشاء الرابط مجاناً'}</button></div>
      <small>رسالة مجانية واحدة لكل جهاز.</small>
     </form>}
    {feedback&&<p className="of-feedback" role={successLink?'status':'alert'}>{feedback}</p>}
   </section>;
 return embedded?panel:<div className="of-wrap of-inner of-message-page">
  <ShellHeading title="رسالة إهداء" description="اكتب كلماتك، ثم شارك الرابط مع من تحب."/>
  <div className="of-message-grid">{panel}
   <aside className="of-message-feature"><Mail size={28} aria-hidden="true"/><h2>رسالة بتفاصيلك</h2>
    <p>تواصل معنا إذا رغبت في تصميم رسالة مخصصة أو إضافة أغنية.</p>
    <Link className="of-button of-button-outline" to="/contact">تواصل معنا <ArrowUpLeft size={17}/></Link>
   </aside>
  </div>
 </div>;
}
