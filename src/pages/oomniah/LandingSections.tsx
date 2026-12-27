import {useId,useState,type ReactNode} from 'react';
import {ArrowDown,ArrowLeft,ArrowRight,CalendarDays,Gift,Monitor,Search,ShieldCheck,Wallet} from 'lucide-react';
import {Link,useLocation} from 'react-router-dom';
import WebsiteChoice from './WebsiteChoice';
import BrandLogo from '../../brand/BrandLogo';
import type {Catalog,CatalogTheme} from '../../pricing/catalog';
import {chapters} from './StoryChapters';
import {landingPlanName,landingPrice,type LandingQuote,type LandingSelection} from './landingState';

const homeArt=(name:string)=>'/brand/v1/website/home-final/'+name+'.webp';

export function LandingArt({name,alt='',className}:{name:string;alt?:string;className?:string}){
 return <img className={className} src={homeArt(name)} alt={alt} loading="lazy" decoding="async"/>;
}

export function Collapse({onClick,label='عرض أقل'}:{onClick:()=>void;label?:string}){
 return <button className="omh-text-link oml-collapse" type="button" onClick={onClick}>{label} <ArrowDown aria-hidden size={17}/></button>;
}

export function PriceOptions({catalog,quote,onChange,themePicker=true}:{catalog:Catalog;quote:LandingQuote;onChange:(value:Partial<LandingSelection>)=>void;themePicker?:boolean}){
 return <div className="oml-fields">
  {themePicker&&<WebsiteChoice label="الهدية" value={quote.theme.slug}
   options={catalog.themes.map(theme=>({value:theme.slug,label:theme.name}))} onChange={theme=>onChange({theme})}/>}
  <WebsiteChoice label="المدة" cards value={quote.plan.code}
   options={catalog.plans.map(plan=>({value:plan.code,label:landingPlanName(plan),detail:landingPrice(plan.amount_iqd)}))}
   onChange={plan=>onChange({plan})}/>
  {quote.limit>0&&<div className="oml-option"><div><strong>الصور</strong><small><bdi>{landingPrice(quote.photoRate??0)}</bdi> لكل صورة</small></div>
   <div className="oml-stepper">
    <button type="button" aria-label="إضافة صورة" disabled={quote.photos>=quote.limit} onClick={()=>onChange({photos:quote.photos+1})}>+</button>
    <output aria-label="عدد الصور">{quote.photos}</output>
    <button type="button" aria-label="إزالة صورة" disabled={quote.photos===0} onClick={()=>onChange({photos:quote.photos-1})}>−</button>
   </div>
  </div>}
  {quote.barcodeRate!==null&&<label className="oml-option"><span><strong>الباركود</strong><small>اختياري · <bdi>{landingPrice(quote.barcodeRate)}</bdi></small></span>
   <span className="oml-toggle"><input className="oml-switch" type="checkbox" checked={quote.barcode} onChange={e=>onChange({barcode:e.target.checked})}/><span aria-hidden="true"/></span>
  </label>}
 </div>;
}

export function PriceSummary({quote}:{quote:LandingQuote}){
 return <dl className="oml-totals">
  <div><dt>المدة</dt><dd><bdi>{landingPrice(quote.plan.amount_iqd)}</bdi></dd></div>
  {!!quote.theme.fee_iqd&&<div><dt>التصميم</dt><dd><bdi>{landingPrice(quote.theme.fee_iqd)}</bdi></dd></div>}
  <div><dt>الصور ({quote.photos})</dt><dd><bdi>{landingPrice(quote.subtotalPhotos)}</bdi></dd></div>
  <div><dt>الباركود</dt><dd><bdi>{landingPrice(quote.subtotalBarcode)}</bdi></dd></div>
  <div className="oml-total"><dt>المجموع التقديري</dt><dd><output><bdi>{landingPrice(quote.total)}</bdi></output></dd></div>
 </dl>;
}

