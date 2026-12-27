import {preload} from 'react-dom';
import {launchArtwork} from '../../theme-management/launchArtwork';
import {useEffect,useId,useLayoutEffect,useRef,useState,type ReactNode,type MouseEvent} from 'react';
import {ArrowLeft,ArrowRight,CalendarDays,Clock,Play,ShieldCheck} from 'lucide-react';
import {Link,Navigate,useLocation,useNavigate} from 'react-router-dom';
import type {CatalogTheme,Plan} from '../../pricing/catalog';
import {publicCollections,collectionThemeIds,type Collection} from '../../website-cms/collections';
import type {SectionId} from '../../website-cms/content';
import {websiteAppearance} from '../../website-cms/appearance';
import {defaultHero,heroTitle} from '../../website-cms/hero';
import {websiteSections} from '../../website-cms/layout';
import {giftDescription} from '../../website-cms/publicBrand';
import {usePublicSite} from '../../website-cms/publicSite';
import {SectionMedia,SiteMetadata,WebsiteCta} from '../../website-cms/presentation';
import {CatalogState,ThemeArt} from './storefront';
import {catalogCaptions} from './catalogCaptions';
import {useOfficialCatalog} from './officialCatalog';
import {giftPageMetadata,giftStartingPrice,officialGiftSlugs,themesBySlug} from './websiteCatalogModel';
import {PartnerRail} from './WebsiteExtras';
import {CollectionArt} from './CollectionArt';
import {FaqList,OfficialAccountButtons} from './ExperiencePanels';
import LandingDialogs from './LandingDialogs';
import {CatalogIntro,ExpandedPrices} from './LandingSections';
import {currentQuote,landingPath,landingSections,landingViews,selectionFromSession,viewSections,type LandingSection,type LandingSelection,type LandingView} from './landingState';
import './white-landing-final.css';
import WhiteHero from './WhiteHero';
import {useHeroAds} from './heroAdSource';

