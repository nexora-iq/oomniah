import {Link} from 'react-router-dom';
import {ArrowLeft,Quote} from 'lucide-react';
import {usePublicSite} from '../../website-cms/publicSite';
import {anonymousReviewer,publicReviews,reviewsHeading} from '../../website-cms/reviews';
import {assetUrl} from '../../website-cms/assets';
import {launchTheme} from '../../theme-management/displayNames';
import './customer-reviews.css';

export default function CustomerReviews({home=false}:{home?:boolean}){
 const site=usePublicSite();
 const reviews=publicReviews(site);
 const featured=reviews.filter(review=>review.featured);
 const rows=home?(featured.length?featured:reviews).slice(0,3):reviews;
 const Heading=home?'h2':'h1';
 if(!rows.length&&home)return null;
 return <section className={'omh-wrap om-reviews '+(home?'omh-section':'of-inner')} id="customer-reviews">
  <header>
   <Heading>{reviewsHeading}</Heading>
   {home&&<Link className="omh-button omh-outline" to="/reviews">كل الآراء <ArrowLeft size={17} aria-hidden/></Link>}
  </header>
  {rows.length?<div className="om-reviews-grid">{rows.map((row,index)=>{
   const theme=launchTheme(row.theme);
   const image=row.image&&(site.assets?.[row.image]??(site.version==='draft'?undefined:assetUrl(row.image)));
   return <figure key={index}>
    <Quote size={22} aria-hidden/>
    <blockquote>{row.quote}</blockquote>
    {image&&<a href={image} target="_blank" rel="noopener noreferrer" aria-label="فتح صورة المحادثة المصرّح بنشرها">
     <img src={image} alt="صورة المحادثة المصرّح بنشرها" loading="lazy" decoding="async"/>
    </a>}
    <figcaption>{row.name||anonymousReviewer}{theme&&<span>{theme.name}</span>}</figcaption>
   </figure>;
  })}</div>:<p>{site.publicationStatus==='ready'?'ستظهر هنا آراء الزبائن عند نشرها.':
   site.publicationStatus==='failed'?'تعذّر تحميل الآراء حالياً.':'جارٍ تحميل الآراء…'}</p>}
 </section>;
}
