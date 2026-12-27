import DateField from '../admin-experience/DateField';
import {Bell,Check,ClipboardList,ExternalLink,Inbox,RefreshCw,Wallet} from 'lucide-react';
import {Button,Empty,ErrorState,Loading,Status} from '../admin-experience/ui';
import AdminSelect from '../admin-experience/AdminSelect';
import{CampaignCard}from'./CampaignCard';
import NotificationSettings from '../notifications/NotificationSettings';
import OperationDetails,{type OperationTarget} from '../agent-workspace/OperationDetails';
import {Modal} from '../agent-workspace/components';
import {agentCopy} from '../agent-workspace/format';
import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {recordPath} from '../records/api';
import {supabase} from '../supabase';
import {auditKinds,auditTime} from '../superadmin-v2/audit';
import {adminLink,adminPath,agentFinancePath,agentOverviewPath,adminFilter} from '../routing/paths';
import './communications.css';

type Item={manual_notice?:boolean;manual_url?:string;manual_button?:string;manual_image?:string;category?:string;requires_action?:boolean;sale?:{kind:string;theme_name:string;sales_iqd:string;revenue_iqd:string;source:string;seller:string};id:string;event:string;occurred_at:string;read:boolean;state?:string;title?:string;body?:string;priority?:string;acknowledged?:boolean;destination?:{kind:string;id?:string}};
type Page={items:Item[];unread:number;more:boolean;urgent?:Item|null};
const countLabel=(count:number)=>count>=100?'99+':String(count);
const stateLabels:Record<string,string>={follow_up:'حجز مدفوع يحتاج متابعة',active:'تفعيل حساب الوكيل',suspended:'تعليق حساب الوكيل',rejected:'رفض طلب الوكيل',reupload_requested:'طلب تحديث المستمسكات'};
const destinationLabel:Record<string,string>={recovery:'فتح طلب استعادة الحساب',application:'فتح مراجعة الحساب',reservation:'فتح الحجز',order:'فتح الطلب المالي',settlement:'فتح التسوية',withdrawal:'فتح السحب',campaign:'فتح الإعلان',manual_campaign:'فتح سجل الإشعار',suggestion:'فتح الاقتراح'};
type Surface='admin'|'agent';
function destination(item:Item,surface:Surface){
 const target=item.destination;
 if(!target)return null;
 const id=adminFilter(new URLSearchParams({id:target.id??''}),'id');
 const link=(section:Parameters<typeof adminLink>[0],key:string,view?:'manual')=>id?adminLink(section,new URLSearchParams({[key]:id}),view):null;
 if(surface==='admin'){
  switch(target.kind){
   case 'recovery':return link('agents','recovery');
   case 'application':return link('agents','application');
   case 'reservation':return import.meta.env.VITE_OPERATIONS_V1==='true'?id?recordPath('admin','reservation',id):null:null;
   case 'order':return import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true'?id?recordPath('admin','order',id):null:null;
   case 'settlement':return import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true'?link('finance','settlement','manual'):null;
   case 'withdrawal':return import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true'?link('finance','withdrawal','manual'):null;
   case 'campaign':return import.meta.env.VITE_COMMUNICATIONS_V1==='true'?link('communications','campaign'):null;
   case 'suggestion':return link('suggestions','suggestion');
   case 'manual_campaign':return id?adminPath('notifications')+'?notice='+encodeURIComponent(id):null;
  }
 }else{
  if(target.kind==='application')return agentOverviewPath;
  if(target.kind==='reservation'){
   return id&&import.meta.env.VITE_CUSTOMER_FILL_V1==='true'?recordPath('agent','reservation',id):null;
  }
  if(target.kind==='order'&&id)return recordPath('agent','order',id);
  if(id&&import.meta.env.VITE_MANUAL_ACCOUNTING_V2==='true'&&['order','settlement','withdrawal'].includes(target.kind))return agentFinancePath+'?'+(target.kind==='order'?'financeOrder':target.kind)+'='+id;
 }
 return null;
}

