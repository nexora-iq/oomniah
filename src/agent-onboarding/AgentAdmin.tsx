import Recovery from '../admin-experience/people/Recovery';
import {useCallback,useEffect,useRef,useState} from 'react';
import {agentApi,AgentApiError,type AgentApi} from './api';
import AdminMfa from './AdminMfa';
import ManualIdentityReview from './ManualIdentityReview';
import './agent.css';

type AgentTab='invites'|'applications'|'recoveries'|'audit';
export default function AgentAdmin({api=agentApi,initialTab='invites',allowedTabs=['invites','applications','recoveries','audit'],initialApplication=null,initialRecovery=null}:{api?:AgentApi;initialTab?:AgentTab;allowedTabs?:AgentTab[];initialApplication?:string|null;initialRecovery?:string|null}){
 const [tab,setTab]=useState<AgentTab>(initialTab),[rows,setRows]=useState<any[]>([]),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[link,setLink]=useState(''),[mfa,setMfa]=useState(false);
 const epoch=useRef(0);
 const load=useCallback(async()=>{const id=++epoch.current;if(tab==='applications'||tab==='recoveries'){setRows([]);return;}try{const list=await api.call('/admin/'+tab);if(id===epoch.current){setRows(list);setMfa(false);}}catch(e){if(id===epoch.current){setRows([]);setNotice((e as Error).message);if(e instanceof AgentApiError&&e.code==='ADMIN_MFA_REQUIRED')setMfa(true);}}},[tab,api]);
 useEffect(()=>{setRows([]);setNotice('');setLink('');void load();},[load]);
 async function action(path:string,data:any,refresh=true){setBusy(true);setNotice('');try{const result=await api.call(path,data);if(refresh)await load();return result;}catch(e){setNotice((e as Error).message);}finally{setBusy(false);}}
 return <section className="agent-admin" dir="rtl"><header><span className="agent-kicker">إدارة أمنية</span><h2>دعوات الوكلاء والتحقق والاسترجاع</h2><p>الدعوات وطلبات الانضمام واستعادة الحسابات.</p></header>
  <nav className="agent-tabs" aria-label="أقسام الوكلاء">{allowedTabs.map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t==='invites'?'الدعوات':t==='applications'?'طلبات الوكلاء':t==='recoveries'?'استرجاع الحسابات':'سجل التدقيق'}</button>)}</nav>
  {mfa&&<AdminMfa onVerified={()=>{setNotice('');void load();}}/>}
  {notice&&<p className="agent-notice" role="status">{notice}</p>}
  {tab==='invites'&&<form className="agent-card" onSubmit={async e=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.currentTarget));const r=await action('/admin/invites',b);if(r)setLink(r.link);}}><h3>دعوة خاصة جديدة</h3><div className="agent-grid"><label>البريد الإلكتروني<input name="email" type="email" required/></label><label>حصة الوكيل في A — %<input name="percent_a" type="number" min="0" max="100" step="0.01" required/></label><label>حصة الوكيل في B — %<input name="percent_b" type="number" min="0" max="100" step="0.01" required/></label></div><p>انسخ الدعوة وأرسلها للوكيل. لا تتغير نسب العمليات السابقة.</p><button disabled={busy}>إنشاء دعوة لمدة 48 ساعة</button></form>}
  {link&&<div className="agent-card"><p>رابط خاص يظهر بعد الإصدار فقط. لا تحفظه في سجل أو تشاركه علناً.</p><input readOnly value={link} aria-label="الرابط الخاص" dir="ltr"/><button onClick={()=>void navigator.clipboard.writeText(link)}>نسخ الرابط</button><button className="secondary" onClick={()=>setLink('')}>إخفاء</button></div>}
  {tab==='applications'&&<ManualIdentityReview api={api} initialApplication={initialApplication}/>}
  {tab==='recoveries'&&(initialRecovery?<Recovery recovery={initialRecovery}/>:<p className="agent-card"><a href="/control/platform/agents?tab=recoveries">طلبات الاستعادة في لوحة الإدارة</a></p>)}
  <div className="agent-admin-list">{tab!=='applications'&&tab!=='recoveries'&&rows.length===0&&<p className="agent-card">لا توجد نتائج متاحة لهذا القسم.</p>}{rows.map(row=><article className="agent-card" key={row.id}>
   {tab==='audit'?<><h3>{row.action}</h3><p>الإجراء: {row.entity_id} · {new Date(row.created_at).toLocaleString('ar-IQ-u-nu-latn')}</p></>:tab==='invites'?<><h3>{row.email}</h3><p>الحالة: {({issued:'صادرة — الإرسال يدوي',opened:'مفتوحة',reserved:'قيد التسجيل',completed:'مكتملة',expired:'منتهية',cancelled:'ملغاة'}as any)[row.display_state||row.state]||row.state}</p><p>تنتهي: {new Date(row.expires_at).toLocaleString('ar-IQ-u-nu-latn')}</p><button className="secondary" disabled={busy||['completed','cancelled'].includes(row.state)} onClick={()=>void action('/admin/invites/cancel',{id:row.id})}>إلغاء الدعوة</button><p>لإعادة الإصدار أنشئ دعوة بالبريد نفسه؛ تُلغى الدعوة السابقة غير المستخدمة.</p></>:
    null}

  </article>)}</div>

 </section>;
}
