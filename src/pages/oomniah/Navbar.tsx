import BrandLogo from '../../brand/BrandLogo';
import {websiteHeaderTone} from '../../website-cms/appearance';
import {usePublicSite} from '../../website-cms/publicSite';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {ArrowLeft,ChevronLeft,Menu,X} from 'lucide-react';
import {useWhiteLanding} from './landingNavigation';

export default function Navbar(){
 const location=useLocation(),{pathname,hash}=location,navigate=useNavigate(),{content}=usePublicSite(),landing=useWhiteLanding();
 const dialog=useRef<HTMLDialogElement>(null),menu=useRef<HTMLButtonElement>(null),header=useRef<HTMLElement>(null);
 const open=location.state?.publicMenu===true;
 const [active,setActive]=useState('');
 const [hidden,setHidden]=useState(false);
 const ids=landing.links.map(([id])=>id).join(' ');
 function dismiss(){if(open)navigate(-1);}
 useLayoutEffect(()=>{
  const bar=header.current;
  if(!bar)return;
  const getScroll=()=>Math.max(0,Math.min(scrollY,(document.scrollingElement?.scrollHeight??innerHeight)-innerHeight));
  let anchor=getScroll(),frame=0;
  setHidden(false);
  const measure=()=>{
   frame=0;
   const y=getScroll();
   if(open||bar.contains(document.activeElement)||document.querySelector('dialog[open]')||y<=8){
    anchor=y;setHidden(false);return;
   }
   const delta=y-anchor;
   if(Math.abs(delta)<12)return;
   anchor=y;setHidden(delta>0&&y>=bar.offsetHeight+12);
  };
  const queue=()=>{if(!frame)frame=requestAnimationFrame(measure);};
  window.addEventListener('scroll',queue,{passive:true});
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',queue);};
 },[open,pathname]);
 useLayoutEffect(()=>{
  const node=dialog.current;
  if(!open||!node)return;
  const opener=menu.current;
  node.showModal();
  node.querySelector<HTMLButtonElement>('button')?.focus({preventScroll:true});
  return()=>{node.close();opener?.focus({preventScroll:true});};
 },[open]);
 useEffect(()=>{
  if(!open)return;
  const desktop=matchMedia('(min-width:1000px)');
  const resize=()=>{if(desktop.matches)navigate(-1);};
  desktop.addEventListener('change',resize);
  return()=>desktop.removeEventListener('change',resize);
 },[open,navigate]);
 useEffect(()=>{
  if(pathname!=='/')return;
  const sections=ids.split(' ');
  let frame=0;
  const measure=()=>{
   frame=0;
   const header=document.querySelector('.of-navbar');
   const line=(header?.getBoundingClientRect().height??0)+42;
   let current='home-hero',closest=-Infinity;
   for(const id of sections){
    const element=document.getElementById(id);
    const top=element?.getBoundingClientRect().top;
    if(top!==undefined&&top<=line&&top>closest){current=id;closest=top;}
   }
   setActive(current);
  };
  const queue=()=>{if(!frame)frame=requestAnimationFrame(measure);};
  const view=document.querySelector('.of-home');
  const layout=new ResizeObserver(queue);
  if(view)layout.observe(view);
  const root=document.querySelector('#official-content');
  const observer=new MutationObserver(()=>{const next=document.querySelector('.of-home');if(next)layout.observe(next);queue();});
  if(root)observer.observe(root,{subtree:true,childList:true});
  window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue);
  queue();
  return()=>{cancelAnimationFrame(frame);layout.disconnect();observer.disconnect();window.removeEventListener('scroll',queue);window.removeEventListener('resize',queue);};
 },[ids,pathname,hash]);
 const isActive=(id:string)=>pathname==='/'?active===id:pathname==='/about'&&id==='features-section'||pathname==='/agents'&&id==='join-us-section';
 const mark=<BrandLogo tone={websiteHeaderTone(content.appearance)} width={160} height={52} alt=""/>;
 return <header ref={header} className="of-navbar of-landing-nav om-white-nav omx-nav" data-home-header
  data-scroll-hidden={hidden&&!open||undefined} onFocusCapture={()=>setHidden(false)} data-at-top={active==='home-hero'}>
  <div className="of-wrap of-nav-row">
   <Link className="of-brand" to={landing.to('home-hero')} state={{landingScroll:true}} aria-label="أمنية، الرئيسية">{mark}</Link>
   <nav aria-label="التنقل الرئيسي" className="omx-desktop-nav">
    {landing.links.map(([id,label])=><Link key={id} to={landing.to(id)} state={{landingScroll:true}}
     aria-current={isActive(id)?'location':undefined}>{label}</Link>)}
   </nav>
   {landing.contactTo&&<Link className="of-button om-white-desktop-contact" to={landing.contactTo}
    state={{landingScroll:true}}>تواصل معنا <ArrowLeft size={19}/></Link>}
   <button ref={menu} type="button" className="of-menu of-icon" aria-controls="official-navigation" aria-expanded={open} aria-label="فتح القائمة"
    onClick={()=>navigate(pathname+location.search+hash,{state:{...location.state,landingScroll:false,publicMenu:true}})}><Menu/></button>
  </div>
  <dialog ref={dialog} id="official-navigation" className="omx-mobile-menu" aria-label="القائمة الرئيسية"
   onCancel={event=>{event.preventDefault();dismiss();}} onClick={event=>{if(event.target===event.currentTarget)dismiss();}}>
   <div className="omx-menu-top"><Link className="of-brand" to={landing.to('home-hero')} replace state={{landingScroll:true}} aria-label="أمنية، الرئيسية">{mark}</Link>
    <button type="button" className="of-icon" aria-label="إغلاق القائمة" onClick={dismiss}><X/></button></div>
   <nav aria-label="التنقل على الهاتف" className="omx-menu-links">
    {landing.links.map(([id,label])=><Link key={id} to={landing.to(id)} replace state={{landingScroll:true}}
     aria-current={isActive(id)?'location':undefined}>{label} <ChevronLeft size={20}/></Link>)}
   </nav>
   {landing.contactTo&&<Link className="of-button" to={landing.contactTo} replace state={{landingScroll:true}}>تواصل معنا <ArrowLeft size={20}/></Link>}
  </dialog>
 </header>;
}