async function request(surface:Surface,revision:string,options:Record<string,unknown>,signal:AbortSignal){
 const {data,error}=await supabase.rpc('oomniah_notification_center_v1',{p_revision:surface==='admin'?revision:null,p_surface:surface,p_action:options.p_action??(options.p_event?'mark':options.p_count_only?'count':'read'),p_event:options.p_event??null,p_query:{unread:options.p_unread??false,before:options.p_before??null,before_id:options.p_before_id??null,search:options.search??'',category:options.category??'',from:options.from??'',to:options.to??''}}).abortSignal(signal);
 if(error||!Array.isArray(data?.items)||typeof data.unread!=='number')throw Error('NOTIFICATIONS_UNAVAILABLE');
 return data as Page;
}

export function NotificationBadge({surface,revision=''}:{surface:Surface;revision?:string}){
 const [count,setCount]=useState(0);const previous=useRef<number|undefined>(undefined);
 useEffect(()=>{
  let live=true,inFlight:AbortController|undefined,refreshAgain=false;
  async function refresh(){
   if(document.hidden)return;
   if(inFlight){refreshAgain=true;return;}
   const controller=new AbortController();inFlight=controller;
   const timer=setTimeout(()=>controller.abort(),6500);
   try{
    const admin=surface==='admin'?await supabase.rpc('oomniah_notification_center_v1',{p_revision:revision,p_surface:'admin',p_action:'count'}).abortSignal(controller.signal):null;
    const next=admin?(admin.error?null:admin.data?.unread):(await request(surface,revision,{p_count_only:true},controller.signal)).unread;
    if(live&&typeof next==='number'){if(previous.current!==undefined&&next>previous.current)window.dispatchEvent(new Event('oomniah-notification-arrived'));previous.current=next;setCount(next);}
   }catch{/* Keep the last count while the inbox is temporarily unavailable. */}
   finally{clearTimeout(timer);inFlight=undefined;if(live&&refreshAgain){refreshAgain=false;void refresh();}}
  }
  void refresh();
  const poll=setInterval(()=>void refresh(),30000);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('oomniah-notification-read',refresh);
  return()=>{live=false;inFlight?.abort();clearInterval(poll);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('oomniah-notification-read',refresh);};
 },[surface,revision]);
 return count>0?<span className="campaign-badge" aria-label={countLabel(count)+' غير مقروء'}>{countLabel(count)}</span>:null;
}

