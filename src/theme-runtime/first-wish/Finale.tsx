import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {FIRST_WISH_YEAR} from '../../theme-management/firstWish';
import {useOfficialAccounts} from '../../website-cms/publicSite';
import {SocialIcon,SocialLink} from '../../website-cms/SocialLinks';
import type {WishFraming} from './story';
import TypedLines from './TypedLines';

function ShareNote(){
 const {rows}=useOfficialAccounts();
 return <div className="fw-share-note">
  <p>شارك ذكرتك بالستوري وسوّيلنا تاك على <bdi>@oomniah.co</bdi>، حتى نشارك لحظتك الحلوة بإذنك. 🤍</p>
  {rows.filter(account=>account.platform==='instagram'||account.platform==='tiktok').map(account=>
   <SocialLink key={account.id} account={account} className="fw-social">
    <SocialIcon platform={account.platform}/>{account.label}
   </SocialLink>)}
 </div>;
}

export default function Finale({framing,lines,phrase,save,replay}:{
 framing:WishFraming;lines:readonly string[];phrase:string;save:()=>void;replay:()=>void;
}){
 const [typed,setTyped]=useState(false),[actions,setActions]=useState(false);
 const layout=useRef<HTMLDivElement>(null),header=useRef<HTMLElement>(null),footer=useRef<HTMLElement>(null);
 const finishCopy=useCallback(()=>setTyped(true),[]);
 useEffect(()=>{
  if(!typed)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timer=window.setTimeout(()=>setActions(true),reduced?150:1400);
  return()=>clearTimeout(timer);
 },[typed]);

 useLayoutEffect(()=>{
  const root=layout.current?.parentElement,top=header.current,bottom=footer.current;
  if(!root||!top||!bottom)return;
  if(!actions){
   root.style.removeProperty('--fw-finale-offset');
   return;
  }
  const stage=root;
  const wide=framing==='wide';
  const ratio=wide?16/9:941/1672;
  const globeTop=wide ? .385 : .45;
  const keepsakesBottom=wide ? .95 : .805;
  function alignArtwork(){
   if(!top||!bottom)return;
   const view=stage.getBoundingClientRect();
   const height=Math.max(view.height,view.width/ratio);
   const imageTop=(view.height-height)/2;
   const copyEdge=top.getBoundingClientRect().bottom-view.top+10;
   const actionEdge=bottom.getBoundingClientRect().top-view.top-12;
   // Keep the globe below the copy and move the tabletop above the controls where space permits.
   const clearance=copyEdge-imageTop-height*globeTop;
   const lift=actionEdge-imageTop-height*keepsakesBottom;
   const offset=Math.min(0,Math.max(clearance,lift));
   stage.style.setProperty('--fw-finale-offset',Math.round(offset)+'px');
  }
  const observer=new ResizeObserver(alignArtwork);
  for(const node of [stage,top,bottom])observer.observe(node);
  alignArtwork();
  return()=>{observer.disconnect();stage.style.removeProperty('--fw-finale-offset');};
 },[actions,framing]);

 return <div className="fw-finale-layout" ref={layout} data-actions={actions||undefined}>
  <header className="fw-finale-copy" ref={header}>
   <h1>من أمنية إلى ذكرى</h1>
   <div className="fw-finale-reading"><TypedLines lines={lines} onComplete={finishCopy}/></div>
   {actions&&<bdi className="fw-year">{FIRST_WISH_YEAR}</bdi>}
  </header>
  {actions&&<footer className="fw-finale-actions" ref={footer}>
   {phrase&&<p className="fw-memory-phrase">{phrase}</p>}
   <div className="fw-finale-buttons">
    <button className="fw-gold" type="button" onClick={save}>احفظ الذكرى</button>
    <button className="fw-glass" type="button" onClick={replay}>عيش اللحظة من جديد</button>
   </div>
   <ShareNote/>
  </footer>}
 </div>;
}
