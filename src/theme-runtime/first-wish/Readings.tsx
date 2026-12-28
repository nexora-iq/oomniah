import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {ChevronLeft,ChevronRight,ImageOff,X} from 'lucide-react';
import type {GiftImage} from '../media/types';
import {textLines} from '../giftKeepsake';
import {AlbumPhoto} from './SceneObjects';
import {wishPage,type WishFraming} from './story';
import {albumPlane} from './albumPlane';
import TypedLines from './TypedLines';

export function WishDialog({label,close,children}:{label:string;close:()=>void;children:ReactNode}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const node=dialog.current;
  const previous=document.activeElement;
  if(node&&!node.open)node.showModal();
  return()=>{node?.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};
 },[]);
 return <dialog ref={dialog} className="fw-dialog" dir="rtl" aria-label={label}
  onCancel={event=>{event.preventDefault();close();}} onClick={event=>{if(event.target===event.currentTarget)close();}}>
  <div className="fw-dialog-inner">
   <button className="fw-close" type="button" aria-label="إغلاق" onClick={close}><X size={20}/></button>
   {children}
  </div>
 </dialog>;
}

export function Letter({message,sender,recipient,finishLabel,finish}:{
 message:string;sender:string;recipient:string;finishLabel:string;finish:()=>void;
}){
 const panel=useRef<HTMLDivElement>(null);
 const [display,setDisplay]=useState({width:0,perPage:9,font:'400 22px "First Wish Naskh"'});
 const [anchor,setAnchor]=useState(0),[skip,setSkip]=useState(false),[read,setRead]=useState(false);
 useLayoutEffect(()=>{
  const body=panel.current;if(!body)return;
  function measure(){
   if(!body)return;
   const style=getComputedStyle(body),line=Number.parseFloat(style.lineHeight)||29;
   setDisplay({width:body.clientWidth,perPage:Math.max(1,Math.floor(body.clientHeight/line)),font:style.fontWeight+' '+style.fontSize+' '+style.fontFamily});
  }
  const resize=new ResizeObserver(measure);
  resize.observe(body);measure();
  return()=>resize.disconnect();
 },[]);
 const lines=useMemo(()=>{
  const ctx=document.createElement('canvas').getContext('2d');
  if(!ctx||!message||!display.width)return [''];
  ctx.font=display.font;
  return textLines(ctx,message,display.width);
 },[message,display.font,display.width]);
 const pages=wishPage(lines,display.perPage);
 let offset=0;
 const pageStarts=pages.map(lines=>{
  const start=offset;
  for(const line of lines){
   if(line){
    const position=message.indexOf(line,offset);
    if(position!==-1)offset=position+line.length;
   }else if(message[offset]==='\r')offset+=2;
   else if(message[offset]==='\n')offset++;
  }
  return start;
 });
 const index=Math.max(0,pageStarts.findLastIndex(start=>start<=anchor));
 function turn(next:number){setSkip(false);setRead(false);setAnchor(pageStarts[next]);}
 return <section className="fw-letter-reader" aria-label="رسالة الهدية" dir="rtl">
  <header><span aria-hidden="true">❦</span><h2>{recipient?<>إلى <bdi>{recipient}</bdi></>:'أول رسالة'}</h2></header>
  <div ref={panel} className="fw-letter-ink" onClick={()=>setSkip(true)}>
   {!!display.width&&<TypedLines key={index} lines={pages[index]} skip={skip||read} onComplete={()=>setRead(true)}/>}
  </div>
  <footer>
   {sender&&<p className="fw-signature">من <bdi>{sender}</bdi></p>}
   <div className="fw-page-controls">
    {pages.length>1&&<>
     <button type="button" aria-label="الصفحة السابقة" disabled={!index} onClick={()=>turn(index-1)}><ChevronRight size={18}/></button>
     <output dir="ltr">{index+1} / {pages.length}</output>
    </>}
    {!read?<button type="button" onClick={()=>setSkip(true)}>إكمال النص</button>:
     index+1<pages.length?<button type="button" onClick={()=>turn(index+1)}>الصفحة التالية <ChevronLeft size={18}/></button>:
     <button className="fw-small-confirm" type="button" onClick={finish}><i aria-hidden/>{finishLabel}</button>}
   </div>
  </footer>
 </section>;
}

