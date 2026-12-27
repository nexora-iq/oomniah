import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {ChevronLeft,ChevronRight,Maximize2,Minus,Pause,Play,Plus,RotateCcw,RotateCw,X} from 'lucide-react';
import type {GiftImage} from '../media/types';
import type {ThemeAudio} from './audio';
import {prop} from './story';

function clock(value:number){
 const seconds=Math.floor(Number.isFinite(value)?Math.max(0,value):0);
 return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}

export function SongCard({audio,state}:{audio:ThemeAudio;state:string}){
 const [time,setTime]=useState(0),[duration,setDuration]=useState(0);
 const [drag,setDrag]=useState<number|null>(null);
 const dragging=useRef(false);
 useEffect(()=>{
  const sync=()=>{
   const length=audio.duration();
   setDuration(Number.isFinite(length)?Math.max(0,length):0);
   const current=audio.current();
   setTime(Number.isFinite(current)?Math.max(0,current):0);
  };
  sync();
  const interval=window.setInterval(sync,300);
  return ()=>clearInterval(interval);
 },[audio]);
 const seek=(value:number)=>{audio.seek(value);setTime(value);};
 const shown=Math.min(drag??time,duration);
 return <section className="kv-song" aria-label="أغنية الهدية">
  <h2 className="kv-sr">أغنيتنا</h2>
  <label className="kv-timeline">
   <span className="kv-sr">موضع الأغنية</span>
   <input type="range" min={0} max={duration||1} step=".1" value={shown} disabled={!duration}
    onChange={event=>{const value=Number(event.currentTarget.value);if(dragging.current)setDrag(value);else seek(value);}}
    onPointerDown={event=>{dragging.current=true;setDrag(Number(event.currentTarget.value));}}
    onPointerUp={event=>{if(dragging.current)seek(Number(event.currentTarget.value));dragging.current=false;setDrag(null);}}
    onPointerCancel={()=>{dragging.current=false;setDrag(null);}} onBlur={()=>{dragging.current=false;setDrag(null);}}/>
   <span className="kv-track-time"><span aria-label="الوقت الحالي">{clock(shown)}</span><span aria-label="المدة">{duration?clock(duration):'—'}</span></span>
  </label>
  <div className="kv-transport">
   <button type="button" aria-label="إرجاع 10 ثوانٍ" disabled={!duration} onClick={()=>seek(Math.max(0,audio.current()-10))}><RotateCcw size={17}/><small>10</small></button>
   <button type="button" aria-label={state==='playing'?'إيقاف الأغنية':'تشغيل الأغنية'} disabled={state==='preparing'} className="kv-play" onClick={()=>audio.toggle()}>{state==='playing'?<Pause size={21}/>:<Play size={21}/>}</button>
   <button type="button" aria-label="تقديم 10 ثوانٍ" disabled={!duration} onClick={()=>seek(Math.min(duration,audio.current()+10))}><RotateCw size={17}/><small>10</small></button>
  </div>
 </section>;
}

export function orderedPhotos(images:readonly GiftImage[]){
 return images.slice().filter(image=>{
  try{
   const url=new URL(image.url,location.href);
   return !url.username&&!url.password&&(url.protocol==='https:'||
    (url.origin===location.origin&&(url.protocol==='http:'||(url.protocol==='blob:'&&url.hash==='#preview.png'))));
  }catch{return false;}
 }).sort((a,b)=>a.order-b.order);
}

