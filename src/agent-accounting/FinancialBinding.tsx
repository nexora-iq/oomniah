import AdminSelect from '../admin-experience/AdminSelect';
import {useEffect,useRef,useState} from 'react';
import {supabase} from '../supabase';
type BindingContext={actor_revision:string;account_id:string|null;ready:boolean;binding_allowed:boolean;blockers:string[];due_day:number;due_hour:number};
const labels:Record<string,string>={IDENTITY_NOT_ACTIVE:'المراجعة الإدارية غير مكتملة',SIGNED_FINANCIAL_AGREEMENT_REQUIRED:'يلزم عقد مالي معتمد وموافقة الوكيل عليه؛ المسودة لا تكفي',AGENT_AUTHORITY_NOT_ACTIVE:'سلطة الوكيل غير نشطة',BRANCH_OR_PROFILE_BLOCKED:'الفرع أو الحساب موقوف'};
export default function FinancialBinding({applicationId,reviewRevision}:{applicationId:string;reviewRevision:string}){
 const [context,setContext]=useState<BindingContext|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0);
 const intent=useRef({account:crypto.randomUUID(),request:crypto.randomUUID()}),lock=useRef(false);
 useEffect(()=>{let alive=true;setContext(null);void supabase.rpc('oomniah_accounting_binding_context_v2',{p_application:applicationId}).then(r=>{if(!alive)return;if(r.error){setMessage('تعذر قراءة الربط المالي بالصلاحيات الحالية.');return;}setContext(r.data as BindingContext);});return()=>{alive=false;};},[applicationId,reviewRevision,refresh]);
 return <section className="agent-upload financial-binding" aria-label="الربط المالي"><h4>ربط الوكيل بالمحاسبة</h4>{message&&<p role="status">{message}</p>}{context&&<>
  {context.ready?<p>الحساب المالي جاهز. تُسجل المدفوعات عند استلامها فعلياً.</p>:<><ul>{context.blockers.map(b=><li key={b}>{labels[b]||b}</li>)}</ul><form onSubmit={async e=>{e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);const f=new FormData(e.currentTarget);try{
   const r=await supabase.rpc('oomniah_accounting_bind_manual_v2',{p_request:intent.current.request,p_application:applicationId,p_account:context.account_id||intent.current.account,p_actor_revision:context.actor_revision,p_due_day:Number(f.get('due_day')),p_due_hour:Number(f.get('due_hour'))});
   if(r.error)throw Error('رفض الخادم الربط؛ راجع العقد والجاهزية والصلاحية. لا تنشئ حساباً بديلاً قبل التحقق.');setMessage('حُفظ الربط المالي دون تغيير أرصدة قديمة.');setRefresh(x=>x+1);
  }catch(err){setMessage((err as Error).message);}finally{lock.current=false;setBusy(false);}}}>
   <label>يوم تسديد حصة أمنية الأسبوعي — بتوقيت بغداد<AdminSelect name="due_day" required defaultValue={context.account_id?context.due_day:''}><option value="">اختر الموعد المعتمد</option>{['الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت','الأحد'].map((d,i)=><option key={d} value={i+1}>{d}</option>)}</AdminSelect></label>
   <label>ساعة التسديد — 0 إلى23<input name="due_hour" type="number" min={0} max={23} required defaultValue={context.account_id?context.due_hour:''}/></label>
   <p>يلزم تخويل اعتماد الوكلاء وإدارة الحسابات المالية.</p><button disabled={busy||!context.binding_allowed}>حفظ الربط أو إعادة المزامنة المعتمدة</button>
  </form></>}
 </>}</section>;
}
