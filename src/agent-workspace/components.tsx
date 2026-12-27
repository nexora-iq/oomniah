import {createContext,useContext,useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router-dom';
import {themeDisplayName} from '../theme-management/displayNames';
import {previewPath} from '../theme-management/previewPaths';
import {AgentSessionRecheckContext} from '../authority/client';
import {AdminAppearance} from '../admin-experience/appearance';
import {lockDialogPage} from '../theme-runtime/dialogLifecycle';
import {Check,Eye,Gift,Mic,RefreshCw,Stars,X} from 'lucide-react';
import type {Theme} from '../pages/pos/workspaceModel';
import {themeCoverUrl} from '../theme-management/assets';
export {money,date} from './format';
import {CountValue} from './Motion';
import './theme-picker.css';
export const states:Record<string,string>={active:'فعالة',waiting:'بانتظار أول فتح',permanent:'دائمة',maintenance:'متأثرة بالصيانة',open:'حجز مفتوح',payment_required:'بانتظار تأكيد الدفع',receipt_confirmed:'الدفع مؤكد',paid_pending:'مدفوع وبانتظار الإصدار',ready:'بانتظار تعبئة المعلومات',issued:'تم إنشاء الهدية',cancelled:'ملغى',expired:'منتهية',disabled:'معطلة',pending:'الدفع قيد المراجعة',awaiting_payment:'الدفع قيد المراجعة',confirmed:'مدفوع',rejected:'تعذر تأكيد الدفع',requested:'قيد المراجعة',approved:'قيد التحويل',partial:'تم التسديد جزئياً',paid:'تم التحويل',failed:'تعذر إتمام التحويل',reversed:'معكوس',applied:'تم التسديد',legacy:'سجل سابق'};
export const AgentWorkspaceVisualContext=createContext(false);
export function Modal({title,children,onClose,mandatory=false,closeDisabled=false}:{title:string;children:ReactNode;onClose:()=>void;mandatory?:boolean;closeDisabled?:boolean}){
 const appearance=useContext(AdminAppearance);
 const agentVisual=useContext(AgentWorkspaceVisualContext);
 const verification=useContext(AgentSessionRecheckContext);
 const ref=useRef<HTMLDialogElement>(null),id=useId(),[closing,setClosing]=useState(false),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),requestClose=useRef(()=>{}),backdrop=useRef(false);
 useEffect(()=>{const el=ref.current,previous=document.activeElement as HTMLElement|null,release=lockDialogPage();const cancel=(event:Event)=>{event.preventDefault();requestClose.current();},closed=()=>{if(!el?.open)requestClose.current();};el?.addEventListener('cancel',cancel);el?.addEventListener('close',closed);el?.showModal();return()=>{el?.removeEventListener('cancel',cancel);el?.removeEventListener('close',closed);el?.close();release();if(previous?.isConnected)previous.focus();};},[]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 useEffect(()=>{const el=ref.current;el?.setAttribute('closedby',mandatory?'none':'closerequest');const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'&&el?.querySelector('.adm-select [aria-expanded=true], .adm-date [aria-expanded=true], .adm-confirm-panel:focus-within'))return;if(event.key==='Escape'&&el?.open&&[...document.querySelectorAll('dialog[open]')].at(-1)===el){event.preventDefault();event.stopPropagation();requestClose.current();}};document.addEventListener('keydown',escape,true);return()=>document.removeEventListener('keydown',escape,true);},[mandatory]);
 const close=()=>{if(mandatory||closing||closeDisabled)return;if(matchMedia('(prefers-reduced-motion: reduce)').matches){onClose();return;}setClosing(true);timer.current=setTimeout(()=>{onClose();setClosing(false);},180);};
 requestClose.current=close;
 return createPortal(<div className={'aw-preview aw-operational aw-dialog-layer'+(agentVisual?' aw-agent-modal':'')} data-agent-theme={appearance??undefined}><dialog ref={ref} className={'aw-modal'+(closing?' is-closing':'')} aria-labelledby={id}
   onPointerDown={event=>{backdrop.current=event.target===event.currentTarget&&!event.currentTarget.querySelector('.adm-select [aria-expanded=true], .adm-date [aria-expanded=true]');}}
   onClick={event=>{if(backdrop.current&&event.target===event.currentTarget)close();backdrop.current=false;}}><header><h2 id={id}>{title}</h2>{!mandatory&&<button className="aw-icon" aria-label="إغلاق" disabled={closeDisabled} onClick={close}><X/></button>}</header><div className="aw-modal-body">{verification&&<p className="aw-session-recheck" role="alert">{verification.error} <button type="button" onClick={verification.retry}>إعادة التحقق</button></p>}{verification?<div inert>{children}</div>:children}</div></dialog></div>,document.body);
}
export function DataList({rows}:{rows:[string,ReactNode][]}){return <dl className="aw-data">{rows.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value??'—'}</dd></div>)}</dl>;}
export function Art({theme}:{theme:Theme}){
 const originals:Record<string,string>={'them-1-hello-kitty':'/themes/them-1-hello-kitty/bg-image1.png','them-2-kitty-box':'/official/kitty-cover.webp','them-3-mekasa':'/themes/them-3-mekasa/eren-mikasa1.png','them-4-kromi':'/themes/them-4-kromi/bg-landscape.jpg','them-6-happy-birthday':'/themes/them-6-happy-birthday/Images/r5.jpg','them-8-love-me1':'/themes/them-8-love-me1/img1.gif'};
 const image=themeCoverUrl(theme)||originals[theme.slug];
 return <div className={'aw-art aw-art-'+theme.slug}>{image?<img src={image} alt={theme.name} loading="lazy" decoding="async"/>:theme.slug==='them-9-wenter-wendow-final'?<video src="/themes/them-9-wenter-wendow-final/assets/video/rain.mp4#t=0.1" preload="metadata" muted playsInline aria-label="المشهد الأصلي للثيم"/>:<div className="aw-art-dynamic">{theme.slug==='voice-gift1'?<Mic/>:theme.slug==='them-5-stars'?<Stars/>:<Gift/>}<span>{theme.name}</span></div>}</div>;
}
export function WorkspaceThemeCard({theme,subtitle,select,blocked=false,selected=false}:{theme:Theme;subtitle?:string;select:()=>void;blocked?:boolean;selected?:boolean}){
 return <article data-selected={selected}>
  <button type="button" className="post02-theme-pick" disabled={blocked} aria-pressed={selected} onClick={select}>
   <Art theme={theme}/><strong>{themeDisplayName(theme.slug,theme.name)}</strong>
   {theme.agent_blocked?<small>الثيم غير متاح لحسابك</small>:subtitle&&<small>{subtitle}</small>}
   {selected&&<Check size={21}/>}
  </button>
  <Link to={previewPath(theme.slug)} target="_blank" rel="noopener noreferrer"><Eye size={16}/> معاينة الثيم</Link>
 </article>;
}
export function ChosenTheme({theme,change}:{theme:Theme;change:()=>void}){
 return <section className="aw-chosen"><Art theme={theme}/><div><span>الثيم المختار</span><h2>{themeDisplayName(theme.slug,theme.name)}</h2></div>
  <button className="aw-text-button" type="button" onClick={change}>تغيير الثيم <RefreshCw size={17}/></button>
 </section>;
}
export function Status({value,context}:{value:string;context?:'withdrawal'|'settlement'}){const scoped=context==='settlement'?{submitted:'قيد المراجعة',partial:'تم التسديد جزئياً',approved:'تم التسديد',rejected:'تعذر تأكيد التسديد'}:context==='withdrawal'?{requested:'قيد المراجعة',approved:'قيد التحويل',paid:'تم التحويل',failed:'تعذر إتمام التحويل',rejected:'لم يُعتمد الطلب'}:{};return <span className={'aw-status aw-status-'+value}><i/>{(scoped as Record<string,string>)[value]??states[value]??'تحتاج متابعة'}</span>;}
export function Stepper({step,finalLabel='التأكيد والتسليم'}:{step:number;finalLabel?:string}){return <ol className="aw-stepper" aria-label="مراحل الطلب">{['اختيار الثيم','تفاصيل الطلب',finalLabel].map((s,i)=><li className={i<=step?'is-current':''} aria-current={i===step?'step':undefined} key={s}><span>{i<step?<Check size={16}/>:i+1}</span><b>{s}</b></li>)}</ol>;}
export function Stat({title,value,icon,accent=false,tone='blue'}:{title:string;value:string;icon:ReactNode;accent?:boolean;tone?:string}){const currency=value.endsWith(' د.ع'),numeric=Number(value.replaceAll(',','').replace(' د.ع',''));return <article className={'aw-stat aw-card '+(accent?'is-accent':'')} data-tone={tone}><span>{icon}</span><p>{title}</p><strong>{Number.isSafeInteger(numeric)?<CountValue value={numeric} currency={currency}/>:value}</strong></article>;}