function FullPhoto({image,alt,onClose}:{image:GiftImage;alt:string;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [zoom,setZoom]=useState(1);
 useEffect(()=>{
  const modal=dialog.current;
  modal?.showModal();
  return ()=>modal?.close();
 },[]);
 return <dialog ref={dialog} className="kv-dialog kv-full-photo" aria-label="تكبير الصورة"
  onCancel={event=>{event.preventDefault();onClose();}}>
  <div className="kv-dialog-toolbar">
   <button type="button" autoFocus aria-label="إغلاق الصورة" onClick={onClose}><X/></button>
   <button type="button" aria-label="تصغير" disabled={zoom<=1} onClick={()=>setZoom(value=>value-.5)}><Minus/></button>
   <button type="button" aria-label="تكبير" disabled={zoom>=3} onClick={()=>setZoom(value=>value+.5)}><Plus/></button>
  </div>
  <div className="kv-zoom-scroll" dir="ltr"><img style={{width:(zoom*100)+'%'}} src={image.url} referrerPolicy="no-referrer" alt={alt}/></div>
 </dialog>;
}


export function Album({images}:{images:readonly GiftImage[]}){
 const [page,setPage]=useState(0),[zoom,setZoom]=useState<GiftImage>();
 const start=useRef<{id:number;x:number;y:number}|null>(null);
 const swiped=useRef(false);
 const total=Math.ceil(images.length/2);
 const spread=images.slice(2*page,2*page+2);
 function move(delta:number){
  if(total>1)setPage(value=>(value+delta+total)%total);
 }
 function gestureEnd(event:PointerEvent<HTMLElement>){
  const from=start.current;
  start.current=null;
  if(!from||from.id!==event.pointerId)return;
  const dx=event.clientX-from.x;
  if(Math.abs(dx)<40||Math.abs(dx)<=Math.abs(event.clientY-from.y))return;
  swiped.current=true;
  move(dx<0?1:-1);
 }
 return <section className="kv-album" aria-label="ألبوم الذكريات" onKeyDown={event=>{
  if(zoom)return;
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();move(event.key==='ArrowLeft'?1:-1);}
 }}>
  <div className="kv-book" dir="rtl" onPointerDown={event=>{
   if(event.button!==0||!event.isPrimary)return;
   swiped.current=false;
   start.current={id:event.pointerId,x:event.clientX,y:event.clientY};
  }} onPointerUp={gestureEnd} onPointerCancel={()=>{start.current=null;swiped.current=false;}}>
   <img className="kv-book-paper" src={prop('album-open')} alt="" width="554" height="346" draggable={false}/>
   <img className="kv-book-cover" src={prop('album-closed')} alt="" draggable={false}/>
   <div className="kv-spread" key={page} data-single={spread.length===1||undefined}>
    {spread.map((image,index)=><BookPhoto key={image.id} image={image} number={page*2+index+1} onZoom={eventDetail=>{
     if(swiped.current&&eventDetail){swiped.current=false;return;}
     setZoom(image);
    }}/>)}
   </div>
  </div>
  {total>1&&<div className="kv-album-nav">
   <button type="button" aria-label="الصفحة السابقة" onClick={()=>move(-1)}><ChevronRight size={18}/></button>
   <span dir="ltr" aria-live="polite">{page+1} / {total}</span>
   <button type="button" aria-label="الصفحة التالية" onClick={()=>move(1)}><ChevronLeft size={18}/></button>
  </div>}
  {zoom&&<FullPhoto image={zoom} alt={zoom.alt||'صورة الهدية '+(images.indexOf(zoom)+1)} onClose={()=>setZoom(undefined)}/>}
 </section>;
}

function BookPhoto({image,number,onZoom}:{image:GiftImage;number:number;onZoom:(eventDetail:number)=>void}){
 const [failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 const alt=image.alt||'صورة الهدية '+number;
 if(failed)return <div className="kv-photo-error"><button type="button" onClick={()=>{setFailed(false);setAttempt(n=>n+1);}}>أعد تحميل الصورة</button></div>;
 return <button className="kv-album-photo" type="button" aria-label={'كبّر '+alt} onClick={event=>onZoom(event.detail)}>
  <img key={attempt} src={image.url} alt={alt} referrerPolicy="no-referrer" draggable={false} onError={()=>setFailed(true)}/>
  <Maximize2 className="kv-enlarge" size={17} aria-hidden="true"/>
 </button>;
}
