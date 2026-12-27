import {useCallback,useEffect,useMemo,useRef,useState,type PointerEvent as ReactPointer} from 'react';
import {Link} from 'react-router-dom';
import type {HeroAd} from './heroAdSource';

const excluded='button,a,input,select,textarea,[data-hero-control]';
const photoTime=3000;
type Gesture={id:number;x:number;y:number;held:boolean;cancelled:boolean};
export default function HeroAds({rows,preview=false}:{rows:HeroAd[];preview?:boolean}){
 const root=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null),bar=useRef<HTMLSpanElement>(null);
 const [active,choose]=useState(rows[0]?.id),[failed,setFailed]=useState<string[]>([]),[ready,setReady]=useState(false);
 const [visible,setVisible]=useState(false),[foreground,setForeground]=useState(!document.hidden),[covered,setCovered]=useState(false);
 const [manual,setManual]=useState(false),[held,setHeld]=useState(false),[reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 const elapsed=useRef(0),gesture=useRef<Gesture|null>(null),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const usable=useMemo(()=>rows.filter(row=>!failed.includes(row.id)),[rows,failed]);
 const first=rows.findIndex(row=>row.id===active);
 const detail=[...rows.slice(Math.max(0,first)),...rows.slice(0,Math.max(0,first))].find(row=>!failed.includes(row.id));
 const index=Math.max(0,usable.findIndex(row=>row.id===detail?.id)),item=usable[index];
 const next=usable.length>1?usable[(index+1)%usable.length]:undefined;
 const itemId=item?.id,itemMedia=item?.media,hasNext=!!next;
 const running=visible&&foreground&&!covered&&!manual&&!held&&!reduced;
 const move=useCallback((to:number)=>{
  if(usable.length<2)return;
  const nextIndex=(to+usable.length)%usable.length;
  if(index===nextIndex)return;
  video.current?.pause();elapsed.current=0;setReady(false);choose(usable[nextIndex].id);
 },[index,usable]);
 const fail=useCallback(()=>{
  if(!itemId)return;
  elapsed.current=0;setReady(false);setFailed(previous=>[...previous,itemId]);
 },[itemId]);
 function clearHold(){
  clearTimeout(timer.current);gesture.current=null;setHeld(false);
 }
 useEffect(()=>{
  const node=root.current,stage=node?.parentElement;
  if(!stage)return;
  const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.12});
  observer.observe(stage);
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  const resize=()=>{setForeground(!document.hidden);if(document.hidden)clearHold();};
  const motion=()=>setReduced(preference.matches);
  const overlay=()=>{const locked=!!document.querySelector('.omx-dialog[open],.omx-mobile-menu[open]');setCovered(locked);if(locked)clearHold();};
  const observe=new MutationObserver(overlay);
  observe.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  overlay();document.addEventListener('visibilitychange',resize);preference.addEventListener('change',motion);window.addEventListener('blur',clearHold);
  return()=>{observer.disconnect();observe.disconnect();document.removeEventListener('visibilitychange',resize);preference.removeEventListener('change',motion);
   window.removeEventListener('blur',clearHold);clearTimeout(timer.current);};
 },[]);
 useEffect(()=>{
  if(itemMedia!=='video')return;
  const media=video.current;
  if(!media)return;
  if(!running){media.pause();return;}
  let live=true;
  void media.play().catch(error=>{if(live&&error?.name!=='AbortError')fail();});
  return()=>{live=false;media.pause();};
 },[running,itemId,itemMedia,fail]);
 useEffect(()=>{
  if(!itemId||ready)return;
  if(itemMedia==='video'&&!running)return;
  const timeout=setTimeout(fail,11000);
  return()=>clearTimeout(timeout);
 },[itemId,itemMedia,ready,running,fail]);
 useEffect(()=>{
  if(!running||!ready||!itemId||!hasNext)return;
  let last=performance.now(),frame=0;
  function tick(now:number){
   const media=video.current;
   if(media){
    if(media.duration>0&&Number.isFinite(media.duration)&&bar.current)bar.current.style.transform='scaleX('+Math.min(1,media.currentTime/media.duration)+')';
   }else{
    elapsed.current+=now-last;
    if(bar.current)bar.current.style.transform='scaleX('+Math.min(1,elapsed.current/photoTime)+')';
    if(elapsed.current>=photoTime){move(index+1);return;}
   }
   last=now;
   frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(frame);
 },[running,ready,itemId,hasNext,index,move]);
 function pointerStart(event:ReactPointer){
  if(!event.isPrimary||event.button!==0||(event.target as Element).closest(excluded))return;
  clearTimeout(timer.current);
  gesture.current={id:event.pointerId,x:event.clientX,y:event.clientY,held:false,cancelled:false};
  timer.current=setTimeout(()=>{if(gesture.current&&!gesture.current.cancelled){gesture.current.held=true;setHeld(true);}},250);
 }
 function pointerMove(event:ReactPointer){
  const start=gesture.current;
  if(!start||event.pointerId!==start.id)return;
  const dx=event.clientX-start.x,dy=event.clientY-start.y;
  if(Math.abs(dy)>14&&Math.abs(dy)>Math.abs(dx)){clearHold();return;}
  if(Math.abs(dx)>13&&!start.held){clearTimeout(timer.current);start.cancelled=true;}
 }
 function pointerEnd(event:ReactPointer){
  const start=gesture.current;
  if(!start||event.pointerId!==start.id)return;
  clearHold();
  if(start.held)return;
  const dx=event.clientX-start.x,dy=event.clientY-start.y;
  if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.3)move(index+(dx<0?1:-1));
  else if(!start.cancelled&&Math.abs(dx)<13&&Math.abs(dy)<13){
   const bounds=event.currentTarget.getBoundingClientRect();
   move(index+(event.clientX<bounds.left+bounds.width/2?1:-1));
  }
 }
 if(!item)return null;
 return <div className="omx-hero-ads" ref={root} tabIndex={0} role="region" aria-label="الشاشة الإعلانية لأمنية"
  data-active-ad={item.id} data-ready={ready} data-playing={running}
  onPointerDown={pointerStart} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={clearHold} onPointerLeave={clearHold}
  onKeyDown={event=>{
   if((event.target as Element).closest(excluded))return;
   if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();move(index+(event.key==='ArrowLeft'?1:-1));}
   if(event.key===' '){event.preventDefault();setManual(value=>!value);}
  }}>
  <div key={item.id} className="omx-hero-ad-media" data-ready={ready}>
   {item.media==='video'?<video ref={video} muted playsInline preload="metadata" src={item.src} aria-label={item.alt||'فيديو الإعلان'}
    onLoadedData={()=>setReady(true)} onEnded={()=>move(index+1)} onError={fail}/>:
    <img src={item.src} alt={item.alt} decoding="async" fetchPriority="high" onLoad={()=>setReady(true)} onError={fail}/>}
  </div>
  {next&&next.media==='image'&&<img className="omx-ad-preload" src={next.src} alt="" fetchPriority="low"/>}
  {next&&<><div className="omx-ad-progress" aria-hidden>{usable.map((row,at)=><i key={row.id}><span key={String(at===index)} ref={at===index?bar:undefined} style={{transform:'scaleX('+(at<index?1:0)+')'}}/></i>)}</div>
   <div className="omx-ad-dots" aria-label="اختيار الإعلان">{usable.map((row,at)=><button type="button" key={row.id} aria-label={'الإعلان '+(at+1)} aria-current={at===index?'true':undefined}
    onClick={()=>move(at)}/>)}</div></>}
  {!preview&&ready&&item.label&&item.href&&(item.external?<a className="omx-ad-link" href={item.href} target="_blank" rel="noopener noreferrer">{item.label}</a>:
   <Link className="omx-ad-link" to={item.href}>{item.label}</Link>)}
 </div>;
}
