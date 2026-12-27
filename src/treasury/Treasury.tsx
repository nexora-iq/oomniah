import DetailSheet from '../admin-experience/DetailSheet';
import {useInlineDecision} from '../admin-experience/useInlineDecision';
import DateField from '../admin-experience/DateField';
import AdminSelect from '../admin-experience/AdminSelect';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {useFinancialAttempt,type AttemptAction} from '../agent-accounting/financialAttempt';
import {useAuthoritySession} from '../authority/client';
import {addDays,baghdadDay,customRange,financePresets,presets,rangeFor,type Preset} from '../superadmin-v2/dates';
import {dateText,money} from '../superadmin-v2/display';
import {commandTreasury,treasuryAttempt,kinds,labels,readTreasury,type Cell,type Command,type Filters,type Kind,type Row,type TreasuryData} from './api';
import {cashManage,expensePost} from './feature';
import {intelligenceEnabled} from '../financial-intelligence/api';
import './treasury.css';

const groups={day:'يومي',week:'أسبوعي',month:'شهري',year:'سنوي'};
const primary=[
 ['gift_sales_iqd','قيمة الهدايا الصادرة'],['customer_receipts_iqd','قبض الزبائن المؤكد'],
 ['expenses_paid_iqd','المصروفات المرحلة'],['cashbox_book_balance_iqd','رصيد الصناديق الدفتري'],
] as const;
const flow=[
 ['services_iqd','قيمة التعديل والتجديد'],['settlement_receipts_iqd','التسويات المستلمة'],
 ['refunds_paid_iqd','الرد من المنصة'],['withdrawals_paid_iqd','السحوبات المدفوعة'],
 ['expenses_reversed_iqd','عكس المصروفات'],['expenses_net_iqd','صافي القيود الدفترية للمصروفات'],
 ['expenses_effective_iqd','المدفوعات الفعلية بعد التصحيح'],
 ['commission_earned_iqd','العمولات المثبتة إجمالاً'],['net_cash_flow_iqd','صافي حركة الوقائع المسجلة'],
 ['agent_attested_period_iqd','قبض الوكيل المقر به للإصدارات'],
 ['unallocated_count','وقائع دفع غير مخصصة'],['unallocated_in_iqd','وارد غير مخصص'],['unallocated_out_iqd','صادر غير مخصص'],
] as const;
const balances=[
 ['platform_due_iqd','دين الوكلاء للمنصة'],['platform_uncollected_orders_iqd','طلبات B بانتظار التحصيل'],
 ['agent_commission_due_iqd','العمولة المتاحة والمحجوزة'],['agent_refund_credit_iqd','رصيد رد مستحق للوكيل'],
 ['agent_commission_recovery_iqd','عمولة قيد الاسترداد'],['platform_refund_due_iqd','رد مستحق من المنصة'],
 ['agent_refund_due_iqd','رد مستحق من الوكيل'],['platform_prepaid_open_iqd','قبض B لحجوزات مفتوحة'],
 ['agent_attested_open_iqd','قبض A مُقرّ به لحجوزات مفتوحة'],
] as const;
const fields:Record<string,string>={
 amount_iqd:'المبلغ',applied_iqd:'المطبق',balance_iqd:'الرصيد الدفتري',opening_iqd:'رصيد الافتتاح',
 billed_iqd:'قيمة الهدايا والخدمات',platform_due_iqd:'دين للمنصة',commission_due_iqd:'رصيد العمولة',
 commission_earned_iqd:'العمولة المثبتة',name:'الصندوق',box_name:'الصندوق',opening_day:'تاريخ الافتتاح',
 opening_reference:'مرجع محضر الافتتاح',currency:'العملة',method:'وسيلة الدفع',kind:'نوع الحركة',outcome:'النتيجة',category:'التصنيف',
 description:'الوصف',reference:'المرجع الخارجي',replaces:'بديل المصروف',reason:'سبب التصحيح',reversed_on:'تاريخ العكس',
 recorded_at:'وقت التسجيل',account_id:'الحساب المالي',box_id:'معرف الصندوق',payment_id:'واقعة الدفع',
 expense_id:'المصروف',transfer_id:'التحويل',custody:'الجهة المسؤولة',mode:'نظام التحصيل',branch_name:'الفرع',accounts:'الحسابات ضمن النطاق',
};
const states:Partial<Record<Kind,string[]>>={
 expenses:['posted','reversed'],payments:['allocated','unallocated','failed'],refunds:['requested','approved','rejected','paid'],
 settlements:['submitted','partial','approved','rejected'],withdrawals:['requested','approved','paid','rejected','failed'],
 accounts:['pending','active','blocked'],ledger:['platform_due','agent_available','agent_reserved','refund_reserved','agent_refund_due','agent_refund_credit'],
 movements:['opening','payment','expense','expense_reverse','transfer_in','transfer_out'],
};
const commandLabels:Record<Command,string>={
 open_box:'افتتاح صندوق',allocate:'تخصيص واقعة دفع',transfer:'تحويل بين الصناديق',expense:'ترحيل مصروف',correct:'تصحيح مصروف',reverse:'عكس مصروف',
};
const confirmations:Record<Command,string>={
 open_box:'تحققت من رصيد بداية اليوم المحدد وأثر الحركات السابقة عليه.',
 allocate:'تحققت من تطابق واقعة الدفع المؤكدة مع هذا الصندوق.',
 transfer:'تحققت من وقوع التحويل الفعلي والمبلغ والصندوقين.',
 expense:'تحققت من دفع المصروف فعلياً من الصندوق المحدد.',
 correct:'راجعت المستندات وأؤكد أن العكس والترحيل البديل يصححان الحركة الدفترية.',
 reverse:'راجعت المستندات وأؤكد إلغاء أثر القيد الدفتري لهذا المصروف.',
};
const uuid='[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
const uuidPattern=new RegExp('^'+uuid+'$');
const dateTime=new Intl.DateTimeFormat('ar-IQ',{timeZone:'Asia/Baghdad',dateStyle:'medium',timeStyle:'short'});
function format(value:Cell|undefined,key=''){
 if(value===null||value===undefined)return 'غير متاح';
 if(key.endsWith('_iqd'))return money(String(value))+' د.ع';
 if(key==='recorded_at')return dateTime.format(new Date(value));
 if(key.endsWith('_on')||key==='opening_day')return dateText(String(value));
 return labels[String(value)]??String(value);
}
function MetricList({metrics,values}:{metrics:ReadonlyArray<readonly[string,string]>;values:Record<string,Cell>}){
 return <dl className="tr-metrics">{metrics.map(([key,label])=><div key={key}><dt>{label}</dt><dd data-metric={key}><bdi>{format(values[key],key)}</bdi></dd></div>)}</dl>;
}
function Summary({data}:{data:TreasuryData}){
 const values=data.financial??{};
 return <>
  <section className="tr-kpis" aria-label="المؤشرات المالية">{primary.map(([key,label])=><article key={key} className="sa-surface">
   <p>{label}</p><strong data-metric={key}><bdi>{format(values[key],key)}</bdi></strong>
  </article>)}</section>
  <div className="tr-grid">
   <section className="sa-surface"><h2>حركة الفترة</h2><MetricList metrics={flow} values={values}/></section>
   <section className="sa-surface"><h2>الذمم والالتزامات الآن</h2><MetricList metrics={balances} values={values}/>
    <p className="sa-muted">رصيد الصناديق يحسب من افتتاح موثّق وحركات مخصصة. عكس قيد مصروف يصحح التقرير بحسب تاريخ الدفع ويظهر كحركة دفترية مستقلة.</p>
    {values.net_cash_flow_iqd===null&&<p className="sa-muted">صافي حركة النقد متاح لتقرير المنصة الشامل.</p>}
   </section>
  </div>
  <section className="sa-surface tr-policy"><h2>الإيراد والربح</h2>
   {values.recognized_revenue_iqd==null?<p>الإيراد المعترف به وصافي الربح غير متاحين دون سياسة وإقفال يغطي الفترة. رصيد عهدة الوكيل الفعلي يحتاج مطابقة خارجية.</p>
    :<MetricList metrics={[[ 'recognized_revenue_iqd','الإيراد المعترف به'],['net_profit_iqd','صافي الربح المعتمد']]} values={values}/>}
  </section>
  <div className="tr-grid">
   <section className="sa-surface"><h2>الدفع حسب الوسيلة الموثقة</h2>
    <ReportTable columns={ [['method','الوسيلة'],['receipts_iqd','وارد'],['payouts_iqd','صادر']] } rows={data.methods??[]} rowKey="method"/>
   </section>
   <section className="sa-surface"><h2>التقرير الزمني</h2>
    <ReportTable columns={ [['day','بداية الفترة'],['billed_iqd','قيمة البيع'],['receipts_iqd','استلام المبلغ'],['payouts_iqd','الرد والسحب'],['expenses_effective_iqd','المصروفات الفعلية'],['commission_earned_iqd','العمولات'],['net_cash_flow_iqd','صافي الحركة']] } rows={data.series??[]} rowKey="day"/>
   </section>
  </div>
 </>;
}
function ReportTable({columns,rows,rowKey}:{columns:[string,string][];rows:Record<string,Cell>[];rowKey:string}){
 return rows.length?<div className="sa-table-scroll tr-table" tabIndex={0}><table><thead><tr>{columns.map(([key,label])=><th key={key}>{label}</th>)}</tr></thead>
  <tbody>{rows.map(row=><tr key={String(row[rowKey])}>{columns.map(([key])=><td key={key}><bdi>{key==='day'?dateText(String(row[key])):format(row[key],key)}</bdi></td>)}</tr>)}</tbody></table></div>:<p className="sa-empty">لا توجد حركات في الفترة.</p>;
}
function IdField({name,label,required=false,value}:{name:string;label:string;required?:boolean;value?:string}){
 return <label>{label}<input name={name} dir="ltr" pattern={uuid} maxLength={36} defaultValue={value} required={required}/></label>;
}
function RowCard({row,kind,actions,onAction}:{row:Row;kind:Kind;actions:{command:Command;value:string}[];onAction:(command:Command,value:string)=>void}){
 const [open,setOpen]=useState(false);
 const heading=String(row.details.name??row.details.description??row.details.branch_name??labels[row.status]??row.status);
 return <article className="sa-surface tr-row">
  <div><h3>{heading}</h3><p className="sa-muted">{row.at?dateTime.format(new Date(row.at)):''}</p></div>
  <strong><bdi>{format(row.details.amount_iqd??row.details.balance_iqd??row.details.billed_iqd,'amount_iqd')}</bdi></strong>
  <button type="button" className="sa-button" onClick={()=>setOpen(true)}>عرض التفاصيل</button>
  {open&&<DetailSheet title={heading} onClose={()=>setOpen(false)}><dl className="om-record-fields">
   {[['id','معرّف السجل',row.id],['status','الحالة',row.status],['ref','الكيان المرتبط',row.ref],['branch','الفرع',row.branch_id],['agent','الوكيل',row.agent_id],
    ...Object.entries(row.details).map(([key,value])=>[key,fields[key]??key,value])].filter(([, ,value])=>value!==null).map(([key,label,value])=>
     <div key={String(key)}><dt>{label}</dt><dd><bdi>{format(value,String(key))}</bdi></dd></div>)}
  </dl></DetailSheet>}
  {actions.length>0&&<div className="tr-actions">{actions.map(({command,value})=><button key={command} className="sa-button" onClick={()=>onAction(command,value)}>{commandLabels[command]}</button>)}</div>}
  {kind==='payments'&&row.status==='unallocated'&&<p className="sa-muted">واقعة مثبتة في سجل الدفع بانتظار تخصيص الصندوق.</p>}
 </article>;

}
export default function Treasury(){
 const actor=useAuthoritySession();
 const revision=String(actor?.revision??'');
 const [kind,setKind]=useState<Kind>('summary'),[filters,setFilters]=useState<Filters>({group:'day'});
 const [offset,setOffset]=useState(0),[refresh,setRefresh]=useState(0),[data,setData]=useState<TreasuryData>();
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[validation,setValidation]=useState('');
 const [exporting,setExporting]=useState(false),[exportError,setExportError]=useState('');
 const [editor,setEditor]=useState<{action:Command;value?:string;sequence:number}>();
 const exportRequest=useRef<AbortController>(null);
 const has=(permission:string,branch?:string|null)=>actor?.permissions.some(p=>p.permission===permission&&
  (p.scope_kind==='platform'||p.scope_kind==='branch'&&(branch===undefined||p.branch_id===branch)))===true;
 const cash=has(cashManage),expenses=has(expensePost);
 const commands=(Object.keys(commandLabels) as Command[]).filter(action=>action!=='transfer').filter(action=>['expense','correct','reverse'].includes(action)?expenses:cash);
 useEffect(()=>{
  const ctrl=new AbortController();
  setLoading(true);setError('');setData(undefined);setExporting(false);setExportError('');
  void Promise.resolve().then(()=>ctrl.signal.aborted?undefined:readTreasury(revision,kind,filters,offset,ctrl.signal))
   .then(value=>{if(value&&!ctrl.signal.aborted)setData(value);})
   .catch(e=>{if(!ctrl.signal.aborted)setError((e as Error).message);})
   .finally(()=>{if(!ctrl.signal.aborted)setLoading(false);});
  return()=>{ctrl.abort();exportRequest.current?.abort();};
 },[revision,kind,filters,offset,refresh]);
 function apply(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const input=new FormData(event.currentTarget),text=(key:string)=>String(input.get(key)??'').trim()||undefined;
  const preset=text('preset') as Preset,from=text('from'),through=text('through'),today=baghdadDay();
  const range=preset==='custom'?customRange(from??'',through??'',today,intelligenceEnabled):rangeFor(preset,today);
  if(!range){setValidation('اختر فترة مرتبة حتى اليوم.');return;}
  const branch=text('branch'),agent=text('agent'),reference=text('reference');
  if([branch,agent,reference].some(v=>v&&!uuidPattern.test(v))){setValidation('أدخل المعرّفات بصيغة UUID.');return;}
  setValidation('');setOffset(0);setFilters({range,branch,agent,reference,status:text('status'),search:text('search'),group:text('group')??'day'});
 }
 async function download(){
  if(!data||exporting)return;
  setExporting(true);setExportError('');
  const ctrl=new AbortController();exportRequest.current=ctrl;
  try{
   const authorized=await readTreasury(revision,kind,{...filters,range:data.period},offset,ctrl.signal);
   if(ctrl.signal.aborted)return;
   const url=URL.createObjectURL(new Blob([JSON.stringify(authorized,null,2)],{type:'application/json'}));
   const link=document.createElement('a');link.href=url;link.download='oomniah-finance-'+kind+'-'+offset+'.json';link.click();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{if(!ctrl.signal.aborted)setExportError('تعذّر تصدير البيانات المالية.');}
  finally{if(!ctrl.signal.aborted)setExporting(false);}
 }
 function open(action:Command,value?:string){
  setEditor(previous=>({action,value,sequence:(previous?.sequence??0)+1}));
 }

 function actionsFor(row:Row){
  const result:{command:Command;value:string}[]=[];
  if(kind==='expenses'&&row.status==='posted'&&has(expensePost,row.branch_id))
   result.push({command:'correct',value:row.id},{command:'reverse',value:row.id});
  if(kind==='payments'&&row.status==='unallocated'&&has(cashManage,row.branch_id))result.push({command:'allocate',value:row.id});

  return result;
 }
 return <div className="tr-page" data-testid="treasury">
  <nav className="sa-switch tr-tabs" aria-label="أقسام الخزينة والتقارير">{kinds.map(([key,label])=><button key={key} aria-pressed={kind===key}
   onClick={()=>{if(key===kind)return;setKind(key);setOffset(0);setEditor(undefined);setValidation('');setFilters({...filters,status:undefined,reference:undefined,search:undefined});}}>{label}</button>)}</nav>
  <FiltersForm key={kind} kind={kind} filters={filters} apply={apply}/>
  {validation&&<p role="alert" className="sa-error">{validation}</p>}
  <div className="tr-tools">
   {commands.length>0&&<label>تسجيل حركة<AdminSelect value={editor?.action??''} onChange={e=>e.target.value?open(e.target.value as Command):setEditor(undefined)}>
    <option value="">اختر إجراءً</option>{commands.map(key=><option key={key} value={key}>{commandLabels[key]}</option>)}
   </AdminSelect></label>}
   <button className="sa-button" disabled={loading||!data||exporting} onClick={()=>void download()}>{exporting?'جارٍ التصدير…':'تصدير JSON'}</button>
  </div>
  {exportError&&<p role="alert" className="sa-error">{exportError}</p>}
  {editor&&<CommandForm actorId={actor?.user_id} key={editor.sequence} action={editor.action} value={editor.value} revision={revision} refresh={()=>setRefresh(v=>v+1)}/>}
  {loading&&<p className="sa-surface" role="status">جارٍ تحميل الوقائع المالية…</p>}
  {error&&<section className="sa-surface sa-failure" role="alert"><p>{error}</p><button className="sa-button" onClick={()=>setRefresh(v=>v+1)}>إعادة المحاولة</button></section>}
  {data&&<>
   <p className="sa-muted tr-period"><bdi>{dateText(data.period.from)}</bdi> إلى <bdi>{dateText(addDays(data.period.to,-1))}</bdi> · توقيت بغداد</p>
   {kind==='summary'?<Summary data={data}/>:<section className="tr-rows">
    {!data.rows?.length&&<p className="sa-surface sa-empty">لا توجد سجلات ضمن الفلاتر وصلاحيات الجلسة.</p>}
    {data.rows?.map(row=><RowCard row={row} kind={kind} key={row.id} actions={actionsFor(row)} onAction={open}/>)}
   </section>}
  </>}
  {kind!=='summary'&&(offset>0||data?.next_offset!=null)&&<nav className="tr-tools" aria-label="صفحات النتائج">
   <button className="sa-button" disabled={loading||offset===0} onClick={()=>setOffset(Math.max(0,offset-40))}>الصفحة السابقة</button>
   <button className="sa-button" disabled={loading||data?.next_offset==null} onClick={()=>setOffset(data?.next_offset??offset)}>الصفحة التالية</button>
  </nav>}
 </div>;
}

function FiltersForm({kind,filters,apply}:{kind:Kind;filters:Filters;apply:(event:FormEvent<HTMLFormElement>)=>void}){
 const [preset,setPreset]=useState<Preset>(filters.range?(filters.range.to?'custom':'all'):'recent');
 const [expanded,setExpanded]=useState(false);
 return <><button className="sa-button tr-filter-toggle" aria-controls="tr-filter-form" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'إخفاء الفلاتر':'عرض الفلاتر'}</button>
 <form id="tr-filter-form" data-expanded={expanded} className="sa-surface tr-form" onSubmit={apply} aria-label="تصفية المالية">
  <label>الفترة<AdminSelect name="preset" value={preset} onChange={e=>setPreset(e.target.value as Preset)}>
   {(intelligenceEnabled?financePresets:presets).map(([key,label])=><option key={key} value={key}>{label}</option>)}
  </AdminSelect></label>
  {preset==='custom'&&<><label>من<DateField type="date" name="from" required defaultValue={filters.range?.from}/></label>
   <label>إلى<DateField type="date" name="through" required defaultValue={filters.range&&addDays(filters.range.to,-1)}/></label></>}
  <IdField name="branch" label="معرّف الفرع" value={filters.branch}/>
  <IdField name="agent" label="معرّف الوكيل" value={filters.agent}/>
  {kind==='summary'?<label>تجميع التقرير<AdminSelect name="group" defaultValue={filters.group}>
   {Object.entries(groups).map(([key,label])=><option key={key} value={key}>{label}</option>)}
  </AdminSelect></label>:<>
   <IdField name="reference" label="معرّف السجل أو الكيان" value={filters.reference}/>
   {states[kind]&&<label>الحالة<AdminSelect name="status" defaultValue={filters.status??''}><option value="">الكل</option>
    {states[kind]?.map(key=><option key={key} value={key}>{labels[key]??key}</option>)}
   </AdminSelect></label>}
   {kind==='expenses'&&<label>الوصف أو المرجع<input name="search" maxLength={100} defaultValue={filters.search}/></label>}
  </>}
  <button className="sa-button sa-primary" type="submit">تطبيق الفلاتر</button>
 </form></>;
}
function CommandForm({action,value,revision,refresh,actorId}:{action:Command;value?:string;revision:string;refresh:()=>void;actorId?:string}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const {ask,confirmation}=useInlineDecision();
 const attempt=useFinancialAttempt(actorId?actorId+':treasury':undefined);
 const lock=useRef(false),heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{heading.current?.focus();},[]);
 const expense=action==='expense'||action==='correct',date=expense||action==='open_box'||action==='transfer';
 async function resolveAttempt(operation:AttemptAction){
  const previous=attempt.read();
  if(!previous)return false;
  const {state}=await treasuryAttempt(revision,previous.id,previous.operation as Command,operation);
  if(state==='unknown'){setMessage('لم يصل تأكيد للحفظ. يمكنك إعادة إرسال الحركة نفسها أو إنهاء المحاولة.');return false;}
  attempt.clear();
  if(state==='committed')refresh();
  setMessage(state==='committed'?'وجدنا الحركة محفوظة. حُدّث السجل.':'أُغلقت المحاولة السابقة؛ لن تُسجّل الحركة لاحقاً.');
  return true;
 }
 async function inspectAttempt(operation:AttemptAction){
  if(lock.current)return;
  lock.current=true;setBusy(true);setMessage('');setError('');
  try{await resolveAttempt(operation);}catch(e){setError((e as Error).message);}
  finally{lock.current=false;setBusy(false);}
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(lock.current)return;
  const form=event.currentTarget,input=Object.fromEntries([...new FormData(form)].filter(([,v])=>v!==''));
  const payload={...input,confirmed:input.confirmed==='on'};
  lock.current=true;setBusy(true);setMessage('');setError('');
  try{
   if(await resolveAttempt('read').catch(()=>false))return;
   const key=await attempt.begin(action,payload);
   const result=await commandTreasury(revision,key,action,payload);
   attempt.clear();form.reset();setMessage('حُفظت الحركة · '+result.id);refresh();
  }catch(e){setError((e as Error).message);}
  finally{lock.current=false;setBusy(false);}
 }
 return <section className="sa-surface tr-editor" data-testid="treasury-command">
  <h2 ref={heading} tabIndex={-1}>{commandLabels[action]}</h2>
  {attempt.pending&&<div className="tr-confirm"><p>توجد حركة سابقة بانتظار التحقق.</p>
   <button className="sa-button" type="button" disabled={busy} onClick={()=>void inspectAttempt('read')}>التحقق من المحاولة السابقة</button>{' '}
   <button className="sa-button" type="button" disabled={busy} onClick={()=>ask('إنهاء محاولة الحفظ السابقة إذا لم تُسجّل؟',()=>void inspectAttempt('retire'))}>إنهاء المحاولة السابقة</button>
  </div>}
  {confirmation}
  <form className="tr-form" onSubmit={e=>void submit(e)}>
   {action==='open_box'&&<>
    <IdField name="branch_id" label="معرّف الفرع، فارغ لصندوق المنصة"/>
    <label>اسم الصندوق<input name="name" required minLength={2} maxLength={100}/></label>
    <label>وسيلة الدفع<AdminSelect name="method">{['cash','mastercard','zaincash','asia_balance','other'].map(key=><option key={key} value={key}>{labels[key]}</option>)}</AdminSelect></label>
   </>}
   {['expense','allocate','transfer'].includes(action)&&<IdField name="box_id" label={action==='transfer'?'معرّف الصندوق المصدر':'معرّف الصندوق'} required value={action==='transfer'?value:undefined}/>}
   {action==='transfer'&&<IdField name="destination_id" label="معرّف الصندوق المستلم" required/>}
   {action==='allocate'&&<IdField name="payment_id" label="معرّف واقعة الدفع المؤكدة" required value={value}/>}
   {(action==='correct'||action==='reverse')&&<><IdField name="expense_id" label="معرّف المصروف" required value={value}/>
    </>}
   {date&&<><label>{action==='open_box'?'الرصيد الافتتاحي (د.ع)':'المبلغ (د.ع)'}<input name="amount_iqd" required inputMode="numeric" pattern={action==='open_box'?'0|[1-9][0-9]{0,14}':'[1-9][0-9]{0,14}'}/></label>
    <label>{action==='open_box'?'يوم الافتتاح':'تاريخ الحركة'}<DateField type="date" name="day" required defaultValue={baghdadDay()} max={baghdadDay()}/></label></>}
   {expense&&<>
    <label>التصنيف<AdminSelect name="category">{['operations','marketing','hosting',...(!intelligenceEnabled?['payroll']:[]),'supplies','other'].map(key=><option key={key} value={key}>{labels[key]}</option>)}</AdminSelect></label>
    <label>الوصف<input name="description" required minLength={3} maxLength={500}/></label>
   </>}
   {(expense||action==='transfer'||action==='open_box')&&<label>{action==='open_box'?'مرجع محضر الافتتاح':'المرجع الخارجي'}<input name="reference" required={!expense} minLength={3} maxLength={120}/></label>}
   <label className="tr-confirm"><input name="confirmed" type="checkbox" required/>{confirmations[action]}</label>
   <button className="sa-button sa-primary" type="submit" disabled={busy}>{busy?'جارٍ الحفظ…':'تأكيد الحفظ'}</button>
  </form>
  {message&&<p role="status">{message}</p>}
  {error&&<p role="alert" className="sa-error">{error}</p>}
 </section>;
}
