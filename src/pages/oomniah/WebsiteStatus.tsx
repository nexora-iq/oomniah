import BrandLogo from '../../brand/BrandLogo';
import {Link} from 'react-router-dom';
import {ArrowLeft,Ban,Clock3,Gift,WifiOff,Wrench} from 'lucide-react';
import PublicWebsiteFrame from './PublicWebsiteFrame';
import {useEffect,useState} from 'react';
import {useOfficialAccounts} from '../../website-cms/publicSite';
import {SocialIcon,SocialLink} from '../../website-cms/SocialLinks';
import {socialHref} from '../../website-cms/social';
import {socialDefaults} from '../../website-cms/content';

const copy={
 missing:['الرابط غير موجود','تأكّد من الرابط أو ارجع إلى موقع أمنية.',Gift],
 expired:['انتهت صلاحية الهدية','تواصل مع الدعم الفني للمساعدة في تجديد الرابط.',Clock3],
 blocked:['تم إيقاف الرابط','تواصل مع الدعم الفني إذا كنت تحتاج إلى مساعدة.',Ban],
 load:['تعذّر تحميل الهدية','حاول مرة ثانية حتى نجهّز الهدية.',Gift],
 offline:['انقطع الاتصال','اتصل بالشبكة ثم أعد المحاولة. الروابط الخارجية تحتاج اتصالاً.',WifiOff],
 service:['الخدمة غير متاحة مؤقتاً','حاول مرة ثانية بعد قليل.',Wrench],
} as const;
export type WebsiteIssue=keyof typeof copy;
const channels=['whatsapp','instagram','tiktok'].flatMap(platform=>socialDefaults.filter(row=>row.platform===platform));
export default function WebsiteStatus({title,message,retry,maintenance=false,issue='missing'}:{
 title?:string;message?:string;retry?:()=>void;maintenance?:boolean;issue?:WebsiteIssue;
}){
 const {rows}=useOfficialAccounts({publishedOnly:true});
 const [online,setOnline]=useState(()=>navigator.onLine);
 useEffect(()=>{
  const sync=()=>setOnline(navigator.onLine);
  window.addEventListener('online',sync);window.addEventListener('offline',sync);
  return()=>{window.removeEventListener('online',sync);window.removeEventListener('offline',sync);};
 },[]);
 const state=!online&&(issue==='load'||issue==='service')?'offline':issue;
 const [heading,body,Icon]=copy[state];
 const contacts=channels.map(channel=>rows.find(row=>row.platform===channel.platform&&socialHref(row.platform,row.href))??channel);
 return <PublicWebsiteFrame simple silent><main className="of-status om-final-status" data-website-issue={state} data-testid={maintenance?'maintenance-screen':undefined}>
  <article className="of-status-card">
   <BrandLogo alt="أمنية" width="118" height="48"/>
   <Icon aria-hidden size={34} strokeWidth={1.6}/>
   <h1>{state==='offline'?heading:title??heading}</h1><p>{state==='offline'?body:message??body}</p>
   <div className="of-actions">
    {retry&&<button type="button" className="of-button" onClick={retry} disabled={!online}>إعادة المحاولة</button>}
    <Link className={retry?'of-text':'of-button'} to="/">الموقع الرسمي <ArrowLeft size={17}/></Link>
   </div>
   <nav className="om-final-status-links" aria-label="قنوات التواصل الرسمية">
    {contacts.map((account,index)=><SocialLink key={account.platform} account={account}>
     <SocialIcon platform={account.platform}/>{channels[index].label}
    </SocialLink>)}
    <Link to="/contact">تواصل معنا</Link>
   </nav>
   <nav className="om-final-status-policy" aria-label="وثائق الموقع">
    <Link to="/privacy-policy">سياسة الخصوصية</Link><Link to="/terms">شروط الاستخدام</Link>
   </nav>
  </article>
 </main></PublicWebsiteFrame>;
}
