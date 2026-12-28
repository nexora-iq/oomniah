import BrandLogo from '../../brand/BrandLogo';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {ArrowUp} from 'lucide-react';
import {SocialIcon,SocialLink} from '../../website-cms/SocialLinks';
import {useOfficialAccounts} from '../../website-cms/publicSite';
import {brandTagline} from '../../website-cms/publicBrand';
import {useWhiteLanding} from './landingNavigation';
import {contactText} from './landingState';
import {AnalyticsPrivacyControls} from '../../website-cms/WebsiteAnalytics';

const ribbon='/brand/v1/website/home-final/satin.webp';
const policies=[
 ['/terms','الشروط والأحكام'],['/privacy-policy','سياسة الخصوصية'],['/agents/terms','شروط الوكلاء'],['/agents/privacy','خصوصية الوكلاء'],
] as const;
const contactOrder=['instagram','tiktok','email','whatsapp'];
export default function Footer(){
 const landing=useWhiteLanding(),location=useLocation(),navigate=useNavigate();
 const {rows,more,retry,load,error}=useOfficialAccounts({publishedOnly:true});
 const allowSocial=landing.allowed('official-pages-section');
 const rank=(platform:string)=>contactOrder.includes(platform)?contactOrder.indexOf(platform):contactOrder.length;
 const accounts=allowSocial?rows.toSorted((a,b)=>rank(a.platform)-rank(b.platform)):[];
 return <footer className="omh-footer" data-home-board="09" id={allowSocial?'official-pages-section':undefined}>
  <img className="omh-footer-satin omh-footer-satin-top" src={ribbon} alt="" loading="lazy"/>
  <img className="omh-footer-satin omh-footer-satin-bottom" src={ribbon} alt="" loading="lazy"/>
  <div className="omh-wrap">
   <div className="omh-footer-top">
    <Link to={landing.to('home-hero')} state={{landingScroll:true}} aria-label="أمنية، الرئيسية"><BrandLogo tone="white" alt="" width={205} height={47}/></Link>
    <p>{brandTagline}.</p>
    <Link className="omh-footer-up" to={landing.to('home-hero')} state={{landingScroll:true}} aria-label="العودة للأعلى"><span>العودة للأعلى</span><ArrowUp aria-hidden size={22}/></Link>
   </div>
   <div className="omh-footer-columns">
    <nav aria-label="استكشف أمنية"><h2>استكشف أمنية</h2>{landing.links.filter(([id])=>id!=='join-us-section').map(([id,label])=><Link key={id} to={landing.to(id)} state={{landingScroll:true}}>{id==='verified-pages-section'?'الحسابات الرسمية':label}</Link>)}</nav>
    <nav aria-label="الشروط والسياسات"><h2>الشروط والسياسات</h2>{policies.map(([path,label])=><Link key={path} to={path}>{label}</Link>)}<AnalyticsPrivacyControls/></nav>
    <nav className="omh-footer-help" aria-label="المساعدة"><h2>المساعدة</h2>
     {landing.allowed('faq-section')&&<Link to={landing.to('faq-section')} state={{landingScroll:true}}>الأسئلة الشائعة</Link>}
     {landing.allowed('join-us-section')&&<Link to="/agents" state={{programFrom:landing.to('join-us-section')}} onClick={event=>{
      if(location.pathname!=='/'||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      navigate('/agents',{state:{programFrom:location.pathname+location.search+location.hash,programY:window.scrollY}});
     }}>برنامج الوكلاء</Link>}
     {landing.contactTo&&<Link className="omh-footer-help-contact" to={landing.contactTo} state={{landingScroll:true}}>التواصل والدعم</Link>}
    </nav>
    {(accounts.length>0||error||more)&&<div className="omh-footer-contacts">
     <h2>تواصل معنا</h2>{accounts.map(account=><SocialLink key={account.id} className="omh-footer-contact" account={account}>
      <SocialIcon platform={account.platform}/><span><bdi>{contactText(account)}</bdi></span>
     </SocialLink>)}
     {more&&<button type="button" onClick={load}>عرض حسابات إضافية</button>}{error&&<button type="button" onClick={retry}>إعادة تحميل الحسابات</button>}
    </div>}
   </div>
   <div className="omh-footer-copy">© {new Date().getFullYear()} أمنية. جميع الحقوق محفوظة.</div>
  </div>
 </footer>;
}
