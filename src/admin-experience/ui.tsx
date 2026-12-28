import {createPortal} from 'react-dom';
import {AdminAppearance} from './appearance';
import './premium.css';
import './experience10.css';
import './polish10.css';
import{useContext,useEffect,useId,useRef,useState,type ReactNode}from'react';import{X,LoaderCircle,ArrowUpLeft,Copy,MessageCircle,RefreshCw,Inbox}from'lucide-react';import{contactLinks}from'./model';
import{CountUp}from'./CountUp';
import{useReducedMotion}from'./motion';
import {AgentSessionRecheckContext} from '../authority/client';
export function Button({children,onClick,disabled=false,busy=false,kind='primary',type='button'}:{children:ReactNode;onClick?:()=>void;disabled?:boolean;busy?:boolean;kind?:'primary'|'quiet'|'danger'|'positive';type?:'button'|'submit'}){
  return <button type={type} className={'ap-button ap-'+kind} disabled={disabled||busy} aria-busy={busy||undefined} onClick={onClick}>{busy&&<LoaderCircle className="adm-spin" size={18}/>} {children}</button>;
}
export function Card({children,className='',entity}:{children:ReactNode;className?:string;entity?:string}){return <section data-entity={entity} className={'ap-card '+className}>{children}</section>;}
export function Metric({label,value,currency=false,tone='red',onClick}:{label:string;value:unknown;currency?:boolean;tone?:string;onClick?:()=>void}){const content=<><span className={'ap-metric-dot '+tone}/><span className="ap-metric-label">{label}</span><strong className="ap-number">{!currency&&typeof value==="string"&&value.trim()&&!/^-?\d+(\.\d+)?$/.test(value)?value:<CountUp value={value} currency={currency}/>}</strong>{onClick&&<ArrowUpLeft size={18}/>}</>;return onClick?<button className={'ap-card ap-metric '+tone} onClick={onClick}>{content}</button>:<article className={'ap-card ap-metric '+tone}>{content}</article>;}
export function Status({children,tone='neutral'}:{children:ReactNode;tone?:string}){return <span className={'ap-status '+tone}>{children}</span>;}
export function Loading(){return <div className="ap-skeleton" role="status" aria-label="جارٍ التحميل"><span/><span/><span/></div>;}
export function Empty({children='لا توجد بيانات لهذه الفترة.'}:{children?:ReactNode}){return <div className="ap-empty" role="status"><Inbox size={28}/><p>{children}</p></div>;}
export function ErrorState({message,retry}:{message:string;retry:()=>void}){return <div className="ap-error" role="alert"><span>{message}</span><Button kind="quiet" onClick={retry}><RefreshCw size={16}/>إعادة المحاولة</Button></div>;}
export function Modal({title,children,onClose,wide=false,closeDisabled=false,dismissOnBackdrop=false,fitContent=false,sheet=false,center=false,className='',footer}:{title:string;children:ReactNode;onClose:()=>void;wide?:boolean;closeDisabled?:boolean;dismissOnBackdrop?:boolean;fitContent?:boolean;sheet?:boolean;center?:boolean;className?:string;footer?:(close:()=>void)=>ReactNode}){
  const ref=useRef<HTMLDialogElement>(null),closing=useRef(false),backdrop=useRef(false);
  const timer=useRef<ReturnType<typeof setTimeout>>(undefined);
  const id=useId(),reduced=useReducedMotion(),appearance=useContext(AdminAppearance),verification=useContext(AgentSessionRecheckContext);
  useEffect(()=>{const dialog=ref.current,previous=document.activeElement;dialog?.showModal();return()=>{clearTimeout(timer.current);dialog?.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};},[]);
  function close(){
    if(closing.current||closeDisabled)return;
    closing.current=true;
    if(reduced){onClose();return;}
    ref.current?.setAttribute('data-closing','true');
    timer.current=setTimeout(onClose,190);
  }
  return createPortal(<dialog ref={ref} aria-labelledby={id} data-theme={appearance??undefined} className={'ap-dialog admin-premium adm-dialog'+(wide?' adm-dialog-wide':'')+(fitContent?' adm-dialog-fit':'')+(sheet?' adm-dialog-sheet':'')+(center?' adm-dialog-centered':'')+(className?' '+className:'')}
      onPointerDown={event=>{backdrop.current=event.target===event.currentTarget&&!event.currentTarget.querySelector('.adm-select [aria-expanded=true], .adm-date [aria-expanded=true]');}}
      onClick={event=>{if(dismissOnBackdrop&&backdrop.current&&event.target===event.currentTarget){
        const bounds=event.currentTarget.getBoundingClientRect();
        if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)close();
      }backdrop.current=false;}}
      onCancel={event=>{event.preventDefault();if(!event.currentTarget.querySelector('.adm-select [aria-expanded=true], .adm-date [aria-expanded=true]'))close();}}>
    <header><h2 id={id}>{title}</h2><button autoFocus type="button" className="ap-icon" disabled={closeDisabled} onClick={close} aria-label="إغلاق النافذة"><X size={22}/></button></header>
    {verification&&<p className="aw-session-recheck" role="status">{verification.error} <button type="button" onClick={verification.retry}>إعادة التحقق</button></p>}
    <div className="ap-dialog-body" inert={!!verification}>{children}</div>
    {footer&&<footer className="ap-dialog-footer" inert={!!verification}>{footer(close)}</footer>}
  </dialog>,document.body);
}
export function Contacts({phone,email,instagram,tiktok}:{phone?:string;email?:string;instagram?:string;tiktok?:string}){const[notice,setNotice]=useState('');const links=contactLinks({phone,email,instagram,tiktok});return <div className="ap-contacts">{links.map(l=><span key={l.label}><a className="ap-contact" href={l.href} target={l.href.startsWith('https:')?'_blank':undefined} rel="noopener noreferrer"><MessageCircle size={14}/>{l.label}</a><button className="ap-icon" aria-label={'نسخ '+l.label} onClick={()=>void navigator.clipboard.writeText(l.copy).then(()=>setNotice('تم النسخ')).catch(()=>setNotice('تعذر النسخ؛ استخدم وسيلة التواصل الظاهرة.'))}><Copy size={13}/></button></span>)}{!links.length&&phone&&<Button kind="quiet" onClick={()=>void navigator.clipboard.writeText(phone).then(()=>setNotice('تم نسخ المعرف')).catch(()=>setNotice('تعذر النسخ'))}>نسخ وسيلة التواصل</Button>}{notice&&<span role="status" className="ap-toast">{notice}</span>}</div>;}
export function PersonCard({name,status,children,onOpen,clickable=false}:{name:string;status:string;children:ReactNode;onOpen:()=>void;clickable?:boolean}){return <article className="ap-card ap-person" data-clickable={clickable||undefined} onClick={e=>{if(clickable&&!(e.target as Element).closest('button,a,input,select,textarea,label,details'))onOpen();}}><header><span className="ap-avatar">{name.trim().slice(0,1)}</span><div><button className="ap-text-button" onClick={onOpen}>{name}<ArrowUpLeft size={15}/></button><Status tone={status==='نشط'?'green':'neutral'}>{status}</Status></div></header>{children}</article>;}
export function Table({headings,rows}:{headings:string[];rows:ReactNode[][]}){return <div className="ap-table-wrap"><table className="ap-table"><thead><tr>{headings.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>;}
