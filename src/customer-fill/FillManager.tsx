import {cloudflareOrigin,recipientSiteOrigin} from '../routing/production';
import AdminSelect from '../admin-experience/AdminSelect';
import MusicPicker from '../music/MusicPicker';
import {musicInput,type MusicSelection} from '../music/api';
import {themeDisplayName} from '../theme-management/displayNames';
import OrderChannels from '../operations/OrderChannels';
import { channelsPayload, channelsValid, defaultChannels, type OrderChannelsValue } from '../operations/channels';
import { operationsEnabled } from '../operations/feature';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {authorityApi} from '../authority/client';
import {supabase} from '../supabase';
import {durationNames,fillFinanceEnabled,fillPath,giftHref,hex,type Quote,type Receipt} from './protocol';
import FillFinancePanel from './FillFinancePanel';
import './fill.css';
import FillWorkspace from './FillWorkspace';
import type {AutoApproval} from './protocol';
import type {Context as Catalog} from '../pages/pos/workspaceModel';
import {agentCopy} from '../agent-workspace/format';

export type FillRow={id:string;state:string;quote:Quote;created_at:string;consumed_at:string|null;submitted_at?:string|null;result:Receipt|null;payment_status?:string;customer_name?:string;customer_contact?:string};
export type FillReview={id:string;created_at:string;submitted_at:string|null;fields?:{sender_name?:string;recipient_name?:string;recipient_gender?:string;message?:string;song_start_seconds?:number};photo_count:number;result?:Receipt;auto_delivery?:boolean;can_authorize?:boolean;payment_confirmed?:boolean;payment_method?:string;uploaded_photos?:number};
import type { Addons, Plan } from '../pricing/catalog';

import {giftThemeCapabilities} from '../theme-management/definitions';

export type FillContext={mode:string;themes:{id:string;name:string;slug?:string;agent_blocked?:boolean}[];plans:string[];plan_details?:Plan[];addons?:Addons;can_authorize_new?:boolean;requests:FillRow[];has_more:boolean};
type ApprovalIntent={id:string;token:string;input:Record<string,unknown>};
export type Terms={music?:MusicSelection;musicAwaiting?:boolean;theme_id:string;duration_type:string;photo_limit:number;with_barcode:boolean;qr_design?:import('../qr/design').QrDesign;customer_name:string;customer_contact:string;discount_code:string} & OrderChannelsValue;
const states:Record<string,string>={ready:'رابط التعبئة جاهز للاستخدام',cancelled:'ملغي',issued:'صدر رابط الهدية',payment_required:'موقوف بانتظار توثيق القبض',awaiting_payment:'بانتظار القبض',receipt_confirmed:'قبض مؤكد — جاهز لتجهيز الرابط'};
const errors:Record<string,string>={FILL_AUTO_ALREADY_ENABLED:'هذا الرابط مخوّل للتسليم التلقائي بعد اعتماد الزبون.',FILL_AUTO_CONFIRMATION_REQUIRED:'أكّد استلام المبلغ أولاً.',FILL_NOT_READY_TO_ISSUE:'هذا الرابط غير مؤهل للتسليم التلقائي بحالته الحالية.',FILL_FINANCE_INPUT:'راجع مرجع الدفع والمحفظة المختارة.',PAYMENT_WALLET_REQUIRED:'اختر المحفظة التي استلمت المبلغ.',TREASURY_PAYMENT_INELIGIBLE:'المحفظة المختارة لا تطابق بيانات القبض.',AGENT_THEME_BLOCKED:'لا يمكنك إنشاء روابط من هذا الثيم',SALES_USE_FREE_PERMISSION:'الخصم يجعل الإجمالي صفراً. استخدم مسار هدية مجانية مخولاً بدلاً من حجز مدفوع.',ACCOUNTING_DISCOUNT_INVALID:'الكوبون غير متاح أو انتهت صلاحيته أو اكتمل استخدامه.',AGENT_PENDING_LIMIT:'وصلت إلى الحد الأقصى المشترك للطلبات وروابط التعبئة قيد مراجعة الدفع.',ORDER_CHANNELS_INVALID:'راجع اسم المصدر وطريقة الدفع.',FILL_QUOTE_CHANGED:'تغير السعر. اعرض السعر من جديد.',NEW_CANCELLATIONS_DISABLED:'إلغاء طلبات التعبئة متوقف حالياً.',FILL_NOT_CANCELLABLE:'انتهت إمكانية الإلغاء. حدّث القائمة.',AUTHORITY_AAL2_REQUIRED:'يلزم التحقق الثنائي لإدارة الطلبات.',FILL_PREPAYMENT_REQUIRED:'هذا الحجز غير متاح للتعبئة. حدّث حالته أو راجع الإدارة.',FILL_DRAFT_IN_PROGRESS:'بدأ الزبون رفع الملفات على الرابط الحالي. اطلب منه متابعة التعبئة من الرابط الذي استلمه.'};
const start={theme_id:'',duration_type:'',photo_limit:0,with_barcode:false,customer_name:'',customer_contact:'',discount_code:'',...defaultChannels};

