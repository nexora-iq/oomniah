import {useEffect,useState} from 'react';
import {ArrowUpLeft} from 'lucide-react';
import {readPublicRows} from '../../security/client';
import {useOfficialAccounts} from '../../website-cms/publicSite';
import {SocialIcon,SocialLink} from '../../website-cms/SocialLinks';
import VerifiedPages,{VerificationHeading} from './VerifiedPagesSection';

function useAccountDirectory(){
 const [pages,setPages]=useState<Awaited<ReturnType<typeof readPublicRows>>['data']>();
 const [failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let live=true;setFailed(false);
  void readPublicRows('verified_pages').then(({data,error:failure})=>{
   if(live){if(failure)setFailed(true);else setPages(data??[]);}
  }).catch(()=>{if(live)setFailed(true);});
  return()=>{live=false;};
 },[attempt]);
 return {pages,failed,reload:()=>setAttempt(n=>n+1)};
}
export function AccountDirectory({compact=false}:{compact?:boolean}){
 const {pages,failed,reload}=useAccountDirectory();
 return failed?<p role="alert">تعذّر تحميل دليل الحسابات. <button type="button" className="of-text" onClick={reload}>إعادة المحاولة</button></p>:
  pages?<VerifiedPages verifiedPages={pages} compact={compact}/>:<p role="status">جارٍ تحميل دليل الحسابات…</p>;
}
export default function OfficialAccounts({showAccounts=false,homeFinal=false}:{showAccounts?:boolean;homeFinal?:boolean}){
 const {rows,more,load,error,retry}=useOfficialAccounts({publishedOnly:true});
 const publicRows=homeFinal?rows.filter(account=>!["email","whatsapp","phone"].includes(account.platform)):rows;
 return <div className={homeFinal?"omh-account-content":"om-verify-panel"}>{!homeFinal&&<VerificationHeading/>}
  {showAccounts&&!!publicRows.length&&<div className="om-official-accounts">{publicRows.map(account=><article key={account.id}>
   <SocialIcon platform={account.platform}/><strong>{account.platform==='whatsapp'?'الدعم الفني':account.label}</strong>
   <SocialLink className="of-text" account={account}><span className="of-sr-only">{account.platform==='whatsapp'?'الدعم الفني':account.label} · </span>فتح الحساب <ArrowUpLeft size={14}/></SocialLink>
  </article>)}</div>}
  {showAccounts&&more&&<button type="button" className="of-text" onClick={load}>حسابات أخرى</button>}
  {showAccounts&&error&&<button type="button" className="of-text" onClick={retry}>إعادة تحميل الحسابات الرسمية</button>}
  {homeFinal&&<h3 className="omh-verify-heading">تحقق من الحساب</h3>}
  <AccountDirectory compact={homeFinal}/>
 </div>;
}
