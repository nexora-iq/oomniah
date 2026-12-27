import {useEffect,useRef,useState} from 'react';
import BrandLogo from '../../brand/BrandLogo';
import './story-cinema.css';

export const chapters=[
 {title:'شنو أمنية؟',paragraphs:[
  'أمنية براند عراقي للهدايا والتجارب المبتكرة.',
  'بدأنا بتحويل الرسائل والأغاني والصور والذكريات إلى هدايا رقمية تفاعلية، تُصمّم لكل شخص وتوصله برابط خاص.',
  'أمنية مو مجرد متجر للهدايا، وإنما مساحة نعبّر بيها عن المشاعر اللي مرات نعجز نوصلها بالكلمات.',
  'الهدية شعور نريد نوصله.',
 ]},
 {title:'شلون بدت؟',paragraphs:[
  'كان أكو سؤال بسيط...',
  'شنو أغلى شي ممكن تهديه لإنسان تحبه؟',
  'مرات رسالة صغيرة تغيّر يوم إنسان، وأغنية ترجعله ذكريات سنين، وصورة بسيطة تخليه يبتسم كلما شافها.',
  'ومن هذه الفكرة بدأت الهدايا الرقمية التفاعلية، لتكون أول خطوة في رحلة أكبر.',
  'طموحنا ما يقتصر على الروابط؛ نريد نبتكر هدايا وتجارب جديدة واستثنائية، ونخلي الهدية شعور يبقى بالقلب والذاكرة دائماً.',
 ]},
 {title:'ليش اسم أمنية؟',paragraphs:[
  'اخترت اسم «أمنية» لأنني أؤمن أن كل إنسان في هذا العالم يحمل بداخله أمنية خاصة به.',
  'قد تكون هذه الأمنية شخصاً يتمنى لقاءه، أو لحظة يتمنى أن يعيشها، أو ذكرى يتمنى أن تعود، أو حلماً ينتظر تحقيقه.',
  'الأمنيات تختلف من إنسان إلى آخر، لكن الشيء الذي يجمعها هو أنها تنبع من القلب.',
  'أردت اسماً لا يعبّر عن منتج معين، بل عن شعور إنساني موجود بداخل كل شخص.',
 ]},
 {title:'ليش OOMNIA؟',paragraphs:[
  'لم يكن اختيار اسم OOMNIA مجرد ترجمة لاسم «أمنية».',
  'فقد صُممت بداية الاسم بحرفَي OO ليرمزا إلى علامة اللانهاية (∞)، وهي العنصر الأساسي في شعارنا.',
 ]},
 {title:'شنو يعني شعارنا؟',paragraphs:[
  'اخترنا اللانهاية لأننا نؤمن أن أمنيات الإنسان لا حدود لها، وأن بعض اللحظات والذكريات تستحق أن تبقى معنا إلى الأبد.',
  'أما القلب المتداخل مع رمز اللانهاية، فيجسد المشاعر التي تمنح الهدايا معناها الإنساني.',
 ]},
] as const;

const playbackKey='oomniah.story.brand-draw';
let played=false;

function LogoMotion(){
 const frame=useRef<HTMLDivElement>(null);
 const [draw,setDraw]=useState(false);
 useEffect(()=>{
  const scene=frame.current,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if(!scene||played||reduced.matches||!('IntersectionObserver' in window))return;
  try{if(sessionStorage.getItem(playbackKey)==='seen')return;}catch{/* Storage is optional. */}
  const observer=new IntersectionObserver(([entry])=>{
   if(!entry.isIntersecting||entry.intersectionRatio<.38||document.hidden||reduced.matches)return;
   played=true;
   try{sessionStorage.setItem(playbackKey,'seen');}catch{/* Storage is optional. */}
   setDraw(true);
   observer.disconnect();
  },{threshold:.38,rootMargin:'-76px 0px 0px'});
  const checkVisibility=()=>{if(!document.hidden){observer.unobserve(scene);observer.observe(scene);}};
  observer.observe(scene);
  document.addEventListener('visibilitychange',checkVisibility);
  return()=>{observer.disconnect();document.removeEventListener('visibilitychange',checkVisibility);};
 },[]);
 return <div className="of-story-motion" ref={frame}>
  <BrandLogo className="of-story-motion-mark" kind="mark" tone="white" draw={draw} width={280} height={148}/>
 </div>;
}

