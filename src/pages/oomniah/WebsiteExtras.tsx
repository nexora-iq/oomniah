import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowUpLeft,ChevronLeft,ChevronRight,Pause,Play} from 'lucide-react';
import {useDraftAssets,usePublicSite,websiteServerNow} from '../../website-cms/publicSite';
import {assetUrl} from '../../website-cms/assets';
import {siteTarget,socialHref} from '../../website-cms/social';
import type {SiteAd} from '../../website-cms/editorial';
import type {Section} from '../../website-cms/content';
import {SectionMedia,WebsiteCta} from '../../website-cms/presentation';

export function Ads({items,preview=false}:{items:SiteAd[];preview?:boolean}){
 const assets=useDraftAssets();
 const rows=items.flatMap(item=>{
  const src=assets?assets[item.asset]:assetUrl(item.asset,item.media==='video'?'video':'image');
  return src?[{item,src}]:[];
 });
 return rows.length?<AdCarousel rows={rows} preview={preview}/>:null;
}

function AdCarousel({rows,preview}:{rows:{item:SiteAd;src:string}[];preview:boolean}){
 const [activeId,setActive]=useState(''),[paused,setPaused]=useState(false),[engaged,setEngaged]=useState(false);
 const [visible,setVisible]=useState(false),[documentVisible,setDocumentVisible]=useState(!document.hidden),[failed,setFailed]=useState<string>();
 const container=useRef<HTMLElement>(null),video=useRef<HTMLVideoElement>(null),gesture=useRef<{x:number;y:number}|null>(null);
 const index=Math.max(0,rows.findIndex(({item})=>item.id===activeId)),{item,src}=rows[index];
 const nextId=rows[(index+1)%rows.length].item.id;
 useEffect(()=>{
  const node=container.current;
  if(!node||!('IntersectionObserver' in window))return;
  const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.15});
  observer.observe(node);
  return()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  const pause=()=>{setDocumentVisible(!document.hidden);if(!visible||document.hidden)video.current?.pause();};
  pause();
  document.addEventListener('visibilitychange',pause);
  return()=>document.removeEventListener('visibilitychange',pause);
 },[visible]);
 useEffect(()=>{
  if(rows.length<2||preview||item.media==='video'||paused||engaged||!visible||!documentVisible)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if(reduced.matches)return;
  const timeout=setTimeout(()=>{if(!document.hidden&&!reduced.matches)setActive(nextId);},7200);
  return()=>clearTimeout(timeout);
 },[rows.length,preview,item.media,item.id,paused,engaged,visible,documentVisible,nextId]);
 function go(position:number){
  video.current?.pause();setPaused(true);
  setActive(rows[(position+rows.length)%rows.length].item.id);
 }
 const href=item.type==='external'?socialHref('website',item.href):siteTarget(item.href)||(/^\/(themes(\/[a-z0-9_-]+)?|prices|how-it-works|agents(\/guide)?)$/.test(item.href)?item.href:null);
 return <aside ref={container} className="of-screen" aria-label="إعلانات الموقع" aria-roledescription="عارض شرائح"
  onMouseEnter={()=>setEngaged(true)} onMouseLeave={()=>setEngaged(false)}
  onFocus={()=>setEngaged(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setEngaged(false);}}>
  <article key={item.id+' '+src} className="of-ad" onTouchStart={e=>{const t=e.touches[0];gesture.current={x:t.clientX,y:t.clientY};}}
   onTouchCancel={()=>{gesture.current=null;}} onTouchEnd={e=>{
    const start=gesture.current,end=e.changedTouches[0];gesture.current=null;
    if(!start||!end||rows.length<2)return;
    const x=end.clientX-start.x,y=end.clientY-start.y;
    if(Math.abs(x)>55&&Math.abs(x)>Math.abs(y)*1.3)go(index+(x>0?1:-1));
   }}>
   <div className="of-screen-media">{failed===src?<p role="status">تعذّر عرض وسائط هذا الإعلان.</p>:
    item.media==='video'?<video ref={video} src={src} controls playsInline preload="none" aria-label={item.alt||item.title} onError={()=>setFailed(src)}/>:
    <img decoding="async" src={src} alt={item.alt} onError={()=>setFailed(src)}/>}</div>
   <div className="of-screen-copy"><h3>{item.heading||item.title}</h3>{item.body&&<p>{item.body}</p>}
    {!preview&&href&&(item.type==='external'?<a className="of-text" href={href} target="_blank" rel="noopener noreferrer">{item.button||'زيارة موقع المعلن'} <ArrowUpLeft size={16}/></a>:
     <Link className="of-text" to={href}>{item.button||'عرض التفاصيل'} <ArrowUpLeft size={16}/></Link>)}</div>
  </article>
  {rows.length>1&&<div className="of-screen-controls">
   <button className="of-icon" type="button" aria-label="الإعلان السابق" onClick={()=>go(index-1)}><ChevronRight size={19}/></button>
   <div className="of-screen-dots">{rows.map(({item:ad},i)=><button key={ad.id} type="button" aria-pressed={i===index} aria-label={'الإعلان '+(i+1)} onClick={()=>go(i)}/>)}</div>
   <button className="of-icon" type="button" aria-label="الإعلان التالي" onClick={()=>go(index+1)}><ChevronLeft size={19}/></button>
   {!preview&&<button className="of-icon" type="button" aria-label={paused?'متابعة عرض الإعلانات':'إيقاف عرض الإعلانات'} onClick={()=>setPaused(!paused)}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>}
  </div>}
 </aside>;
}
export function OfficialAds({page}:{page:'home'|'catalog'}){
 const {content,version}=usePublicSite(),[now,setNow]=useState(websiteServerNow);
 useEffect(()=>{setNow(websiteServerNow());},[content]);
 useEffect(()=>{
  const current=websiteServerNow(),boundaries=(content.editorial?.ads??[]).flatMap(a=>[Date.parse(a.starts),Date.parse(a.ends)]).filter(t=>Number.isFinite(t)&&t>current);
  if(!boundaries.length)return;
  const timer=setTimeout(()=>setNow(websiteServerNow()),Math.min(2147483000,Math.max(1,Math.min(...boundaries)-current+1)));
  return()=>clearTimeout(timer);
 },[content,now]);
 const section=content.sections.find(s=>s.id==='story-ads-section'&&s.visible);
 if(!section)return null;
 const rows=(content.editorial?.ads??[]).filter(a=>a.placement===page&&a.visible&&a.state==='published'&&Date.parse(a.starts)<=now&&Date.parse(a.ends)>now)
  .sort((a,b)=>b.priority-a.priority).slice(0,6);
 if(!rows.length)return null;
 return <section id={page==='home'?section.id:undefined} data-site-section={section.id} className="of-ad-section of-wrap">
  <header className="of-section-heading"><h2>{section.title}</h2>{section.description&&<p>{section.description}</p>}</header>
  <SectionMedia section={section}/><Ads items={rows} preview={version==='draft'}/><WebsiteCta section={section}/>
 </section>;
}
export function PartnerRail({section}:{section:Section}){
 const {content}=usePublicSite(),assets=useDraftAssets();
 const track=useRef<HTMLDivElement>(null),[paused,setPaused]=useState(false),[engaged,setEngaged]=useState(false);
 const items=(content.editorial?.partners??[]).filter(p=>p.visible&&p.image&&socialHref('website',p.href));
 useEffect(()=>{
  const rail=track.current;
  if(!rail||items.length<2||paused||engaged)return;
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  let animation=0,last=0,target=Math.abs(rail.scrollLeft);
  const tick=(time:number)=>{
   if(!preference.matches&&!document.hidden&&last){
    const extent=rail.scrollWidth-rail.clientWidth;
    if(extent>0){target=target>=extent?0:target+Math.min(35,time-last)*.026;rail.scrollLeft=-target;}
   }
   last=time;animation=requestAnimationFrame(tick);
  };
  animation=requestAnimationFrame(tick);return()=>cancelAnimationFrame(animation);
 },[paused,engaged,items.length]);
 if(!items.length)return null;
 const scroll=(direction:number)=>{setPaused(true);track.current?.scrollBy({left:direction*180,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});};
 return <section id={section.id} data-site-section={section.id} className="of-wrap of-partners"><div className="of-section-tools"><h2>{section.title}</h2>{items.length>1&&<div className="of-actions">
  <button type="button" aria-label="السابق" onClick={()=>scroll(1)}><ChevronRight size={19}/></button><button type="button" aria-label="التالي" onClick={()=>scroll(-1)}><ChevronLeft size={19}/></button>
  <button type="button" aria-label={paused?'متابعة الحركة':'إيقاف الحركة'} onClick={()=>setPaused(!paused)}>{paused?<Play size={17}/>:<Pause size={17}/>}</button>
 </div>}</div>{section.description&&<p>{section.description}</p>}<SectionMedia section={section}/><div className="of-rails" ref={track} onMouseEnter={()=>setEngaged(true)} onMouseLeave={()=>setEngaged(false)} onFocus={()=>setEngaged(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setEngaged(false);}} onPointerDown={()=>setPaused(true)}>
  {items.map(item=><a key={item.id} href={socialHref('website',item.href)??undefined} target="_blank" rel="noopener noreferrer" title={item.description||item.name}><span className="of-partner-logo"><img alt="" loading="lazy" src={assets?assets[item.image]:assetUrl(item.image)}/></span><strong>{item.name}</strong></a>)}
 </div><WebsiteCta section={section}/></section>;
}
