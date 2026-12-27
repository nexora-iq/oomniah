import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowLeft,Check,PartyPopper,X} from 'lucide-react';
import {money,number} from './format';
import {useReducedMotion} from '../admin-experience/motion';
export function CountValue({value,currency=false,suffix=''}:{value:number|string;currency?:boolean;suffix?:string}){
 const target=Number(value),[display,setDisplay]=useState(0),current=useRef(0),started=useRef(false),reduced=useReducedMotion();
 useEffect(()=>{if(!Number.isSafeInteger(target))return;let frame=0;const from=started.current?current.current:0;started.current=true;
  if(reduced||document.hidden||from===target){current.current=target;setDisplay(target);return;}
  const start=performance.now();const tick=(at:number)=>{const p=Math.min(1,(at-start)/650),n=Math.round(from+(target-from)*(1-Math.pow(1-p,3)));current.current=n;setDisplay(n);if(p<1)frame=requestAnimationFrame(tick);};
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[target,reduced]);
 if(!Number.isSafeInteger(target))return <span className="aw-count">{currency?money(value):number(value)+suffix}</span>;
 const format=(n:number)=>currency?money(n):number(n)+suffix;
 return <span className="aw-count" aria-label={format(target)}><span aria-hidden="true">{format(reduced?target:display)}</span></span>;
}
export function Confetti(){return <span className="aw-confetti" aria-hidden="true">{Array.from({length:18},(_,i)=><i key={i} style={{'--i':i} as React.CSSProperties}/>)}</span>;}
export function SaleCelebration({profit,onClose,onOpen,orderId}:{profit:string;onClose:()=>void;onOpen:()=>void;orderId?:string}){
 useEffect(()=>{const t=setTimeout(onClose,6500);return()=>clearTimeout(t);},[onClose]);
 return <aside className="aw-sale-celebration" data-order={orderId} role="status"><Confetti/><button className="aw-icon" onClick={onClose} aria-label="إغلاق الاحتفال"><X/></button><span className="aw-celebration-check"><Check/></span><div><small>تم تأكيد الدفع</small><h2>أحسنت! هدية جديدة صنعتها</h2><p>تمت عملية البيع بنجاح.</p><span>أرباحك من هذه العملية</span><strong>+<CountValue value={profit} currency/></strong><button className="aw-text-button" onClick={onOpen}>تفاصيل العملية <ArrowLeft size={17}/></button></div><PartyPopper className="aw-party-icon"/></aside>;
}
export function WorkspaceSkeleton(){return <div className="aw-skeleton-board" role="status" aria-label="جارٍ تحميل مساحة الوكيل"><div className="aw-skeleton-line"/><div className="aw-skeleton-line short"/><div className="aw-skeleton-cards"><div/><div/></div><span className="aw-sr-only">جارٍ تحميل البيانات الحقيقية…</span></div>;}
export function SectionHeading({icon,title,detail,tone='blue'}:{icon:ReactNode;title:string;detail?:string;tone?:string}){return <div className="aw-section-heading" data-tone={tone}><span>{icon}</span><div><h2>{title}</h2>{detail&&<p>{detail}</p>}</div></div>;}
