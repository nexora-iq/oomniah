import AdminSelect from '../admin-experience/AdminSelect';
import {useState} from 'react';
export type GuardianCall={id:string;actor_id:string;actor_name?:string;call_time:string;outcome:'approved'|'declined'|'no_answer'|'follow_up';script_version:string;identity_verification_method:string;capacity_verification_method:string;notes:string;legal_approved_at_call:boolean};
export type CallPolicy={script_version:string;script_text:string;legal_consent_policy_approved:boolean};
export default function GuardianCalls({phone,policy,calls,disabled,onSubmit}:{phone?:string;policy:CallPolicy;calls:GuardianCall[];disabled:boolean;onSubmit:(data:Record<string,unknown>)=>void}){
 const [outcome,setOutcome]=useState('follow_up');
 return <section aria-label="توثيق مكالمة ولي الأمر"><h4>مكالمة ولي الأمر — توثيق يدوي</h4>
  {phone&&<p>الرقم المسجل في الطلب: <bdi>{phone}</bdi> · <a href={'tel:'+phone}>اتصال يدوي</a></p>}
  <p>لا يسجل التطبيق الصوت ولا يثبت أن الاتصال وقع تلقائياً. الرقم المقدم في الطلب ليس وحده إثباتاً لهوية الولي أو صفته.</p>
  <p>نسخة النص: <bdi>{policy.script_version}</bdi></p><p>{policy.script_text}</p>
  {!policy.legal_consent_policy_approved&&<p className="agent-warning">اعتماد إجراءات الموافقة القانونية مقفل. توثيق نتيجة approved لا يفتح تفعيل القاصر.</p>}
  <form className="guardian-call-form" onSubmit={e=>{e.preventDefault();onSubmit({...Object.fromEntries(new FormData(e.currentTarget)),script_version:policy.script_version});}}>
   <label>نتيجة المكالمة<AdminSelect name="outcome" value={outcome} onChange={e=>setOutcome(e.target.value)}><option value="follow_up">متابعة مطلوبة</option><option value="no_answer">لا إجابة</option><option value="declined">رفض ولي الأمر</option><option value="approved">ذكر ولي الأمر موافقته — لا تعادل اعتماداً قانونياً تلقائياً</option></AdminSelect></label>
   <label>طريقة التحقق من هوية الولي — دون أرقام مستمسك<input name="identity_verification_method" required={outcome==='approved'} minLength={outcome==='approved'?10:undefined} maxLength={500}/></label>
   <label>طريقة التحقق من صفة الولي وعلاقته<input name="capacity_verification_method" required={outcome==='approved'} minLength={outcome==='approved'?10:undefined} maxLength={500}/></label>
   <label>ملاحظات مختصرة — دون بيانات زائدة<textarea name="notes" maxLength={500}/></label>
   <p>هوية المراجع ووقت المكالمة المسجّل يؤخذان من الخادم. لقبول النتيجة يلزم وصف كل إجراء تحقق بوضوح؛ لا checkbox بديل.</p>
   <button disabled={disabled}>حفظ توثيق المكالمة</button>
  </form><h4>سجل المكالمات — آخر50 حدثاً</h4><ol>{calls.map(c=><li key={c.id}><strong>{({approved:'موافقة مذكورة',declined:'رفض',no_answer:'لا إجابة',follow_up:'متابعة'}as const)[c.outcome]}</strong><p>المراجع: <bdi>{c.actor_name??'مراجع مخول'}</bdi> · {new Date(c.call_time).toLocaleString('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad'})}</p><p>النص: {c.script_version} · إجراء الهوية: {c.identity_verification_method||'لم يُنجز'} · إجراء الصفة: {c.capacity_verification_method||'لم يُنجز'}</p>{c.notes&&<p>{c.notes}</p>}<p>اعتماد قانوني وقت التوثيق: {c.legal_approved_at_call?'مستوفٍ للشروط المسجلة':'غير مستوفٍ؛ التفعيل مقفل'}</p></li>)}</ol>
 </section>;
}
