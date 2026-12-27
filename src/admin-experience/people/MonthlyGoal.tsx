import DateField from '../DateField';
import {useEffect,useRef,useState} from 'react';
import {useAuthoritySession} from '../../authority/client';
import {intentStore} from '../../issuance/intentStore';
import {Button,Card,Status} from '../ui';
import {CountUp} from '../CountUp';
import {call,type Goal} from './api';

const states={achieved:'حقق الهدف',not_achieved:'لم يحقق الهدف',in_progress:'الهدف قيد الإنجاز',exempt:'معفى من الهدف'};
export default function MonthlyGoal({goal,account,onChanged}:{goal?:Goal;account?:string;onChanged?:()=>void}){
 const authority=useAuthoritySession(),lock=useRef(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [month,setMonth]=useState(''),[selected,setSelected]=useState<Goal>(),[loading,setLoading]=useState(false);
 const [refresh,setRefresh]=useState(0);
 const currentMonth=goal?.month.slice(0,7)??'',target=month||currentMonth;
 const current=target===currentMonth?goal:selected?.month.slice(0,7)===target?selected:undefined;
 const canDecide=!!(authority?.owner&&account&&onChanged);
 useEffect(()=>{
  if(!onChanged)return;
  const update=()=>{if(!document.hidden&&!lock.current)onChanged();};
  const timer=setInterval(update,60000);
  window.addEventListener('focus',update);
  return()=>{clearInterval(timer);window.removeEventListener('focus',update);};
 },[onChanged]);
 useEffect(()=>{
  if(!canDecide||!target||target===currentMonth){setLoading(false);return;}
  const controller=new AbortController();
  setLoading(true);setSelected(undefined);setError('');
  void call<Goal>('oomniah_agent_goal_review_month_v1',{p_revision:authority?.revision,p_account:account,p_month:target+'-01'},controller.signal)
   .then(data=>{if(!controller.signal.aborted)setSelected(data);})
   .catch(error=>{if(!controller.signal.aborted)setError(error.code==='GOAL_MONTH_NOT_ELIGIBLE'?'اختر شهراً من تاريخ الانضمام وحتى الشهر الحالي.':error.message);})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[account,authority?.revision,canDecide,currentMonth,target,refresh]);
 if(!goal)return <Card><h3>هدف المبيعات الشهري</h3><p className="ap-muted">يتوفر الهدف بعد اكتمال الربط المالي المعتمد.</p></Card>;
 async function change(){
  if(!canDecide||!authority||!account||!current||lock.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  const input={account,month:current.month,enabled:!current.manual_exempt},store=intentStore(sessionStorage,'oomniah:goal-exemption:'+authority.user_id+':'+account+':'+current.month);
  try{
   const id=await store.save(crypto.randomUUID(),input);
   const data=await call<{goal:Goal}>('oomniah_agent_goal_exemption_v1',{p_revision:authority.revision,p_account:account,p_request:id,p_month:input.month,p_enabled:input.enabled});
   store.clear();
   if(target!==currentMonth)setSelected(data.goal);
   setNotice(input.enabled?'أُعفي الوكيل للشهر المحدد.':'أُلغي الإعفاء الإداري وبقيت المبيعات الفعلية محسوبة.');
   onChanged?.();window.dispatchEvent(new Event('oomniah:records-changed'));
  }catch(error){
   if((error as {rollback?:boolean}).rollback)store.clear();
   setError((error as {code?:string}).code==='GOAL_MONTH_NOT_ELIGIBLE'?'لا يمكن تغيير الإعفاء لهذا الشهر.':(error as Error).message);
  }finally{lock.current=false;setBusy(false);}
 }
 const status=current?.exempt?'exempt':current?.status??(current&&current.count>=current.minimum?'achieved':'in_progress');
 const progress=current?.progress??(current?.minimum?Math.round(current.count/current.minimum*100):0);
 const reviewMonth=goal.review_month?.slice(0,7);
 return <Card className="ap-goal" entity={account}>
  <div className="ap-section-heading"><div><h3>هدف المبيعات الشهري</h3><p className="ap-muted">{target} · توقيت بغداد</p></div>
   {current&&<Status tone={status==='achieved'?'green':status==='not_achieved'?'red':status==='exempt'?'neutral':'amber'}>{states[status]}</Status>}</div>
  {canDecide&&goal.review_required&&reviewMonth&&<p role="status">لم يحقق الوكيل هدف {reviewMonth} دون إعفاء. راجع الشهر، أو اتخذ قرار حظر الحساب يدوياً من ملف الوكيل.</p>}
  {canDecide&&<div className="ap-actions">
   <label>شهر الهدف<DateField type="month" min={goal.joined_month?.slice(0,7)} max={currentMonth} value={target} disabled={busy}
    onChange={event=>{setMonth(event.target.value);setNotice('');setError('');}}/></label>
   {reviewMonth&&target!==reviewMonth&&<Button kind="quiet" disabled={busy} onClick={()=>{setMonth(reviewMonth);setNotice('');}}>عرض الشهر غير المستوفى</Button>}
  </div>}
  {loading&&<p role="status">جارٍ تحميل نتيجة الشهر…</p>}
  {current&&<>
   <dl className="ap-person-stats"><div><dt>الهدف الشهري</dt><dd><CountUp value={current.minimum}/></dd></div>
    <div><dt>المبيعات الفعلية</dt><dd><CountUp value={current.count}/></dd></div><div><dt>نسبة الإنجاز</dt><dd><CountUp value={progress} suffix="%"/></dd></div>
    <div><dt>العدد المتبقي</dt><dd><CountUp value={current.remaining??Math.max(0,current.minimum-current.count)}/></dd></div></dl>
   <progress max={100} value={Math.min(100,progress)} aria-label="نسبة إنجاز هدف المبيعات"/>
   <p className="ap-muted">الإعفاء يخص الشهر المحدد. تبقى المبيعات والأرباح محتسبة وفق عملياتها الأصلية.</p>
   {current.exempt&&!current.manual_exempt&&<p className="ap-muted">{current.exemption_source==='joining_month'?'هذا شهر الانضمام، وهو معفى تلقائياً.':'هذا الشهر معفى وفق تاريخ بدء تطبيق الأهداف.'}</p>}
   {canDecide&&<div className="ap-actions"><Button kind="quiet" busy={busy} onClick={()=>void change()}>{current.manual_exempt?'إلغاء الإعفاء':target===currentMonth?'إعفاء الوكيل لهذا الشهر':'إعفاء الوكيل للشهر المحدد'}</Button>
    <Button kind="quiet" disabled={busy} onClick={()=>{setRefresh(value=>value+1);onChanged?.();}}>تحديث الهدف</Button></div>}
  </>}
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 </Card>;
}

