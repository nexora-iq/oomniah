import BrandLogo from '../../brand/BrandLogo';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {BadgeCheck,Copy,Download,ExternalLink,Share2,ShieldAlert} from 'lucide-react';
import {QRCodeSVG} from 'qrcode.react';
import {supabase} from '../../supabase';
import {certificateBrand,certificateCode,certificateDate,certificateDisclaimer,certificateStatement,certificateStates,
 certificateTitle,certificateUrl,isCertificateCode,parseCertificate,type AgentCertification} from './certificateModel';
import './certificate.css';

type Verification={status:'checking'|'not_found'|'unavailable'}|{status:'known';record:AgentCertification};

export async function verifyCertificate(code:string,signal?:AbortSignal){
 if(!isCertificateCode(code))return 'not_found' as const;
 const query=supabase.rpc('oomniah_agent_certificate_v1',{p_code:certificateCode(code)});
 const {data,error}=await query.abortSignal(signal??AbortSignal.timeout(5000));
 if(error)throw error;
 return parseCertificate(data,code);
}

export default function AgentCertificate({code,embedded=false,owner=false}:{code:string;embedded?:boolean;owner?:boolean}){
 return <CertificateLookup key={certificateCode(code)} code={code} embedded={embedded} owner={owner}/>;
}

function CertificateLookup({code,embedded,owner}:{code:string;embedded:boolean;owner:boolean}){
 const wrapper=useRef<HTMLElement>(null),[verification,setVerification]=useState<Verification>({status:'checking'});
 const [retry,setRetry]=useState(0),[feedback,setFeedback]=useState('');
 const [working,setWorking]=useState(false),[copyFallback,setCopyFallback]=useState(false);
 const currentRecord=useRef<AgentCertification|null>(null);
 const url=certificateUrl(code,location.origin,import.meta.env.VITE_WEBSITE_PUBLIC_ORIGIN);
 useEffect(()=>{
  let controller:AbortController|undefined,live=true;
  async function refresh(){
   controller?.abort();
   if(navigator.onLine===false){currentRecord.current=null;setVerification({status:'unavailable'});return;}
   const current=new AbortController();
   controller=current;
   setVerification({status:'checking'});
   try{
    const record=await verifyCertificate(code,AbortSignal.any([current.signal,AbortSignal.timeout(5000)]));
    if(live&&!current.signal.aborted){
     currentRecord.current=record==='not_found'?null:record;
     setVerification(record==='not_found'?{status:record}:{status:'known',record});
    }
   }catch{if(live&&!current.signal.aborted){currentRecord.current=null;setVerification({status:'unavailable'});}}
  }
  const update=()=>{if(!document.hidden)void refresh();};
  const offline=()=>{controller?.abort();currentRecord.current=null;setVerification({status:'unavailable'});setFeedback('');};
  update();
  const timer=setInterval(update,30000);
  window.addEventListener('focus',update);window.addEventListener('pageshow',update);
  window.addEventListener('online',update);window.addEventListener('offline',offline);
  document.addEventListener('visibilitychange',update);
  return()=>{
   live=false;controller?.abort();clearInterval(timer);
   window.removeEventListener('focus',update);window.removeEventListener('pageshow',update);
   window.removeEventListener('online',update);window.removeEventListener('offline',offline);
   document.removeEventListener('visibilitychange',update);
  };
 },[code,retry]);

 const refresh=useCallback(()=>{setFeedback('');setRetry(value=>value+1);},[]);
 const record=verification.status==='known'?verification.record:null;
 const state=verification.status==='known'?verification.record.state:verification.status;
 async function copy(){
  try{await navigator.clipboard.writeText(url);setFeedback('نُسخ رابط التحقق.');}
  catch{setCopyFallback(true);setFeedback('يمكن تحديد الرابط ونسخه يدوياً.');}
 }
 async function share(){
  if(!navigator.share){await copy();return;}
  try{await navigator.share({title:'شهادة اعتماد أمنية',url});}
  catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))await copy();}
 }
 async function exportFile(format:'png'|'pdf'){
  if(working)return;
  setWorking(true);setFeedback('');
  try{
   const qr=wrapper.current?.querySelector('.om-certificate-qr svg')?.outerHTML;
   if(!qr)throw Error('CERTIFICATE_QR_UNAVAILABLE');
   const checked=await verifyCertificate(code).catch(error=>{currentRecord.current=null;setVerification({status:'unavailable'});throw error;});
   if(checked==='not_found'){currentRecord.current=null;setVerification({status:checked});return;}
   currentRecord.current=checked;setVerification({status:'known',record:checked});
   if(checked.state!=='active'&&!owner){setFeedback('التنزيل متاح عند سريان الوكالة.');return;}
   const {certificateBlob,certificateFile}=await import('./certificateExport');
   const blob=await certificateBlob(checked,url,qr,format);
   if(currentRecord.current?.state!==checked.state||currentRecord.current?.name!==checked.name)throw Error('CERTIFICATE_CHANGED');
   certificateFile(blob,checked.code,format);
  }catch{setFeedback('تعذّر التنزيل. أعد التحقق من الشهادة ثم حاول مجدداً.');}
  finally{setWorking(false);}
 }
 const heading=embedded?'h3':'h1',Heading=heading;
 const artHeading=embedded?'h4':'h2',ArtHeading=artHeading;
 const Frame=embedded?'section':'main';
 return <Frame className={embedded?'om-certificate-panel':'om-agent-certificate'} dir="rtl" ref={wrapper}>
  <div className="om-certificate-shell">
   <header className="om-certificate-header">
    {!embedded&&<Link to="/" aria-label="موقع أمنية الرسمي"><BrandLogo  alt="" width={43} height={43}/> <span>أمنية <b lang="en">OOMNIA</b></span></Link>}
    <Heading>{embedded?'شهادة الوكالة':'التحقق من شهادة الوكيل'}</Heading>
   </header>
   <div className={'om-certificate-state '+state} role={state==='unavailable'?'alert':'status'}>
    {state==='active'?<BadgeCheck aria-hidden="true"/>:<ShieldAlert aria-hidden="true"/>}
    {state==='checking'?'جارٍ التحقق من الاعتماد…':certificateStates[state]}
   </div>
   {state==='unavailable'&&<button className="om-certificate-button" type="button" onClick={refresh}>إعادة التحقق</button>}
   {record&&<article className="om-certificate-paper">
    <BrandLogo className="om-certificate-logo"  alt="أمنية" width={84} height={84}/>
    <p className="om-certificate-brand" lang="en">OOMNIA</p>
    <ArtHeading>{certificateTitle}</ArtHeading>
    {record.name?<p className="om-certificate-name">{record.name}</p>:<p className="om-certificate-name om-certificate-unlisted">الاسم غير منشور</p>}
    <p className="om-certificate-statement">{record.state==='active'?certificateStatement:'تُظهر صفحة التحقق الحالة الحالية لهذه الشهادة.'}</p>
    <dl><div><dt>رقم الشهادة</dt><dd><bdi>{record.code}</bdi></dd></div><div><dt>تاريخ الاعتماد</dt><dd>{certificateDate(record.approved_at)}</dd></div></dl>
    <div className="om-certificate-qr"><QRCodeSVG value={url} title="رمز التحقق من شهادة أمنية" level="M" size={140} marginSize={4}/></div>
    <a className="om-certificate-url" href={url} dir="ltr">{url}</a>
    <p className="om-certificate-issuer">{certificateBrand}</p>
    <p className="om-certificate-disclaimer">{certificateDisclaimer}</p>
   </article>}
   {embedded&&record&&<>
    <p className="om-certificate-share-help">شارك رابط شهادتك في حسابات التواصل الاجتماعي ليتمكن زبائنك من التحقق من اعتمادك لدى أمنية.</p>
    <div className="om-certificate-actions">
     <a className="om-certificate-button" href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/> فتح صفحة التحقق</a>
     <button className="om-certificate-button" type="button" onClick={()=>void copy()}><Copy size={16}/> نسخ الرابط</button>
     <button className="om-certificate-button" type="button" onClick={()=>void share()}><Share2 size={16}/> مشاركة الرابط</button>
     {(record.state==='active'||owner)&&<>
      <button className="om-certificate-button" type="button" disabled={working} onClick={()=>void exportFile('png')}><Download size={16}/> تنزيل PNG</button>
      <button className="om-certificate-button" type="button" disabled={working} onClick={()=>void exportFile('pdf')}><Download size={16}/> تنزيل PDF</button>
     </>}
    </div>
    {copyFallback&&<label className="om-certificate-copy">رابط التحقق<input readOnly dir="ltr" value={url} onFocus={e=>e.currentTarget.select()}/></label>}
   </>}
   {feedback&&<p role="status">{feedback}</p>}
   {!embedded&&<Link className="om-certificate-back" to="/">العودة إلى موقع أمنية</Link>}
  </div>
 </Frame>;
}