const asset=(name:string)=>'/brand/v1/website/home-final/'+name+'.webp';
const warmedCovers=new Set<string>();
const occasions:Record<string,{art:string;lead:string}>={
 birthdays:{art:'occasion-birthday',lead:'خلّي يومهم ينذكر.'},
 'love-and-gifts':{art:'occasion-love',lead:'للحجي اللي ما نكدر نقوله.'},
};
const journey=[
 {art:'journey-gift',title:'اختر هديتك',description:'شاهد التصاميم وجرّبها قبل الطلب.'},
 {art:'journey-envelope',title:'أضف لمستك',description:'خصّص الأسماء والرسالة والأغنية والصور.'},
 {art:'journey-phone',title:'شارك المفاجأة',description:'استلم رابطك وأرسله للشخص اللي تحبه.'},
];
const shortPlans=[
 {code:'daily',label:'يوم واحد',detail:'24 ساعة',Icon:Clock},
 {code:'weekly',label:'أسبوع',detail:'7 أيام',Icon:CalendarDays},
 {code:'monthly',label:'شهر واحد',detail:'',Icon:CalendarDays},
];
const number=new Intl.NumberFormat('en-IQ');
function Dinars({value}:{value:number}){return <><bdi>{number.format(value)}</bdi> د.ع</>;}
function Art({name,className='',alt=''}:{name:string;className?:string;alt?:string}){
 return <img className={className} src={asset(name)} alt={alt} loading="lazy" decoding="async"/>;
}
function Action({to,children,outline=false}:{to:string;children:ReactNode;outline?:boolean}){
 return <Link to={to} className={'omh-button'+(outline?' omh-outline':'')}>{children}</Link>;
}
function Cover({theme,eager}:{theme:CatalogTheme;eager?:boolean}){
 return <ThemeArt theme={theme} eager={eager}/>;
}
function GiftShelf({themes,plans,heading='اكتشف الهدايا',onExpand,show,expanded=false}:{themes:CatalogTheme[];plans:Plan[];heading?:string;onExpand:()=>void;show:(view:LandingView,slug:string)=>void;expanded?:boolean}){
 const track=useRef<HTMLDivElement>(null),[position,setPosition]=useState({active:0,atStart:true,atEnd:true}),id=useId();
 function update(){
  const area=track.current;
  if(!area)return;
  const offset=Math.abs(area.scrollLeft);
  const edge=area.getBoundingClientRect().right;
  let nearest=Infinity,next=0;
  for(const [index,card] of Array.from(area.children).entries()){
   const distance=Math.abs(edge-card.getBoundingClientRect().right);
   if(distance<nearest){nearest=distance;next=index;}
  }
  const atStart=offset<=2,atEnd=offset>=area.scrollWidth-area.clientWidth-2;
  setPosition(previous=>previous.active===next&&previous.atStart===atStart&&previous.atEnd===atEnd?previous:{active:next,atStart,atEnd});
 }
 useLayoutEffect(()=>{
  const area=track.current;
  if(expanded||!area)return;
  const observer=new ResizeObserver(update);
  observer.observe(area);
  update();
  return()=>observer.disconnect();
 },[expanded,themes.length]);
 function move(index:number){
  const area=track.current,card=area?.children[index];
  if(!area||!card)return;
  const delta=card.getBoundingClientRect().right-area.getBoundingClientRect().right;
  area.scrollBy({left:delta,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 return <>
  {!expanded&&<header className="omh-heading"><h2>{heading}</h2><button type="button" className="omh-text-link" onClick={onExpand}>كل الهدايا <ArrowLeft aria-hidden size={19}/></button></header>}
  {!!themes.length&&<div className={'omh-gift-track'+(expanded?' oml-gift-grid':' omh-gift-carousel')} id={id} ref={track} onScroll={expanded?undefined:update} aria-label={heading}>
   {themes.map((theme,index)=>{
    const price=giftStartingPrice(plans,theme),caption=catalogCaptions[theme.slug as keyof typeof catalogCaptions]??giftDescription(theme.description);
    return <article key={theme.id} className="omh-gift">
     <button type="button" className="omh-gift-art" onClick={()=>show('details',theme.slug)} aria-label={'تفاصيل '+theme.name}><Cover theme={theme} eager={index<2}/></button>
     <div className="omh-gift-copy"><h3>{theme.name}</h3>{caption&&<p>{caption}</p>}
      {price!==null&&<strong>من <Dinars value={price}/></strong>}
      <div className="omh-gift-actions">
       <button type="button" className="omh-button" onClick={()=>show('preview',theme.slug)}><Play aria-hidden size={15} fill="currentColor"/>جرّب الهدية</button>
       <button type="button" className="omh-button omh-outline" onClick={()=>show(expanded?'order':'details',theme.slug)}>
        {expanded?'اطلب هديتك':'التفاصيل'} <ArrowLeft aria-hidden size={16}/>
       </button>
      </div>
     </div>
    </article>;
   })}
  </div>}
  {!expanded&&themes.length>1&&<>
   <div className="omh-gift-arrows" aria-label="التنقل بين الهدايا">
    <button type="button" className="omh-button omh-outline" aria-label="الهدايا السابقة" aria-controls={id} disabled={position.atStart} onClick={()=>move(position.active-1)}><ArrowRight aria-hidden size={19}/></button>
    <button type="button" className="omh-button omh-outline" aria-label="الهدايا التالية" aria-controls={id} disabled={position.atEnd} onClick={()=>move(position.active+1)}><ArrowLeft aria-hidden size={19}/></button>
   </div>
   <div className="omh-gift-dots" aria-label="التنقل بين الهدايا">
    {themes.map((theme,index)=><button key={theme.id} aria-label={theme.name} type="button"
     aria-controls={id} aria-current={position.active===index?'true':undefined} onClick={()=>move(index)}/>)}
   </div>
  </>}
 </>;
}

function OccasionCards({rows,onPick}:{rows:Collection[];onPick:(slug:string)=>void}){
 const [mobile,setMobile]=useState(()=>matchMedia('(max-width:767px)').matches);
 useEffect(()=>{
  const query=matchMedia('(max-width:767px)'),sync=()=>setMobile(query.matches);
  query.addEventListener('change',sync);
  return()=>query.removeEventListener('change',sync);
 },[]);
 const order=mobile?['birthdays','love-and-gifts']:['love-and-gifts','birthdays'];
 const rank=(slug:string)=>order.includes(slug)?order.indexOf(slug):order.length;
 return <div className="omh-occasion-grid">{rows.toSorted((a,b)=>rank(a.slug)-rank(b.slug)).map(row=>
  <button type="button" onClick={()=>onPick(row.slug)} className="omh-occasion" key={row.slug}>
   <div><h3>{row.title}</h3><p>{occasions[row.slug]?.lead??row.description}</p>
    <span className="omh-text-link">اكتشف الهدايا <ArrowLeft aria-hidden size={19}/></span></div>
   <figure>{occasions[row.slug]&&!row.image?<Art name={occasions[row.slug].art}/>:<CollectionArt collection={row} pattern={row.pattern}/>}</figure>
  </button>)}</div>;
}
function HomePrices({plans,payment,onExpand}:{plans:Plan[];payment:boolean;onExpand:()=>void}){
 const visible=shortPlans.flatMap(item=>{
  const plan=plans.find(candidate=>candidate.code===item.code);
  return plan?[{...item,amount:plan.amount_iqd}]:[];
 });
 return <>
  {!!visible.length&&<div className="omh-price-grid">{visible.map(({code,label,detail,Icon,amount})=><article key={code}>
   <Icon aria-hidden size={42} strokeWidth={1.65}/><div><h3>{label}</h3>{detail&&<p>{detail}</p>}</div>
   <strong><Dinars value={amount}/></strong>
  </article>)}</div>}
  <div className="omh-center-cta"><button type="button" className="omh-button" onClick={onExpand}>عرض جميع الأسعار <ArrowLeft aria-hidden size={20}/></button>
   {payment&&<p id="payment-section">يتم الطلب والدفع بالتواصل مع أمنية.</p>}
  </div>
 </>;
}
let pageDeparture:{href:string;y:number}|undefined;
export default function WhiteHome({directTheme,allGifts=false}:{directTheme?:string;allGifts?:boolean}={}){
 const site=usePublicSite(),{content}=site,shop=useOfficialCatalog(),ads=useHeroAds();
 const location=useLocation(),navigate=useNavigate();
 const params=new URLSearchParams(location.search);
 useEffect(()=>{
  const connection=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection;
  if(connection?.saveData||connection?.effectiveType==='slow-2g'||connection?.effectiveType==='2g')return;
  // Warm the cover artwork only; the Viewer owns the scene assets.
  const timer=window.setTimeout(()=>{
   for(const slug of officialGiftSlugs){
    const uri=launchArtwork(slug)?.cover;
    if(!uri||warmedCovers.has(uri))continue;
    preload(uri,{as:'image',fetchPriority:'low'});
    warmedCovers.add(uri);
   }
  },250);
  return()=>clearTimeout(timer);
 },[]);

 const [selection,setSelection]=useState(selectionFromSession);
 const query=allGifts?params.get('q')??'':'';
 const legacyView=landingViews.find(item=>item!=='details'&&params.getAll('open').includes(item));
 const requested=params.get('view');
 const oldAccountModal=requested==='accounts'||!requested&&params.getAll('open').includes('accounts');
 const oldAgentModal=requested==='agents'||!requested&&params.getAll('open').includes('agents');
 const view=landingViews.find(item=>item===requested)??(directTheme?'details':legacyView??null);
 const background=useRef<{href:string;y:number}|null>(null);
 const restore=useRef<number|null>(null);
 const depth=Number(location.state?.landingDepth??0);
 const pageHref=location.pathname+location.search+location.hash;
 const returnedScroll=(!allGifts?location.state?.catalogY as number|undefined:undefined)??(location.state?.programY as number|undefined)??(location.state?.storyY as number|undefined)??(pageDeparture?.href===pageHref?pageDeparture.y:undefined);
 const origin=location.state?.landingOrigin as {href:string;y:number}|undefined;

 function search(text:string){
  const next=new URLSearchParams(location.search);
  if(text)next.set('q',text);else next.delete('q');
  navigate({pathname:'/themes',search:next.toString()},{replace:true,state:location.state,preventScrollReset:true});
 }
 function destination(key:LandingSection){
  if(key==='gifts')return '/themes';
  const next=new URLSearchParams(location.search);
  next.delete('open');next.delete('theme');next.set('view',key);
  return '/?'+next.toString()+'#'+landingSections[key];
 }
 function show(nextView:LandingView,slug?:string){
  const next=new URLSearchParams(location.search);
  next.delete('open');next.set('view',nextView);
  if(slug)next.set('theme',slug);else next.delete('theme');
  if(slug&&nextView==='order')select({theme:slug});
  const landingOrigin=origin??{href:location.pathname+location.search+location.hash,y:window.scrollY};
  if(view===nextView&&next.toString()===params.toString())return;
  const replace=Boolean(view&&!depth&&!directTheme);
  navigate({pathname:allGifts?'/themes':'/',search:next.toString(),hash:location.hash},{replace,
   state:{...location.state,landingDepth:replace?0:depth+1,landingScroll:false,landingOrigin}});
 }
 function expand(key:LandingView,filter?:string){
  if(key!=='gifts'){show(key);return;}
  pageDeparture={href:pageHref,y:window.scrollY};
  navigate('/themes'+(filter?'?occasion='+encodeURIComponent(filter):''),{
   state:{catalogFrom:pageHref,catalogY:pageDeparture.y}
  });
 }
 function filter(slug:string){
  const next=new URLSearchParams(location.search);
  if(slug)next.set('occasion',slug);else next.delete('occasion');
  navigate({pathname:'/themes',search:next.toString()},{replace:true,state:location.state});
 }
 function close(){
  if(!view)return;
  if(depth&&origin){restore.current=origin.y;navigate(-depth);return;}
  const next=new URLSearchParams(location.search);
  next.delete('view');next.delete('theme');next.delete('open');
  navigate({pathname:allGifts?'/themes':'/',search:next.toString(),hash:allGifts?'':location.hash||'#'+(viewSections[view]??'home-hero')},
   {replace:true,state:{...location.state,landingScroll:allGifts?false:!location.hash}});
 }
 function back(){if(depth>1)navigate(-1);else close();}
 function select(change:Partial<LandingSelection>){setSelection(previous=>({...previous,...change}));}
 useLayoutEffect(()=>{
  if(view){
   if(origin){background.current=origin;if(Math.abs(scrollY-origin.y)>2)window.scrollTo({top:origin.y,behavior:'instant'});}
   return;
  }
  if(restore.current===null&&background.current?.href===location.pathname+location.search+location.hash)restore.current=background.current.y;
  background.current=null;
  if(returnedScroll!==undefined&&!allGifts)pageDeparture=undefined;
  const y=restore.current;restore.current=null;
  if(y===null&&returnedScroll===undefined)return;
  let frame=0;
  const target=y??returnedScroll??0;
  const apply=()=>{frame=0;if(Math.abs(scrollY-target)>1)window.scrollTo({top:target,behavior:'instant'});};
  const queue=()=>{if(!frame)frame=requestAnimationFrame(apply);};
  const layout=new ResizeObserver(queue),main=document.querySelector('#official-content');
  if(main)layout.observe(main);
  const finish=()=>{layout.disconnect();cancelAnimationFrame(frame);};
  const timeout=setTimeout(finish,1150);
  window.addEventListener('wheel',finish,{once:true,passive:true});
  window.addEventListener('touchstart',finish,{once:true,passive:true});
  queue();
  return()=>{finish();clearTimeout(timeout);window.removeEventListener('wheel',finish);window.removeEventListener('touchstart',finish);};
 },[view,origin,location.pathname,location.search,location.hash,returnedScroll,allGifts]);
 useEffect(()=>{
  try{sessionStorage.setItem('oomniah.landing-order',JSON.stringify(selection));}catch{/* Storage is optional. */}
 },[selection]);
 const sections=websiteSections(content,{initial:!site.version,projected:site.layoutVersion===2});
 const section=(id:SectionId)=>sections.find(item=>item.id===id&&item.visible);
 const [themes,plans]=[shop.catalog?.themes??[],shop.catalog?.plans??[]];
 const featured=allGifts?[]:themesBySlug(themes,officialGiftSlugs);
 const published=site.publicationStatus==='ready'||site.version==='draft';
 const moments=published?publicCollections(content.editorial?.collections,themes).filter(row=>row.pattern!=='ceremony'):[];
 const popular=themesBySlug(themes,shop.catalog?.popular);
 const reviews=published?content.editorial?.testimonials?.filter(row=>row.visible&&!row.archived&&row.approved_real===true)??[]:[];
 const partners=section('partners-section'),faq=content.faq.filter(item=>item.visible!==false);
 const accounts=section('verified-pages-section'),agents=section('join-us-section')&&content.editorial?.portal?.visible!==false;
 const showSocial=!!section('official-pages-section'),showGreeting=!!section('pages-section');
 const showGifts=!!section('themes-section'),showPrices=!!section('pricing-section');
 const directoryEnabled=!!accounts&&content.editorial?.directory?.visible!==false;
 const selectedMoment=moments.find(row=>row.slug===params.get('occasion'));
 const eligibleIds=selectedMoment?new Set(collectionThemeIds(selectedMoment)):undefined;
 const normalized=query.trim().normalize('NFKC').toLowerCase();
 const filtered=allGifts?themes.filter(theme=>(!eligibleIds||eligibleIds.has(theme.id))&&
  (!normalized||[theme.name,theme.description,catalogCaptions[theme.slug as keyof typeof catalogCaptions]].some(text=>text?.normalize('NFKC').toLowerCase().includes(normalized)))):[];
 const quote=currentQuote(shop.catalog,selection);
 const themed=view==='details'||view==='preview';
 const modalTheme=themed?themes.find(theme=>theme.slug===(params.get('theme')??directTheme)):quote?.theme;
 const allowedView=(themed||view==='gifts')&&!showGifts||view==='prices'&&!showPrices||
  view==='directory'&&!directoryEnabled||view==='order'&&!showGifts&&!showPrices||view==='greeting'&&!showGreeting||
  (view==='join'&&!agents||view==='certificate'&&!(agents||directoryEnabled))||view==='faq'&&!section('faq-section')?null:view;
 const contactTo=accounts&&showSocial?landingPath('verified-pages-section'):showSocial?landingPath('official-pages-section'):undefined;
 const heroLinks={
  catalog:showGifts?landingPath('themes-section'):undefined,
  prices:showPrices?landingPath('pricing-section'):undefined,
  story:section('features-section')?'/about':undefined,
  agents:agents?'/agents':undefined,
  contact:contactTo,
 };
 const appearance=websiteAppearance(content.appearance);
 const configuredHero=content.website_hero?.[appearance]??defaultHero;
 function extras(id:SectionId,defaultTarget?:string){
  const entry=section(id);
  if(!entry)return null;
  return <>
   {entry.image&&<SectionMedia section={entry}/>}
   {entry.target&&entry.target!==defaultTarget&&!entry.target.startsWith('/#')&&<WebsiteCta section={entry}/>}
  </>;
 }
 function visitAgentProgram(event:MouseEvent<HTMLAnchorElement>){
  if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  navigate('/agents',{state:{programFrom:pageHref,programY:window.scrollY}});
 }
 if(!allGifts&&view==='gifts'){
  params.delete('open');params.delete('view');params.delete('theme');
  return <Navigate replace to={'/themes'+(params.size?'?'+params:'')}/>;
 }
 if(allGifts){
  const from=location.state?.catalogFrom,y=location.state?.catalogY;
  const original=typeof from==='string'&&/^\/(?:[?#]|$)/.test(from)?from:'/#themes-section';
  return <div className="of-home omh-home">
   <section className="omh-section omh-wrap om-final-catalog">
    <Link className="of-public-back" to={original} state={{catalogY:y,landingScroll:typeof y!=='number'}}><ArrowRight size={17}/> الرجوع إلى الموقع الرئيسي</Link>
    <h1>كل الهدايا</h1>
    {showGifts&&<>
     <CatalogIntro query={query} setQuery={search}>
      <button type="button" aria-pressed={!selectedMoment} onClick={()=>filter('')}>كل الهدايا</button>
      {moments.map(row=><button type="button" key={row.slug} aria-pressed={selectedMoment?.slug===row.slug} onClick={()=>filter(row.slug)}>
       {row.slug==='love-and-gifts'?'الحب والاعتذار':row.slug==='birthdays'?'أعياد الميلاد':row.title}
      </button>)}
     </CatalogIntro>
     <GiftShelf themes={filtered} plans={plans} onExpand={()=>{}} show={show} expanded/>
     <CatalogState shop={shop} word="الهدايا"/>
     {!shop.loading&&!shop.error&&!filtered.length&&<p className="oml-no-results" role="status">ما لقينا هدية تطابق البحث.</p>}
    </>}
    {!showGifts&&<p role="status">الهدايا غير متاحة حالياً.</p>}
   </section>
   <LandingDialogs loading={shop.loading} view={allowedView==='gifts'?null:allowedView} theme={modalTheme} catalog={shop.catalog}
    quote={quote} Art={Cover} onClose={close} show={show} select={select} onBack={depth>1?back:undefined}
    pricesTo={showPrices?destination('prices'):undefined} channelsVisible={showSocial} faq={faq} contactTo={contactTo}>
    {allowedView==='prices'&&(shop.catalog?<ExpandedPrices catalog={shop.catalog} contactTo={contactTo}/>:<CatalogState shop={shop} word="الأسعار"/>)}
   </LandingDialogs>
  </div>;
 }
 if(!directTheme&&(oldAccountModal||oldAgentModal)){
  params.delete('open');params.delete('view');params.delete('theme');
  const search=params.size?'?'+params:'';
  return <Navigate replace to={oldAgentModal?'/agents'+search:'/'+search+'#verified-pages-section'} state={{landingScroll:true}}/>;
 }
 return <div className="of-home omh-home">
  {directTheme&&<SiteMetadata detail={giftPageMetadata(showGifts?themes.find(theme=>theme.slug===directTheme):undefined,window.location.origin)}/>}
  {section('home-hero')?<WhiteHero ads={ads} appearance={appearance} seasonGreeting={content.website_atmosphere?.[appearance]?.greeting} config={configuredHero} testTheme={showGifts?featured[0]?.slug:undefined} landingLinks={heroLinks} onAgentProgram={visitAgentProgram} onTry={showGifts&&featured[0]?()=>show('preview',featured[0].slug):undefined}/>:<h1 className="of-sr-only" id="home-hero">{heroTitle}</h1>}

  {showGifts&&<section className="omh-section omh-wrap" id="themes-section" data-home-board="02">
   <GiftShelf themes={featured} plans={plans} onExpand={()=>expand('gifts','')} show={show}/>
   <CatalogState shop={shop} word="الهدايا"/>{extras('themes-section','/themes')}
  </section>}

  {showGifts&&section('occasions-section')&&moments.length>0&&<section className="omh-section omh-wrap" id="occasions-section" data-home-board="03">
   <h2>لكل مناسبة هديتها</h2><OccasionCards rows={moments} onPick={slug=>expand('gifts',slug)}/>{extras('occasions-section')}
  </section>}

  {section('how-to-buy-section')&&<section className="omh-section omh-wrap omh-journey" id="how-to-buy-section" data-home-board="04">
   <header><h2>من الاختيار إلى المفاجأة</h2><p>ثلاث خطوات بسيطة، وهدية تخص اللي تحبه.</p></header>
   <Art name="journey" className="omh-journey-wide"/>
   <ol>{journey.map(({art,title,description})=><li key={art}>
    <Art name={art}/><div><h3>{title}</h3><p>{description}</p></div>
   </li>)}</ol>
   {showGifts&&<div className="omh-center-cta"><Action to={landingPath('themes-section')}>اكتشف الهدايا <ArrowLeft aria-hidden size={20}/></Action></div>}
   {extras('how-to-buy-section')}
  </section>}

  {showPrices&&<section className="omh-section omh-prices" id="pricing-section" data-home-board="05">
   <div className="omh-wrap"><h2>الأسعار</h2><p>اختر المدة المناسبة لهديتك.</p>
    <HomePrices plans={plans} payment={!!section('payment-section')} onExpand={()=>expand('prices')}/>
    <CatalogState shop={shop} word="الأسعار"/>{extras('pricing-section','/prices')}
   </div>
   <div className="omh-price-ribbon" aria-hidden="true"><Art name="satin"/></div>
  </section>}

  {section('features-section')&&<section className="omh-section omh-wrap omh-story" id="features-section" data-home-board="06">
   <header><h2>حكاية أمنية</h2><h3>بدأت الفكرة من رسالة.</h3></header>
   <Art name="story-envelope" className="omh-story-art" alt="يدان تفتحان ظرف إهداء"/>
   <div><p>مرات رسالة صغيرة تغيّر يوم إنسان، وأغنية ترجعلّه ذكريات سنين.</p>
    <p>من هنا بدأت أمنية، نحول المشاعر والذكريات إلى هدايا رقمية تفاعلية.</p>
    <Link to="/about" className="omh-button"
     onClick={event=>{
      if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      pageDeparture={href:pageHref,y:window.scrollY};
      navigate('/about',{state:{storyFrom:pageHref,storyY:pageDeparture.y}});
     }}>
     اقرأ حكاية أمنية <ArrowLeft aria-hidden size={20}/></Link>
   </div>{extras('features-section','/about')}
  </section>}

  {(accounts||agents)&&<section className="omh-section omh-wrap omh-resources" data-home-board="07">
   {accounts&&<section className="omh-account-card omx-accounts-card" id="verified-pages-section">
    <h2>حسابات أمنية الرسمية</h2>
    <p>تأكد من الحساب قبل إرسال أي دفعة.</p>
    {showSocial&&<OfficialAccountButtons/>}
    {directoryEnabled&&<button type="button" className="omh-button omh-outline omx-directory-trigger" onClick={()=>expand('directory')}>
     <ShieldCheck size={19} aria-hidden/> الوكلاء المعتمدون <ArrowLeft size={17} aria-hidden/>
    </button>}
   </section>}
   {agents&&<article className="omh-agent-card" id="join-us-section">
    <div><h2>انضم إلى وكلاء أمنية</h2><p>تعرّف على برنامج الوكلاء وطريقة الانضمام.</p>
     <Link to="/agents" className="omh-button" onClick={visitAgentProgram}>برنامج الوكلاء <ArrowLeft aria-hidden size={20}/></Link>
    </div><Art name="agents-desk"/>
   </article>}
  </section>}

  <section className="omh-section omh-wrap omh-help" data-home-board="08">
   {section('faq-section')&&!!faq.length&&<div id="faq-section">
    <header className="omh-heading"><h2>الأسئلة الشائعة</h2><button type="button" className="omh-button omh-outline omh-red-outline" onClick={()=>expand('faq')}>كل الأسئلة <ArrowLeft aria-hidden size={19}/></button></header>
    <FaqList items={faq.slice(0,5)} label="الرئيسية"/>
   </div>}
   <div className="omh-help-grid">
    <article id="suggestions-section"><div><h3>شاركنا أمنيتك</h3><p>عندك فكرة لهدية أو تجربة جديدة؟</p>
     <button type="button" className="omh-button omh-outline omh-red-outline" onClick={()=>show('suggestion')}>أرسل فكرتك <ArrowLeft aria-hidden size={17}/></button>
    </div><Art name="idea-notebook"/></article>
    {showGreeting&&<article id="pages-section"><div><h3>لفتة إهداء</h3><p>خلّي كلمة حلوة توصل للي تحبه.</p>
     <button type="button" className="omh-button" onClick={()=>show('greeting')}>أنشئ رسالة مجانية <ArrowLeft aria-hidden size={17}/></button>
    </div><Art name="greeting-envelope"/></article>}
   </div>
  </section>

  {content.marquee&&<p className="of-announcement">{content.marquee}</p>}
  {section('themes-section')&&!!popular.length&&<section className="omh-section omh-wrap" id="popular-gifts"><GiftShelf themes={popular} plans={plans} heading="الأكثر مبيعاً" onExpand={()=>expand('gifts','')} show={show}/></section>}
  {!!reviews.length&&<section className="omh-section omh-wrap of-reviews" id="customer-reviews">
   <h2>من زبائننا</h2><div className="of-two">{reviews.map((row,index)=><figure key={row.id??index}>
    <blockquote>{row.quote}</blockquote><figcaption>{row.name}</figcaption></figure>)}</div>
  </section>}
  {partners&&<PartnerRail section={partners}/>}
  <LandingDialogs loading={shop.loading} view={allowedView} theme={modalTheme} catalog={shop.catalog} quote={quote} Art={Cover} onClose={close} show={show} select={select}
   onBack={depth>1?back:undefined} pricesTo={showPrices?destination('prices'):undefined} giftsTo={showGifts?destination('gifts'):undefined} channelsVisible={showSocial}
   faq={faq} contactTo={contactTo}>
   {allowedView==='prices'&&(shop.catalog?<ExpandedPrices catalog={shop.catalog} contactTo={contactTo}/>:<CatalogState shop={shop} word="الأسعار"/>)}
  </LandingDialogs>
 </div>;
}
