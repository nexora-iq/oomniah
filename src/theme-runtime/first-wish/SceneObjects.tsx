import {useState,type CSSProperties,type ReactNode} from 'react';
import {brandLogo} from '../../brand/assets';
import {FIRST_WISH_YEAR} from '../../theme-management/firstWish';
import {countdown,holdMillis,sceneImage,shotAsset,wishAsset,type WishFraming,type WishScene} from './story';
import {useWishDrag,useWishHold} from './gestures';

const particles=Array.from({length:36},(_,index)=>({
 left:`${(index*37+9)%100}%`,
 delay:`-${(index*19)%110/10}s`,
 duration:`${5+(index*7)%88/10}s`,
 size:`${index%5===0?5:1+index%3}px`,
 opacity:.27+(index%7)*.09,
}));

function Snow({area='outdoors'}:{area?:'outdoors'|'glass'|'window'}){
 return <div className={'fw-snow fw-snow-'+area} aria-hidden="true">
  {particles.slice(0,area==='outdoors'?36:18).map((part,index)=><i key={index} style={{
   left:part.left,animationDelay:part.delay,animationDuration:part.duration,
   width:part.size,height:part.size,opacity:part.opacity,
  }}/>)}
 </div>;
}

function Burst({window=false}:{window?:boolean}){
 return <div className={window?'fw-bursts fw-window-bursts':'fw-bursts'} aria-hidden="true">
  {[0,1,2].map(burst=><div key={burst} style={{
   '--burst-x':`${[32,68,51][burst]}%`,'--burst-y':`${[36,26,57][burst]}%`,'--burst-delay':`${burst*.27}s`,
  } as CSSProperties}>{Array.from({length:14},(_,ray)=><i key={ray} style={{
   '--ray':`${ray*360/14}deg`,'--reach':`${26+(ray*13+burst*11)%27}px`,
   '--spark':burst===1?'#ff785b':'#ffce70',
  } as CSSProperties}/>)}</div>)}
 </div>;
}

type Props={ready:boolean;complete:()=>void;children?:ReactNode;label:string};
export function ActionCue({children}:{children:ReactNode}){
 return <div className="fw-cue" aria-hidden="true"><i/><span>{children}</span></div>;
}

export function Door({ready,complete,label,framing}:Props&{framing:WishFraming}){
 return <>
  <Snow/>
  <div className="fw-smoke" aria-hidden="true"><i/><i/><i/></div>
  <div className="fw-door-opening" aria-hidden="true">
   <img className="fw-door-interior" src={sceneImage('tree',framing)} alt=""/>
  </div>
  <div className="fw-door-panel fw-layer" aria-hidden="true" style={{backgroundImage:`url(${sceneImage('door',framing)})`}}/>
  <div className="fw-threshold-glow" aria-hidden="true"/>
  <button className="fw-hit fw-hit-door" aria-label={label} disabled={!ready} onClick={complete}/>
 </>;
}

export function Tree({ready,complete,label,recipient}:{recipient:string}&Props){
 return <>
  <div className="fw-tree-shade" aria-hidden="true"/>
  <div className="fw-tree-light" aria-hidden="true">{Array.from({length:24},(_,index)=><i key={index} style={{
   '--light-y':`${13+3.4*index}%`,
   '--light-x':`${50+(index%2?-1:1)*(2+(index*23)%Math.max(3,Math.floor(index*1.6)))}%`,
   '--light-delay':`${index*.055}s`,
  } as CSSProperties}/>)}</div>
  <div className="fw-fire" aria-hidden="true"/>
  <span className="fw-star-glow" aria-hidden="true"/>
  <button className="fw-hit fw-hit-star" aria-label={label} disabled={!ready} onClick={complete}/>
  {recipient&&<div className="fw-ornament">
   <svg viewBox="0 0 160 148" aria-hidden="true"><defs><linearGradient id="fw-heart-light" x2="1" y2="1">
    <stop stopColor="#f48764"/><stop offset=".37" stopColor="#a81a26"/><stop offset="1" stopColor="#400912"/>
   </linearGradient></defs><path d="M80 137C54 112 9 84 9 45 9 6 55 0 80 36 105 0 151 6 151 45 151 84 106 112 80 137Z"
    fill="url(#fw-heart-light)" stroke="#d99756" strokeWidth="3"/></svg>
   <bdi>{recipient}</bdi>
  </div>}
 </>;
}

