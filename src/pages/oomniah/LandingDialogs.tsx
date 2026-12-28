import WebsiteChoice from './WebsiteChoice';
import {useEffect,useId,useLayoutEffect,useRef,useState,type ComponentType,type FormEvent,type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {brandLogo,brandPath} from '../../brand/assets';
import {ArrowLeft,ArrowRight,Copy,Mail,Music,Play,ShieldCheck,UserRound,X} from 'lucide-react';
import type {Catalog,CatalogTheme} from '../../pricing/catalog';
import {giftThemeCapabilities} from '../../theme-management/definitions';
import {useOfficialAccounts} from '../../website-cms/publicSite';
import {SocialIcon,SocialLink} from '../../website-cms/SocialLinks';
import {giftDescription} from '../../website-cms/publicBrand';
import {certificateDate,certificateStates,isCertificateCode,certificatePath,certificateCode,type AgentCertification} from '../../admin-experience/people/certificateModel';
import {verifyCertificate} from '../../admin-experience/people/AgentCertificate';
import {catalogCaptions} from './catalogCaptions';
import {baseGiftPrice,giftStartingPrice,publicPreviewPath} from './websiteCatalogModel';
import {landingPlanName,landingPrice,requestText,type LandingQuote,type LandingSelection,type LandingView} from './landingState';
import {LandingArt,PriceOptions,PriceSummary,type GiftArtProps} from './LandingSections';
import {AgentDirectory,FaqPanel} from './ExperiencePanels';
import type {TextBlock} from '../../website-cms/content';
import SuggestionForm from './SuggestionForm';
import CreateMessage from './CreateMessage';

type DialogProps={
 view:LandingView|null;theme:CatalogTheme|undefined;catalog?:Catalog;quote:LandingQuote|null;Art:ComponentType<GiftArtProps>;
 onClose:()=>void;show:(view:LandingView,slug?:string)=>void;select:(choice:Partial<LandingSelection>)=>void;
 pricesTo?:string;giftsTo?:string;channelsVisible:boolean;loading:boolean;
 onBack?:()=>void; children?:ReactNode; faq:TextBlock[]; contactTo?:string;
 rememberScroll?:{get:()=>number;set:(y:number)=>void};
};
const headings={
 details:'تفاصيل الهدية',order:'اطلب هديتك',preview:'جرّب الهدية مجاناً',suggestion:'شاركنا أمنيتك',
 greeting:'لفتة إهداء',join:'طلب الانضمام لوكلاء أمنية',certificate:'التحقق من شهادة الوكيل',
 gifts:'اكتشف الهدايا',prices:'الأسعار',directory:'الوكلاء المعتمدون',faq:'الأسئلة الشائعة',
};
const board={details:'03',order:'08',preview:'09',suggestion:'10',greeting:'11',join:'12',certificate:'13',gifts:'02',prices:'04',directory:'05',faq:'FAQ'};

export default function LandingDialogs({view,theme,catalog,quote,Art,onClose,show,select,pricesTo,giftsTo,channelsVisible,loading,onBack,children,faq,contactTo,rememberScroll}:DialogProps){
 const id=useId(),dialog=useRef<HTMLDialogElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const pointerOutside=useRef(false),body=useRef<HTMLDivElement>(null);
 const scrollMemory=useRef(rememberScroll);scrollMemory.current=rememberScroll;
 const [suggestionVisited,setSuggestionVisited]=useState(false);
 const [openingPreview,setOpeningPreview]=useState(false);
 const open=!!view;
 useLayoutEffect(()=>{
  const node=dialog.current;
  if(!node||!open)return;
  const opener=document.activeElement;
  node.showModal();
  return()=>{
   node.close();
   if(opener instanceof HTMLElement&&opener.isConnected)opener.focus({preventScroll:true});
  };
 },[open]);
 useLayoutEffect(()=>{
  if(!view)return;
  if(view==='suggestion')setSuggestionVisited(true);
  if(body.current)body.current.scrollTop=scrollMemory.current?.get()??0;
  heading.current?.focus({preventScroll:true});
 },[view,theme?.slug]);
 useEffect(()=>{setOpeningPreview(false);},[view,theme?.slug]);

 function order(slug:string,plan?:string){
  select({theme:slug,...(plan?{plan}:{})});
  show('order');
 }
 return <dialog ref={dialog} className="oml-dialog omx-dialog" data-view={view??undefined} aria-modal="true" aria-labelledby={id} data-landing-board={view?board[view]:undefined}
  onCancel={event=>{event.preventDefault();if(!event.currentTarget.querySelector('.of-choice [aria-expanded=true]'))onClose();}}
  onPointerDown={event=>{pointerOutside.current=event.target===event.currentTarget&&!event.currentTarget.querySelector('.of-choice [aria-expanded=true]');}}
  onClick={event=>{if(pointerOutside.current&&event.target===event.currentTarget)onClose();pointerOutside.current=false;}}>
  <header className="oml-dialog-header"><h2 id={id} ref={heading} tabIndex={-1}>{view==='details'&&theme?theme.name:view&&headings[view]}</h2>
   <div className="omx-dialog-controls">{onBack&&<button type="button" aria-label="رجوع داخل النافذة" onClick={onBack}><ArrowRight aria-hidden size={20}/></button>}<button type="button" aria-label="إغلاق النافذة" onClick={onClose}><X aria-hidden size={23}/></button></div>
  </header>
  <div className="oml-dialog-body" ref={body} onScroll={event=>scrollMemory.current?.set(event.currentTarget.scrollTop)}>
   {children}
   {view==='faq'&&<FaqPanel items={faq} contactTo={contactTo}/>}
   {view==='directory'&&<AgentDirectory onCertificate={()=>show('certificate')}/>}
   {view==='details'&&theme&&<Details theme={theme} catalog={catalog} Art={Art} show={show} order={order} pricesTo={pricesTo} select={select}/>}
   {view==='preview'&&theme&&<div className="oml-dialog-split oml-preview"><div>
    <h3>{theme.name}</h3><p>{catalogCaptions[theme.slug as keyof typeof catalogCaptions]??giftDescription(theme.description)}</p>
    <p>جرّب التصميم ببيانات تجريبية قبل الطلب.</p>
    <div className="oml-actions oml-stacked">
     <Link className="omh-button" state={{landingPreview:true}} to={publicPreviewPath(theme.slug)}
      aria-disabled={openingPreview||undefined} onClick={event=>{
       if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
       if(openingPreview){event.preventDefault();return;}
       if(event.button===0)setOpeningPreview(true);
      }}><Play size={18} fill="currentColor"/> ابدأ التجربة</Link>
     {openingPreview&&<span role="status"><picture><source media="(prefers-reduced-motion: no-preference)" srcSet={brandPath+'/mark-loader-red.svg'}/>
      <img src={brandLogo('mark')} width="36" height="20" alt=""/></picture> جارٍ تجهيز الهدية…</span>}
     <button type="button" className="omh-button omh-outline" data-site-measure="order_open" onClick={()=>order(theme.slug)}>اطلب هديتك <ArrowLeft size={17}/></button>
    </div><p>المعاينة مجانية ولا تنشئ رابط هدية خاص بك.</p>
   </div><figure><Art theme={theme}/></figure></div>}
   {view==='order'&&quote&&catalog&&<Order key="order" catalog={catalog} quote={quote} Art={Art} select={select} channelsVisible={channelsVisible}/>}
   {view&&(view==='details'||view==='preview'||view==='order')&&!theme&&<p role="status">{loading?'جارٍ تحميل الهدية…':'الهدية غير متاحة حالياً.'}</p>}
   {view==='order'&&theme&&!quote&&<p role="status">تعذّر إعداد السعر حالياً.</p>}
   {(suggestionVisited||view==='suggestion')&&<div hidden={view!=='suggestion'}>
    <div className="oml-dialog-split oml-suggestion"><div>
     <p>عندك فكرة لهدية أو تجربة جديدة؟</p>
     <SuggestionForm embedded active={view==='suggestion'}/>
    </div><figure><LandingArt name="idea-notebook"/></figure></div>
   </div>}
   {view==='greeting'&&<div className="oml-dialog-split"><div>
    <CreateMessage embedded/>
    {giftsTo&&<Link className="omh-button omh-outline" to={giftsTo}>اكتشف الهدايا <ArrowLeft size={17}/></Link>}
   </div><figure><LandingArt name="greeting-envelope"/></figure></div>}
   {view==='join'&&<div className="oml-dialog-split"><div>
    <ol className="oml-join-stages" aria-label="مراحل الانضمام"><li aria-current="step">طلب الدعوة</li><li>تقديم الطلب</li><li>المراجعة</li></ol><h3>ابدأ بدعوة أمنية</h3>
    <p>اطلب رابط التقديم من قنوات أمنية الرسمية. إذا وصلتك دعوة، افتح رابطها الخاص لمتابعة النموذج.</p>
    <div className="oml-actions oml-stacked">{contactTo&&<Link className="omh-button" to={contactTo} replace state={{landingScroll:true}}>اطلب دعوة للانضمام <ArrowLeft size={17}/></Link>}</div>
    <div className="oml-policy-links"><Link to="/agents/terms">شروط الوكلاء</Link><Link to="/agents/privacy">خصوصية الوكلاء</Link></div>
   </div><figure><LandingArt name="agents-desk"/></figure></div>}
   {view==='certificate'&&<CertificateForm/>}
  </div>
 </dialog>;
}

function Details({theme,catalog,Art,show,order,pricesTo,select}:{theme:CatalogTheme;catalog?:Catalog;Art:ComponentType<GiftArtProps>;
 show:DialogProps['show'];order:(slug:string,plan?:string)=>void;pricesTo?:string;select:DialogProps['select']}){
 const [zoomed,setZoomed]=useState(false),[artIndex,setArtIndex]=useState(0);
 useEffect(()=>{setZoomed(false);setArtIndex(0);},[theme.slug]);
 const rainArt=theme.slug==='them-9-wenter-wendow-final'?'/official/winter-window-poster.webp':undefined;
 const plans=catalog?.plans??[];
 const amount=giftStartingPrice(plans,theme);
 const capabilities=giftThemeCapabilities(theme.slug);
 const tagline=catalogCaptions[theme.slug as keyof typeof catalogCaptions];
 const description=giftDescription(theme.description);
 const starterPlans=['daily','weekly','monthly'].flatMap(code=>plans.find(plan=>plan.code===code)??[]);
 const related=catalog?.themes.filter(gift=>gift.slug!==theme.slug&&gift.categories?.some(key=>theme.categories?.includes(key))).slice(0,3)??[];
 return <>
  <div className="oml-dialog-split oml-detail">
   <div>
    {tagline&&<h3>{tagline}</h3>}{description&&description!==tagline&&<p>{description}</p>}
    {amount!==null&&<p className="oml-start-price">من <bdi>{landingPrice(amount)}</bdi></p>}
    <div className="oml-capabilities">
     {(capabilities?.sender||capabilities?.recipient)&&<span><UserRound size={23}/> أسماء مخصصة</span>}
     {capabilities?.message&&<span><Mail size={23}/> رسالة خاصة</span>}
     {(capabilities?.mp3||capabilities?.song||capabilities?.photos)&&<span><Music size={23}/> {capabilities?.photos?'أغنية وصور':'أغنية'}</span>}
    </div>
    <div className="oml-actions oml-stacked">
     <button type="button" className="omh-button" onClick={()=>show('preview',theme.slug)}><Play size={17} fill="currentColor"/> جرّب الهدية مجاناً</button>
     {plans.length>0&&<button type="button" className="omh-button omh-outline" data-site-measure="order_open" onClick={()=>order(theme.slug)}>اطلب هديتك <ArrowLeft size={17}/></button>}
    </div>
   </div>
   <div className="oml-gallery-column"><figure><button className="oml-gallery" type="button" aria-label={zoomed?'تصغير صورة الهدية':'تكبير صورة الهدية'} aria-pressed={zoomed} onClick={()=>setZoomed(!zoomed)}>
    {artIndex&&rainArt?<img src={rainArt} alt="مشهد المطر من الهدية"/>:<Art theme={theme}/>}
   </button></figure>
   {rainArt&&<div className="oml-thumbnails">
    <button type="button" aria-label="غلاف الهدية" aria-pressed={artIndex===0} onClick={()=>{setArtIndex(0);setZoomed(false);}}><Art theme={theme}/></button>
    <button type="button" aria-label="مشهد المطر" aria-pressed={artIndex===1} onClick={()=>{setArtIndex(1);setZoomed(false);}}><img src={rainArt} alt=""/></button>
   </div>}</div>
  </div>
  {!!starterPlans.length&&<section className="oml-dialog-section"><h3>اختر المدة</h3><div className="oml-dialog-plans">
   {starterPlans.map(plan=><button className="oml-plan" type="button" key={plan.code} data-site-measure="order_open" onClick={()=>order(theme.slug,plan.code)}>
    <strong>{landingPlanName(plan)}</strong><bdi>{landingPrice(baseGiftPrice(plan,theme))}</bdi>
   </button>)}
  </div>{pricesTo&&<Link className="omh-text-link" to={pricesTo} onClick={()=>select({theme:theme.slug})}>عرض جميع الأسعار <ArrowLeft size={17}/></Link>}</section>}
  {!!related.length&&<section className="oml-dialog-section"><h3>هدايا قد تعجبك</h3><div className="oml-related">{related.map(gift=><button type="button"
   key={gift.slug} onClick={()=>show('details',gift.slug)}><Art theme={gift}/><span>{gift.name}</span></button>)}</div></section>}
 </>;
}

function Order({catalog,quote,Art,select,channelsVisible}:{catalog:Catalog;quote:LandingQuote;Art:ComponentType<GiftArtProps>;select:DialogProps['select'];channelsVisible:boolean}){
 const [feedback,setFeedback]=useState(''),[manual,setManual]=useState(false),[choosing,setChoosing]=useState(false);
 const {rows,more,load,error,retry}=useOfficialAccounts({publishedOnly:true});
 const orderRows=channelsVisible?rows.filter(row=>row.platform==='instagram'||row.platform==='tiktok'):[];
 const message=requestText(quote);
 useEffect(()=>{setFeedback('');setManual(false);},[message]);
 async function copy(){
  try{await navigator.clipboard.writeText(message);setFeedback('نُسخت رسالة الطلب.');}
  catch{setManual(true);setFeedback('حدّد النص وانسخه يدوياً.');}
 }
 return <><p className="oml-order-lead">اختر التفاصيل حتى نجهز طلبك.</p><div className="oml-order">
  <div className="oml-panel">
   <div className="oml-order-gift"><Art theme={quote.theme}/><strong>{quote.theme.name}</strong>
    <button type="button" className="omh-text-link" aria-expanded={choosing} onClick={()=>setChoosing(!choosing)}>تغيير الهدية</button>
   </div>
   {choosing&&<WebsiteChoice label="الهدية" value={quote.theme.slug}
    options={catalog.themes.map(gift=>({value:gift.slug,label:gift.name}))} onChange={theme=>{select({theme});setChoosing(false);}}/>}
   <PriceOptions catalog={catalog} quote={quote} onChange={select} themePicker={false}/>
  </div>
  <aside className="oml-panel">
   <h3>ملخص الطلب</h3><PriceSummary quote={quote}/>
   <button type="button" className="omh-button" onClick={()=>void copy()}><Copy size={18}/> نسخ تفاصيل الطلب</button>
   <p>انسخ الطلب وتواصل معنا لإكماله.</p>
   {manual&&<textarea aria-label="تفاصيل الطلب للنسخ" readOnly rows={6} onFocus={event=>event.currentTarget.select()} value={message}/>}
   {feedback&&<p role="status">{feedback}</p>}
   {orderRows.length>0&&<div className="oml-order-socials">{orderRows.map(row=><SocialLink account={row} key={row.id} order className="omh-button omh-outline">
    <SocialIcon platform={row.platform}/>{row.platform==='instagram'?'إنستغرام':'تيك توك'}
   </SocialLink>)}</div>}
   {!orderRows.length&&!error&&channelsVisible&&<p role="status">قنوات الطلب غير متاحة حالياً.</p>}
   {channelsVisible&&more&&<button type="button" className="omh-text-link" onClick={load}>قنوات أخرى</button>}
   {channelsVisible&&error&&<button type="button" className="omh-text-link" onClick={retry}>إعادة تحميل قنوات الطلب</button>}
   <p>لا يتم الدفع أو إصدار الرابط من هذه النافذة.</p>
  </aside>
 </div></>;
}

type CertificateResult='idle'|'pending'|'invalid'|'not_found'|'unavailable'|AgentCertification;
function CertificateForm(){
 const [entry,setEntry]=useState(''),[result,setResult]=useState<CertificateResult>('idle');
 const field=useRef<HTMLInputElement>(null);
 const last=useRef<AbortController|null>(null);
 useEffect(()=>()=>last.current?.abort(),[]);
 async function check(event:FormEvent){
  event.preventDefault();
  let token=entry.trim();
  if(!isCertificateCode(token)){
   try{
    const url=new URL(token);
    token=/^https?:$/.test(url.protocol)&&!url.username&&!url.password?(/^\/(?:verify|certificate)\/([^/]+)\/?$/.exec(url.pathname)?.[1]??''):'';
   }catch{token='';}
  }
  if(!isCertificateCode(token)){setResult('invalid');return;}
  last.current?.abort();
  const controller=new AbortController();
  last.current=controller;setResult('pending');
  try{
   const record=await verifyCertificate(certificateCode(token),AbortSignal.any([controller.signal,AbortSignal.timeout(5000)]));
   if(!controller.signal.aborted)setResult(record);
  }catch{if(!controller.signal.aborted)setResult('unavailable');}
 }
 const reset=()=>{last.current?.abort();setResult('idle');};
 return <div className="oml-certificate-form">
  <ShieldCheck aria-hidden size={45}/><p>أدخل رمز الشهادة أو الصق رابط التحقق لمعرفة حالة الوكالة.</p>
  <form onSubmit={event=>void check(event)}><label className="oml-float-label"><span>رمز الشهادة أو رابط التحقق</span>
   <input ref={field} required dir="ltr" placeholder="OM-AG-…" autoComplete="off" maxLength={300} value={entry}
    onChange={event=>{setEntry(event.target.value);reset();}}/></label>
   <button type="submit" className="omh-button" disabled={result==='pending'}>{result==='pending'?'جارٍ التحقق…':'تحقق من الشهادة'}</button>
  </form>
  <div className="oml-certificate-result" aria-live="polite">
   {result==='idle'?<p>تظهر حالة الشهادة هنا بعد التحقق.</p>:result==='invalid'?<p>أدخل رمز الشهادة أو رابطها كاملاً.</p>:
    result==='not_found'?<p>لم يتم العثور على شهادة بهذا الرمز.</p>:result==='unavailable'?<p>التحقق غير متاح حالياً. أعد المحاولة.</p>:
    result==='pending'?<p>جارٍ التحقق من حالة الشهادة.</p>:<>
     <dl data-state={result.state}>
      {result.name&&<div><dt>اسم الوكيل</dt><dd>{result.name}</dd></div>}
      <div><dt>رمز الشهادة</dt><dd><bdi>{result.code}</bdi></dd></div>
      <div><dt>تاريخ الاعتماد</dt><dd>{certificateDate(result.approved_at)}</dd></div>
      <div><dt>حالة الوكالة</dt><dd><strong>{certificateStates[result.state]}</strong></dd></div>
     </dl>
     <Link className="omh-text-link" to={certificatePath(result.code)}>فتح شهادة الوكيل <ArrowLeft size={17}/></Link>
    </>}
  </div>
  {result!=='idle'&&<button type="button" className="omh-text-link" onClick={()=>{reset();setEntry('');field.current?.focus();}}>تحقق من شهادة أخرى</button>}
 </div>;
}
