import AdminSelect from '../admin-experience/AdminSelect';
import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {useAuthoritySession} from '../authority/client';
import {supabase} from '../supabase';
import {adminLink,adminPath} from '../routing/paths';
import {agentApi} from '../agent-onboarding/api';
import {cashText} from './display';
import './admin-agents.css';
const Recovery=lazy(()=>import('./AgentRecovery'));
const Review=lazy(()=>import('../agent-onboarding/ManualIdentityReview'));
const Finance=lazy(()=>import('../treasury/FinanceWorkspace'));
type Json=Record<string,unknown>;
type Agent={user_id:string;application_id:string|null;account_id:string|null;branch_id:string|null;name:string;phone:string|null;joined_at:string|null;account_state:string|null;application_state:string|null;identity_state:string|null;mode:string|null;agent_bps:number|null;can_orders:boolean;can_documents:boolean;can_approve:boolean;can_state:boolean;can_finance:boolean;can_recovery:boolean;binding_ready?:boolean;sales_count?:number;financial?:Record<string,string>;issue_permission?:boolean};
type Goal={held:boolean;exempt:boolean;minimum:number;count:number;month:string};
type Profile={agent:Agent;as_of:string;personal:Record<string,string>|null;agreement:Record<string,string>|null;activated_at:string|null;state_reason?:string|null;selling:{binding_ready:boolean;account_state:string;authority_version:string;subject_revision:string;permission_enabled:boolean;goal:Goal;pending:number|null;pending_limit:number|null}|null};
type Page={rows:Json[];has_more:boolean};
const names:Record<string,string>={active:'نشط',suspended:'موقوف',pending:'معلق',approved:'مقبول',accepted:'مقبول',rejected:'مرفوض',pending_admin_approval:'قيد المراجعة الإدارية',reupload_requested:'استكمال المستمسكات',pending_review:'قيد مراجعة المستمسكات',agent_collects:'A — الوكيل يستلم',platform_collects:'B — أمنية تستلم',confirmed:'مؤكد',cancelled:'ملغى',verified:'متحقق منه',completed:'مكتمل'};
const label=(s:unknown)=>s==null?'غير متاح':names[String(s)]??String(s);
const at=(v:unknown)=>typeof v==='string'&&v?new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad',dateStyle:'medium',timeStyle:'short'}).format(new Date(v)):'غير موثق';
const eventName=(event:string)=>{const action=event.split('.').at(-1)||'';const names:Record<string,string>={agent_admin_note:'إضافة ملاحظة',grant:'منح صلاحية',revoke:'إلغاء صلاحية',agent_suspend:'إيقاف الحساب',agent_reactivate:'إعادة تفعيل الحساب',requested:'طلب مراجعة',accepted:'قبول مستمسك',rejected:'رفض',reupload_requested:'طلب إعادة الرفع',approved:'اعتماد المراجعة',suspend:'إيقاف الحساب',reactivate:'إعادة تفعيل الحساب',superseded:'استبدال مستمسك',manual_binding_bound:'اعتماد الحساب المالي',manual_binding_resynced:'تحديث ربط الحساب المالي'};return names[action]||(event.startsWith('finance.')?'إجراء مالي':event.startsWith('identity.')?'مراجعة الهوية':'تحديث الحساب');};
const profileLink=(id:string)=>adminLink('agents',new URLSearchParams({agentProfile:id}));
const text=(v:unknown)=>v==null?'—':String(v);
const errorText=(e:unknown)=>/FORBIDDEN|42501|DENIED/.test(String((e as Error)?.message))?'لا تملك الصلاحية الحالية لهذه البيانات.':/STALE/.test(String((e as Error)?.message))?'تغيرت الصلاحيات. حدّث الجلسة ثم أعد المحاولة.':'تعذر تحميل بيانات الوكلاء. أعد المحاولة.';
function useRead<T>(user:string|null,section:string,search='',state='',sort='newest',offset=0,revisionKey=0){
 const actor=useAuthoritySession(),[value,setValue]=useState<T|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(true),[tick,setTick]=useState(0);
 useEffect(()=>{let live=true;setBusy(true);setError('');setValue(null);const timer=setTimeout(()=>{void(async()=>{
  try{const r=await supabase.rpc('oomniah_admin_agent_profiles_v1',{p_revision:actor?.revision,p_user:user,p_section:section,p_search:search,p_state:state,p_sort:sort,p_offset:offset});if(r.error)throw r.error;if(live)setValue(r.data as T);}
  catch(e){if(live)setError(errorText(e));}finally{if(live)setBusy(false);}
 })();},150);return()=>{live=false;clearTimeout(timer);};},[actor?.revision,user,section,search,state,sort,offset,tick,revisionKey]);
 return {value,error,busy,reload:()=>setTick(n=>n+1)};
}
function Status({busy,error,reload}:{busy:boolean;error:string;reload:()=>void}){return <>{busy&&<p role="status">جارٍ تحميل البيانات المصرح بها…</p>}{error&&<div role="alert"><p>{error}</p><button onClick={reload}>إعادة المحاولة</button></div>}</>;}
function Pager({offset,more,busy,onChange}:{offset:number;more:boolean;busy:boolean;onChange:(v:number)=>void}){return <nav className="aa-pages" aria-label="صفحات بيانات الوكلاء"><button disabled={!offset||busy} onClick={()=>onChange(Math.max(0,offset-25))}>السابق</button><span>صفحة {offset/25+1}</span><button disabled={!more||busy} onClick={()=>onChange(offset+25)}>التالي</button></nav>;}
function Fields({items}:{items:[string,unknown][]}){return <dl className="aa-fields">{items.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{text(v)}</dd></div>)}</dl>;}
export default function AdminAgents({user}:{user:string|null}){
 return <section className="aa-admin" dir="rtl" data-testid="agent-administration">{user?<AgentProfile key={user} user={user}/>:<AgentDirectory/>}</section>;
}
function AgentDirectory(){
 const [search,setSearch]=useState(''),[state,setState]=useState(''),[sort,setSort]=useState('newest'),[offset,setOffset]=useState(0);
 const q=useRead<{rows:Agent[];has_more:boolean}>(null,'overview',search,state,sort,offset);
 return <><header className="ad-page-head"><div><h1>دليل الوكلاء</h1><p>الوكلاء وحالة حساباتهم ومبيعاتهم ومستحقاتهم.</p></div><button onClick={q.reload} disabled={q.busy}>تحديث</button></header>
  <div className="aa-filters"><label>بحث بالاسم أو الهاتف أو المعرف<input value={search} maxLength={100} onChange={e=>{setSearch(e.target.value);setOffset(0);}}/></label><label>الحالة<AdminSelect value={state} onChange={e=>{setState(e.target.value);setOffset(0);}}><option value="">كل الحالات</option>{['active','suspended','pending_admin_approval','reupload_requested','rejected'].map(s=><option key={s} value={s}>{label(s)}</option>)}</AdminSelect></label><label>الترتيب<AdminSelect value={sort} onChange={e=>{setSort(e.target.value);setOffset(0);}}><option value="newest">الأحدث انضماماً</option><option value="oldest">الأقدم انضماماً</option><option value="name">الاسم</option></AdminSelect></label></div>
  <Status {...q}/>{q.value&&!q.value.rows.length&&<p>لا يوجد وكلاء مطابقون ضمن صلاحياتك.</p>}
  <div className="aa-directory">{q.value?.rows.slice(0,25).map(a=><article className="ad-card" key={a.user_id}><h2><Link to={profileLink(a.user_id)}>{a.name||'وكيل'}</Link></h2><Fields items={[
   ['التواصل',a.phone??'محجوب حسب الصلاحية'],['الانضمام',at(a.joined_at)],['الحساب الإداري',label(a.account_state)],['طلب الانضمام',label(a.application_state)],['الهوية',label(a.identity_state)],['نظام التحصيل',label(a.mode)],['الحصة المعتمدة',a.agent_bps==null?'غير متاحة':a.agent_bps/100+'%'],['المبيعات المؤهلة',a.sales_count??'غير مخول'],['جاهزية الحساب المالي',a.binding_ready==null?'لا يوجد حساب مالي':a.binding_ready?'مستوفاة':'غير مكتملة'],['السماح بالمبيعات الجديدة',a.issue_permission?'موجودة — تخضع لبقية شروط البيع':'غير ممنوحة'],
  ]}/>{a.financial&&<Fields items={[["المستحق لأمنية",cashText(a.financial.platform_due_iqd)],["المتاح للوكيل",cashText(a.financial.available_iqd)],["المحجوز",cashText(a.financial.reserved_iqd)]]}/>}<Link to={profileLink(a.user_id)}>فتح الملف الإداري</Link></article>)}</div>
  <Pager offset={offset} more={q.value?.has_more??false} busy={q.busy} onChange={setOffset}/><p className="aa-muted">حالة الحساب ومراجعة الهوية والاتفاقية تحدد إمكانية إنشاء مبيعات جديدة.</p>
 </>;
}
function AgentProfile({user}:{user:string}){
 const q=useRead<Profile>(user,'overview'),[tab,setTab]=useState('overview'),[epoch,setEpoch]=useState(0),[recover,setRecover]=useState(false);const a=q.value?.agent;
 const tabs:[string,string][]=[['overview','الملف والاتفاقية'],...(a?.can_documents||a?.can_approve||a?.can_state?[['review','المستمسكات والحالة'] as [string,string]]:[]),...(a?.can_orders?[['orders','المبيعات والهدايا والزبائن'] as [string,string],['performance','الأداء والأهداف'] as [string,string]]:[]),...(a?.can_finance?[['finance','الحسابات والتسديد والسحب'] as [string,string]]:[]),...(a?.can_recovery?[['recoveries','استعادة الحساب'] as [string,string]]:[]),...(a?.can_documents||a?.can_approve||a?.can_state?[['notes','ملاحظات إدارية'] as [string,string]]:[]),['history','سجل الإجراءات']];
 const allowed=tabs.some(([k])=>k===tab)?tab:'overview';
 return <><header className="ad-page-head"><div><Link to={adminPath('agents')}>العودة إلى دليل الوكلاء</Link><h1>{a?.name||'الملف الإداري للوكيل'}</h1></div><div className="ac-actions">{a?.can_recovery&&<button onClick={()=>setRecover(true)}>استعادة كلمة المرور</button>}<button className="secondary" disabled={q.busy} onClick={()=>{q.reload();setEpoch(n=>n+1);}}>تحديث الملف</button></div></header>{recover&&<Suspense fallback={<p>جارٍ التحميل…</p>}><Recovery user={user} onClose={()=>setRecover(false)}/></Suspense>}<Status {...q}/>{q.value&&a&&<>
  <nav className="aa-tabs" aria-label="أقسام الملف الإداري للوكيل">{tabs.map(([k,l])=><button key={k} aria-current={allowed===k?'page':undefined} onClick={()=>setTab(k)}>{l}</button>)}</nav>
  <Suspense fallback={<p role="status">جارٍ تحميل القسم…</p>}>
   {allowed==='overview'&&<Overview data={q.value}/>}
   {allowed==='review'&&(a.application_id?<Review api={agentApi} initialApplication={a.application_id} embedded/>:<p>طلب الانضمام غير متاح لهذا الحساب السابق. يلزم استكمال ربط بياناته قبل إجراء المراجعة.</p>)}
   {allowed==='finance'&&(a.account_id?<Finance key={a.account_id} manual treasury={false} intelligence={false} weekly={false} view="manual" initialSearch={a.account_id}/>:<p>لا يوجد حساب مالي مرتبط. الربط متاح من إجراءات الاعتماد المصرح بها.</p>)}
   {['orders','performance','history','notes','recoveries'].includes(allowed)&&<ProfileSection key={allowed+epoch} user={user} section={allowed}/>}
  </Suspense><p className="aa-muted">الأوقات بتوقيت بغداد.</p>
 </>}</>;
}
function Overview({data:d}:{data:Profile}){
 const a=d.agent,s=d.selling;const agreementNames:Record<string,string>={policy_version:'نسخة سياسة التسجيل',terms_version:'نسخة الشروط',privacy_version:'نسخة الخصوصية',accepted_at:'وقت قبول الاتفاقيات',contract_version:'نسخة العقد المالي',bound_at:'وقت الربط المالي'};
 const personalNames:Record<string,string>={email:'البريد المسجل',dob:'تاريخ الميلاد',second_phone:'الهاتف الثاني',guardian_name:'اسم ولي الأمر',guardian_relationship:'صلة ولي الأمر',guardian_phone:'هاتف ولي الأمر'};
 return <><section className="ad-card"><h2>الحساب والتواصل</h2><Fields items={[["التواصل",a.phone??'محجوب حسب الصلاحية'],["تاريخ الطلب",at(a.joined_at)],["تاريخ التفعيل الموثق",at(d.activated_at)],["الحالة الإدارية",label(a.account_state)],["حالة الطلب",label(a.application_state)],["مراجعة الهوية",label(a.identity_state)],["آخر سبب قرار الحالة",d.state_reason??'غير مسجل أو محجوب'],["النظام المالي",label(a.mode)],["حصة الوكيل",a.agent_bps==null?'غير متاحة':a.agent_bps/100+'%']]}/>{d.personal&&<Fields items={Object.entries(d.personal).map(([k,v])=>[personalNames[k]??k,v])}/>}</section>
  <section className="ad-card" data-testid="agent-selling-status"><h2>أهلية البيع الحالية</h2>{s?<><Fields items={[["حالة الحساب المالي",label(s.account_state)],["مراجعة الهوية والحساب",s.binding_ready?'مستوفاة':'تحتاج استكمال المراجعة'],["السماح بإنشاء المبيعات",s.permission_enabled?'موجودة':'غير ممنوحة'],["الهدف الشهري",s.goal.held?'يمنع البيع حتى مراجعة الهدف':s.goal.exempt?'معفى حسب السياسة الحالية':'سارية شروطه'],["طلبات B المعلقة",s.pending==null?'محجوبة':`${s.pending} / ${s.pending_limit}`]]}/><p>إيقاف المبيعات الجديدة لا يحذف هدايا الزبائن أو المستحقات السابقة.</p></>:<p>لا يوجد ربط مالي موثق. التفعيل الإداري وحده لا يجيز البيع.</p>}</section>
  <section className="ad-card"><h2>الاتفاقيات المعتمدة</h2>{d.agreement?<Fields items={Object.entries(d.agreement).map(([k,v])=>[agreementNames[k]??k,k.endsWith('_at')?at(v):v])}/>:<p>البيانات محجوبة أو غير مرتبطة بعقد متاح.</p>}<p>الاتفاقيات المقبولة عند الانضمام وإعداد الحساب.</p></section>
 </>;
}
function ProfileSection({user,section}:{user:string;section:string}){
 const [offset,setOffset]=useState(0),[search,setSearch]=useState('');const q=useRead<Page&Json>(user,section,search,'','newest',offset);
 return <section className="ad-card" data-testid={'agent-'+section}>{section==='orders'&&<label>بحث في الطلبات والزبائن المرتبطين<input value={search} maxLength={100} onChange={e=>{setSearch(e.target.value);setOffset(0);}}/></label>}
  <Status {...q}/>{q.value&&<>{section==='notes'&&<NoteForm user={user} onSaved={q.reload}/>}{section==='performance'?<Performance data={q.value}/>:<>
   {!q.value.rows.length&&<p>لا توجد سجلات متاحة ضمن صلاحياتك.</p>}<div className="aa-records">{q.value.rows.slice(0,25).map(row=><article key={text(row.id)}>
    {section==='notes'?<><p>{text(row.note)}</p><small>بواسطة {text(row.actor_name??'مسؤول سابق')} · {at(row.created_at)}</small></>:section==='orders'?<><h3>طلب <bdi>{text(row.id)}</bdi></h3><Fields items={[["الحالة",label(row.status)],["التاريخ",at(row.created_at)],["قيمة الطلب",cashText(row.total_iqd as string)],["الزبون المرتبط",row.buyer_name],["التواصل المسجل",row.buyer_contact],["معرف الهدية",row.gift_id]]}/><Link to={adminLink('orders',new URLSearchParams({agent:user}))}>متابعة الطلب في مركز الطلبات</Link></>:section==='recoveries'?<><Fields items={[["الطلب",row.id],["الحالة",label(row.state)],["تاريخ الطلب",at(row.created_at)],["المراجع",row.reviewed_by_name??'غير مسجل'],["المراجعة",at(row.verified_at)],["الإكمال",at(row.completed_at)]]}/><Link to={adminLink('agents',new URLSearchParams({recovery:text(row.id)}))}>فتح إجراءات الاستعادة المعتمدة</Link></>:<Fields items={[["الإجراء",eventName(text(row.event))],["السبب",row.reason],["الحساب المسؤول",row.actor_name??'مسؤول سابق'],["الوقت",at(row.created_at)]]}/>}
   </article>)}</div>{section==='recoveries'&&<p>تظهر الطلبات المرتبطة بهوية الحساب المتحقق منها فقط. الطلبات غير المرتبطة تظل في مركز العمليات.</p>}
  </>}<Pager offset={offset} more={q.value.has_more} busy={q.busy} onChange={setOffset}/></>}
 </section>;
}
function Performance({data:d}:{data:Json}){
 if(d.unavailable)return <p>لا يوجد حساب مالي مرتبط لاستخراج مؤشرات موثقة.</p>;
 const g=d.goal as Goal,b=d.best_month as Json|null,months=d.months as Json[],achievements=d.achievements as Json[];
 return <><h2>أداء المبيعات</h2><p>المبيعات المكتملة خلال الفترات الموضحة.</p><Fields items={[["منذ الانضمام",d.lifetime_count],["اليوم — بغداد",d.today_count],["آخر 7 أيام",d.week_count],["الشهر",d.month_count],["قيمة المبيعات المؤهلة",cashText(d.total_iqd as string)],["حصة الوكيل من المبيعات المؤهلة",d.profit_iqd==null?'محجوبة حسب الصلاحية':cashText(d.profit_iqd as string)],["هدف الشهر",g?`${g.count} / ${g.minimum} (${g.exempt?'معفى':'غير معفى'})`:'غير متاح'],["نسبة تحقيق الهدف",g?.minimum?Math.round(g.count/g.minimum*100)+'%':'معفى'],["أفضل شهر حسب قيمة المبيعات",b?text(b.month_start)+' · '+cashText(b.total_iqd as string):'لا توجد مبيعات مؤهلة']]}/>
  <h3>سجل الأداء الشهري</h3><div className="aa-records">{months.slice(0,25).map(m=><Fields key={text(m.month_start)} items={[["الشهر",m.month_start],["المبيعات",m.n],["القيمة",cashText(m.total_iqd as string)],["حصة الوكيل",m.profit_iqd==null?'محجوبة':cashText(m.profit_iqd as string)]]}/>)}</div>
  <h3>الإنجازات المثبتة</h3>{!achievements.length&&<p>لا توجد أوسمة مثبتة بعد.</p>}<ul>{achievements.map(a=><li key={text(a.key)}>{text(a.key).startsWith('goal:')?'تحقيق الهدف الشهري '+text(a.key).slice(5):'وسام مبيعات '+text(a.key).split(':')[1]} · {at(a.achieved_at)}</li>)}</ul><p></p>
 </>;
}
function NoteForm({user,onSaved}:{user:string;onSaved:()=>void}){
 const actor=useAuthoritySession(),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');const attempt=useRef<{text:string;id:string}|null>(null),lock=useRef(false);
 return <form onSubmit={async e=>{e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setMessage('');const value=note.trim();if(attempt.current?.text!==value)attempt.current={text:value,id:crypto.randomUUID()};try{const r=await supabase.rpc('oomniah_admin_agent_note_v1',{p_revision:actor?.revision,p_user:user,p_request:attempt.current.id,p_note:value});if(r.error)throw r.error;attempt.current=null;setNote('');setMessage('حُفظت الملاحظة بتاريخ وحساب الخادم.');onSaved();}catch(e){setMessage(errorText(e));}finally{lock.current=false;setBusy(false);}}}>
  <h2>إضافة ملاحظة إدارية</h2><p>ملاحظات داخلية محفوظة باسم المسؤول وتاريخ الإضافة. لا تكتب بيانات حساسة.</p><label>الملاحظة<textarea required minLength={3} maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label><button disabled={busy}>حفظ الملاحظة</button>{message&&<p role="status">{message}</p>}
 </form>;
}
