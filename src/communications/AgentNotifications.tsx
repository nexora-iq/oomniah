import OperationalNotifications,{NotificationBadge} from './OperationalNotifications';
import {useRef,useState} from 'react';
import {dateText} from '../superadmin-v2/display';
import {setAgentState,type Card} from './api';
import {CampaignCard} from './CampaignCard';
import {useCampaignFeed} from './useFeed';

export default function AgentNotifications({open,onToggle,suspended=false,posSlug}:{open:boolean;onToggle:()=>void;suspended?:boolean;posSlug?:string}){
 const [archive,setArchive]=useState(false),[offset,setOffset]=useState(0),[refresh,setRefresh]=useState(0);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const actionLock=useRef(false);
 const {feed,error}=useCampaignFeed('agent','',offset,archive,refresh,!suspended);
 const prominent=feed?.prominent??feed?.rows.find(row=>row.prominent&&!row.read_at);
 async function change(c:Card,action:'read'|'hide'){
  if(actionLock.current)return;actionLock.current=true;setBusy(true);setMessage('');
  try{
   await setAgentState(c.id,action);
   if(action==='hide'&&feed?.rows.length===1&&offset>0)setOffset(Math.max(0,offset-20));
   setRefresh(n=>n+1);
  }catch{setMessage('تعذّر حفظ حالة الإشعار. أعد المحاولة.');}
  finally{actionLock.current=false;setBusy(false);}
 }
 const scope={surface:archive?'agent_archive':'agent'} as const;
 return <section className="campaign-agent" dir="rtl" aria-label="إشعارات الوكيل">
  <button className="campaign-button" type="button" aria-expanded={open} aria-controls={suspended?'agent-operational-inbox':'agent-campaign-inbox'} onClick={()=>{
   if(open){setOffset(0);setArchive(false);}onToggle();
  }}>الإشعارات <NotificationBadge surface="agent"/> {feed?.unread? <span className="campaign-badge campaign-message-badge" aria-label={`${feed.unread} حملة غير مقروءة`}>{feed.unread}</span>:null}</button>
  {message&&<p role="alert">{message}</p>}
  {!open&&prominent&&<section className="campaign-prominent" aria-label="تنويه من إدارة أمنية">
   <CampaignCard card={prominent} scope={{surface:'agent'}}/>
   <button className="campaign-button" disabled={busy} onClick={()=>void change(prominent,'read')}>تم الاطلاع</button>
   <button className="campaign-button" disabled={busy} onClick={()=>void change(prominent,'hide')}>إخفاء الإشعار</button>
  </section>}
  {open&&<OperationalNotifications surface="agent" posSlug={posSlug}/>}
  {open&&!suspended&&<section id="agent-campaign-inbox">
   <h2>إشعارات إدارة أمنية</h2>
   <nav className="campaign-controls" aria-label="صندوق الإشعارات">
    <button className="campaign-button" aria-pressed={!archive} onClick={()=>{setArchive(false);setOffset(0);}}>الواردة</button>
    <button className="campaign-button" aria-pressed={archive} onClick={()=>{setArchive(true);setOffset(0);}}>الأرشيف</button>
   </nav>
   {error?<p role="alert">تعذّر تحميل الإشعارات. <button className="campaign-button" onClick={()=>setRefresh(n=>n+1)}>إعادة المحاولة</button></p>
    :!feed?<p role="status">جارٍ تحميل الإشعارات…</p>:!feed.rows.length?<p>لا توجد إشعارات هنا.</p>:null}
   {feed?.rows.map(card=><article className="campaign-inbox-row" key={card.id} data-unread={!card.read_at}>
    <p className="campaign-meta">{card.read_at?'مقروء':'غير مقروء'} · <time dateTime={card.published_at}>{dateText(card.published_at)}</time></p>
    <CampaignCard card={card} scope={scope}/>
    {!archive&&<div className="campaign-controls">{!card.read_at&&<button className="campaign-button" disabled={busy} onClick={()=>void change(card,'read')}>تعيين كمقروء</button>}
     <button className="campaign-button" disabled={busy} onClick={()=>void change(card,'hide')}>إخفاء الإشعار</button></div>}
   </article>)}
   {(offset>0||feed?.has_more)&&<nav className="campaign-controls" aria-label="صفحات الإشعارات">
    <button className="campaign-button" disabled={!offset} onClick={()=>setOffset(n=>n-20)}>السابق</button>
    <button className="campaign-button" disabled={!feed?.has_more} onClick={()=>setOffset(n=>n+20)}>التالي</button>
   </nav>}
  </section>}
 </section>;
}
