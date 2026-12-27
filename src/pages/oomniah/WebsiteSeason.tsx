import {useEffect,useRef,useState} from 'react';
import {Gift,Heart,Lamp,Lightbulb,MoonStar,Ribbon,Rose,Snowflake,Sparkles,Star,TreePine} from 'lucide-react';
import type {WebsiteAppearance} from '../../website-cms/appearance';

import {greetings} from '../../website-cms/greetings';
const icons={ramadan:MoonStar,eid:Gift,christmas:Snowflake,valentine:Heart,white:Sparkles,red:Gift,black:Star};
const ornaments={ramadan:[MoonStar,Lamp,Star],eid:[Gift,Ribbon,Sparkles],christmas:[Snowflake,Lightbulb,Gift],
 valentine:[Heart,Rose,Ribbon],white:[Sparkles,Star],red:[Ribbon,Gift],black:[Star,Sparkles]};
export function FestiveTrim({appearance,placement}:{appearance:WebsiteAppearance;placement:'header'|'footer'|'content'}){
 if(appearance==='christmas')return <div className="of-festive-trim" data-placement={placement} aria-hidden="true">
  <span className="of-holiday-lights">{Array.from({length:8},(_,i)=><i key={i}/>)}</span>
  {placement!=='header'&&<div className="of-tree-decoration"><Star/><TreePine/><Gift/><Gift/></div>}
 </div>;
 if(appearance==='ramadan')return placement==='footer'?<div className="of-festive-trim of-footer-moon" data-placement={placement} aria-hidden="true"><Star/><MoonStar/><Star/></div>:null;
 if(appearance==='eid')return <div className="of-festive-trim" data-placement={placement} aria-hidden="true"><span className="of-festive-symbols"><Sparkles/><Gift/><Ribbon/><Gift/><Sparkles/></span></div>;
 if(appearance==='valentine')return <div className="of-festive-trim" data-placement={placement} aria-hidden="true"><span className="of-festive-symbols"><Ribbon/><Heart/><Rose/><Heart/><Ribbon/></span></div>;
 return null;
}
const sessionKey='oomnia:seasonal-greeting';
let greetingShown=false;

function RamadanLanterns(){
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const root=host.current;
  if(!root)return;
  const lanterns=Array.from(root.querySelectorAll<HTMLElement>('.of-lantern'));
  const motion:Animation[]=[];
  function nudge(event:PointerEvent){
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
   const index=lanterns.findIndex(lantern=>{
    const bounds=lantern.getBoundingClientRect();
    return event.clientX>=bounds.left-9&&event.clientX<=bounds.right+9&&event.clientY>=bounds.top&&event.clientY<=bounds.bottom+12;
   });
   if(index<0)return;
   motion[index]?.cancel();
   const angle=index%2?23:-23;
   motion[index]=lanterns[index].animate(
    [{rotate:'0deg'},{rotate:angle+'deg',offset:.2},{rotate:-angle*.54+'deg',offset:.46},{rotate:angle*.25+'deg',offset:.7},{rotate:'0deg'}],
    {duration:1250,easing:'ease-in-out'},
   );
  }
  window.addEventListener('pointerdown',nudge,{passive:true});
  return()=>{window.removeEventListener('pointerdown',nudge);motion.forEach(animation=>animation?.cancel());};
 },[]);
 return <div ref={host} className="of-lanterns" aria-hidden="true">
  {[0,1,2].map(index=><div className="of-lantern" key={index}><i/><svg viewBox="0 0 52 68" width="52" height="68" focusable="false">
   <path fill="none" stroke="currentColor" strokeWidth="2" d="M22 10a4 4 0 1 1 8 0m-4 0v5m-14 8 14-9 14 9-4 6 3 26-9 8h-8l-9-8 3-26z"/>
   <path fill="currentColor" fillOpacity=".28" stroke="currentColor" d="M17 29h18l3 25H14zM22 29l-1 25m9-25 1 25"/>
   <path fill="#fff3ba" d="M26 35c1 5 5 8 3 12a4 4 0 0 1-7-2c0-3 3-5 4-10Z"/>
  </svg></div>)}
 </div>;
}

export default function WebsiteSeason({appearance,allowGreeting}:{appearance:WebsiteAppearance;allowGreeting:boolean}){
 const [greeting,setGreeting]=useState(''),[hidden,setHidden]=useState(false);
 const Icon=icons[appearance];
 useEffect(()=>{
  if(!allowGreeting||!(appearance in greetings)||greetingShown)return;
  try{if(sessionStorage.getItem(sessionKey))return;sessionStorage.setItem(sessionKey,'1');}catch{/* Memory fallback. */}
  greetingShown=true;
  const bank=greetings[appearance as keyof typeof greetings];
  setGreeting(appearance==='ramadan'?'رمضان كريم':appearance==='eid'?'عيدكم مبارك':bank[Math.floor(Math.random()*bank.length)]);
 },[appearance,allowGreeting]);
 useEffect(()=>{
  const visibility=()=>setHidden(document.hidden);
  visibility();document.addEventListener('visibilitychange',visibility);
  return()=>document.removeEventListener('visibilitychange',visibility);
 },[]);
 return <div className="of-seasonal-layer" data-suspended={hidden} aria-hidden={!greeting||undefined}>
  <div className="of-seasonal-top" aria-hidden>{Array.from({length:11},(_,i)=>{const marks=ornaments[appearance],Mark=marks[i%marks.length];return <span key={i} style={{
    insetInlineStart:((i*37+4)%98)+'%',top:((i*19+3)%67)+'%',animationDelay:(-i*.9)+'s',
   }}><Mark size={i%4===0?32:i%3===0?23:14}/></span>})}</div>
  {appearance==='ramadan'&&<RamadanLanterns/>}
  {appearance==='christmas'&&<FestiveTrim appearance={appearance} placement="content"/>}
  {appearance==='valentine'&&<div className="of-season-figure of-valentine-hearts" aria-hidden="true"><Heart/><Rose/><Heart/></div>}
  {appearance==='eid'&&<div className="of-season-figure of-eid-garland" aria-hidden="true"><Star/><Gift/><Sparkles/></div>}
  {greeting&&<p className="of-seasonal-greeting" role="status" onAnimationEnd={event=>{if(event.animationName.startsWith('oomnia-greeting'))setGreeting('');}}>
   <Icon size={19}/>{greeting}
  </p>}
 </div>;
}
