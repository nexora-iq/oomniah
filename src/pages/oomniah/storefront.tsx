import {catalogCaptions} from './catalogCaptions';
import {launchSeo} from '../../website-cms/launchSeo';
import {lazy,Suspense,useState,type ReactNode} from 'react';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import {ArrowLeft,ArrowUpLeft,Eye,Gift,Image as ImageIcon,MessageCircle,Music2,Play,Sparkles,Stars} from 'lucide-react';
import {iqd,type Catalog,type CatalogTheme} from '../../pricing/catalog';
import {themeCoverUrl} from '../../theme-management/assets';
import {brandShare} from '../../brand/assets';
import {approvedCover,launchArtwork} from '../../theme-management/launchArtwork';
import {giftThemeCapabilities} from '../../theme-management/definitions';
import {ARROW_ART,ARROW_SLUG} from '../../theme-management/displayNames';
import {usePublicSite,useSiteSection} from '../../website-cms/publicSite';
import {SectionMedia,SiteMetadata,WebsiteCta} from '../../website-cms/presentation';
import type {SectionId} from '../../website-cms/content';
import {websiteSections} from '../../website-cms/layout';
import {occasionLabel} from '../../website-cms/occasions';
import CollectionDirectory from './CollectionDirectory';
import {OfficialAds} from './WebsiteExtras';
import {useOfficialCatalog,type OfficialCatalogState} from './officialCatalog';
import {baseGiftPrice,filterGiftThemes,giftPageMetadata,giftStartingPrice,publicPlanName,publicPreviewPath,publicThemePath} from './websiteCatalogModel';
import {giftDescription} from '../../website-cms/publicBrand';
import WebsiteChoice from './WebsiteChoice';
import './official.css';

const localCovers:Record<string,string>={
 [ARROW_SLUG]:ARROW_ART.cover,
 'them-1-hello-kitty':'/themes/them-1-hello-kitty/bg-image1.png',
 'them-2-kitty-box':'/official/kitty-cover.webp',
 'them-3-mekasa':'/themes/them-3-mekasa/eren-mikasa1.png',
 'them-4-kromi':'/themes/them-4-kromi/bg-landscape.jpg',
 'them-6-happy-birthday':'/themes/them-6-happy-birthday/Images/r5.jpg',
 'them-8-love-me1':'/official/love-me-poster.webp',
 'them-9-wenter-wendow-final':'/official/winter-window-poster.webp',
};

const motionAssets:Record<string,string>={
 'them-3-mekasa':'/themes/them-3-mekasa/v2/assets/film.mp4',
 'them-9-wenter-wendow-final':'/themes/them-9-wenter-wendow-final/v4-5/assets/rain-loop.mp4',
};
import {lowestPricePlan} from './landingState';

const OrderDialog=lazy(()=>import('./OrderDialog'));