export default function FillManager({account,canManage,canCreate,canCancel:_canCancel,reservation,requests=false,workspace=false,catalog,onDirect}:{account:string;canManage:boolean;canCreate:boolean;canCancel:boolean;reservation?:string;requests?:boolean;workspace?:boolean;catalog?:Catalog;onDirect?:()=>void}){
 const [context,setContext]=useState<FillContext>(),[terms,setTerms]=useState<Terms>(start),[quote,setQuote]=useState<Quote>();
 const [offset,setOffset]=useState(0);
 const [filter,setFilter]=useState({search:reservation??'',status:''});
 const [financeRevision,setFinanceRevision]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[link,setLink]=useState('');
 const gate=useRef(false),attempt=useRef<ApprovalIntent|null>(null),approvalStorage=useRef('');
 const [recoverable,setRecoverable]=useState(false);
 const capabilities=giftThemeCapabilities(context?.themes.find(theme=>theme.id===terms.theme_id)?.slug);
 const shareAttempt=useRef<{id:string;token:string}|null>(null);
 async function rpc<T>(action:string,id?:string,hash?:string,input:Record<string,unknown>={}):Promise<T>{
  const actor=await authorityApi.context();
  if(!actor.revision)throw Error('تعذر التحقق من صلاحية الحساب.');
  const result=await supabase.rpc('oomniah_fill_manage_v1',{p_account:account,p_revision:actor.revision,p_action:action,p_id:id||null,p_hash:hash||null,p_input:input});
  if(result.error)throw Object.assign(Error(errors[result.error.message]||'تعذّر إكمال العملية. تحقق من الصلاحيات وحالة الحساب أو أعد المحاولة.'),{code:result.error.message});
  return result.data as T;
 }
 async function run(work:()=>Promise<void>){
  if(gate.current)return;
  gate.current=true;setBusy(true);setError('');setMessage('');
  try{await work();return true;}catch(e){setError((e as Error).message||'تعذر الاتصال. أعد المحاولة.');return false;}
  finally{gate.current=false;setBusy(false);}
 }
 async function load(page=offset,selection=filter){
  const value=await rpc<FillContext>('list',undefined,undefined,{offset:page,...(operationsEnabled?selection:{})});
  if(!approvalStorage.current&&canManage){
   const actor=await authorityApi.context();
   approvalStorage.current='oomniah:fill-approval:'+actor.user_id+':'+account;
   try{
    const raw=sessionStorage.getItem(approvalStorage.current);
    if(raw){const saved=JSON.parse(raw) as ApprovalIntent;if(/^[0-9a-f-]{36}$/.test(saved.id)&&/^[0-9a-f]{64}$/.test(saved.token)){attempt.current={...saved,input:saved.input??{}};sessionStorage.setItem(approvalStorage.current,JSON.stringify({id:saved.id,token:saved.token}));setRecoverable(true);}}
   }catch{/* The current page can still keep an in-memory approval attempt. */}
  }
  setOffset(page);
  setContext(value);setTerms(t=>({...t,theme_id:t.theme_id||value.themes.find(t=>!t.agent_blocked)?.id||'',duration_type:t.duration_type||(value.plan_details?.[0]?.code ?? value.plans[0])||''}));
 }
 useEffect(()=>{
  void run(()=>load(0));
  // The parent keys this manager by account.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[account]);
 function change<K extends keyof Terms>(key:K,value:Terms[K]){
  setTerms(previous=>({...previous,[key]:value}));setQuote(undefined);setError('');
 }
 function orderTerms(){
  if(terms.musicAwaiting)throw Error('الطلب ينتظر اعتماد الأغنية أو تأكيد الاتفاق على المتابعة دونها.');
  if(!channelsValid(terms))throw Error('أدخل اسم المصدر وطريقة الدفع عند اختيار آخر.');
  return {...musicInput(terms.music),theme_id:terms.theme_id,duration_type:terms.duration_type,photo_limit:capabilities?.photos===false?0:terms.photo_limit,with_barcode:terms.with_barcode,...(terms.with_barcode&&terms.qr_design?{qr_design:terms.qr_design}:{}),discount_code:terms.discount_code.trim(),...channelsPayload(terms),...(workspace?{customer_name:terms.customer_name.trim(),customer_contact:terms.customer_contact.trim()}:{})};
 }
 function clearApproval(){
  attempt.current=null;setRecoverable(false);
  try{if(approvalStorage.current)sessionStorage.removeItem(approvalStorage.current);}catch{/* Memory-only session. */}
 }
 async function confirmApproval(intent:ApprovalIntent){
  attempt.current=intent;
  setRecoverable(true);
  try{if(approvalStorage.current)sessionStorage.setItem(approvalStorage.current,JSON.stringify({id:intent.id,token:intent.token}));}catch{/* Memory-only session. */}
  const hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(intent.token))));
  const result=await rpc<{state:string}>('approve',intent.id,hash,intent.input).catch(error=>{
   if(['SALES_USE_FREE_PERMISSION','FILL_QUOTE_CHANGED','FILL_INVALID_REQUEST','ORDER_CHANNELS_INVALID','FILL_THEME_UNAVAILABLE','FILL_PRICE_UNAVAILABLE'].includes(error.code)){
    clearApproval();setQuote(undefined);
   }else if(['FILL_FINANCE_INPUT','PAYMENT_WALLET_REQUIRED','TREASURY_PAYMENT_INELIGIBLE','WALLET_NOT_READY','FILL_FINANCE_CONFLICT'].includes(error.code)){
    clearApproval();
   }
   throw error;
  });
  if(!['ready','awaiting_payment','issued','cancelled','expired'].includes(result.state))throw Error('تعذّر تحديد حالة الحجز. حدّث القائمة وأعد التحقق.');
  const ready=result.state==='ready';
  setLink(ready?recipientSiteOrigin(location.origin)+fillPath+'#'+intent.id+'.'+intent.token:'');
  clearApproval();setQuote(undefined);
  setMessage(ready?'تم اعتماد طلب التعبئة. انسخ الرابط وأرسله للزبون عبر المراسلة.':
   result.state==='awaiting_payment'?'حُفظ الحجز بانتظار مراجعة الدفع.':'راجع حالة الحجز في القائمة لإكمال الخطوة التالية.');
  setFinanceRevision(value=>value+1);
  await load(0);
 }
 async function approval(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!quote||attempt.current)return;
  await run(()=>confirmApproval({
   id:crypto.randomUUID(),token:hex(crypto.getRandomValues(new Uint8Array(32))),
   input:{...orderTerms(),acknowledged:true,expected_iqd:quote.total_iqd,quote_revision:quote.pricing_revision,expected_mode:quote.collection_mode},
  }));
 }
 async function prepareLink(id:string){
  return await run(async()=>{
   if(cloudflareOrigin(location.origin)||import.meta.env.DEV){
    const delivery=await rpc<{state:string;token:string}>('delivery',id);
    if(delivery.state!=='ready'||!/^[a-f0-9]{64}$/.test(delivery.token))throw Error('تعذّر تجهيز رابط التعبئة.');
    setLink(recipientSiteOrigin(location.origin)+fillPath+'#'+id+'.'+delivery.token);
    setMessage('الرابط جاهز للنسخ.');
    await load();
    return;
   }
   const intent=shareAttempt.current?.id===id?shareAttempt.current:{id,token:hex(crypto.getRandomValues(new Uint8Array(32)))};
   shareAttempt.current=intent;
   const hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(intent.token))));
   await rpc('share',id,hash);
   setLink(recipientSiteOrigin(location.origin)+fillPath+'#'+id+'.'+intent.token);
   setMessage('الرابط جاهز للنسخ والمشاركة عبر المراسلة.');await load();
  });
 }
 async function resumeApproval(){
  const intent=attempt.current;if(!intent)return;
  const owned=await rpc<FillContext>('list',undefined,undefined,{offset:0,search:intent.id,status:''}),row=owned.requests.find(r=>r.id===intent.id);
  if(!row){if(Object.keys(intent.input).length)return confirmApproval(intent);throw Error('تعذر عرض نتيجة طلبك السابق. يمكنك متابعة الطلب دون إنشائه مرة أخرى.');}
  if(row.state==='ready'){
   const hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(intent.token))));const recovered=await rpc<{state:string}>('recover',intent.id,hash);if(recovered.state!=='ready')throw Error('تغيرت حالة الحجز. حدّث القائمة قبل مشاركة الرابط.');
   setLink(recipientSiteOrigin(location.origin)+fillPath+'#'+intent.id+'.'+intent.token);setMessage('رابط التعبئة جاهز للنسخ والمشاركة.');
  }else setMessage('حُفظ طلبك السابق. راجع حالته من طلبات الزبائن.');
  clearApproval();setQuote(undefined);await load(0);
 }
 async function copy(){
  try{await navigator.clipboard.writeText(link);setMessage('نُسخ رابط التعبئة.');}
  catch{setMessage('حدد الرابط وانسخه يدوياً.');}
 }
 if(workspace)return <FillWorkspace context={context} catalog={catalog} terms={terms} quote={quote} busy={busy} error={agentCopy(error)} message={agentCopy(message)} link={link} recoverable={recoverable} canManage={canManage} canCreate={canCreate} offset={offset} filter={filter} reservation={reservation} requests={requests}
  change={patch=>{setTerms(t=>({...t,...patch}));setQuote(undefined);setError('');}}
  onQuote={()=>run(async()=>{if(!canCreate)throw Error('الطلبات الجديدة غير متاحة لحسابك حالياً.');if(!attempt.current)setQuote(await rpc<Quote>('quote',undefined,undefined,orderTerms()));})}
  onApprove={auto=>run(async()=>{if(!canCreate)throw Error('الطلبات الجديدة غير متاحة لحسابك حالياً.');if(!quote||attempt.current)throw Error('استعد الطلب السابق أولاً.');await confirmApproval({id:crypto.randomUUID(),token:hex(crypto.getRandomValues(new Uint8Array(32))),input:{...orderTerms(),acknowledged:true,expected_iqd:quote.total_iqd,quote_revision:quote.pricing_revision,expected_mode:quote.collection_mode,...(auto?{auto_authorize:auto}:{}),...(cloudflareOrigin(location.origin)||import.meta.env.DEV?{review_required:true}:{})}});})}
  onRecover={()=>void run(async()=>{if(attempt.current)await resumeApproval();})}
  onRefresh={(page=offset,selection=filter)=>{setFilter(selection);void run(()=>load(page,selection));}}
  onCopy={()=>void copy()} onCopyGift={value=>void run(async()=>{await navigator.clipboard.writeText(value);setMessage('نُسخ رابط الهدية الصادر.');})} onHide={()=>setLink('')} onPrepare={prepareLink}
  onReview={id=>rpc<FillReview>('review',id)} onAuthorize={async(id,approval:AutoApproval)=>{
   await rpc('authorize_auto',id,undefined,approval);
   void run(()=>load());
  }} onIssue={async id=>{
   const result=await rpc<Receipt>('issue',id);
   if(result.state!=='issued')throw Error('تعذّر إصدار الهدية. راجع أهلية الحساب وحالة الطلب.');
   void run(()=>load());
   return result;
  }} onDirect={onDirect}/>;
 return <section className="fill-card fill-manager" dir="rtl" data-testid="fill-manager">
  <h2>طلبات تعبئة الهدايا</h2>
  <button disabled={busy} onClick={()=>void run(async()=>{await load();setFinanceRevision(value=>value+1);})}>تحديث الطلبات</button>
  {error&&<p role="alert" className="fill-alert">{error}</p>}{message&&<p role="status">{message}</p>}
  {busy&&<p role="status">جارٍ معالجة الطلب…</p>}
  {canManage&&recoverable&&<section aria-label="استعادة حجز">
   <p>يوجد حجز لم نتأكد من نتيجته. تحقق من الطلب السابق قبل بدء حجز جديد.</p>
   <button type="button" disabled={busy} onClick={()=>void run(async()=>{if(attempt.current)await resumeApproval();})}>استعادة الحجز السابق</button>
  </section>}
  {link&&<section aria-label="رابط التعبئة الخاص">
   <label>رابط التعبئة<input data-testid="fill-share" dir="ltr" value={link} readOnly onFocus={e=>e.currentTarget.select()}/></label>
   <button onClick={()=>void copy()}>نسخ رابط التعبئة</button><button onClick={()=>setLink('')}>إخفاء الرابط</button>
  </section>}
  {context&&<>{context.mode!=='agent_collects'&&!fillFinanceEnabled&&<p role="status">اعتماد روابط التعبئة لهذا الحساب موقوف حتى تهيئة توثيق قبض المنصة قبل الإصدار.</p>}
  {canManage&&(context.mode==='agent_collects'||fillFinanceEnabled)&&<><form onSubmit={e=>{e.preventDefault();void run(async()=>{if(!attempt.current)setQuote(await rpc<Quote>('quote',undefined,undefined,orderTerms()));});}} data-testid="fill-quote">
   <fieldset disabled={busy||recoverable}>
    <legend>طلب متفق عليه عبر المراسلة</legend>
    <label>الثيم<AdminSelect name="theme" required value={terms.theme_id} onChange={e=>change('theme_id',e.target.value)}>{context.themes.map(t=><option disabled={t.agent_blocked} key={t.id} value={t.id}>{themeDisplayName(t.slug,t.name)}{t.agent_blocked?' — لا يمكنك إنشاء روابط من هذا الثيم':''}</option>)}</AdminSelect></label>
    <label>الباقة<AdminSelect name="duration" required value={terms.duration_type} onChange={e=>change('duration_type',e.target.value)}>{(context.plan_details ?? context.plans.map(code => ({code,label:durationNames[code]||code}))).map(p=><option key={p.code} value={p.code}>{p.label}</option>)}</AdminSelect></label>
    {capabilities?.photos!==false&&<label>عدد الصور المتفق عليه<input name="photos" type="number" min={0} max={context.addons?.photo_limit ?? 20} required value={terms.photo_limit} onChange={e=>change('photo_limit',Number(e.target.value))}/></label>}
    <label className="fill-check"><input name="qr" type="checkbox" checked={terms.with_barcode} onChange={e=>change('with_barcode',e.target.checked)}/>إضافة QR</label>
    <MusicPicker value={terms.music} onChange={value=>change('music',value)}/>
    <OrderChannels value={terms} onChange={value=>{setTerms({...terms,...value});setQuote(undefined);setError('');}} />
    <button disabled={!terms.theme_id||!terms.duration_type}>عرض السعر المعتمد</button>
   </fieldset>
  </form>
  {quote&&!recoverable&&<form key={quote.total_iqd+':'+quote.pricing_revision} data-testid="fill-approve" onSubmit={approval}>
   {quote.breakdown && <dl>
    <div><dt>الباقة</dt><dd>{quote.breakdown.package ?? 0} د.ع</dd></div>
    <div><dt>رسوم الثيم</dt><dd>{quote.breakdown.theme ?? 0} د.ع</dd></div>
    <div><dt>الصور المحجوزة</dt><dd>{quote.breakdown.photos ?? 0} د.ع</dd></div>
    <div><dt>QR</dt><dd>{quote.breakdown.qr ?? 0} د.ع</dd></div>
   </dl>}
   <p>الإجمالي {quote.total_iqd} د.ع · السعر يشمل عدد الصور المحجوزة.</p>
   <label className="fill-check"><input type="checkbox" name="ack" required/>{context.mode==='agent_collects'?'أسجّل إقرار الوكيل باستلام المبلغ كاملاً، بما فيه الصور المحجوزة، والتزامه بتسوية حصة المنصة عند الإصدار.':'تأكد من استلام إثبات الدفع من الزبون. ستراجع إدارة أمنية الدفع وتبلغك بالنتيجة.'}</label>
   <button disabled={busy} className="fill-primary">{context.mode==='agent_collects'?'اعتماد وإنشاء رابط التعبئة':'اعتماد وإنشاء رابط التعبئة'}</button>
  </form>}</>}
  <h3>طلبات الحساب</h3>
  {operationsEnabled&&<form aria-label="تصفية الحجوزات" onSubmit={e=>{
   e.preventDefault();const values=new FormData(e.currentTarget);
   const selection={search:String(values.get('search')||''),status:String(values.get('status')||'')};
   setFilter(selection);void run(()=>load(0,selection));
  }}>
   <label>معرف الحجز أو الثيم<input name="search" maxLength={64} defaultValue={reservation}/></label>
   <label>حالة الحجز<AdminSelect name="status"><option value="">كل الحالات</option><option value="open">مفتوح</option><option value="awaiting_payment">بانتظار القبض</option><option value="paid_pending">مدفوع وغير صادر</option><option value="issued">صادر</option><option value="cancelled">ملغي</option></AdminSelect></label>
   <button disabled={busy}>تصفية الحجوزات</button>
  </form>}
  {context.requests.length===0&&<p>لا توجد طلبات تعبئة لهذا الحساب.</p>}
  {context.requests.map(row=>{const issuedLink=row.result&&giftHref(row.result);return <article key={row.id}>
   <strong>{themeDisplayName(row.quote.theme_slug,row.quote.theme_name)} · {states[row.state]||row.state}</strong>
   {row.payment_status&&<p>{row.payment_status==='agent_attested'?'استلام الوكيل موثّق':row.payment_status==='receipt_confirmed'?'قبض المنصة مؤكد':'بانتظار تأكيد القبض'}</p>}
   <p><code>{row.id}</code> · أُنشئ {new Date(row.created_at).toLocaleString('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad'})}</p>
   {row.consumed_at&&<p>صدر في {new Date(row.consumed_at).toLocaleString('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad'})}</p>}
   {issuedLink&&<p>
    <a href={issuedLink} rel="noreferrer">رابط الهدية الصادر</a>
    <button type="button" onClick={()=>void run(async()=>{
     await navigator.clipboard.writeText(issuedLink);setMessage('نُسخ رابط الهدية الصادر.');
    })}>نسخ رابط الهدية</button>
   </p>}
   {fillFinanceEnabled&&canManage&&row.quote.collection_mode==='platform_collects'&&['receipt_confirmed','ready'].includes(row.state)&&
    <button disabled={busy} onClick={()=>void prepareLink(row.id)}>{row.state==='receipt_confirmed'?'تجهيز رابط التعبئة':'إعادة تجهيز الرابط'}</button>}
  </article>;})}
  {(offset>0||context.has_more)&&<nav aria-label="صفحات الطلبات">
   <button disabled={busy||offset===0} onClick={()=>void run(()=>load(offset-50))}>الطلبات الأحدث</button>
   <button disabled={busy||!context.has_more||offset>=99950} onClick={()=>void run(()=>load(offset+50))}>الطلبات الأقدم</button>
  </nav>}
  </>}
  {fillFinanceEnabled&&<FillFinancePanel key={financeRevision} account={account} onChanged={()=>load()}/>}
 </section>;
}
