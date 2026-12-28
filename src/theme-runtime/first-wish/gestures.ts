import {useEffect,useRef,useState,type KeyboardEvent,type MouseEvent,type PointerEvent} from 'react';
import {advanceHold,holdMillis,ribbonDistance} from './story';

const isAction=(event:KeyboardEvent)=>event.key===' '||event.key==='Enter';

export function useWishHold(enabled:boolean,finish:()=>void){
 const [elapsed,setElapsed]=useState(0);
 const accumulated=useRef(0),start=useRef<number|undefined>(undefined),frame=useRef(0);
 const owner=useRef<number|'keyboard'|undefined>(undefined);
 const finishRef=useRef(finish);
 finishRef.current=finish;
 function stop(now=performance.now(),allowComplete=false){
  cancelAnimationFrame(frame.current);
  if(start.current===undefined)return;
  const total=advanceHold(accumulated.current,now-start.current);
  accumulated.current=allowComplete?total:Math.min(holdMillis-1,total);
  start.current=undefined;
  owner.current=undefined;
  setElapsed(accumulated.current);
  if(allowComplete&&total>=holdMillis)finishRef.current();
 }
 function begin(input:number|'keyboard'){
  if(!enabled||document.hidden||owner.current!==undefined||accumulated.current>=holdMillis)return;
  owner.current=input;
  start.current=performance.now();
  function tick(now:number){
   if(start.current===undefined||document.hidden){stop(now);return;}
   const next=advanceHold(accumulated.current,now-start.current);
   setElapsed(next);
   if(next>=holdMillis){
    stop(now,true);
   }else frame.current=requestAnimationFrame(tick);
  }
  frame.current=requestAnimationFrame(tick);
 }
 useEffect(()=>{
  const pause=()=>stop();
  const visibility=()=>{if(document.hidden)pause();};
  const release=(event:globalThis.PointerEvent)=>{if(owner.current===event.pointerId)stop(performance.now(),!document.hidden);};
  const cancel=(event:globalThis.PointerEvent)=>{if(owner.current===event.pointerId)stop();};
  window.addEventListener('blur',pause);
  window.addEventListener('pagehide',pause);
  window.addEventListener('pointerup',release,true);
  window.addEventListener('pointercancel',cancel,true);
  document.addEventListener('visibilitychange',visibility);
  return()=>{
   cancelAnimationFrame(frame.current);
   window.removeEventListener('blur',pause);
   window.removeEventListener('pagehide',pause);
   window.removeEventListener('pointerup',release,true);
   window.removeEventListener('pointercancel',cancel,true);
   document.removeEventListener('visibilitychange',visibility);
  };
 },[]);
 useEffect(()=>{if(!enabled)stop();},[enabled]);
 return {elapsed,control:{
  onPointerDown(event:PointerEvent<HTMLButtonElement>){
   if(!enabled||!event.isPrimary||event.button!==0||owner.current!==undefined)return;
   event.preventDefault();
   try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* Window-level release still stops the hold. */}
   begin(event.pointerId);
  },
  onContextMenu(event:MouseEvent){event.preventDefault();},
  onDragStart(event:MouseEvent){event.preventDefault();},
  onPointerUp(event:PointerEvent){if(owner.current===event.pointerId)stop(performance.now(),!document.hidden);},
  onPointerCancel(event:PointerEvent){if(owner.current===event.pointerId)stop();},
  onLostPointerCapture(event:PointerEvent){if(owner.current===event.pointerId)stop();},
  onKeyDown(event:KeyboardEvent){if(isAction(event)){event.preventDefault();if(!event.repeat)begin('keyboard');}},
  onKeyUp(event:KeyboardEvent){if(isAction(event)){event.preventDefault();if(owner.current==='keyboard')stop(performance.now(),!document.hidden);}},
  onBlur(){if(owner.current==='keyboard')stop();},
 }};
}

export function useWishDrag(enabled:boolean,finish:()=>void,vertical=false){
 const [travel,setTravel]=useState({x:0,y:0,ratio:0});
 const pointer=useRef<{id:number;x:number;y:number;limit:number}|undefined>(undefined);
 const committed=useRef(false);
 const reset=()=>{
  pointer.current=undefined;
  if(!committed.current)setTravel({x:0,y:0,ratio:0});
 };
 function update(event:PointerEvent){
  const initial=pointer.current;
  if(initial?.id!==event.pointerId||committed.current)return 0;
  const x=event.clientX-initial.x,y=event.clientY-initial.y;
  const distance=vertical?Math.max(0,-y):Math.hypot(x,y);
  const ratio=Math.min(1,distance/initial.limit);
  setTravel({x,y,ratio});
  return ratio;
 }
 function complete(){
  if(!enabled||committed.current)return;
  committed.current=true;
  setTravel(previous=>({...previous,ratio:1}));
  finish();
 }
 return {travel,control:{
  onPointerDown(event:PointerEvent<HTMLButtonElement>){
   if(!enabled||pointer.current||event.button!==0)return;
   event.currentTarget.setPointerCapture(event.pointerId);
   const span=Math.min(event.currentTarget.clientWidth,window.innerWidth*.68);
   pointer.current={id:event.pointerId,x:event.clientX,y:event.clientY,limit:ribbonDistance(span)};
  },
  onPointerMove:update,
  onPointerUp(event:PointerEvent){if(update(event)>=1)complete();reset();},
  onPointerCancel:reset,onLostPointerCapture:reset,
  onClick(event:MouseEvent){if(event.detail===0)complete();},
 }};
}
