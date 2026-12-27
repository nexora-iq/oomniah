import BrandLogo from '../../brand/BrandLogo';
import {useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {readPublicRow} from '../../security/client';
import AgentCertificate from '../../admin-experience/people/AgentCertificate';
import {isCertificateCode} from '../../admin-experience/people/certificateModel';

type DirectoryEntry={name:string;handle:string};
function LegacyCertificate({handle}:{handle:string}){
 const [entry,setEntry]=useState<DirectoryEntry>(),[status,setStatus]=useState<'loading'|'missing'|'unavailable'|'listed'>('loading');
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  let live=true;
  const clean=handle.replace(/^@/,'').toLowerCase();
  async function read(){
   setStatus('loading');
   if(!/^[a-z0-9_.]{1,100}$/.test(clean)){setStatus('missing');return;}
   try{
    const {data,error}=await readPublicRow('verified_pages','handle',clean);
    if(!live)return;
    if(error){setStatus('unavailable');return;}
    if(!data){setStatus('missing');return;}
    setEntry({name:String(data.name??''),handle:String(data.handle??clean)});setStatus('listed');
   }catch{if(live)setStatus('unavailable');}
  }
  const resume=()=>{if(!document.hidden)setRetry(n=>n+1);};
  const offline=()=>{live=false;setStatus('unavailable');};
  void read();
  window.addEventListener('offline',offline);
  window.addEventListener('online',resume);
  return()=>{live=false;window.removeEventListener('offline',offline);window.removeEventListener('online',resume);};
 },[handle,retry]);
 return <main className="om-agent-certificate" dir="rtl"><div className="om-certificate-shell">
  <header className="om-certificate-header"><Link to="/"><BrandLogo  alt="أمنية" width="43" height="43"/></Link><h1>سجل صفحات أمنية السابق</h1></header>
  {status==='loading'?<p role="status">جارٍ تحميل السجل…</p>:status==='unavailable'?<><p role="alert">التحقق غير متاح حالياً.</p><button className="om-certificate-button" type="button" onClick={()=>setRetry(n=>n+1)}>إعادة المحاولة</button></>:
   status==='listed'&&entry?<article className="om-certificate-paper"><h2 className="om-certificate-legacy-name">{entry.name}</h2><p dir="ltr">@{entry.handle}</p>
    <p className="om-certificate-statement">هذا رابط قديم لدليل أمنية. لمعرفة حالة الوكالة الحالية، اطلب رابط الشهادة الرسمي من الوكيل أو تواصل مع أمنية.</p>
    <Link className="om-certificate-button" to="/agents#agent-verification">التحقق من شهادة وكيل</Link>
   </article>:<p role="status">لم يتم العثور على شهادة معتمدة بهذا الرابط.</p>}
  <Link className="om-certificate-back" to="/">العودة إلى موقع أمنية</Link>
 </div></main>;
}

export default function Certificate(){
 const {handle,token}=useParams();
 if(token!==undefined)return <AgentCertificate code={token}/>;
 return handle&&isCertificateCode(handle)?<AgentCertificate code={handle}/>:<LegacyCertificate key={handle} handle={handle??''}/>;
}
