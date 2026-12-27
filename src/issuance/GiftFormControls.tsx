import {useId,useState,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,CalendarDays,ChevronDown,Image,UserRound,X} from 'lucide-react';
import {Modal} from '../admin-experience/ui';
import type {DirectPhoto} from '../operations/DirectPhotos';
import type {Plan} from '../pricing/catalog';
import './gift-form-controls.css';

type TextProps={label:string;value:string;onChange:(value:string)=>void;name?:string;required?:boolean;maxLength?:number;disabled?:boolean;invalid?:boolean};
export function FloatingField({label,value,onChange,invalid,...rest}:TextProps){
 const id=useId();
 return <label className="om-floating" htmlFor={id}><input id={id} value={value} onChange={event=>onChange(event.target.value)} placeholder=" " aria-invalid={invalid||undefined} {...rest}/><span>{label}{rest.required?' *':''}</span></label>;
}

export function GenderChoice({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const id=useId();
 return <fieldset className="om-gender"><legend>جنس المستلم</legend>
  {[['female','أنثى'],['male','ذكر']].map(([key,label])=><label key={key} data-active={key===value}><input type="radio" name={id} value={key} checked={value===key} onChange={()=>onChange(key)}/><UserRound size={18}/>{label}</label>)}
 </fieldset>;
}

export function GiftMessage({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const [open,setOpen]=useState(false),id=useId();
 return <div className="om-message-input"><label className="om-floating" htmlFor={id}><textarea name="message" id={id} rows={5} value={value} maxLength={50000} onChange={event=>onChange(event.target.value)} placeholder=" "/><span>الرسالة</span></label>
  <div><small>{value.length.toLocaleString('ar-IQ')} / 50,000</small>{value&&<button type="button" className="aw-text-button" onClick={()=>setOpen(true)}>معاينة الرسالة</button>}</div>
  {open&&<Modal dismissOnBackdrop title="معاينة الرسالة" onClose={()=>setOpen(false)}><p className="om-message-preview" dir="auto">{value}</p></Modal>}
 </div>;
}

export function ChoiceDialog({label,value,options,onChange,icon,wide=false,placeholder='اختر',disabled=false}:{
 label:string;value:string;options:{value:string;label:string;detail?:string;icon?:ReactNode}[];onChange:(value:string)=>void;icon?:ReactNode;wide?:boolean;placeholder?:string;disabled?:boolean;
}){
 const [open,setOpen]=useState(false),choice=options.find(option=>option.value===value);
 return <><button type="button" className="om-choice-trigger" aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(true)}>
  {icon}<span><small>{label}</small><strong>{choice?.label??placeholder}</strong></span>{choice?.detail&&<bdi>{choice.detail}</bdi>}<ChevronDown size={18}/>
 </button>{open&&<Modal dismissOnBackdrop title={label} wide={wide} center sheet={!wide} onClose={()=>setOpen(false)}>
  {options.length?<div className={'om-choice-options'+(wide?' om-choice-grid':'')}>{options.map(option=><button type="button" key={option.value} aria-pressed={option.value===value}
   onClick={()=>{onChange(option.value);setOpen(false);}}>{option.icon}<span>{option.label}</span>{option.detail&&<small>{option.detail}</small>}</button>)}</div>:<p>لا توجد خيارات متاحة حالياً.</p>}
 </Modal>}</>;
}

export function PackageChoice({plans,value,onChange,free=false}:{plans:Pick<Plan,'code'|'label'|'amount_iqd'>[];value:string;onChange:(value:string)=>void;free?:boolean}){
 return <ChoiceDialog label="اختيار الباقة" placeholder="حدد مدة الهدية" wide icon={<CalendarDays size={21}/>} value={value} onChange={onChange}
  options={plans.map(plan=>({value:plan.code,label:plan.label,detail:free?'مجاناً':Number(plan.amount_iqd).toLocaleString('ar-IQ')+' د.ع'}))}/>;
}

export function GiftPhotoOrder({photos,move,remove,busy}:{photos:DirectPhoto[];move:(id:string,delta:number)=>void;remove:(photo:DirectPhoto)=>void;busy:boolean}){
 const [preview,setPreview]=useState<DirectPhoto>();
 return <><ol className="om-photo-order">{photos.map((photo,index)=><li key={photo.id}><button className="om-photo-preview" type="button" onClick={()=>setPreview(photo)} aria-label={'معاينة صورة '+(index+1)}><img src={photo.preview} alt=""/><span><Image size={14}/> {index+1}</span></button>
  <div><button type="button" aria-label="تقديم الصورة" disabled={busy||index===0} onClick={()=>move(photo.id,-1)}><ArrowUp size={17}/></button><button type="button" aria-label="تأخير الصورة" disabled={busy||index===photos.length-1} onClick={()=>move(photo.id,1)}><ArrowDown size={17}/></button><button type="button" aria-label="إزالة الصورة" disabled={busy} onClick={()=>remove(photo)}><X size={17}/></button></div></li>)}</ol>
  {preview&&<Modal dismissOnBackdrop title="معاينة الصورة" onClose={()=>setPreview(undefined)}><img className="om-full-photo" src={preview.preview} alt="معاينة صورة الهدية"/></Modal>}</>;
}