export function ExpandedPrices({catalog,contactTo}:{catalog:Catalog;contactTo?:string}){
 return <div className="oml-expanded oml-prices" data-landing-board="04">
  <header className="oml-intro"><div><h2>الأسعار</h2><p>مدد الهدايا والأسعار المعتمدة.</p>
</div>
   <LandingArt name="satin"/>
  </header>
  {catalog.plans.length>0?<ul className="oml-plan-grid" aria-label="المدد المتاحة">{catalog.plans.map(plan=>
    <li className="oml-plan" key={plan.code} data-plan={plan.code}>
     <CalendarDays aria-hidden size={26}/><strong>{landingPlanName(plan)}</strong><bdi>{landingPrice(plan.amount_iqd)}</bdi>
    </li>)}</ul>:<p>لا تتوفر باقات حالياً.</p>}
    {(catalog.addons.photo_iqd!==null||catalog.addons.qr_iqd!==null)&&<section className="oml-addons">
     <h3>الإضافات</h3><dl>
      {catalog.addons.photo_iqd!==null&&<div><dt>الصور (اختياري)</dt><dd><bdi>{landingPrice(catalog.addons.photo_iqd)}</bdi> للصورة</dd></div>}
      {catalog.addons.qr_iqd!==null&&<div><dt>الباركود</dt><dd><bdi>{landingPrice(catalog.addons.qr_iqd)}</bdi> (اختياري)</dd></div>}
     </dl><p>الأسماء والرسالة والأغنية ضمن السعر حسب الهدية.</p>
    </section>}
  {contactTo&&<div className="oml-actions"><Link className="omh-button" to={contactTo} state={{landingScroll:true}}>تواصل للطلب <ArrowLeft size={18} aria-hidden/></Link></div>}
 </div>;
}

const benefits=[
 {Icon:Monitor,title:'مساحة عمل خاصة',description:'لوحة خاصة لإدارة طلباتك وعرض هداياك وتنظيم روابطك.'},
 {Icon:Gift,title:'إدارة الهدايا والروابط',description:'جهّز الهدايا وروابط التعبئة لزبائنك بعد اعتمادك.'},
 {Icon:Wallet,title:'متابعة المبيعات والأرباح',description:'تابع طلباتك ومبيعاتك ومستحقاتك وفق اتفاقية الوكالة.'},
];
const steps=[
 ['اطلب دعوة','تواصل مع أمنية لاستلام رابط التقديم الخاص بك.'],
 ['قدّم طلبك','أكمل بياناتك ومستمسكاتك عبر رابط الدعوة.'],
 ['المراجعة والاعتماد','تراجع أمنية طلبك قبل تفعيل الحساب وإصدار الشهادة.'],
];
export function AgentProgramContent({title,description,contactTo,directoryVisible}:{title:string;description:string;contactTo?:string;directoryVisible:boolean}){
 const {state}=useLocation();
 return <div className="oml-expanded oml-agents" data-landing-board="06">
  <header className="oml-intro"><h1>{title}</h1><strong>حوّل اهتمامك بالهدايا إلى فرصة عمل مع أمنية.</strong><LandingArt name="agents-desk"/><div><p>{description}</p><div className="oml-actions">
   <Link to="#agent-program-join" replace state={state} className="omh-button">قدّم طلب الانضمام <ArrowLeft size={17} aria-hidden/></Link>
   </div><small>تخضع الطلبات للمراجعة والاعتماد.</small></div>
  </header>
  <h2 className="oml-section-title">شنو تحصل عليه كوكيل؟</h2>
  <div className="oml-trio">{benefits.map(({Icon,title,description})=><article className="oml-panel" key={title}>
   <Icon size={28} aria-hidden/><h3>{title}</h3><p>{description}</p>
  </article>)}</div>
  <h2 className="oml-section-title">شلون تنضم؟</h2>
  <ol className="oml-trio oml-agent-steps">{steps.map(([title,description],index)=><li key={title}><span>{index+1}</span><h4>{title}</h4><p>{description}</p></li>)}</ol>
  <div className="oml-certificate-bar" id="agent-verification"><ShieldCheck size={33} aria-hidden/><div><h3>شهادة الوكالة</h3><p>تحقق من حالة اعتماد الوكيل.</p></div>
   <Link to="/?view=certificate#join-us-section" className="omh-button omh-outline">تحقق من الشهادة <ArrowLeft size={17} aria-hidden/></Link>
  </div>
  <div className="oml-policy-links"><Link to="/agents/terms">شروط الوكلاء</Link><Link to="/agents/privacy">سياسة خصوصية الوكلاء</Link></div>
  <section className="oml-panel omx-program-join" id="agent-program-join">
   <h2>اطلب دعوة للانضمام</h2>
   <p>تواصل مع أمنية لطلب رابط التقديم الخاص بك. إذا وصلتك دعوة، افتح رابطها لإكمال الطلب.</p>
   <div className="oml-actions">
    {contactTo&&<Link className="omh-button" to={contactTo} state={{landingScroll:true}}>تواصل لطلب دعوة <ArrowLeft size={17} aria-hidden/></Link>}
    {directoryVisible&&<Link className="omh-button omh-outline" to="/?view=directory#verified-pages-section">الوكلاء المعتمدون <ShieldCheck size={17} aria-hidden/></Link>}
   </div>
  </section>
 </div>;
}

