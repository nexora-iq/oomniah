import {useContext,useLayoutEffect,useRef,type ReactNode,type RefObject} from 'react';
import {useLocation} from 'react-router-dom';
import {websiteAppearance} from '../../website-cms/appearance';
import {DraftContext,usePublicSite} from '../../website-cms/publicSite';
import './official.css';
import './brand-site.css';
import './cinematic.css';
import './websiteAppearances.css';
import './final-polish.css';
import './white-website.css';
import './white-home-final.css';
import './website-palette.css';
import './website-appearance-final.css';
import WebsiteSound from './WebsiteSound';
import AppearanceMotion from './AppearanceMotion';
import './website-experience-02.css';
import './final-02.css';

const revealedWebsiteSections=new Set<string>();

function useWebsiteMotion(root:RefObject<HTMLDivElement|null>,path:string){
 useLayoutEffect(()=>{
  const node=root.current,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if(!node||reduced.matches||!('IntersectionObserver' in window))return;
  const seen=new WeakSet<Element>(),depth=new Set<HTMLElement>();
  let frame=0;
  const scroll=()=>{
   if(frame||reduced.matches||document.hidden||!depth.size)return;
   frame=requestAnimationFrame(()=>{
    frame=0;
    for(const layer of depth){
     const bounds=layer.getBoundingClientRect();
     const offset=Math.max(-13,Math.min(13,(innerHeight*.45-(bounds.top+bounds.height/2))*.036));
     layer.style.setProperty('--scene-offset',offset+'px');
    }
   });
  };
  const reveal=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(!entry.isIntersecting)continue;
    const sectionKey=entry.target.id?path+'#'+entry.target.id:undefined;
    if(sectionKey)revealedWebsiteSections.add(sectionKey);
    if(!reduced.matches&&typeof entry.target.animate==='function'){
     const index=entry.target.hasAttribute('data-sequence')?Array.from(entry.target.parentElement?.children??[]).indexOf(entry.target):0;
     entry.target.animate([{opacity:.56,transform:'translateY(18px)'},{opacity:1,transform:'none'}],
      {duration:320,delay:Math.min(140,index*55),easing:'cubic-bezier(.2,.72,.25,1)',fill:'backwards'});
    }
    reveal.unobserve(entry.target);
   }
  },{threshold:.13});
  const layers=new IntersectionObserver(entries=>{
   for(const entry of entries){
    const layer=entry.target as HTMLElement;
    if(entry.isIntersecting)depth.add(layer);else{depth.delete(layer);layer.style.removeProperty('--scene-offset');}
   }
   scroll();
  });
  const discover=()=>{
   for(const element of node.querySelectorAll('.of-section, .omh-section, [data-sequence], [data-parallax]')){
    if(seen.has(element))continue;
    seen.add(element);
    if(element.hasAttribute('data-parallax'))layers.observe(element);
    else if(element.getBoundingClientRect().top>=innerHeight*.65){
     if(!element.id||!revealedWebsiteSections.has(path+'#'+element.id))reveal.observe(element);
    }
   }
   for(const element of depth)if(!node.contains(element)){depth.delete(element);layers.unobserve(element);}
  };
  const changes=new MutationObserver(discover);
  changes.observe(node,{childList:true,subtree:true});
  const cleanDepth=()=>{depth.forEach(element=>element.style.removeProperty('--scene-offset'));depth.clear();};
  const preference=()=>{
   if(reduced.matches){
    cancelAnimationFrame(frame);frame=0;
    depth.forEach(element=>element.style.removeProperty('--scene-offset'));
   }else scroll();
  };
  reduced.addEventListener('change',preference);
  window.addEventListener('scroll',scroll,{passive:true});
  discover();
  return()=>{cancelAnimationFrame(frame);changes.disconnect();reveal.disconnect();layers.disconnect();cleanDepth();
   reduced.removeEventListener('change',preference);window.removeEventListener('scroll',scroll);};
 },[root,path]);
}

export default function PublicWebsiteFrame({children,simple=false,silent=false}:{children:ReactNode;simple?:boolean;silent?:boolean}){
 const {content,website_music,publicationStatus,maintenance}=usePublicSite(),{pathname}=useLocation(),root=useRef<HTMLDivElement>(null);
 const draft=useContext(DraftContext),appearance=websiteAppearance(content.appearance);
 useWebsiteMotion(root,pathname);
 return <div ref={root} className={'of-site of-brand-site of-cinematic'+(simple?' of-cinematic-simple':'')}
  data-public-appearance data-website-theme={appearance} dir="rtl">
  {!simple&&['/','/about','/agents'].includes(pathname)&&<AppearanceMotion key={appearance} appearance={appearance}
   enabled={content.website_atmosphere?.[appearance]?.motion??true}/>}
  {children}
  {!silent&&!draft&&publicationStatus==='ready'&&!maintenance?.enabled&&website_music&&/^\d{1,18}$/.test(website_music.revision)&&<WebsiteSound key={website_music.revision} music={website_music}/>}
 </div>;
}
