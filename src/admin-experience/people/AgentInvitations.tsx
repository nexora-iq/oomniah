import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Copy,Share2,UserPlus} from 'lucide-react';
import {useAuthoritySession} from '../../authority/client';
import {agentApi,AgentApiError} from '../../agent-onboarding/api';
import {intentStore} from '../../issuance/intentStore';
import {Button,Card,Empty,ErrorState,Loading,Modal,Status,Table} from '../ui';
import {baghdadTime} from '../model';
import {cloudflareAgentOrigin,cloudflareOrigin} from '../../routing/production';

type Invitation={id:string;email:string|null;state:string;display_state?:string;expires_at:string;agent_percent_a:number;agent_percent_b:number;fixed_plan?:'A'|'B'|null};
const states:Record<string,string>={issued:'صادرة',opened:'مفتوحة',reserved:'قيد التسجيل',completed:'مكتملة',expired:'منتهية',cancelled:'ملغاة'};

export default function AgentInvitations({autoOpen=false,onClose}:{autoOpen?:boolean;onClose?:()=>void}){
 const owner=useAuthoritySession()!;
 const [open,setOpen]=useState(autoOpen),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [result,setResult]=useState<{id:string;link:string;expires_at?:string}>();
 const [cancelling,setCancelling]=useState(false);
 const [percent,setPercent]=useState('');
 const [invitations,setInvitations]=useState<Invitation[]>(),[listError,setListError]=useState(''),[refresh,setRefresh]=useState(0);
 const running=useRef(false);
 useEffect(()=>{
  if(autoOpen)return;
  let live=true;
  setListError('');
  void agentApi.call<Invitation[]>('/admin/invites').then(value=>{
   if(live)setInvitations(value);
  }).catch((failure:Error)=>{if(live)setListError(failure.message);});
  return()=>{live=false;};
 },[autoOpen,refresh,owner.revision]);
 function close(){if(!running.current){setOpen(false);onClose?.();}}
 async function create(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(running.current)return;
  running.current=true;setBusy(true);setError('');setNotice('');
  const input={percent};
  let store:ReturnType<typeof intentStore>|undefined;
  try{
   store=intentStore(sessionStorage,'oomniah:enrollment-invite:'+owner.user_id+':'+percent);
   const request_id=await store.save(crypto.randomUUID(),input).catch(error=>{
    if(store?.read())throw Error('توجد محاولة بهذه النسبة لم تُحسم. أعد المحاولة لاسترجاع رابطها.');
    throw error;
   });
   const value=await agentApi.call<{id:string;link:string;expires_at?:string}>('/admin/enrollment/invite',{...input,request_id,revision:owner.revision});
   const link=new URL(value.link,location.origin);
   const inviteOrigin=cloudflareOrigin(location.origin)?cloudflareAgentOrigin:location.origin;
   if(link.origin!==inviteOrigin||link.username||link.password||link.search||link.pathname!=='/agent/join'||!/^#invite=[a-f0-9]{64}$/.test(link.hash))throw Error('تعذّر استلام رابط الدعوة.');
   store.clear();setResult({...value,link:link.href});setRefresh(value=>value+1);
  }catch(reason){
   if(reason instanceof AgentApiError&&['INVALID_INVITE','INVITE_ACCOUNT_ALREADY_EXISTS','INVITE_ALREADY_PENDING','INVITE_APPLICATION_IN_PROGRESS','INVITE_REQUEST_CONFLICT','INVITE_SCOPE_CONFLICT','INVITE_UNAVAILABLE'].includes(reason.code))store?.clear();
   setError((reason as Error).message);
  }finally{running.current=false;setBusy(false);}
 }
 async function cancel(){
  if(!result||running.current)return;
  running.current=true;setBusy(true);setError('');
  try{
   await agentApi.call('/admin/enrollment/cancel',{revision:owner.revision,id:result.id});
   setResult(undefined);setCancelling(false);setNotice('أُلغيت الدعوة.');setPercent('');setRefresh(value=>value+1);
  }catch(failure){setError((failure as Error).message);}
  finally{running.current=false;setBusy(false);}
 }
 function share(link:string){
  if(typeof navigator.share==='function'){
   void navigator.share({title:'دعوة الانضمام إلى أمنية',url:link})
    .catch(failure=>{if(failure.name!=='AbortError')setNotice('تعذرت المشاركة. يمكنك نسخ الرابط.');});
  }else{
   void navigator.clipboard.writeText(link).then(()=>setNotice('نُسخ الرابط للمشاركة.')).catch(()=>setNotice('حدّد الرابط لنسخه ومشاركته.'));
  }
 }
 return <><Card className="adm-agent-invite-entry">
  <div className="ap-section-heading"><div><h2>دعوات الوكلاء</h2><p className="ap-muted">أنشئ رابط انضمام مستقل لكل متقدم. يراجع المؤسس الطلب والمستمسكات قبل إعداد الحساب.</p></div>
  <Button onClick={()=>{setPercent('');setResult(undefined);setError('');setNotice('');setOpen(true);}}><UserPlus size={18}/> إضافة وكيل</Button></div>
 </Card>{!autoOpen&&<Card>
  <h3>الدعوات الحالية</h3>
  {listError?<ErrorState message={listError} retry={()=>setRefresh(value=>value+1)}/>:
   !invitations?<Loading/>:invitations.length===0?<Empty>لا توجد دعوات.</Empty>:
   <Table headings={['البريد الإلكتروني','الحالة','تنتهي في','النظام المالي','حصة الوكيل']}
    rows={invitations.map(invite=>[invite.email??'يحدده المتقدم',states[invite.display_state??invite.state]??'قيد المتابعة',
     baghdadTime(invite.expires_at),invite.fixed_plan==='A'?'الوكيل يستلم':invite.fixed_plan==='B'?'أمنية تستلم':'حسب اختيار المتقدم',
     invite.fixed_plan||invite.agent_percent_a===invite.agent_percent_b?String(invite.fixed_plan==='A'?invite.agent_percent_a:invite.agent_percent_b)+'٪':
     `A ${invite.agent_percent_a}٪ · B ${invite.agent_percent_b}٪`])}/>}
 </Card>}{open&&<Modal title="إضافة وكيل" center className="adm-agent-invite-dialog" closeDisabled={busy} onClose={close}>
  {result?<Card className="adm-invite-success"><Status tone="green">الدعوة جاهزة</Status><h3>رابط تسجيل المتقدم</h3>
   {result.expires_at&&<p>تنتهي الدعوة {baghdadTime(result.expires_at)}.</p>}
   <label>رابط الدعوة<input dir="ltr" readOnly value={result.link}/></label>
   <Button kind="quiet" onClick={()=>void navigator.clipboard.writeText(result.link).then(()=>setNotice('تم نسخ الرابط.')).catch(()=>setNotice('تعذر النسخ. يمكنك تحديد الرابط ونسخه.'))}><Copy size={16}/> نسخ الدعوة</Button>
   <Button kind="quiet" onClick={()=>share(result.link)}><Share2 size={16}/> مشاركة الرابط</Button>
   {cancelling?<div className="ap-actions"><Button kind="danger" disabled={busy} onClick={()=>void cancel()}>تأكيد إلغاء الدعوة</Button>
    <Button kind="quiet" disabled={busy} onClick={()=>setCancelling(false)}>العودة للرابط</Button></div>:
    <Button kind="quiet" onClick={()=>setCancelling(true)}>إلغاء الدعوة غير المستخدمة</Button>}
   {error&&<p className="ap-error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}</Card>:<form id="agent-invite-form" className="ap-form" onSubmit={create}>
   <p className="ap-muted">أدخل نسبة الوكيل لإنشاء رابط تسجيل خاص به.</p>
   <div className="ap-fields enrollment-invite-shares">
    <label>نسبة الوكيل ٪<input type="number" name="percent" min="0" max="100" step="0.01" required disabled={busy}
     inputMode="decimal" dir="ltr" value={percent} onChange={e=>setPercent(e.target.value)}/></label>
    <label>نسبة أمنية ٪<output dir="ltr">{percent&&Number(percent)>=0&&Number(percent)<=100?Number((100-Number(percent)).toFixed(2))+'%':'—'}</output></label>
   </div>
   {error&&<p className="ap-error" role="alert">{error}</p>}
   {notice&&<p role="status">{notice}</p>}
   <Button type="submit" disabled={busy||percent===''} aria-busy={busy}>{busy?'جارٍ إنشاء الدعوة…':'إنشاء رابط الدعوة'}</Button>
  </form>}
 </Modal>}</>;
}
