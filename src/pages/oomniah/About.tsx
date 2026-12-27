import {useEffect,useRef,useState,type MouseEvent} from 'react';
import {ArrowDown,ArrowLeft} from 'lucide-react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import BrandLogo from '../../brand/BrandLogo';
import {websiteHeaderTone} from '../../website-cms/appearance';
import {usePublicSite} from '../../website-cms/publicSite';
import {chapters} from './StoryChapters';

const ids=['story-meaning','story-origin','story-name','story-oomnia','story-logo'];
const art='/brand/v1/website/home-final/';
export default function About(){
 const {state}=useLocation(),navigate=useNavigate(),{content}=usePublicSite();
 const [active,setActive]=useState(0),[progress,setProgress]=useState(0);
 const sectionRefs=useRef<(HTMLElement|null)[]>([]),rail=useRef<HTMLElement>(null);
 const returnTo=typeof state?.storyFrom==='string'&&/^\/(?!\/)/.test(state.storyFrom)?state.storyFrom:'/#features-section';
 function back(event:MouseEvent<HTMLAnchorElement>){
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  navigate(returnTo,{replace:true,state:{landingScroll:typeof state?.storyY!=='number',storyY:state?.storyY}});
 }
 useEffect(()=>{
  let frame=0;
  function update(){
   frame=0;
   const parts=sectionRefs.current.filter((part):part is HTMLElement=>part!==null);
   const guide=(rail.current?.getBoundingClientRect().bottom??110)+48;
   let current=0;
   for(const [index,node] of parts.entries())if(node.getBoundingClientRect().top<=guide)current=index;
   setActive(current);
   const extent=(parts.at(-1)?.getBoundingClientRect().bottom??guide)-(parts[0]?.getBoundingClientRect().top??guide);
   if(extent>0)setProgress(Math.max(0,Math.min(1,(guide-(parts[0]?.getBoundingClientRect().top??guide))/extent)));
  }
  const scroll=()=>{if(!frame)frame=requestAnimationFrame(update);};
  scroll();window.addEventListener('scroll',scroll,{passive:true});window.addEventListener('resize',scroll);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',scroll);window.removeEventListener('resize',scroll);};
 },[]);
 return <article className="omx-story-page">
  <header className="omx-story-hero">
   <img src={art+'story-envelope.webp'} alt="" fetchPriority="high"/>
   <div className="of-wrap"><Link to={returnTo} onClick={back} className="omx-story-back">الرجوع للرئيسية <ArrowLeft size={19}/></Link>
    <h1>حكاية أمنية</h1><p>بدأت الفكرة من رسالة.</p><a href={'#'+ids[0]} className="of-button of-button-outline">ابدأ الحكاية <ArrowDown size={19}/></a>
   </div>
  </header>
  <nav className="omx-story-rail" ref={rail} aria-label="فصول حكاية أمنية">
   <div className="of-wrap">{chapters.map((chapter,index)=><a key={chapter.title} href={'#'+ids[index]} aria-current={active===index?'location':undefined}>{chapter.title}</a>)}</div>
   <i aria-hidden style={{transform:'scaleX('+progress+')'}}/>
  </nav>
  {chapters.map((chapter,index)=><section className="omx-story-chapter" id={ids[index]} key={chapter.title} ref={node=>{sectionRefs.current[index]=node;}}>
   <div className="of-wrap omx-story-chapter-grid">
    <div><h2 data-sequence>{chapter.title}</h2>{chapter.paragraphs.map(paragraph=><p key={paragraph}>{paragraph}</p>)}</div>
    <figure data-sequence className={index>=2?'omx-story-brand':''}>
     {index<2?<img src={art+(index===0?'story-envelope.webp':'idea-notebook.webp')} alt="" loading="lazy" decoding="async"/>:
      index===2?<span>أمنية</span>:<BrandLogo kind={index===4?'mark':'wordmark'} tone={websiteHeaderTone(content.appearance)} width={570} height={214}/>}
    </figure>
   </div>
  </section>)}
  <div className="omx-story-end"><Link to="/#themes-section" state={{landingScroll:true}} className="of-button">اكتشف الهدايا <ArrowLeft size={18}/></Link>
   <Link to={returnTo} onClick={back} className="omx-story-back">العودة إلى الرئيسية <ArrowLeft size={18}/></Link></div>
 </article>;
}