const storyArt=[
 '/brand/v1/website/home-final/story-envelope.webp','/official/hikayatna-giving.webp',
 '/official/red-thread-story.webp','/official/hikayatna-logo-end.webp','',
];
export function ExpandedStory({onFold,giftsTo}:{onFold:()=>void;giftsTo?:string}){
 const [index,setIndex]=useState(0),id=useId();
 const chapter=chapters[index];
 return <div className="oml-expanded oml-story" data-landing-board="07">
  <header><h2>حكاية أمنية</h2><p>بدأت الفكرة من رسالة.</p><Collapse onClick={onFold} label="طيّ الحكاية"/></header>
  <div className="oml-story-tabs" role="tablist" aria-label="فصول حكاية أمنية">{chapters.map((row,i)=><button
   key={row.title} id={id+'-tab-'+i} role="tab" type="button" aria-selected={index===i} aria-controls={id} tabIndex={index===i?0:-1}
   onClick={()=>setIndex(i)} onKeyDown={event=>{
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight'&&event.key!=='Home'&&event.key!=='End')return;
    event.preventDefault();
    const next=event.key==='Home'?0:event.key==='End'?chapters.length-1:(index+(event.key==='ArrowLeft'?1:chapters.length-1))%chapters.length;
    setIndex(next);document.getElementById(id+'-tab-'+next)?.focus();
   }}>{row.title}</button>)}</div>
  <article className="oml-story-chapter" id={id} role="tabpanel" aria-labelledby={id+'-tab-'+index} tabIndex={0}>
   <h3>{chapter.title}</h3>
   <figure key={chapter.title}>{storyArt[index]?<img src={storyArt[index]} alt="" loading="lazy" decoding="async"/>:<BrandLogo kind="mark" alt="رمز أمنية: اللانهاية والقلب" width={240} height={150}/>}</figure>
   <div key={index}>{chapter.paragraphs.map(text=><p key={text}>{text}</p>)}</div>
   <div className="oml-story-controls">
    <button className="omh-button" type="button" disabled={index===chapters.length-1} onClick={()=>setIndex(index+1)}>الفصل التالي <ArrowLeft size={17}/></button>
    <button className="omh-button omh-outline" type="button" disabled={index===0} onClick={()=>setIndex(index-1)}><ArrowRight size={17}/> السابق</button>
   </div>
  </article>
  {giftsTo&&<div className="oml-story-end"><Link className="omh-button" to={giftsTo}>اكتشف الهدايا <ArrowLeft size={17}/></Link><LandingArt name="satin"/></div>}
 </div>;
}

export function CatalogIntro({query,setQuery,children}:{query:string;setQuery:(value:string)=>void;children:ReactNode}){
 return <>
  <header className="oml-intro oml-catalog-intro"><div><h2>اكتشف الهدايا</h2><p>اختر التصميم الأقرب لمشاعرك، وجرّبه قبل الطلب.</p></div><LandingArt name="catalog-envelope"/></header>
  <div className="oml-filter">
   <div className="oml-chips" aria-label="تصنيف الهدايا">{children}</div>
   <label className="oml-search"><span className="of-sr-only">ابحث عن هدية</span>
    <input type="search" placeholder="ابحث عن هدية…" value={query} onChange={event=>setQuery(event.target.value)}/><Search size={20} aria-hidden/>
   </label>
  </div>
 </>;
}

export type GiftArtProps={theme:CatalogTheme};