export default function StoryChapters({showHeading=true}:{showHeading?:boolean}={}){
 const [opening,origin,name,mark,symbol]=chapters;
 return <div className="of-story-film">
  {showHeading&&<header className="of-story-title of-wrap"><h2 id="oomnia-story-heading">حكاية أمنية</h2></header>}

  <section className="of-story-scene of-story-opening" aria-labelledby="oomnia-story-opening">
   <div className="of-story-gridframe of-wrap">
    <div className="of-story-copy">
     <h3 id="oomnia-story-opening" data-sequence>{opening.title}</h3>
     {opening.paragraphs.slice(0,3).map(paragraph=><p key={paragraph} data-sequence>{paragraph}</p>)}
     <p className="of-story-signature" data-sequence>{opening.paragraphs[3]}</p>
    </div>
    <figure className="of-story-opening-image" data-parallax>
     <img data-depth src="/official/hikayatna-giving.webp" alt="" width={680} height={850} loading="lazy" decoding="async"/>
    </figure>
   </div>
  </section>

  <section className="of-story-scene of-story-origin" aria-labelledby="oomnia-story-origin">
   <div className="of-wrap of-story-origin-grid">
    <div className="of-story-origin-question">
     <h3 id="oomnia-story-origin" data-sequence>{origin.title}</h3>
     <p data-sequence>{origin.paragraphs[0]}</p>
     <p className="of-story-question" data-sequence>{origin.paragraphs[1]}</p>
    </div>
    <div className="of-story-origin-path">
     {origin.paragraphs.slice(2).map(paragraph=><p key={paragraph} data-sequence>{paragraph}</p>)}
    </div>
   </div>
  </section>

  <section className="of-story-scene of-story-name" aria-labelledby="oomnia-story-name">
   <div className="of-wrap of-story-name-frame">
    <h3 id="oomnia-story-name" data-sequence>{name.title}</h3>
    <div className="of-story-name-grid">
     <div className="of-story-calligraphy" aria-hidden="true" data-parallax><span data-depth>أمنية</span></div>
     <div className="of-story-copy">
      {name.paragraphs.map(paragraph=><p key={paragraph} data-sequence>{paragraph}</p>)}
     </div>
    </div>
   </div>
  </section>

  <section className="of-story-scene of-story-mark" aria-labelledby="oomnia-story-mark">
   <div className="of-wrap of-story-gridframe">
    <div className="of-story-copy">
     <h3 id="oomnia-story-mark" data-sequence>{mark.title}</h3>
     {mark.paragraphs.map(paragraph=><p key={paragraph} data-sequence>{paragraph}</p>)}
    </div>
    <LogoMotion/>
   </div>
  </section>

  <section className="of-story-scene of-story-symbol" aria-labelledby="oomnia-story-symbol">
   <div className="of-wrap">
    <h3 id="oomnia-story-symbol" data-sequence>{symbol.title}</h3>
    <div className="of-story-symbol-grid">
     <div data-sequence><h4>اللانهاية</h4><p>{symbol.paragraphs[0]}</p></div>
     <figure data-parallax><BrandLogo data-depth kind="mark" width={520} height={290} alt="رمز أمنية: اللانهاية والقلب" loading="lazy" decoding="async"/></figure>
     <div data-sequence><h4>القلب</h4><p>{symbol.paragraphs[1]}</p></div>
    </div>
   </div>
  </section>
 </div>;
}
