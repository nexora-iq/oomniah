import {useEffect,useRef,useState,type RefObject} from 'react';
import BrandLogo from './BrandLogo';
import type {BrandTone} from './assets';
import './entrance.css';

const visits=new Set<string>();
export function useSiteEntrance(ready:boolean){
 const [active,setActive]=useState(false),decided=useRef(false);
 useEffect(()=>{
  if(!ready||decided.current)return;
  decided.current=true;
  const key='oomnia:website-entrance';
  if(visits.has(key))return;
  visits.add(key);
  try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');}catch{/* Optional preference. */}
  if(!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches)setActive(true);
 },[ready]);
 return [active,setActive] as const;
}

export default function BrandEntrance({target,tone='red',title,description,kind='site',onDone}:{
 target:RefObject<HTMLElement|null>;tone?:BrandTone;title:string;description:string;
 kind?:'site'|'owner'|'agent';onDone:()=>void;
}){
 const screen=useRef<HTMLElement>(null),wordmark=useRef<HTMLImageElement>(null),finish=useRef(onDone);
 finish.current=onDone;
 useEffect(()=>{
  const layer=screen.current,word=wordmark.current,motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(!layer||!word||motion.matches||document.hidden||document.body.hasAttribute('data-brand-boot-flight')){finish.current();return;}
  let destination:HTMLElement|undefined,flight:Animation|undefined;
  const end=()=>finish.current();
  const interrupted=()=>{if(document.hidden||motion.matches)end();};
  const skipOnKey=(event:KeyboardEvent)=>{if(event.key==='Escape'||event.key==='Tab')end();};
  const skipOnPointer=()=>end();
  const timer=setTimeout(()=>{
   const holder=target.current;
   destination=Array.from(holder?.querySelectorAll<HTMLImageElement>(kind==='site'?'.of-navbar [data-oomnia-logo]':'[data-oomnia-logo]')??[])
    .find(img=>{const box=img.getBoundingClientRect();return box.width>0&&box.height>0&&box.left>=0&&box.right<=innerWidth+1&&box.top>=0&&box.bottom<=innerHeight+1;});
   if(!destination&&kind==='owner')destination=holder?.closest('.founder-layout')?.querySelector<HTMLElement>('.founder-mobile-toggle')??undefined;
   layer.dataset.phase='flight';
   if(!destination||!word.animate)return;
   const from=word.getBoundingClientRect(),to=destination.getBoundingClientRect();
   if(!from.width||!from.height)return;
   const mark=destination.dataset.oomniaLogo!=='wordmark';
   if(destination.dataset.oomniaLogo)destination.dataset.entranceTarget='hidden';
   const ratio=(word.naturalWidth&&word.naturalHeight)?word.naturalWidth/word.naturalHeight:2.55;
   const scale=Math.min(to.width,to.height*ratio)/Math.min(from.width,from.height*ratio);
   flight=word.animate([{transform:'none',opacity:1},{
    transform:'translate('+(to.x+to.width/2-from.x-from.width/2)+'px,'+(to.y+to.height/2-from.y-from.height/2)+'px) scale('+scale+')',
    opacity:mark?0:1,
   }],{duration:490,easing:'cubic-bezier(.45,.02,.22,1)',fill:'forwards'});
  },kind==='site'?2640:1920);
  const timeout=setTimeout(end,kind==='site'?3190:2440);
  window.addEventListener('keydown',skipOnKey);
  window.addEventListener('pointerdown',skipOnPointer,{passive:true});
  document.addEventListener('visibilitychange',interrupted);
  motion.addEventListener('change',interrupted);
  return()=>{
   clearTimeout(timer);clearTimeout(timeout);flight?.cancel();
   if(destination)delete destination.dataset.entranceTarget;
   window.removeEventListener('keydown',skipOnKey);
   window.removeEventListener('pointerdown',skipOnPointer);
   document.removeEventListener('visibilitychange',interrupted);
   motion.removeEventListener('change',interrupted);
  };
 },[kind,target]);
 return <aside ref={screen} className="om-brand-entrance" data-kind={kind} aria-hidden="true" dir="rtl">
  <div className="om-entry-backdrop"/>
  <div className="om-entry-lockup">
   <div className="om-entry-logos">
    <BrandLogo kind="mark" tone={tone} draw alt=""/>
    <img ref={wordmark} className="om-entry-wordmark" src={'/brand/v1/wordmark-'+tone+'.svg'} alt=""/>
   </div>
   <div className="om-entry-words"><p dir="auto">{title}</p><small>{description}</small></div>
  </div>
 </aside>;
}
