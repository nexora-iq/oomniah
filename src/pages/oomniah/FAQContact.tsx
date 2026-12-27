import {FaGlobe,FaHandshake,FaLightbulb} from 'react-icons/fa';
import SocialLinks from '../../website-cms/SocialLinks';
import {usePublicSite} from '../../website-cms/publicSite';

export function OfficialPages(){
 const site=usePublicSite();
 const title=site.content.sections.find(s=>s.id==='official-pages-section')?.title;
 return <section id="official-pages-section" className="site-contact">
  <h2>{title} <FaGlobe aria-hidden="true"/></h2>
  {!site.version&&<p>تواصلوا معنا مباشرة عبر قنواتنا الرسمية.</p>}
  <SocialLinks/>
 </section>;
}
export function Partnership(){
 const site=usePublicSite();
 const title=site.content.sections.find(s=>s.id==='join-us-section')?.title;
 return <section id="join-us-section" className="site-contact site-partnership">
  <h2>{title} <FaHandshake aria-hidden="true"/></h2>
  {!site.version&&<><p>نرحب بالشركاء الجدد.</p><a className="site-cta" href="/#official-pages-section">تواصل معنا للتفاصيل</a></>}
 </section>;
}
export function Faq(){
 const site=usePublicSite();
 const title=site.content.sections.find(s=>s.id==='faq-section')?.title;
 return <section id="faq-section" className="site-faq">
  <h2>{title} <FaLightbulb aria-hidden="true"/></h2>
  {!site.version&&<p>تواصل معنا عبر صفحاتنا الرسمية لأي استفسار تقني.</p>}
  {site.content.faq.map(({title,body},index)=><details key={index}><summary>{title}</summary><p>{body}</p></details>)}
 </section>;
}
