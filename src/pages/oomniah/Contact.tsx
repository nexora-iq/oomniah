import {Link} from 'react-router-dom';
import {ArrowLeft,Headphones} from 'lucide-react';
import {usePublicSite} from '../../website-cms/publicSite';
import SocialLinks from '../../website-cms/SocialLinks';

export default function Contact(){
 const {content}=usePublicSite();
 const section=content.sections.find(item=>item.id==='official-pages-section'&&item.visible);
 return <section className="of-wrap of-inner of-contact-page" dir="rtl">
  <header className="of-page-heading"><h1>تواصل مع أمنية</h1><p>{section?.description||'لطلب هدية أو للمساعدة، راسلنا عبر حساباتنا الرسمية.'}</p></header>
  <div className="of-contact-page-grid">
   <article><h2>حسابات أمنية</h2><SocialLinks/></article>
   <article><Headphones aria-hidden="true" size={29}/><h2>تحتاج مساعدة؟</h2><p>أرسل لنا سؤالك أو تفاصيل الهدية التي اخترتها.</p><Link className="of-text" to="/faq">الأسئلة الشائعة <ArrowLeft size={18}/></Link></article>
  </div>
 </section>;
}
