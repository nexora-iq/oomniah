import {useEffect,useRef,useState} from 'react';
import {Button,ErrorState,Loading} from '../admin-experience/ui';
import {recordRpc} from '../records/api';
import {editLink,editMessages,generateEditToken,hashEditToken,type EditAdminState} from './api';

type Action='baseline'|'rotate'|'confirm';
export default function CustomerEditAdmin({gift,revision,busyChange}:{gift:string;revision:string;busyChange:(busy:boolean)=>void}){
 const [state,setState]=useState<EditAdminState>(),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [busy,setBusy]=useState<Action>(),[retry,setRetry]=useState(0),[link,setLink]=useState('');
 const [baseline,setBaseline]=useState(''),[confirm,setConfirm]=useState(false),[rotate,setRotate]=useState(false);
 const pending=useRef<{action:Action;request:string;input?:Record<string,unknown>;token?:string}>(undefined);
 const running=useRef(false);
 useEffect(()=>{
  const controller=new AbortController();
  setError('');
  void recordRpc<EditAdminState>('oomniah_customer_edit_admin_v1',{p_gift:gift,p_revision:revision,p_action:'status'},controller.signal)
   .then(value=>{if(!controller.signal.aborted)setState(value);})
   .catch(failure=>{if(!controller.signal.aborted)setError(failure.message);});
  return()=>controller.abort();
 },[gift,revision,retry]);

 async function apply(action:Action){
  if(running.current)return;
  running.current=true;setBusy(action);busyChange(true);setError('');setNotice('');
  try{
   const attempt=pending.current??{action,request:crypto.randomUUID()};
   if(attempt.action!==action)return;
   pending.current=attempt;
   if(!attempt.input){
    if(action==='baseline')attempt.input={used:Number(baseline)};
    else if(action==='rotate'){
     attempt.token=generateEditToken();
     attempt.input={hash:await hashEditToken(attempt.token)};
    }else attempt.input={};
   }
   const result=await recordRpc<EditAdminState>('oomniah_customer_edit_admin_v1',{
    p_gift:gift,p_revision:revision,p_action:action,p_request:attempt.request,p_input:attempt.input,
   });
   pending.current=undefined;
   if(result.state!=='ok'){setError(editMessages[result.state]??editMessages.unavailable);setRetry(n=>n+1);return;}
   setState({...result,needs_review:false});
   if(attempt.token)setLink(editLink(attempt.token));
   setConfirm(false);setRotate(false);
   setNotice(action==='rotate'?'رابط التعديل جاهز للنسخ.':action==='baseline'?'ثُبّت عدد التعديلات المستخدمة.':'تفعّل تعديل مدفوع واحد.');
  }catch(failure){
   setError((failure as {code?:string}).code==='EDIT_BASELINE_LOCKED'?'ثُبّت الرصيد مسبقاً. أعد فتح حالة الرابط.':'تعذّر تأكيد الإجراء. أعد المحاولة من الزر نفسه.');
  }finally{running.current=false;setBusy(undefined);busyChange(false);}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(link);setNotice('تم نسخ رابط تعديل الهدية.');}
  catch{setNotice('حدّد الرابط وانسخه مباشرة.');}
 }
 if(!state)return error?<ErrorState message={error} retry={()=>setRetry(n=>n+1)}/>:<Loading/>;
 if(state.state!=='ok')return <p role="status">{editMessages[state.state]??editMessages.unavailable}</p>;
 return <div className="om-record-fields">
  <p>المجانية المستخدمة {state.used} من ٣ · المتبقية {state.remaining}</p>
  <p>التعديل المدفوع {state.paid_ready?'جاهز للحفظ مرة واحدة':state.paid_used?'المستخدم '+state.paid_used:'غير مفعّل'}</p>
  {state.needs_review?<div className="ap-fields">
   <p>هدية سابقة. اختر عدد التعديلات الناجحة التي استخدمها الزبون حسب سجلك. استبعد المحاولات الفاشلة.</p>
   <label>التعديلات المجانية المستخدمة<select value={baseline} onChange={event=>setBaseline(event.target.value)} disabled={!!busy||!!pending.current}>
    <option value="">اختر العدد</option>{[0,1,2,3].map(n=><option key={n} value={n}>{n.toLocaleString('ar-IQ')}</option>)}
   </select></label>
   <Button busy={busy==='baseline'} disabled={!baseline||!!busy} onClick={()=>void apply('baseline')}>{busy==='baseline'?'جارٍ التثبيت…':'تثبيت العدد'}</Button>
  </div>:<>
   {link&&<label>رابط التعديل الخاص<input dir="ltr" readOnly value={link} onFocus={event=>event.target.select()}/></label>}
   <div className="om-record-actions">
    {link&&<Button kind="quiet" onClick={()=>void copy()}>نسخ رابط تعديل الهدية</Button>}
    {(!state.issued||rotate||pending.current?.action==='rotate')?<Button busy={busy==='rotate'} disabled={!!busy||!!pending.current&&pending.current.action!=='rotate'} onClick={()=>void apply('rotate')}>
     {busy==='rotate'?'جارٍ إصدار الرابط…':state.issued?'استبدال الرابط وإبطال السابق':'إصدار رابط التعديل'}
    </Button>:<Button kind="quiet" disabled={!!busy||!!pending.current} onClick={()=>setRotate(true)}>إصدار رابط بديل</Button>}
    {state.issued&&state.remaining===0&&!state.paid_ready&&<Button kind={confirm?'primary':'quiet'} busy={busy==='confirm'}
     disabled={!!busy||!!pending.current&&pending.current.action!=='confirm'} onClick={()=>confirm?void apply('confirm'):setConfirm(true)}>
      {busy==='confirm'?'جارٍ تأكيد الاستلام…':confirm?'تأكيد الاستلام وتفعيل التعديل':'تأكيد استلام ٥٬٠٠٠ وتفعيل تعديل واحد'}
    </Button>}
   </div>
   {rotate&&<p>يبطل الرابط السابق عند إصدار البديل. تبقى التعديلات المحتسبة محفوظة.</p>}
   {confirm&&<p>اضغط تأكيد الاستلام بعد استلام ٥٬٠٠٠ دينار فعلياً بالطريقة المعتمدة.</p>}
  </>}
  {error&&<p role="alert">{error}</p>}
  {notice&&<p role="status">{notice}</p>}
 </div>;
}