export function Box({ready,complete,label,sender,framing}:Props&{sender:string;framing:WishFraming}){
 const drag=useWishDrag(ready,complete);
 const dragging=drag.travel.ratio>0;
 const {x,y,ratio}=drag.travel;
 const travel={
  '--fw-pull-x':`${x*.58}px`,'--fw-pull-y':`${y*.53}px`,
  '--fw-pull-angle':`${x*.055}deg`,'--fw-ribbon-stretch':1+ratio*.17,
 } as CSSProperties;
 const ribbon={...travel,backgroundImage:`url(${sceneImage('box',framing)})`};
 return <>
  <img className="fw-layer fw-box-bare" data-show={dragging||undefined} src={shotAsset('box-bare',framing)} alt=""/>
  <img className="fw-layer fw-box-open" src={shotAsset('box-open',framing)} alt=""/>
  <div className="fw-layer fw-box-lid" aria-hidden="true" style={{backgroundImage:`url(${shotAsset('box-bare',framing)})`}}/>
  <div className="fw-layer fw-ribbon-loops" aria-hidden="true" data-show={dragging||undefined} style={ribbon}/>
  <div className="fw-layer fw-ribbon-tail" aria-hidden="true" data-show={dragging||undefined} style={ribbon}/>
  <div className="fw-layer fw-ribbon-front" aria-hidden="true" data-show={dragging||undefined} style={ribbon}/>
  {sender&&<div className="fw-sender-tag" style={travel}>
   <span>من <bdi>{sender}</bdi></span>
  </div>}
  <div className="fw-box-glow" aria-hidden="true"/>
  <div className="fw-fire" aria-hidden="true"/>
  <button className="fw-hit fw-hit-ribbon" aria-label={label} disabled={!ready} {...drag.control}/>
 </>;
}

export function Globe({ready,complete,label}:Props){
 const hold=useWishHold(ready,complete);
 return <>
  <Snow area="glass"/>
  <div className="fw-clock" aria-hidden="true"><i/><i/></div>
  <div className="fw-glass-celebration"><Burst/><bdi>{FIRST_WISH_YEAR}</bdi></div>
  <button className="fw-hit fw-hit-globe" aria-label={label} aria-describedby="fw-countdown" disabled={!ready} {...hold.control}/>
  {ready&&<span id="fw-countdown" className="fw-countdown" role="status" style={{'--hold':hold.elapsed/holdMillis} as CSSProperties}>
   {countdown(hold.elapsed)}
  </span>}
 </>;
}

export function Envelope({ready,complete,label,paperLabel,phase,onPull,framing}:Props&{
 paperLabel:string;phase:'closed'|'opening'|'open'|'reading';onPull:()=>void;framing:WishFraming;
}){
 const drag=useWishDrag(phase==='open',onPull,true);
 return <>
  {phase!=='closed'&&<>
   <div className="fw-envelope-pocket" aria-hidden="true"/>
   <div className="fw-pulled-paper" aria-hidden="true" style={{'--paper-pull':`${drag.travel.ratio*-83}px`} as CSSProperties}>
    <span>❦</span>
   </div>
   <div className="fw-envelope-front" aria-hidden="true"/>
   <div className="fw-layer fw-envelope-flap" aria-hidden="true" style={{backgroundImage:`url(${sceneImage('letter',framing)})`}}/>
  </>}
  <div className="fw-seal" aria-hidden="true" style={{backgroundImage:`url(${sceneImage('letter',framing)})`}}>
   <img src={brandLogo('mark','white')} alt=""/>
  </div>
  {phase==='closed'?<button className="fw-hit fw-hit-envelope" aria-label={label} disabled={!ready} onClick={complete}/>:
   <button className="fw-hit fw-hit-sheet" aria-label={paperLabel} disabled={phase!=='open'||!ready} {...drag.control}/>}
 </>;
}

export function FinaleDecoration({album}:{album:boolean}){
 return <>
  <Snow area="window"/>
  <Burst window/>
  {album&&<img className="fw-final-album" src={wishAsset('keepsake-album')} alt=""/>}
 </>;
}

export function ScenePicture({scene,framing}:{scene:WishScene;framing:WishFraming}){
 return <img className="fw-layer fw-picture" src={sceneImage(scene,framing)} alt="" draggable={false}/>;
}

export function AlbumPhoto({src,failed,fail,retry,label,show,admit}:{
 src:string;failed:boolean;fail:()=>void;retry:()=>void;label:string;show:()=>void;admit:()=>void;
}){
 const [resource,setResource]=useState(0);
 return failed?<button className="fw-album-photo fw-photo-error" onClick={()=>{setResource(count=>count+1);retry();}}>إعادة تحميل الصورة</button>:
  <button className="fw-album-photo" onClick={show} aria-label={label}>
   <img key={resource+src} src={src} alt="" draggable={false} referrerPolicy="no-referrer" onError={fail} onLoad={admit}/>
  </button>;
}