export function ShellHeading({title,description,children}:{title:string;description?:string;children?:ReactNode}){
 return <header className="of-page-heading"><h1>{title}</h1>{description&&<p>{description}</p>}{children}</header>;
}
export function CatalogState({shop,word}:{shop:OfficialCatalogState;word:string}){
 return <>{shop.loading&&<p className="of-feedback of-loading" role="status"><i aria-hidden="true"/> جارٍ تحميل {word}…</p>}
 {shop.error&&<div className="of-feedback" role="alert">تعذّر عرض {word}. <button className="of-text" onClick={shop.retry}>إعادة المحاولة</button></div>}</>;
}
const fallbackArt={ 'them-5-stars':Stars, 'voice-gift1':Music2 };
export function ThemeArt({theme,eager=false}:{theme:CatalogTheme;eager?:boolean}){
 const [failed,setFailed]=useState<string[]>([]);
 const Fallback=fallbackArt[theme.slug as keyof typeof fallbackArt]??Gift;
 const artwork=launchArtwork(theme.slug);
 const candidates=artwork?[artwork.cover,brandShare.path]:[themeCoverUrl(theme),localCovers[theme.slug],brandShare.path];
 const src=candidates.find(path=>path&&!failed.includes(path));
 return <div className="of-theme-art" data-art={theme.slug} data-approved-cover={!!src&&src===approvedCover(theme.slug)||undefined} data-brand-fallback={src===brandShare.path||undefined} data-has-image={!!src}>{src?<img key={src} src={src} alt={src===brandShare.path?'أمنية':'غلاف '+theme.name} loading={eager?'eager':'lazy'} fetchPriority={eager?'high':undefined} decoding="async" draggable={false}
  onError={()=>setFailed(paths=>[...paths,src])}/>:<Fallback aria-hidden="true" size={48} strokeWidth={1.15}/>}</div>;
}
export function ThemeCards({themes,plans}:{themes:CatalogTheme[];plans:Catalog['plans']}){
 return <div className="of-card-grid">{themes.map((theme,index)=>{
  const price=giftStartingPrice(plans,theme);
  const caption=Object.hasOwn(catalogCaptions,theme.slug)?catalogCaptions[theme.slug as keyof typeof catalogCaptions]:undefined;
  const description=caption??giftDescription(theme.description);
  return <article className="of-theme-card" key={theme.id} data-sequence>
   <div className="of-card-visual">
    <Link className="of-card-image-link" to={publicThemePath(theme.slug)} aria-label={'تفاصيل '+theme.name}><ThemeArt theme={theme} eager={index<2}/></Link>
    {giftThemeCapabilities(theme.slug)&&<Link className="of-card-preview" aria-label={'معاينة '+theme.name} to={publicPreviewPath(theme.slug)}><Play size={15} fill="currentColor"/> جرّب مجاناً</Link>}
   </div>
   <div className="of-card-copy">
    {!!theme.categories?.length&&<span className="of-card-category">{theme.categories.slice(0,2).map(occasionLabel).join(' · ')}</span>}
    <h3><Link to={publicThemePath(theme.slug)}>{theme.name}</Link></h3>
    {description&&<p className={caption?'of-card-caption':undefined}>{description}</p>}
    <div className="of-card-actions">
     {giftThemeCapabilities(theme.slug)&&<Link className="of-button om-white-card-try" to={publicPreviewPath(theme.slug)} aria-label={'جرّب '+theme.name}><Play size={14}/> جرّب الهدية</Link>}
     {price!==null&&<span className="of-card-price">من <strong>{iqd(price)}</strong></span>}
     <Link className="of-text of-card-detail" to={publicThemePath(theme.slug)}>التفاصيل <ArrowLeft size={17}/></Link>
    </div>
   </div>
  </article>;
 })}</div>;
}
function OccasionFilters({categories,current,onChange}:{categories:string[];current:string;onChange:(key:string)=>void}){
 if(!categories.length)return null;
 return <div className="of-filters" aria-label="تصنيف المناسبات"><button type="button" aria-pressed={!current} onClick={()=>onChange('')}>كل الهدايا</button>
  {categories.map(c=><button type="button" key={c} aria-pressed={current===c} onClick={()=>onChange(c)}>{occasionLabel(c)}</button>)}</div>;
}
export function BrowseThemes(){
 const shop=useOfficialCatalog(),[params,setParams]=useSearchParams();
 const section=useSiteSection('themes-section'),themes=shop.catalog?.themes??[],plans=shop.catalog?.plans??[],categories=shop.catalog?.categories??[];
 const occasion=params.get('occasion')??'',feature=params.get('feature')??'';
 const category=categories.includes(occasion)?occasion:'';
 const prices=[...new Set(themes.flatMap(theme=>giftStartingPrice(plans,theme)??[]))].sort((a,b)=>a-b);
 const parsedBudget=Number(params.get('budget')),budget=prices.includes(parsedBudget)?parsedBudget:null;
 const results=filterGiftThemes(themes,plans,category,budget,feature);
 function filter(key:string,value:string){
  const next=new URLSearchParams(params);
  if(value)next.set(key,value);else next.delete(key);
  setParams(next,{replace:true,preventScrollReset:true});
 }
 return <div className="of-wrap of-inner of-discovery">
  <SiteMetadata detail={{title:'استكشف الهدايا | أمنية',description:section?.description||'هدايا للمناسبات. اختر التصنيف والسعر وجرّب هديتك قبل الطلب.',indexable:!(category||budget!==null||feature)}}/>
  <ShellHeading title="استكشف الهدايا" description={section?.description||'اختر التصميم الذي يشبه لحظتك، وجرّبه قبل الطلب.'}/>
  <OfficialAds page="catalog"/>
  <div className="of-discovery-controls">
   {!!prices.length&&<WebsiteChoice label="السعر" value={budget===null?'':String(budget)} onChange={value=>filter('budget',value)}
    options={[{value:'',label:'كل الأسعار'},...prices.map(price=>({value:String(price),label:'حتى '+iqd(price)}))]}/>}
   {!!themes.length&&<WebsiteChoice label="الخصائص" value={feature} onChange={value=>filter('feature',value)}
    options={[{value:'',label:'كل الخصائص'},{value:'message',label:'رسالة شخصية'},{value:'photos',label:'صور'},{value:'audio',label:'أغنية'}]}/>}

  </div>
  <OccasionFilters categories={categories} current={category} onChange={value=>filter('occasion',value)}/>
  <CatalogState shop={shop} word="الهدايا"/>
  {!shop.loading&&!shop.error&&<p className="of-result" role="status">{results.length?results.length.toLocaleString('ar-IQ')+' هدية':'لا توجد هدايا تطابق هذا الاختيار.'}</p>}
  {!!results.length&&<ThemeCards themes={results} plans={plans}/>}
  {!!(category||budget!==null||feature)&&<button type="button" className="of-text of-filter-clear" onClick={()=>setParams({}, {replace:true})}>مسح الفلاتر</button>}
  {!(category||budget!==null||feature)&&<CollectionDirectory themes={themes}/>}
 </div>;
}
export function ThemeDetails(){
 const {slug}=useParams();
 return <ThemeDetailContent key={slug} slug={slug}/>;
}
function ThemeDetailContent({slug}:{slug?:string}){
 const shop=useOfficialCatalog(),[choice,setChoice]=useState(''),[order,setOrder]=useState(false),[film,setFilm]=useState(false);
 const themes=shop.catalog?.themes??[],plans=shop.catalog?.plans??[],theme=themes.find(row=>row.slug===slug);
 const plan=plans.find(item=>item.code===choice)??lowestPricePlan(plans);
 const capabilities=giftThemeCapabilities(theme?.slug),description=giftDescription(theme?.description);
 const motion=theme&&motionAssets[theme.slug];
 const related=theme?themes.filter(item=>item.id!==theme.id&&item.categories?.some(category=>theme.categories?.includes(category))).slice(0,3):[];
 const story=theme&&launchSeo(theme.slug);
 const detail=giftPageMetadata(theme,location.origin);
 return <div className="of-wrap of-inner of-details"><SiteMetadata detail={detail}/>
  <Link className="of-text of-breadcrumb" to="/themes">استكشف الهدايا <ArrowLeft size={16}/></Link><CatalogState shop={shop} word="الهدية"/>
  {theme?<div className="of-detail-grid">
   <div className="of-detail-media">
    {film&&motion?<video className="of-detail-film" controls playsInline preload="metadata" src={motion} aria-label={'مشهد من '+theme.name}/>:<ThemeArt theme={theme} eager/>}
    {motion&&<button type="button" className="of-button of-button-outline of-film-switch" onClick={()=>setFilm(!film)}>
     <Play size={16}/> {film?'عرض صورة الهدية':'شاهد مشهداً من الهدية'}
    </button>}
   </div>
   <section className="of-detail-copy">
    <ShellHeading title={theme.name} description={story?.description||description||undefined}/>
    {story&&<p className="of-detail-occasion">{story.occasions}</p>}
    <div className="of-filters">{capabilities?.message&&<span><MessageCircle size={16}/> رسالة شخصية</span>}{capabilities?.photos&&<span><ImageIcon size={16}/> صور</span>}{(capabilities?.song||capabilities?.mp3)&&<span><Music2 size={16}/> أغنية</span>}</div>
    {capabilities&&<Link className="of-button of-button-outline of-detail-preview" to={publicPreviewPath(theme.slug)}><Eye size={19}/> جرّب الهدية مجاناً</Link>}
    {plan&&<div className="of-detail-purchase">
    <WebsiteChoice label="اختر الباقة" cards value={plan.code} options={plans.map(item=>({
     value:item.code,label:publicPlanName(item),detail:iqd(baseGiftPrice(item,theme)),
    }))} onChange={setChoice}/>
    <div className="of-price-total"><div><span>سعر الباقة مع التصميم</span><strong aria-live="polite">{iqd(baseGiftPrice(plan,theme))}</strong></div>
     <button type="button" className="of-button" data-site-measure="order_open" onClick={()=>setOrder(true)}>اطلب هديتك <ArrowUpLeft size={18}/></button></div>
    <p className="of-price-note">{theme.fee_iqd>0?'رسم التصميم '+iqd(theme.fee_iqd)+' مشمول في السعر المعروض.':'التصميم مشمول بسعر الباقة.'}
     {capabilities?.photos&&shop.catalog?.addons.photo_iqd!=null?' الصورة الاختيارية '+iqd(shop.catalog.addons.photo_iqd)+'.':''}
     {shop.catalog?.addons.qr_iqd!=null?' الباركود المميز الاختياري '+iqd(shop.catalog.addons.qr_iqd)+'.':''}</p></div>}
    {!plan&&<p className="of-feedback">لا توجد باقات متاحة لهذه الهدية حالياً.</p>}
   </section>
  </div>:!shop.loading&&!shop.error&&<ShellHeading title="هذه الهدية غير متاحة حالياً"><Link className="of-button" to="/themes">عرض الهدايا المتاحة</Link></ShellHeading>}
  {!!related.length&&<section className="of-related"><h2>هدايا قد تعجبك</h2><ThemeCards themes={related} plans={plans}/></section>}
  {order&&theme&&plan&&<Suspense fallback={<p role="status">جارٍ فتح نافذة الطلب…</p>}><OrderDialog theme={theme} plan={plan} onClose={()=>setOrder(false)}/></Suspense>}
 </div>;
}
export function Prices({shop,compact=false}:{shop:OfficialCatalogState;compact?:boolean}){
 const plans=shop.catalog?.plans??[];
 return <><CatalogState shop={shop} word="الأسعار"/>
  <div className="of-prices of-price-grid">{(compact?plans.slice(0,3):plans).map(plan=><article key={plan.code} data-lifetime={plan.unlimited||undefined}>
   <span className="of-price-emblem" aria-hidden>{plan.unlimited?<Stars size={23}/>:<Gift size={20}/>}</span>
   <div><h3>{publicPlanName(plan)}</h3><strong>{iqd(plan.amount_iqd)}</strong></div>
  </article>)}</div>
  {compact?<Link className="of-text" to="/prices">عرض جميع الباقات <ArrowLeft size={16}/></Link>:shop.catalog&&<>
   {!plans.length&&<p>لا توجد باقات متاحة حالياً.</p>}
   <p>سعر الهدية الأساسي حسب المدة، وثيمات الإطلاق دون رسوم تصميم. تُحسب الإضافات عند اختيارها. تحديث محتوى الرابط الدائم · {iqd(shop.catalog.addons.permanent_edit_iqd)} لكل تحديث كامل.</p>
  </>}
 </>;
}
export function PricesPage(){
 const section=useSiteSection('pricing-section'),shop=useOfficialCatalog();
 return <div className="of-wrap of-inner om-white-pricing"><ShellHeading title={section?.title??'الباقات والأسعار'} description={section?.description||'اختر المدة المناسبة. اتفق على التفاصيل عبر قنوات التواصل الرسمية.'}/><Prices shop={shop}/></div>;
}
const steps=[
 {title:'اختر هديتك',body:'ابدأ بتصميم يناسب المناسبة.',Icon:Sparkles},
 {title:'جرّبها مجاناً',body:'افتح المعاينة وشاهد تجربة الهدية.',Icon:Eye},
 {title:'اختر المدة المناسبة',body:'راجع الباقات والأسعار المعروضة.',Icon:Gift},
 {title:'تواصل معنا',body:'راسل قناة أمنية الرسمية لإكمال الطلب.',Icon:MessageCircle},
];
export function Steps(){return <ol className="of-steps">{steps.map(({Icon,title,body})=><li key={title}><span className="of-step-icon"><Icon size={20}/></span><h3>{title}</h3><p>{body}</p></li>)}</ol>;}
export function FaqItems(){const {content}=usePublicSite();const rows=content.faq.filter(block=>block.visible!==false);return rows.length?<div className="of-faq">{rows.map((block,index)=><details key={index}><summary>{block.title}</summary><p>{block.body}</p></details>)}</div>:null;}
export function SectionContent({id,children,pink=false,heading=true,title,description,className='',showCta=true}:{id:SectionId;children:ReactNode;pink?:boolean;heading?:boolean;title?:string;description?:string;className?:string;showCta?:boolean}){
 const site=usePublicSite();
 const section=websiteSections(site.content,{projected:site.layoutVersion===2}).find(s=>s.id===id);
 if(!section?.visible)return null;
 return <section id={id} data-site-section={id} className={'site-section of-section '+className+(pink?' of-pink':'')}><div className="of-wrap">
  {heading&&<header className="of-section-heading"><h2>{title??section.title}</h2>{(description??section.description)&&<p>{description??section.description}</p>}</header>}
  {section.image&&<SectionMedia section={section}/>}
  {children}
  {showCta&&section.cta&&<WebsiteCta section={section}/>}
 </div></section>;
}
export function HowPage(){const s=useSiteSection('how-to-buy-section');return <div className="of-wrap of-inner"><ShellHeading title={s?.title??'كيف تعمل أمنية؟'} description={s?.description}/><Steps/><Link to="/themes" className="of-button" >استكشف الهدايا <ArrowLeft size={17}/></Link></div>;}
export function FaqPage(){const s=useSiteSection('faq-section');return <div className="of-wrap of-inner"><ShellHeading title={s?.title??'الأسئلة الشائعة'} description={s?.description}/><FaqItems/></div>;}
