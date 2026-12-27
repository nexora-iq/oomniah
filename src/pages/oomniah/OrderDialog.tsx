import {useEffect,useId,useRef,useState} from 'react';
import {ArrowUpLeft,Copy,X} from 'lucide-react';
import {iqd,type CatalogTheme,type Plan} from '../../pricing/catalog';
import {useOfficialAccounts} from '../../website-cms/publicSite';
import {SocialIcon} from '../../website-cms/SocialLinks';
import {socialHref,type SocialAccount} from '../../website-cms/social';
import {baseGiftPrice,publicPlanName} from './websiteCatalogModel';

export function orderChannel(account:SocialAccount,message:string){
 if(!account.visible)return null;
 const safe=socialHref(account.platform,account.href);
 if(!safe)return null;
 const url=new URL(safe);
 if(account.platform==='email'){
  url.searchParams.set('subject','طلب هدية من أمنية');
  url.searchParams.set('body',message);
  return {href:url.href,prepared:true};
 }
 const WhatsApp=account.platform==='whatsapp'&&
  (url.hostname==='wa.me'&&/^\/\d{7,15}\/?$/.test(url.pathname)||
   url.hostname==='api.whatsapp.com'&&/^\/send\/?$/.test(url.pathname)&&/^\+?\d{7,15}$/.test(url.searchParams.get('phone')??''));
 if(WhatsApp){url.searchParams.set('text',message);return {href:url.href,prepared:true};}
 return {href:safe,prepared:false};
}

export default function OrderDialog({theme,plan,onClose}:{theme:CatalogTheme;plan:Plan;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),label=useId(),messageId=useId();
 const [status,setStatus]=useState(''),[manual,setManual]=useState(false);
 const {rows,more,load,error,retry}=useOfficialAccounts({publishedOnly:true});
 const orderAccounts=rows.filter(account=>account.platform!=='whatsapp');
 const price=iqd(baseGiftPrice(plan,theme));
 const message=['مرحباً أمنية، أرغب بطلب هدية.',`الهدية: ${theme.name}`,`الباقة: ${publicPlanName(plan)}`,`السعر المعروض: ${price}`].join('\n');
 useEffect(()=>{
  const node=dialog.current;
  const prior=document.activeElement;
  if(node&&!node.open)node.showModal();
  return()=>{if(node?.open)node.close();if(prior instanceof HTMLElement&&prior.isConnected)prior.focus();};
 },[]);
 async function copy(){
  try{await navigator.clipboard.writeText(message);setStatus('نُسخت رسالة الطلب.');}
  catch{setManual(true);setStatus('حدّد النص وانسخه يدوياً.');}
 }
 return <dialog ref={dialog} className="of-order-dialog" aria-labelledby={label} onCancel={e=>{e.preventDefault();onClose();}}
  onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
  <div className="of-order-body">
   <header><div><h2 id={label}>اطلب هديتك</h2><p>{theme.name} · {publicPlanName(plan)}</p><strong>{price}</strong></div>
    <button className="of-icon" type="button" aria-label="إغلاق نافذة الطلب" onClick={onClose}><X size={21}/></button></header>
   <p>اختر أين تراسلنا، أو انسخ تفاصيل هديتك.</p>
   <button className="of-button of-button-outline" type="button" onClick={()=>void copy()}><Copy size={16}/> نسخ رسالة الطلب</button>
   {manual&&<><label htmlFor={messageId}>رسالة الطلب</label><textarea id={messageId} readOnly value={message} onFocus={e=>e.currentTarget.select()} rows={5}/></>}
   {status&&<p role="status">{status}</p>}
   <div className="of-order-links">{orderAccounts.map(account=>{
    const target=orderChannel(account,message);
    return target&&<a key={account.id} data-site-measure="order_contact" href={target.href} target={target.href.startsWith('https:')?'_blank':undefined} rel="noopener noreferrer">
     <SocialIcon platform={account.platform}/><span>{account.label}</span><small>{target.prepared?'فتح رسالة جاهزة':'فتح القناة'}</small><ArrowUpLeft size={16}/>
    </a>;
   })}</div>
   {!orderAccounts.length&&!error&&<p role="status">لا تظهر قنوات تواصل مفعلة حالياً.</p>}
   {more&&<button className="of-text" type="button" onClick={load}>عرض قنوات إضافية</button>}
   {error&&<button className="of-text" type="button" onClick={retry}>إعادة تحميل قنوات التواصل</button>}
  </div>
 </dialog>;
}
