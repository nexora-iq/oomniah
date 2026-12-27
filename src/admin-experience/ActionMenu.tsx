import {useEffect,useId,useRef,type ReactNode} from 'react';
import {Ellipsis} from 'lucide-react';
import './actionMenu.css';

export default function ActionMenu({label,children}:{label:string;children:ReactNode}){
 const id=useId(),anchor=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const menu=panel.current,button=anchor.current;
  if(!menu||!button)return;
  function place(){
   if(!menu?.matches(':popover-open')||!button)return;
   const box=button.getBoundingClientRect();
   const width=document.documentElement.clientWidth,height=window.innerHeight,gap=8;
   if(box.bottom<0||box.top>height){menu.hidePopover();return;}
   menu.style.maxHeight='';
   const down=height-box.bottom-gap,up=box.top-gap,openBelow=down>=menu.scrollHeight+gap||down>=up;
   menu.style.maxHeight=Math.max(0,(openBelow?down:up)-gap)+'px';
   menu.style.top=(openBelow?box.bottom+gap:Math.max(gap,box.top-gap-menu.offsetHeight))+'px';
   menu.style.left=Math.max(gap,Math.min(width-gap-menu.offsetWidth,box.right-menu.offsetWidth))+'px';
  }
  function escape(event:KeyboardEvent){
   if(event.key!=='Escape'||!menu?.matches(':popover-open'))return;
   event.preventDefault();menu.hidePopover();button?.focus();
  }
  menu.addEventListener('toggle',place);
  window.addEventListener('keydown',escape);
  window.addEventListener('resize',place);
  window.addEventListener('scroll',place,true);
  return()=>{
   menu.removeEventListener('toggle',place);
   window.removeEventListener('keydown',escape);
   window.removeEventListener('resize',place);
   window.removeEventListener('scroll',place,true);
  };
 },[]);
 return <div className="adm-action-anchor">
  <button className="ap-icon" ref={anchor} type="button" aria-label={label} popoverTarget={id}><Ellipsis size={21}/></button>
  <div className="adm-action-panel" id={id} ref={panel} popover="auto" role="group" aria-label={label}
   onClick={event=>{
    const action=(event.target as Element).closest('a,button');
    if(action&&event.currentTarget.contains(action))event.currentTarget.hidePopover();
   }}>{children}</div>
 </div>;
}
