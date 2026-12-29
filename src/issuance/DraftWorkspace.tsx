import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {FileText,Pencil,Search,Trash2} from 'lucide-react';
import {Button,Empty,ErrorState,Loading,Modal} from '../admin-experience/ui';
import {FloatingField} from './GiftFormControls';
import {workingDraft,type DraftAccess,type DraftRow} from './workingDrafts';
import {date,number} from '../agent-workspace/format';
import {themeDisplayName} from '../theme-management/displayNames';

export function DraftButton({draft,disabled=false,onSaved}:{draft:{active?:DraftRow;save:(name?:string)=>Promise<DraftRow|undefined>;busy:boolean;dirty:boolean;error:string};disabled?:boolean;onSaved?:()=>void}){
 const [open,setOpen]=useState(false),[name,setName]=useState('');
 async function confirm(name?:string){
  if(await draft.save(name)){setOpen(false);setName('');onSaved?.();}
 }
 return <section className="om-draft-bar">
  <button type="button" className="aw-button aw-secondary" disabled={disabled||draft.busy} onClick={()=>{if(draft.active)void confirm();else setOpen(true);}}><FileText size={17}/>{draft.busy?'جارٍ الحفظ…':draft.active?(onSaved?'حفظ المسودة':'حفظ الآن'):'حفظ كمسودة'}</button>
  {(draft.active||draft.dirty||draft.busy)&&<small role="status">{draft.busy?'جارٍ حفظ المسودة…':draft.error?'لم تُحفظ التعديلات الأخيرة':draft.dirty?(onSaved?'حقول مؤقتة · اضغط حفظ لتحديث قائمة المسودات':'بانتظار الحفظ التلقائي…'):'حُفظت المسودة · '+date(draft.active?.updated_at)}</small>}
  {!open&&draft.error&&<small role="alert">{draft.error}</small>}
  {open&&<Modal dismissOnBackdrop title="حفظ مسودة" sheet closeDisabled={draft.busy} onClose={()=>setOpen(false)}><div className="om-draft-form">
   <FloatingField label="اسم المسودة" value={name} onChange={setName} maxLength={120}/>
   {draft.error&&<p role="alert">{draft.error}</p>}
   <Button busy={draft.busy} disabled={!name.trim()||disabled} onClick={()=>void confirm(name.trim())}>{draft.busy?'جارٍ حفظ المسودة…':'حفظ المسودة'}</Button>
  </div></Modal>}
 </section>;
}

