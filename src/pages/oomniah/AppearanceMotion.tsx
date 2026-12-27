import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Heart,Star} from 'lucide-react';
import type {WebsiteAppearance} from '../../website-cms/appearance';

const assets='/brand/v1/website/experience-02/';
const counts={white:[0,0],red:[0,0],black:[0,0],ramadan:[10,5],eid:[14,6],christmas:[32,16],valentine:[20,10]};
export default function AppearanceMotion({appearance,enabled=true}:{appearance:WebsiteAppearance;enabled?:boolean}){
 const layer=useRef<HTMLDivElement>(null);
 const [small,setSmall]=useState(()=>matchMedia('(max-width:767px)').matches||(navigator.hardwareConcurrency||8)<=4);
 const [playing,setPlaying]=useState(!document.hidden),[hero,setHero]=useState(true),[overlay,setOverlay]=useState(false);
 const [reaction,setReaction]=useState<number|null>(null);
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 useEffect(()=>{
  if(!enabled)return;
  const preference=matchMedia('(max-width:767px)'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const visibility=()=>setPlaying(!document.hidden&&!reduced.matches);
  const size=()=>setSmall(preference.matches||(navigator.hardwareConcurrency||8)<=4);
  const covered=()=>setOverlay(!!document.querySelector('.omx-dialog[open],.omx-mobile-menu[open]'));
  const scene=layer.current?.parentElement;
  let target:Element|null=null;
  const viewport=new IntersectionObserver(entries=>setHero(entries.some(entry=>entry.isIntersecting)),{threshold:.1});
  const refresh=()=>{
   const current=scene?.querySelector('#home-hero,.omx-story-hero,.omx-hero')??null;
   if(current===target)return;
   viewport.disconnect();target=current;
   if(current)viewport.observe(current);else setHero(false);
  };
  const changes=new MutationObserver(()=>{covered();refresh();});
  if(scene)changes.observe(scene,{childList:true,attributes:true,attributeFilter:['open'],subtree:true});
  refresh();covered();visibility();size();
  preference.addEventListener('change',size);reduced.addEventListener('change',visibility);document.addEventListener('visibilitychange',visibility);
  return()=>{clearTimeout(timer.current);viewport.disconnect();changes.disconnect();preference.removeEventListener('change',size);
   reduced.removeEventListener('change',visibility);document.removeEventListener('visibilitychange',visibility);};
 },[enabled,appearance]);
 function react(index:number){
  clearTimeout(timer.current);setReaction(index);
  timer.current=setTimeout(()=>setReaction(null),3100);
 }
 if(!enabled)return null;
 const count=counts[appearance][small?1:0];
 const valentine=appearance==='valentine',eid=appearance==='eid';
 return <div ref={layer} className="omx-motion" data-motion={appearance} data-running={playing&&!overlay} data-landed={hero} data-reacted={reaction!==null}>
  {(appearance==='white'||appearance==='red'||appearance==='black')&&<div className="omx-satin-shine" aria-hidden/>}
  <div className="omx-particles" aria-hidden>{Array.from({length:count},(_,index)=><span key={index} className={valentine&&index%4===0?'omx-heart':''}
   style={{'--x':((index*43+9)%98)+'%','--drift':((index*31)%130-65)+'px','--size':(index%4+2)+(valentine?11:eid?3:0)+'px',
    '--period':(valentine?9:eid?5:7)+(index%7)*.9+'s','--delay':-index*.91+'s'} as CSSProperties}>
    {valentine&&(index%4===0?<Heart size="100%" fill="currentColor"/>:<img src={assets+'petal.webp'} alt="" />)}
    {eid&&<Star size="100%" fill="currentColor"/>}
   </span>)}</div>
  {appearance==='ramadan'&&hero&&<div className="omx-lanterns" aria-label="فوانيس رمضان">
   <span className="omx-crescent" aria-hidden/>
   {Array.from({length:small?2:3},(_,index)=><button key={index} type="button" aria-label={'حرّك الفانوس '+(index+1)}
    data-lit={reaction===index} style={{'--lantern':index} as CSSProperties} onClick={()=>react(index)}>
    <span className="omx-lantern-chain"/><img src={assets+'lantern.webp'} alt="" width={124} height={212}/>
   </button>)}
  </div>}
  {(valentine||eid)&&hero&&<button type="button" className="omx-season-trigger" aria-label={eid?'أضئ نجمة العيد':'حرّك بتلات الورد'} onClick={()=>react(0)}>
   {eid?<Star fill="currentColor"/>:<img src={assets+'petal.webp'} alt=""/>}
  </button>}
 </div>;
}