export function Album({photos,enabled,framing,prompt,finishLabel,finish,controlsTarget}:{
 photos:readonly GiftImage[];enabled:boolean;framing:WishFraming;prompt:string;finishLabel:string;finish:()=>void;controlsTarget:HTMLElement|null;
}){
 const [page,setPage]=useState(0),[full,setFull]=useState(false);
 const [turning,setTurning]=useState<{from:number;direction:number}>();
 const [lastSeen,setLastSeen]=useState(false),[shown,setShown]=useState<string>();
 const [failed,setFailed]=useState<string>();
 const plane=useRef<HTMLDivElement>(null);
 const [frame,setFrame]=useState({width:0,height:0});
 const gesture=useRef<{id:number;x:number;y:number}|undefined>(undefined);
 const timer=useRef(0),swiped=useRef(false);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 useLayoutEffect(()=>{
  const plate=plane.current?.parentElement;
  if(!plate)return;
  function resize(){if(plate)setFrame({width:plate.offsetWidth,height:plate.offsetHeight});}
  const observer=new ResizeObserver(resize);
  observer.observe(plate);resize();
  return()=>observer.disconnect();
 },[]);
 const photo=photos[page];
 useEffect(()=>{
  if(page!==photos.length-1||!photo||(shown!==photo.url&&failed!==photo.url))return;
  const viewed=window.setTimeout(()=>setLastSeen(true),580);
  return()=>clearTimeout(viewed);
 },[page,photos.length,photo,shown,failed]);
 if(!photo)return null;
 function turn(step:number){
  if(!enabled||page+step<0||page+step>=photos.length)return;
  clearTimeout(timer.current);
  setTurning({from:page,direction:step});setPage(page+step);
  timer.current=window.setTimeout(()=>setTurning(undefined),matchMedia('(prefers-reduced-motion: reduce)').matches?160:560);
 }
 return <>
  <div className="fw-album-swipe" ref={plane} style={albumPlane(framing,frame.width,frame.height)}
   role="group" aria-label="ألبوم الصور" tabIndex={enabled?0:-1}
   onPointerDown={event=>{
    if(!enabled||event.button!==0)return;
    swiped.current=false;gesture.current={id:event.pointerId,x:event.clientX,y:event.clientY};
   }}
   onPointerMove={event=>{
    const start=gesture.current;
    if(start?.id!==event.pointerId||event.currentTarget.hasPointerCapture(event.pointerId))return;
    if(Math.abs(event.clientX-start.x)>14&&Math.abs(event.clientX-start.x)>Math.abs(event.clientY-start.y)*1.25){
     event.currentTarget.setPointerCapture(event.pointerId);
    }
   }}
   onPointerUp={event=>{
    const start=gesture.current;gesture.current=undefined;
    if(start?.id!==event.pointerId)return;
    const x=event.clientX-start.x,y=event.clientY-start.y;
    if(Math.abs(x)>35&&Math.abs(x)>Math.abs(y)*1.25){
     swiped.current=true;turn(x>0?1:-1);
    }
   }}
   onPointerCancel={()=>{gesture.current=undefined;}}
   onKeyDown={event=>{
    if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
     event.preventDefault();turn(event.key==='ArrowRight'?1:-1);
    }
   }}>
   <div className="fw-flip-page" key={page}>
    {enabled?<AlbumPhoto src={photo.url} failed={failed===photo.url} fail={()=>setFailed(photo.url)}
     admit={()=>setShown(photo.url)} retry={()=>setFailed(undefined)} label={'تكبير الصورة '+(page+1)}
     show={()=>{if(!swiped.current)setFull(true);}}/>:
     <img className="fw-album-photo" src={photo.url} alt="" draggable={false} referrerPolicy="no-referrer"/>}
   </div>
   {turning&&<div className="fw-flip-page fw-turning-sheet" key={turning.from+':'+turning.direction} data-direction={turning.direction} aria-hidden="true">
    <img className="fw-album-photo" src={photos[turning.from].url} alt="" draggable={false} referrerPolicy="no-referrer"/>
   </div>}
  </div>
  {enabled&&controlsTarget&&createPortal(<div className="fw-album-controls">
   {photos.length>1&&page===0&&!lastSeen&&<span className="fw-album-prompt">{prompt}</span>}
   <div className="fw-page-controls" dir="rtl">
    {photos.length>1&&<button type="button" aria-label="الصورة السابقة" disabled={page===0} onClick={()=>turn(-1)}><ChevronRight size={20}/></button>}
    <output dir="ltr">{page+1} / {photos.length}</output>
    {photos.length>1&&<button type="button" aria-label="الصورة التالية" disabled={page+1===photos.length} onClick={()=>turn(1)}><ChevronLeft size={20}/></button>}
   </div>
   {lastSeen&&page===photos.length-1&&<button className="fw-small-confirm" type="button" onClick={finish}><i aria-hidden/>{finishLabel}</button>}
  </div>,controlsTarget)}
  {full&&<WishDialog label={'الصورة '+(page+1)} close={()=>setFull(false)}>
   {failed===photo.url?<p><ImageOff aria-hidden/> تعذّر عرض الصورة.</p>:
    <img className="fw-full-photo" src={photo.url} alt={'ذكرى '+(page+1)} referrerPolicy="no-referrer" onError={()=>setFailed(photo.url)}/>}
  </WishDialog>}
 </>;
}