export default function DraftWorkspace({access,onOpen,onIssue,history}:{access:DraftAccess;onOpen:(id:string)=>void;onIssue?:(id:string,quote?:number)=>void;history?:(row:DraftRow)=>ReactNode}){
 const {revision,account,accessToken}=access;
 const [search,setSearch]=useState(''),[offset,setOffset]=useState(0),[retry,setRetry]=useState(0);
 const [data,setData]=useState<{rows:DraftRow[];total:number}>(),[error,setError]=useState('');
 const [action,setAction]=useState<{kind:'rename'|'delete'|'issue';row:DraftRow}>(),[name,setName]=useState(''),[busy,setBusy]=useState(false),[actionError,setActionError]=useState('');
 const pending=useRef(false);
 useEffect(()=>{
  const controller=new AbortController();
  const timer=setTimeout(()=>{setError('');void workingDraft<{rows:DraftRow[];total:number}>({revision,account,accessToken},'list',{search,offset},controller.signal)
   .then(value=>{if(!controller.signal.aborted)setData(value);}).catch((failure:Error)=>{if(!controller.signal.aborted)setError(failure.message);});},search?250:0);
  return()=>{clearTimeout(timer);controller.abort();};
 },[revision,account,accessToken,search,offset,retry]);
 async function apply(event:FormEvent){
  event.preventDefault();event.stopPropagation();if(!action||pending.current)return;
  if(action.kind==='issue'){onIssue?.(action.row.id,action.row.quoted_total_iqd);return;}
  pending.current=true;setBusy(true);setActionError('');
  try{
   await workingDraft(access,action.kind,{id:action.row.id,version:action.row.version,name:name.trim()});
   if(action.kind==='delete'&&data?.rows.length===1&&offset)setOffset(Math.max(0,offset-20));
   setAction(undefined);setRetry(n=>n+1);
  }catch(failure){setActionError((failure as Error).message);setRetry(n=>n+1);}
  finally{pending.current=false;setBusy(false);}
 }
 return <section className="om-drafts">
  <div className="aw-search"><Search size={20}/><input type="search" aria-label="البحث في المسودات" placeholder="ابحث باسم المسودة" maxLength={120} value={search} onChange={event=>{setSearch(event.target.value);setOffset(0);}}/></div>
  {error&&<ErrorState message={error} retry={()=>setRetry(n=>n+1)}/>}
  {!data&&!error&&<Loading/>}
  {data&&!data.rows.length&&<Empty>{search?'لا توجد مسودات مطابقة.':'لا توجد مسودات محفوظة.'}</Empty>}
  <div className="om-draft-grid">{data?.rows.slice(0,20).map(row=><article className="aw-card" key={row.id}><FileText size={21}/><h3>{row.name}</h3><p>آخر تعديل · {date(row.updated_at)}</p>
   {onIssue&&<dl><div><dt>الزبون</dt><dd>{row.customer||'غير محدد'}</dd></div><div><dt>الثيم</dt><dd>{row.theme_name?themeDisplayName(row.theme_name,row.theme_name):'غير محدد'}</dd></div><div><dt>السعر المحفوظ</dt><dd>{row.quoted_total_iqd==null?'غير محسوب':number(row.quoted_total_iqd)+' د.ع'}</dd></div></dl>}
   <div><button type="button" className="aw-button" onClick={()=>onOpen(row.id)}>{row.issued_request_id?'رابط الهدية':onIssue?'تعديل المسودة':'استكمال'}</button>
   {onIssue&&!row.issued_request_id&&<Button kind="quiet" onClick={()=>{if(row.kind==='paid'&&row.quoted_total_iqd&&row.can_confirm_payment){setAction({row,kind:'issue'});setActionError('');}else onIssue(row.id,row.kind==='paid'?undefined:row.quoted_total_iqd);}}>توليد الرابط</Button>}
   {history?.(row)}
   <button type="button" className="aw-icon" aria-label={'تسمية '+row.name} onClick={()=>{setAction({row,kind:'rename'});setActionError('');setName(row.name);}}><Pencil size={17}/></button>
   {(!history||onIssue&&!row.issued_request_id&&row.name!=='مسودة بيع تلقائية')&&<button type="button" className="aw-icon" aria-label={'حذف '+row.name} onClick={()=>{setAction({row,kind:'delete'});setActionError('');}}><Trash2 size={17}/></button>}
  </div></article>)}</div>
  {data&&(offset>0||data.rows.length>20)&&<nav className="sales-actions"><Button kind="quiet" disabled={!offset} onClick={()=>setOffset(n=>n-20)}>السابق</Button><Button kind="quiet" disabled={data.rows.length<=20} onClick={()=>setOffset(n=>n+20)}>التالي</Button></nav>}
  {action&&<Modal title={action.kind==='issue'?'تأكيد التحصيل وتوليد الرابط':action.kind==='delete'?'حذف المسودة':'تعديل اسم المسودة'} sheet closeDisabled={busy} onClose={()=>setAction(undefined)}>
   <form onSubmit={apply} className="om-draft-form">{action.kind==='issue'?<p>أؤكد استلام {number(action.row.quoted_total_iqd??0)} د.ع بطريقة الدفع المحفوظة وأريد إصدار هذه الهدية.</p>:action.kind==='rename'?<FloatingField label="اسم المسودة" value={name} onChange={setName} maxLength={120} required/>:<p>حذف «{action.row.name}» من قائمة المسودات؟</p>}
    {actionError&&<p role="alert">{actionError}</p>}
    <Button kind={action.kind==='delete'?'danger':'primary'} type="submit" busy={busy} disabled={action.kind==='rename'&&!name.trim()}>{action.kind==='issue'?'تأكيد وتوليد الرابط':action.kind==='delete'?'حذف المسودة':'حفظ الاسم'}</Button>
   </form></Modal>}
 </section>;
}
