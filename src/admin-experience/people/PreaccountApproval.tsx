import {useEffect,useRef,useState,type FormEvent} from 'react';
import AdminSelect from '../AdminSelect';
import {agentApi} from '../../agent-onboarding/api';
import {useAuthoritySession} from '../../authority/client';
import {Button,Card} from '../ui';

export default function PreaccountApproval({application,revision,plan,percent,fixedPlan,onChanged}:{
 application:string;revision:string;plan:string;percent:string;fixedPlan?:'A'|'B'|null;onChanged:()=>void;
}){
 const authority=useAuthoritySession()!;
 const [email,setEmail]=useState(''),[state,setState]=useState(''),[link,setLink]=useState(''),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[setupUntil,setSetupUntil]=useState('');
 const lock=useRef(false);
 const usable=!!(setupUntil&&Date.parse(setupUntil)>Date.now());
 useEffect(()=>{
  let live=true;
  void agentApi.call('/admin/preaccount/status',{revision:authority.revision,application_id:application}).then(result=>{
   if(!live)return;
   setEmail(result.email??'');setState(result.state);setSetupUntil(result.setup_until??'');
  }).catch(failure=>{if(live)setError(failure.message);});
  return()=>{live=false;};
 },[authority.revision,application,revision]);
 async function action(work:()=>Promise<void>){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{await work();}catch(failure){setError((failure as Error).message);}
  finally{lock.current=false;setBusy(false);}
 }
 async function prepare(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const form=new FormData(event.currentTarget);
  await action(async()=>{
   const result=await agentApi.call<{link:string;expires_in:number}>('/admin/preaccount/accept',{
    revision:authority.revision,application_id:application,expected_revision:revision,email,
    plan:fixedPlan??form.get('plan'),percent:fixedPlan?percent:form.get('percent'),request_id:crypto.randomUUID(),confirmed:true,
   });
   setLink(result.link);setState('accepted');setSetupUntil(new Date(Date.now()+result.expires_in*1000).toISOString());
   onChanged();
  });
 }
 return <Card>
  <h3>قبول الطلب وإعداد الحساب</h3>
  {state==='accepted'&&usable?<div className="ap-result">
   {link&&<label>رابط إعداد الحساب<input readOnly dir="ltr" value={link} onFocus={event=>event.currentTarget.select()}/></label>}
   <div className="ap-actions">
    <Button onClick={()=>void action(async()=>{
     await agentApi.call('/admin/preaccount/send',{revision:authority.revision,application_id:application});
     setNotice('قبل مزوّد البريد طلب إرسال الرابط إلى البريد المسجل بالدعوة.');
    })} busy={busy}>إرسال رابط الإعداد إلى بريد الوكيل</Button>
    {link&&<Button kind="quiet" onClick={()=>void action(async()=>{
     await navigator.clipboard.writeText(link);setNotice('نُسخ رابط إعداد الحساب.');
    })}>نسخ رابط إعداد الحساب</Button>}
    <Button kind="quiet" disabled={busy} onClick={()=>{setSetupUntil('');setLink('');}}>تجهيز رابط جديد</Button>
   </div>
  </div>:<form className="ap-form" onSubmit={prepare}>
   <label>البريد المرتبط بالدعوة<input type="email" required value={email} maxLength={254} readOnly={!!fixedPlan} onChange={event=>setEmail(event.target.value)}/></label>
   {fixedPlan?<p>النظام {fixedPlan} · حصة الوكيل {percent}٪</p>:<div className="ap-fields">
    <label>نظام الوكالة<AdminSelect name="plan" defaultValue={plan}><option value="A">الوكيل يستلم الأموال</option><option value="B">أمنية تستلم الأموال</option></AdminSelect></label>
    <label>حصة الوكيل %<input name="percent" type="number" min="0" max="100" step="0.01" defaultValue={percent} required/></label>
   </div>}
   <Button type="submit" busy={busy} disabled={!email}>قبول الطلب وتجهيز رابط إعداد الحساب</Button>
  </form>}
  {error&&<p role="alert">{error}</p>}
  {notice&&<p role="status">{notice}</p>}
 </Card>;
}