export default function OperationalNotifications({surface,revision=''}:{
 surface:Surface;revision?:string;posSlug?:string;
}){
 const [operation,setOperation]=useState<OperationTarget|null>(null);
 const [general,setGeneral]=useState<Item|null>(null);
 const [search,setSearch]=useState(''),[category,setCategory]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState('');
 const [includeRoutine,setIncludeRoutine]=useState(false);
 const [page,setPage]=useState<Page>(),[unread,setUnread]=useState(false),[cursors,setCursors]=useState<Item[]>([]);
 const [issue,setIssue]=useState<'load'|'mark'|'mark_all'|null>(null),[refresh,setRefresh]=useState(0),[marking,setMarking]=useState(false),[loading,setLoading]=useState(true);
 const cursor=cursors.at(-1);
 useEffect(()=>{const arrived=()=>setRefresh(n=>n+1);window.addEventListener('oomniah-notification-arrived',arrived);return()=>window.removeEventListener('oomniah-notification-arrived',arrived);},[]);
 const lock=useRef(false),pending=useRef<Item|null>(null);
 const admin=surface==='admin';
 useEffect(()=>{if(admin)return;const read=()=>setRefresh(n=>n+1);window.addEventListener('oomniah-notification-read',read);return()=>window.removeEventListener('oomniah-notification-read',read);},[admin]);
 useEffect(()=>{if(!admin&&page?.urgent)setGeneral(current=>current??page.urgent!);},[admin,page?.urgent]);
 useEffect(()=>{
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort('timeout'),6500);
  setLoading(true);setIssue(null);
  const options={p_unread:unread,p_before:cursor?.occurred_at??null,p_before_id:cursor?.id??null,search,category,from,to};
  void request(surface,revision,options,ctrl.signal).then(data=>{
   if(!ctrl.signal.aborted)setPage(data);
  }).catch(()=>{if(!ctrl.signal.aborted||ctrl.signal.reason==='timeout')setIssue('load');})
  .finally(()=>{clearTimeout(timeout);if(!ctrl.signal.aborted||ctrl.signal.reason==='timeout')setLoading(false);});
  return()=>{clearTimeout(timeout);ctrl.abort();};
 },[surface,revision,unread,cursor,refresh,search,category,from,to]);
 async function mark(item:Item){
  if(lock.current||loading)return;
  lock.current=true;pending.current=item;setMarking(true);setIssue(null);
  try{
   setPage(await request(surface,revision,{p_event:item.id,p_unread:unread,p_before:cursor?.occurred_at??null,p_before_id:cursor?.id??null,search,category,from,to},AbortSignal.timeout(6500)));
   pending.current=null;window.dispatchEvent(new Event('oomniah-notification-read'));
  }catch{setIssue('mark');}
  finally{lock.current=false;setMarking(false);}
 }
 async function markAll(){
  if(lock.current)return;
  lock.current=true;setMarking(true);setIssue(null);
  try{
   await request(surface,revision,{p_action:'mark_all'},AbortSignal.timeout(6500));
   setCursors([]);setRefresh(n=>n+1);window.dispatchEvent(new Event('oomniah-notification-read'));
  }catch{setIssue('mark_all');}
  finally{lock.current=false;setMarking(false);}
 }
 const busy=loading||marking;
 if(admin){
  const items=page?.items.slice(0,20)??[];
  const visible=includeRoutine?items:items.filter(item=>item.event!=='automation.completed'||item.requires_action||item.priority==='urgent'||item.priority==='important');
  const updateQuery=(setter:(value:string)=>void,value:string)=>{setter(value);setCursors([]);};
  return <section className="om-founder-inbox" aria-label="الإشعارات الواردة" aria-busy={busy}>
   <header className="om-inbox-head"><div><h2>الوارد</h2><p>{page?countLabel(page.unread)+' غير مقروء في الحساب':'تابع التنبيهات التي تحتاج انتباهك.'}</p></div>
    <div className="ap-actions"><Button kind="quiet" disabled={busy} onClick={()=>setRefresh(n=>n+1)}><RefreshCw size={16}/> تحديث</Button>
     <Button kind="quiet" disabled={busy||!page?.unread} onClick={()=>void markAll()}><Check size={16}/> تحديد الجميع كمقروء</Button></div>
   </header>
   <div className="om-inbox-tools">
    <label>البحث<input type="search" maxLength={100} value={search} onChange={event=>updateQuery(setSearch,event.target.value)}/></label>
    <label>النوع<AdminSelect value={category} onChange={event=>updateQuery(setCategory,event.target.value)}><option value="">جميع الأنواع</option>{[['sales','المبيعات المؤكدة'],['finance','المالية'],['agents','الحسابات والوكلاء'],['orders','الطلبات والهدايا'],['system','تحديثات النظام']].map(([value,label])=><option value={value} key={value}>{label}</option>)}</AdminSelect></label>
    <details><summary>الفترة</summary><div className="om-inbox-dates"><label>من<DateField type="date" value={from} onChange={event=>updateQuery(setFrom,event.target.value)}/></label><label>إلى<DateField type="date" value={to} min={from||undefined} onChange={event=>updateQuery(setTo,event.target.value)}/></label></div></details>
    <label className="ap-check"><input type="checkbox" checked={unread} onChange={event=>{setUnread(event.target.checked);setCursors([]);}}/>غير المقروء فقط</label>
    <label className="ap-check"><input type="checkbox" checked={includeRoutine} onChange={event=>setIncludeRoutine(event.target.checked)}/>العمليات المجدولة الناجحة</label>
   </div>
   {issue&&<ErrorState message={issue!=='load'?'تعذّر حفظ القراءة.':'تعذّر تحميل الإشعارات.'} retry={()=>issue==='mark'&&pending.current?void mark(pending.current):issue==='mark_all'?void markAll():setRefresh(n=>n+1)}/>}
   {loading?<Loading/>:page&&<>
    <ul className="om-notice-list">{visible.map(item=>{
     const path=destination(item,surface),Icon=item.sale?Wallet:item.requires_action?ClipboardList:Bell;
     const eventTitle=auditKinds[item.event];
     const title=item.title||(item.state&&stateLabels[item.state])||eventTitle||'تحديث من أمنية';
     return <li key={item.id} className="om-notice-row" data-unread={!item.read}>
      <span className="om-notice-icon"><Icon size={20}/></span>
      <div className="om-notice-content"><h3>{title}</h3>
       {item.sale?<p>{item.sale.theme_name||'هدية'} · {Number(item.sale.sales_iqd).toLocaleString('ar-IQ')} د.ع · {item.sale.seller}
        <small>{({official:'مبيعات أمنية',agent_collects:'وكيل A',platform_collects:'وكيل B'} as Record<string,string>)[item.sale.source]} · إيراد أمنية {Number(item.sale.revenue_iqd).toLocaleString('ar-IQ')} د.ع</small></p>:
        item.body&&<p>{item.body}</p>}
       <time dateTime={item.occurred_at}>{auditTime(item.occurred_at)}</time>{eventTitle&&eventTitle!==title&&<span className="om-notice-event-type">{eventTitle}</span>}{item.requires_action&&<Status tone="amber">يحتاج متابعة</Status>}
      </div>
      <div className="om-notice-actions">{item.read?<span className="ap-muted">مقروء</span>:<Button kind="quiet" disabled={busy} onClick={()=>void mark(item)}>تمييز كمقروء</Button>}
       {path&&item.destination&&<Link className="ap-button ap-quiet" to={path}>{destinationLabel[item.destination.kind]} <ExternalLink size={14}/></Link>}</div>
     </li>;
    })}</ul>
    {!visible.length&&<Empty>{items.length?'لا توجد تنبيهات مهمة في هذه الصفحة.':'لا توجد إشعارات مطابقة.'}</Empty>}
    <nav className="ap-pagination" aria-label="صفحات الإشعارات"><Button kind="quiet" disabled={!cursors.length||busy} onClick={()=>setCursors(rows=>rows.slice(0,-1))}>السابق</Button><span>صفحة {cursors.length+1}</span>
     <Button kind="quiet" disabled={!page.more||busy} onClick={()=>{const last=items.at(-1);if(last)setCursors(rows=>[...rows,last]);}}>التالي</Button></nav>
    <Link className="ap-button ap-quiet om-notice-audit" to={adminPath('audit')}><Inbox size={16}/> سجل العمليات</Link>
   </>}
  </section>;
 }
 return <section className="campaign-agent" aria-label="التحديثات التشغيلية" dir="rtl" aria-busy={busy} id="agent-operational-inbox">
  <header><h2>التحديثات التشغيلية</h2><p>تحديثات حسابك. قراءة الإشعار لا تُكمل العملية المرتبطة به.</p></header>
  <NotificationSettings/>
  <div className="campaign-controls">
   <label>البحث<input maxLength={100} value={search} onChange={e=>{setSearch(e.target.value);setCursors([]);}}/></label>
   <label>النوع<AdminSelect value={category} onChange={e=>{setCategory(e.target.value);setCursors([]);}}><option value="">جميع الأنواع</option>{[['sales','المبيعات المؤكدة'],['finance','المالية'],['agents','الحسابات والوكلاء'],['orders','الطلبات والهدايا'],['system','تحديثات النظام']].map(([v,l])=><option value={v} key={v}>{l}</option>)}</AdminSelect></label>
   <button className="campaign-button" disabled={busy} onClick={()=>{if(confirm('تحديد جميع إشعارات حسابك كمقروءة؟'))void markAll();}}>تحديد الجميع كمقروء</button>
   <label><input type="checkbox" checked={unread} disabled={busy} onChange={e=>{setUnread(e.target.checked);setCursors([]);}}/> غير المقروء فقط</label>
   <button className="campaign-button" disabled={busy} onClick={()=>setRefresh(n=>n+1)}>تحديث</button>
  </div>
  {issue&&<p role="alert">{issue!=='load'?'تعذّر حفظ القراءة.':'تعذّر تحديث الإشعارات.'}{' '}
   <button type="button" disabled={busy} className="campaign-button" onClick={()=>issue==='mark'&&pending.current?void mark(pending.current):issue==='mark_all'?void markAll():setRefresh(n=>n+1)}>إعادة المحاولة</button></p>}
  {loading&&<p role="status">جارٍ تحميل الإشعارات…</p>}
  {page&&<>
   <p role="status">غير المقروء {countLabel(page.unread)}</p>
   {page.items.length?<ul className="campaign-operation-list">{page.items.slice(0,20).map(item=>{
    return <li key={item.id} className="campaign-operation-row" data-unread={!item.read} role={!item.destination?.id?'button':undefined} tabIndex={!item.destination?.id?0:undefined} onClick={()=>{if(!item.destination?.id){setGeneral(item);if(!item.read)void mark(item);}}} onKeyDown={e=>{if(!item.destination?.id&&['Enter',' '].includes(e.key)){e.preventDefault();setGeneral(item);if(!item.read)void mark(item);}}}>
     <div><strong>{item.title??'تحديث من أمنية'}</strong>{' '}
     <time dateTime={item.occurred_at}>{auditTime(item.occurred_at)}</time></div>
     {item.requires_action&&<small>يحتاج متابعة في مركز العمليات</small>}
     {item.sale&&<p>{({issue:'بيع هدية',renew:'تجديد مدفوع',edit:'تعديل مدفوع'} as Record<string,string>)[item.sale.kind]} · {item.sale.theme_name||'هدية'} · المبيعات {Number(item.sale.sales_iqd).toLocaleString('ar-IQ')} د.ع · إيراد أمنية {Number(item.sale.revenue_iqd).toLocaleString('ar-IQ')} د.ع · {({official:'مبيعات أمنية',agent_collects:'وكيل — A',platform_collects:'وكيل — B'} as Record<string,string>)[item.sale.source]} · {item.sale.seller}</p>}
     {item.body&&agentCopy(item.body)&&<p>{agentCopy(item.body)}</p>}<div className="campaign-controls">{item.destination?.id&&<button className="campaign-button" onClick={()=>setOperation({kind:item.destination!.kind,id:item.destination!.id!,noticeId:item.id})}>عرض التفاصيل</button>}{item.read&&<span>مقروء</span>}</div>
    </li>;
   })}</ul>:<p>لا توجد إشعارات في هذه الصفحة.</p>}
   <nav className="campaign-controls" aria-label="صفحات التحديثات">
    <button className="campaign-button" disabled={busy||!cursors.length} onClick={()=>setCursors(items=>items.slice(0,-1))}>السابق</button>
    <button className="campaign-button" disabled={busy||!page.more} onClick={()=>{const last=page.items.slice(0,20).at(-1);if(last)setCursors(items=>[...items,last]);}}>التالي</button>
   </nav>
  </>}
 {operation&&<OperationDetails target={operation} onClose={()=>setOperation(null)}/>}
 {general&&<Modal title={general.title??'تحديث من أمنية'} mandatory={general.priority==='urgent'&&!general.acknowledged} onClose={()=>setGeneral(null)}>{general.manual_notice?<CampaignCard card={{title:general.title??'رسالة من أمنية',body:general.body??'',kind:'message',alt:'صورة الإشعار',button:general.manual_button??'',url:general.manual_url??'',image_id:general.manual_image??null,placement:'inline',frequency:'visit',delay_hours:24,prominent:false}} scope={{surface:'agent'}}/>:<p>{agentCopy(general.body??'')}</p>}{general.priority==='urgent'&&!general.acknowledged&&<button className="campaign-button" disabled={busy} onClick={()=>{void supabase.rpc('oomniah_agent_notice_ack_v1',{p_event:general.id}).then(result=>{if(result.error)setIssue('mark');else{setGeneral(null);setRefresh(n=>n+1);}});}}>تم الاطلاع</button>}{general.destination?.id&&<button className="campaign-button" onClick={()=>setOperation({kind:general.destination!.kind,id:general.destination!.id!,noticeId:general.id})}>عرض التفاصيل</button>}</Modal>}
 </section>;
}
