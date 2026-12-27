import {useEffect,useId,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {ArrowLeft,ArrowUpLeft,BadgeCheck,Check,Clock3,Copy,ExternalLink,FileText,Flag,Gift,LockKeyhole,RefreshCw,Search,ShieldCheck} from 'lucide-react';
import {Button,Card,Empty,ErrorState,Loading,Modal,Status} from '../ui';
import AdminSelect from '../AdminSelect';
import {baghdadTime} from '../model';
import {useAuthoritySession} from '../../authority/client';
import {supabase} from '../../supabase';
import {canonicalReportedAccount,reportEvidenceUrl,reportPlatforms,type ReportPlatform} from '../../website-cms/accountReport';
import {SocialIcon} from '../../website-cms/SocialLinks';
import './account-reports.css';

const labels={new:'جديد',reviewing:'قيد التحقق',verified:'تم التحقق',dismissed:'مغلق دون تأكيد'} as const;
type State=keyof typeof labels;
const tones:Record<State,string>={new:'blue',reviewing:'amber',verified:'green',dismissed:'neutral'};

type Row={id:string;account_url:string;platform:ReportPlatform;status:State;created_at:string;reward_at:string|null};
type Detail=Row&{details:string;contact:string;evidence_url:string;updated_at:string;reward_reference:string|null};
type Page={items:Row[];new_count:number;more:boolean};

async function readReports<T>(rpc:string,args:Record<string,unknown>,signal=AbortSignal.timeout(8000)){
 const result=await supabase.rpc(rpc,args).abortSignal(signal);
 if(result.error)throw result.error;
 return result.data as T;
}

function ReportStatus({state}:{state:State}){
 return <Status tone={tones[state]}><span className="ap-report-status-dot" aria-hidden/>{labels[state]}</Status>;
}

function RewardStatus(){
 return <Status tone="green"><Gift size={13} aria-hidden/> مكافأة موثَّقة</Status>;
}

function shortLink(value:string){
 try{
  const {hostname,pathname}=new URL(value);
  return hostname.replace(/^www[.]/,'')+(pathname==='/'?'':pathname);
 }catch{return value;}
}

function CopyValue({value,label}:{value:string;label:string}){
 const [result,setResult]=useState<'copied'|'failed'>();
 async function copy(){
  try{await navigator.clipboard.writeText(value);setResult('copied');}
  catch{setResult('failed');}
 }
 return <div className="ap-report-copy">
  <Button kind="quiet" onClick={()=>void copy()}>
   {result==='copied'?<Check size={16} aria-hidden/>:<Copy size={16} aria-hidden/>}
   <span>{label}</span>
  </Button>
  <span className="ap-report-copy-result" role="status">{result==='copied'?'تم النسخ':result==='failed'?'تعذّر النسخ':''}</span>
 </div>;
}

function ReportSection({icon,title,children,className=''}:{icon:ReactNode;title:string;children:ReactNode;className?:string}){
 const heading=useId();
 return <section className={'ap-card ap-report-panel '+className} aria-labelledby={heading}>
  <header className="ap-report-panel-title"><span className="ap-report-icon" aria-hidden>{icon}</span><h3 id={heading}>{title}</h3></header>
  {children}
 </section>;
}

export default function AccountReportsWorkspace(){
 const authority=useAuthoritySession(),revision=String(authority?.revision??'');
 const [page,setPage]=useState<Page>(),[item,setItem]=useState<Detail>();
 const [filter,setFilter]=useState<State|''>(''),[search,setSearch]=useState(''),[draft,setDraft]=useState(''),[offset,setOffset]=useState(0);
 const [selected,setSelected]=useState<string>(),[refresh,setRefresh]=useState(0);
 const [next,setNext]=useState<State>('reviewing'),[reward,setReward]=useState('');
 const [listError,setListError]=useState(''),[detailError,setDetailError]=useState(false),[saveError,setSaveError]=useState('');
 const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [confirm,setConfirm]=useState<'dismissed'|'reward'>();
 const confirmationFocus=useRef<HTMLElement>(null);
 const formId=useId(),saving=useRef(false);
 useEffect(()=>{if(confirm)confirmationFocus.current?.focus();},[confirm]);
 useEffect(()=>{
  if(!authority?.owner)return;
  const controller=new AbortController();
  setPage(undefined);setListError('');
  void readReports<Page>('oomniah_account_reports_admin_v1',{p_revision:revision,p_status:filter,p_query:search,p_offset:offset},
   AbortSignal.any([controller.signal,AbortSignal.timeout(8000)])).then(data=>{
   if(!controller.signal.aborted)setPage(data);
  }).catch(error=>{
   if(!controller.signal.aborted)setListError(error?.code==='PGRST202'?'يحتاج قسم البلاغات تفعيل عقده في قاعدة البيانات.':'تعذّر تحميل البلاغات.');
  });
  return()=>controller.abort();
 },[revision,authority?.owner,filter,search,offset,refresh]);
 useEffect(()=>{
  setItem(undefined);setDetailError(false);setSaveError('');setNotice('');setConfirm(undefined);
  if(!selected||!authority?.owner)return;
  const controller=new AbortController();
  void readReports<{item:Detail|null}>('oomniah_account_reports_admin_v1',{p_revision:revision,p_id:selected},
   AbortSignal.any([controller.signal,AbortSignal.timeout(8000)])).then(({item:record})=>{
   if(controller.signal.aborted)return;
   if(!record){setDetailError(true);return;}
   setItem(record);setNext(record.status);setReward('');
  }).catch(()=>{if(!controller.signal.aborted)setDetailError(true);});
  return()=>controller.abort();
 },[revision,authority?.owner,selected,refresh]);
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!item||saving.current||(next===item.status&&!reward.trim()))return;
  const confirmation=reward.trim()?'reward':next==='dismissed'?'dismissed':undefined;
  if(confirmation&&confirm!==confirmation){setSaveError('');setNotice('');setConfirm(confirmation);return;}
  saving.current=true;setBusy(true);setSaveError('');setNotice('');
  try{
   const record=await readReports<Detail>('oomniah_account_report_review_v1',{
    p_revision:revision,p_id:item.id,p_expected:item.updated_at,p_status:next,p_reward_reference:reward.trim()||null,
   });
   setItem(record);setReward('');setNext(record.status);setConfirm(undefined);
   setNotice(record.reward_at?'سُجّلت المكافأة اليدوية.':'حُفظت نتيجة مراجعة البلاغ.');
   setPage(current=>current?{
    ...current,new_count:current.new_count+Number(record.status==='new')-Number(item.status==='new'),
    items:current.items.map(row=>row.id===record.id?{...row,status:record.status,reward_at:record.reward_at}:row)
     .filter(row=>!filter||row.status===filter),
   }:current);
  }catch(error){
   const code=(error as {message?:string}).message;
   setSaveError(code==='ACCOUNT_REPORT_CONFLICT'?'تغيّر البلاغ. حدّثه قبل الحفظ.':
    code==='ACCOUNT_REPORT_REWARD_RESERVED'?'مرجع المكافأة مسجّل لبلاغ آخر.':'تعذّر تأكيد الحفظ. أعد المحاولة.');
  }finally{saving.current=false;setBusy(false);}
 }
 if(!authority?.owner)return null;
 const target=item&&canonicalReportedAccount(item.account_url);
 const evidence=item?.evidence_url?reportEvidenceUrl(item.evidence_url):null;
 const filtered=Boolean(search||filter);
 function resetFilters(){
  setDraft('');setSearch('');setFilter('');setOffset(0);
 }
 function editReview(){
  setSaveError('');setNotice('');
 }
 return <section className="ap-account-reports" dir="rtl">
  <header className="ap-page-heading ap-reports-heading">
   <div><h1>بلاغات الحسابات</h1><p>راجع الحسابات المبلَّغ عنها وسجّل نتيجة التحقق.</p></div>
   <div className="ap-report-toolbar">
    {page&&<Status tone={page.new_count?'blue':'neutral'}><Flag size={14} aria-hidden/> {page.new_count.toLocaleString('ar-IQ')} بلاغ جديد</Status>}
    <Button kind="quiet" onClick={()=>setRefresh(value=>value+1)} disabled={!page&&!listError}><RefreshCw size={16} aria-hidden/> تحديث</Button>
   </div>
  </header>
  <Card className="ap-report-filters">
   <form onSubmit={event=>{event.preventDefault();setOffset(0);setSearch(draft.trim());}}>
    <label htmlFor={formId+'-search'}>البحث برابط الحساب
     <span className="ap-report-search"><Search size={18} aria-hidden/>
      <input id={formId+'-search'} type="search" dir="auto" placeholder="اكتب جزءاً من الرابط" maxLength={150} value={draft} onChange={event=>setDraft(event.target.value)}/>
     </span>
    </label>
    <label>حالة البلاغ<AdminSelect value={filter} onChange={event=>{setOffset(0);setFilter(event.target.value as State|'');}}>
     <option value="">كل الحالات</option>{Object.entries(labels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
    </AdminSelect></label>
    <div className="ap-report-filter-actions">
     <Button type="submit"><Search size={16} aria-hidden/> بحث</Button>
     {(filtered||draft)&&<Button kind="quiet" onClick={resetFilters}>مسح الفلاتر</Button>}
    </div>
   </form>
  </Card>
  {listError?<ErrorState message={listError} retry={()=>setRefresh(value=>value+1)}/>:!page?
   <Card className="ap-report-loading"><Loading/></Card>:
   page.items.length?<div className="ap-report-list">{page.items.slice(0,20).map(row=><Card key={row.id} className="ap-report-row">
    <div className="ap-report-identity">
     <span className="ap-report-icon" aria-hidden><SocialIcon platform={row.platform}/></span>
     <div><h2>{reportPlatforms[row.platform]}</h2><bdi className="ap-report-short-link" dir="ltr">{shortLink(row.account_url)}</bdi></div>
    </div>
    <div className="ap-report-meta">
     <div className="ap-report-badges"><ReportStatus state={row.status}/>{row.reward_at&&<RewardStatus/>}</div>
     <time dateTime={row.created_at}><Clock3 size={15} aria-hidden/> {baghdadTime(row.created_at)}</time>
    </div>
    <div className="ap-report-row-action">
     <Button kind="quiet" onClick={()=>setSelected(row.id)}>عرض التفاصيل <ArrowLeft size={16} aria-hidden/></Button>
    </div>
   </Card>)}</div>:<Card className="ap-report-empty">
    <Empty><strong>{filtered?'ما لقينا بلاغات مطابقة':'لا توجد بلاغات حتى الآن'}</strong>
     <span>{filtered?'جرّب تغيير الحالة أو جزء الرابط.':'تظهر بلاغات الحسابات المرسلة من الموقع هنا.'}</span>
    </Empty>
    {filtered&&<Button kind="quiet" onClick={resetFilters}>عرض كل البلاغات</Button>}
   </Card>}
  {page&&(offset>0||page.more)&&<nav className="ap-pagination" aria-label="صفحات البلاغات">
   <Button kind="quiet" disabled={offset===0} onClick={()=>setOffset(value=>Math.max(0,value-20))}>السابق</Button>
   <span>صفحة {(offset/20+1).toLocaleString('ar-IQ')}</span>
   <Button kind="quiet" disabled={!page.more} onClick={()=>setOffset(value=>value+20)}>التالي</Button>
  </nav>}
  {selected&&<Modal key={selected} title="تفاصيل البلاغ" wide center className="ap-account-report-dialog"
   closeDisabled={busy} onClose={()=>setSelected(undefined)} footer={close=><form id={formId} onSubmit={save} aria-busy={busy}>
    {confirm&&item&&<div className="ap-report-confirm">
     <strong ref={confirmationFocus} tabIndex={-1}>{confirm==='reward'?'تأكيد توثيق المكافأة':'تأكيد إغلاق البلاغ'}</strong>
     <p>{confirm==='reward'?<>هل سُلّمت المكافأة يدوياً بالمرجع <bdi>{reward.trim()}</bdi>؟</>:'سيظهر البلاغ بحالة «مغلق دون تأكيد».'}</p>
    </div>}
    {saveError&&<div className="ap-error" role="alert"><span>{saveError}</span><Button kind="quiet" onClick={()=>setRefresh(value=>value+1)}>تحديث التفاصيل</Button></div>}
    {notice&&<p className="ap-toast" role="status"><Check size={16} aria-hidden/> {notice}</p>}
    <div className="ap-report-footer-actions">
     <Button kind="quiet" disabled={busy} onClick={confirm?()=>setConfirm(undefined):close}>{confirm?'العودة للمراجعة':'إغلاق'}</Button>
     {item&&!item.reward_at&&<Button type="submit" kind={confirm==='dismissed'?'danger':'primary'} busy={busy} disabled={next===item.status&&!reward.trim()}>
      {confirm==='reward'?'تأكيد التوثيق':confirm==='dismissed'?'تأكيد الإغلاق':reward.trim()?'توثيق المكافأة':'حفظ المراجعة'}
     </Button>}
    </div>
   </form>}>
   {detailError?<ErrorState message="تعذّر فتح البلاغ." retry={()=>setRefresh(value=>value+1)}/>:!item?<Loading/>:
    <div className="ap-report-detail">
     <Card className="ap-report-account">
      <div className="ap-report-identity">
       <span className="ap-report-icon" aria-hidden><SocialIcon platform={item.platform}/></span>
       <div><h3>الحساب المبلَّغ عنه</h3><span>{reportPlatforms[item.platform]}</span></div>
      </div>
      <div className="ap-report-badges"><ReportStatus state={item.status}/>{item.reward_at&&<RewardStatus/>}</div>
      <div className="ap-report-account-link">
       <bdi dir="ltr" className="ap-report-short-link">{shortLink(item.account_url)}</bdi>
       <div className="ap-report-link-actions">
        {target&&<a className="ap-button ap-quiet" href={target.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden/> فتح الحساب</a>}
        <CopyValue key={item.account_url} value={item.account_url} label="نسخ الرابط"/>
       </div>
      </div>
      <time dateTime={item.created_at}><Clock3 size={15} aria-hidden/> ورد في {baghdadTime(item.created_at)}</time>
     </Card>
     <ReportSection icon={<FileText size={18}/>} title="التفاصيل والأدلة">
      <p className="ap-report-narrative" dir="auto">{item.details}</p>
      <div className="ap-report-evidence">
       <div><strong>الدليل المرفق</strong><span>{evidence?new URL(evidence).hostname:'لم يُرفق دليل'}</span></div>
       {evidence&&<div className="ap-report-link-actions">
        <a className="ap-button ap-quiet" href={evidence} target="_blank" rel="noopener noreferrer"><ArrowUpLeft size={16} aria-hidden/> فتح الدليل</a>
        <CopyValue key={evidence} value={evidence} label="نسخ الدليل"/>
       </div>}
      </div>
     </ReportSection>
     <ReportSection icon={<LockKeyhole size={18}/>} title="بيانات المبلّغ">
      <div className="ap-report-evidence">
       <div><strong>وسيلة التواصل</strong>{item.contact?<bdi>{item.contact}</bdi>:<span>لم يترك المبلّغ وسيلة تواصل</span>}</div>
       {item.contact&&<CopyValue key={item.contact} value={item.contact} label="نسخ التواصل"/>}
      </div>
     </ReportSection>
     <ReportSection icon={<ShieldCheck size={18}/>} title="المراجعة والمكافأة" className="ap-report-review">
      {item.reward_at?<div className="ap-report-reward">
       <BadgeCheck size={23} aria-hidden/>
       <div><strong>تم توثيق تسليم المكافأة</strong><time dateTime={item.reward_at}>{baghdadTime(item.reward_at)}</time></div>
       <div><span>المرجع</span><bdi>{item.reward_reference}</bdi></div>
      </div>:<>
       <label>نتيجة المراجعة<AdminSelect value={next} disabled={busy||!!confirm} onChange={event=>{editReview();setNext(event.target.value as State);setReward('');}}>
        {Object.entries(labels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
       </AdminSelect></label>
       {item.status==='verified'&&next==='verified'&&<label>مرجع المكافأة اليدوية<input dir="auto" form={formId} value={reward} maxLength={120}
        placeholder="مرجع التسليم" onChange={event=>{editReview();setReward(event.target.value);}} disabled={busy||!!confirm}/>
        <small>أدخل المرجع بعد تسليم المكافأة يدوياً.</small></label>}
      </>}
     </ReportSection>
    </div>}
  </Modal>}
 </section>;
}
