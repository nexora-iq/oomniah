import {useEffect,useId,useRef,useState,type KeyboardEvent} from 'react';
import {Check,ChevronDown} from 'lucide-react';
import {pickerPopover,useFieldPopup} from '../../admin-experience/useFieldPopup';

type Item={value:string;label:string;detail?:string};
export default function WebsiteChoice({label,options,value,onChange,disabled=false,cards=false}:{
 label:string;options:Item[];value:string;onChange:(value:string)=>void;disabled?:boolean;cards?:boolean;
}){
 const [open,setOpen]=useState(false),[active,setActive]=useState(0);
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),id=useId();
 const listRef=useRef<HTMLDivElement>(null);
 useFieldPopup(open,listRef,trigger,{minWidth:170,maxHeight:330});
 const selected=options.findIndex(option=>option.value===value);
 function close(){setOpen(false);trigger.current?.focus();}
 function show(){
  setActive(Math.max(0,selected));setOpen(true);
 }
 function choose(index:number){
  const item=options[index];
  if(item)onChange(item.value);
  close();
 }
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
  document.addEventListener('pointerdown',outside);
  return()=>document.removeEventListener('pointerdown',outside);
 },[open]);
 useEffect(()=>{
  if(!open)return;
  const list=listRef.current;
  const item=list?.querySelector<HTMLDivElement>('[data-active=true]');
  if(!list||!item)return;
  const offset=item.offsetTop,end=offset+item.offsetHeight;
  if(offset<list.scrollTop)list.scrollTop=offset;
  else if(end>list.scrollTop+list.clientHeight)list.scrollTop=end-list.clientHeight;
 },[active,open]);
 function key(event:KeyboardEvent<HTMLButtonElement>){
  if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();close();return;}
  if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
   event.preventDefault();
   if(!open){show();return;}
   setActive(index=>event.key==='Home'?0:event.key==='End'?options.length-1:
    Math.max(0,Math.min(options.length-1,index+(event.key==='ArrowDown'?1:-1))));
  }
  if(open&&['Enter',' '].includes(event.key)){event.preventDefault();choose(active);}
 }
 return <div ref={root} className="of-choice" data-cards={cards||undefined} onBlur={event=>{if(event.relatedTarget instanceof Node&&!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}>
  <span id={id+'-label'} className="of-field-label">{label}</span>
  <button ref={trigger} type="button" role="combobox" disabled={disabled} aria-expanded={open} aria-haspopup="listbox"
   aria-controls={open?id+'-list':undefined} aria-labelledby={id+'-label '+id+'-value'}
   aria-activedescendant={open?id+'-'+active:undefined} onKeyDown={key} onClick={()=>open?close():show()}>
   <span id={id+'-value'}>{options[selected]?.label??'اختر'}{options[selected]?.detail&&<bdi>{options[selected].detail}</bdi>}</span><ChevronDown size={16} aria-hidden="true"/>
  </button>
  {open&&<div className="of-choice-list" ref={listRef} popover={pickerPopover} data-cards={cards||undefined} id={id+'-list'} role="listbox" aria-labelledby={id+'-label'}>
   {options.map((item,index)=><div key={item.value} role="option" id={id+'-'+index} aria-selected={index===selected} data-active={index===active}
    onPointerDown={event=>{if(event.pointerType==='mouse')event.preventDefault();}} onClick={()=>choose(index)}><span>{item.label}{item.detail&&<bdi>{item.detail}</bdi>}</span>{index===selected&&<Check size={16} aria-hidden="true"/>}</div>)}
  </div>}
 </div>;
}
