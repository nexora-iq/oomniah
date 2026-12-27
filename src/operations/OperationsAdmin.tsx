import {useInlineDecision} from '../admin-experience/useInlineDecision';
import AdminSelect from '../admin-experience/AdminSelect';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { manualAccountingEnabled, useAuthoritySession } from '../authority/client';
import { channelLabel } from './channels';
import {adminLink,adminPath} from '../routing/paths';
import './operations.css';

type Branch = { id: string; name: string; slug: string; status: string; type: string };
type Person = { id: string; user_id?: string; branch_id?: string; name: string; status: string; branch_name?: string; account_state?: string; financial_account?:string };
type RecordRow = {
  id: string; at: string; branch_name: string; branch_status: string; branch_id: string;
  agent_id: string; agent_state: string; account_id: string; status: string; total_iqd: string;
  mode?: string; short_id?: string; gift_status?: string; payment_status?: string; recorded_iqd?: string;
  source?: string; source_other?: string; payment_method?: string; payment_other?: string;
  reference?: string; quote_stale?: boolean; exception_hold?: boolean;
  quote?: { theme_name: string; plan_label: string; photo_limit: number; with_barcode: boolean; breakdown?: Record<string, number>; days?: number; months?: number };
};

const size = 20;
const status: Record<string, string> = {
  active: 'نشط', inactive: 'معطّل', issued: 'صادر', cancelled: 'ملغى', open: 'مفتوح',
  awaiting_payment: 'بانتظار تأكيد استلام المبلغ', paid_pending: 'قبض مسجل · غير صادر', follow_up: 'يحتاج متابعة',
  requested: 'مطلوب', approved: 'معتمد', rejected: 'مرفوض', paid: 'أُعيد المبلغ', suspended: 'موقوف',
  reupload_requested:'إعادة رفع المستمسكات', pending: 'بانتظار التفعيل', unenrolled: 'لم يُلحق بفريق الصلاحيات', pending_admin_approval: 'بانتظار المراجعة', confirmed: 'مؤكد', blocked: 'محظور',
};
const statusText = (value: string) => status[value] ?? value;
const iqd = (value: string | number) => Number(value).toLocaleString('ar-IQ-u-nu-latn') + ' د.ع';
async function rpc<T>(name: string, params: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw Error(error.message === 'OPERATIONS_STALE' ? 'تغيّر السجل. حدّث القائمة قبل المحاولة.' : 'تعذّر إكمال العملية. تحقق من الصلاحية والاتصال.');
  return data as T;
}
function usePage<T>(name: string, params: Record<string, unknown>, revision: string) {
  const key = JSON.stringify(params);
  const [data, setData] = useState<{ rows: T[]; error: boolean } | null>(null);
  const [reload, setReload] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');
  const requestKey = revision + ':' + key + ':' + reload;
  useEffect(() => {
    let active = true;
    rpc<T[]>(name, { ...JSON.parse(key), p_revision: revision }).then(rows => {
      if (active) { setData({ rows, error: false }); setLoadedKey(requestKey); }
    }).catch(() => { if (active) { setData({ rows: [], error: true }); setLoadedKey(requestKey); } });
    return () => { active = false; };
  }, [key, name, revision, requestKey]);
  const result = loadedKey === requestKey ? data : null;
  return { result, refresh: () => setReload(i => i + 1) };
}
function PageState({ result, offset, setOffset, retry }: {
  result: { rows: unknown[]; error: boolean } | null; offset: number; setOffset: (offset: number) => void; retry: () => void;
}) {
  if (!result) return <p role="status">جارٍ تحميل السجلات…</p>;
  if (result.error) return <p role="alert">تعذّر تحميل السجلات. <button onClick={retry}>إعادة المحاولة</button></p>;
  return <>
    {!result.rows.length && <p>لا توجد سجلات تطابق الفلتر.</p>}
    {(offset > 0 || result.rows.length > size) && <nav className="ops-paging" aria-label="صفحات النتائج">
      <button disabled={offset === 0} onClick={() => setOffset(offset - size)}>السابق</button>
      <span>صفحة {offset / size + 1}</span>
      <button disabled={result.rows.length <= size || offset >= 100000} onClick={() => setOffset(offset + size)}>التالي</button>
    </nav>}
  </>;
}

export function Directory({ kind, revision, onPick }: { kind: 'agents' | 'staff'; revision: string; onPick?: (id: string) => void }) {
  const authority = useAuthoritySession();
  const canSeeOrders = (row: Person) => authority?.permissions.some(p => p.permission === 'orders.view' &&
    (p.scope_kind === 'platform' || p.branch_id === row.branch_id && (p.scope_kind === 'branch' || p.agent_user_id === row.user_id)));
  const [filter, setFilter] = useState({ search: '', status:'', branch:'', offset: 0 });
  const [account,setAccount]=useState<string>();
  const { result, refresh } = usePage<Person>(kind==='agents'?'oomniah_admin_agents_v1':'oomniah_operations_directory_v1', {
    ...(kind==='agents'?{p_status:filter.status,p_branch:filter.branch||null}:{p_kind:kind}),p_search:filter.search,p_offset:filter.offset,
  }, revision);
  return <section className="ops-panel">
    <h2>{kind === 'agents' ? 'دليل الوكلاء' : 'دليل الموظفين'}</h2>
    <form className="ops-filters" onSubmit={e => {
      e.preventDefault();const fields=new FormData(e.currentTarget);setAccount(undefined);
      setFilter({search:String(fields.get('search')??''),status:String(fields.get('status')??''),branch:String(fields.get('branch')??'').trim(),offset:0});
    }}>
      <label>بحث بالاسم أو المعرف<input name="search" maxLength={100}/></label>
      {kind==='agents'&&<label>حالة الوكيل<AdminSelect name="status">
       <option value="">كل الحالات</option>{['active','suspended','pending_admin_approval','rejected','reupload_requested'].map(value=><option key={value} value={value}>{statusText(value)}</option>)}
      </AdminSelect></label>}
      {kind==='agents'&&<label>معرّف الفرع<input name="branch" dir="ltr" maxLength={36} pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"/></label>}
      <button disabled={!result}>بحث</button>
    </form>
    <div className="ops-cards">{result?.rows.slice(0, size).map(row => <article key={row.id}>
      <strong>{row.name}</strong><p>{row.branch_name ?? 'دون فرع'} · {statusText(row.status)}{row.account_state && ' · الحساب المالي ' + statusText(row.account_state)}</p>
      {onPick && <button onClick={() => onPick(row.id)}>{kind === 'agents' ? 'فتح المراجعة' : 'إدارة الصلاحيات'}</button>}
      {manualAccountingEnabled&&row.financial_account&&row.user_id&&<Link to={adminLink('finance',new URLSearchParams({financeAgent:row.user_id}),'manual')}>المحاسبة اليدوية للوكيل</Link>}
      {row.financial_account&&<button aria-expanded={account===row.financial_account}
       onClick={()=>setAccount(account===row.financial_account?undefined:row.financial_account)}>ملخص الحساب المالي</button>}
      {account&&account===row.financial_account&&<AgentSummary account={account} revision={revision}/>}
      {kind === 'agents' && row.user_id && canSeeOrders(row) && <Link to={adminLink('orders',new URLSearchParams({agent:row.user_id}))}>عمليات الوكيل</Link>}
    </article>)}</div>
    <PageState result={result} offset={filter.offset} setOffset={offset => setFilter({ ...filter, offset })} retry={refresh} />
  </section>;
}

const summaryLabels={
 confirmed_sales_iqd:'قيمة الهدايا الصادرة المؤكدة',pending_sales_iqd:'قيمة الهدايا بانتظار تأكيد استلام المبلغ',
 recorded_commission_iqd:'حصص الوكيل المثبتة إجمالاً',platform_due_iqd:'مستحقات المنصة',
 available_iqd:'عمولة متاحة للسحب',reserved_iqd:'عمولة محجوزة للسحب',
};
function AgentSummary({account,revision}:{account:string;revision:string}){
 const [data,setData]=useState<Record<keyof typeof summaryLabels,string>>();
 const [error,setError]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  setError(false);setData(undefined);
  const request=async()=>{
   try{
    const {data,error}=await supabase.rpc('oomniah_admin_agent_summary_v1',{p_account:account,p_revision:revision}).abortSignal(controller.signal);
    if(error)throw error;
    if(!controller.signal.aborted)setData(data);
   }catch{if(!controller.signal.aborted)setError(true);}
  };
  void request();return()=>controller.abort();
 },[account,revision,retry]);
 return <div>
  {error?<p role="alert">تعذّر عرض الملخص المالي. <button onClick={()=>setRetry(n=>n+1)}>إعادة المحاولة</button></p>:
   data?<dl className="sa-operation-list">{Object.entries(summaryLabels).map(([key,label])=><div key={key}>
    <dt>{label}</dt><dd>{iqd(data[key as keyof typeof summaryLabels])}</dd>
   </div>)}</dl>:<p role="status">جارٍ تحميل الملخص المالي…</p>}
 </div>;
}

export function Branches({ revision, canCreate }: { revision: string; canCreate: boolean }) {
  const [filter, setFilter] = useState({ search: '', offset: 0 });
  const [draft, setDraft] = useState<Branch | 'new' | null>(null);
  const [feedback, setFeedback] = useState({ text: '', error: false });
  const [busy, setBusy] = useState(false);
  const {ask,confirmation}=useInlineDecision();
  const { result, refresh } = usePage<Branch>('oomniah_operations_directory_v1', {
    p_kind: 'branches', p_search: filter.search, p_offset: filter.offset,
  }, revision);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !draft) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (data.status === 'inactive') {
      ask('هل تريد تعطيل الفرع وإيقاف العمليات الجديدة فيه؟', () => void persist(data, draft));
      return;
    }
    await persist(data, draft);
  }
  async function persist(data:Record<string,FormDataEntryValue>, draft:Branch | 'new') {
    if (busy) return;
    setBusy(true);
    try {
      await rpc('oomniah_branch_save_v1', { p_revision: revision, p_id: draft === 'new' ? null : draft.id,
        p_expected: draft === 'new' ? null : { name: draft.name, status: draft.status }, p_input: data });
      setDraft(null); refresh(); setFeedback({ text: 'حُفظ الفرع في سجل العمليات.', error: false });
    } catch (error) {
      setFeedback({ text: (error as Error).message, error: true });
    } finally { setBusy(false); }
  }
  return <section className="ops-panel">
    <h1>إدارة الفروع</h1>{confirmation}
    <form className="ops-filters" onSubmit={e => { e.preventDefault(); setFilter({ search: String(new FormData(e.currentTarget).get('search') ?? ''), offset: 0 }); }}>
      <label>بحث عن فرع<input name="search" maxLength={100} /></label><button>بحث</button>
      {canCreate && <button type="button" disabled={busy} onClick={() => setDraft('new')}>إضافة فرع</button>}
    </form>
    {draft && <form key={draft === 'new' ? 'new' : draft.id} className="ops-filters" onSubmit={save}>
      <label>اسم الفرع<input name="name" required maxLength={100} defaultValue={draft === 'new' ? '' : draft.name} disabled={busy} /></label>
      {draft === 'new' && <label>معرّف مسار الفرع<input name="slug" dir="ltr" required pattern="[a-z0-9][a-z0-9-]{1,62}" disabled={busy} /></label>}
      <label>الحالة<AdminSelect name="status" defaultValue={draft === 'new' ? 'active' : draft.status} disabled={busy}><option value="active">نشط</option><option value="inactive">معطّل</option></AdminSelect></label>
      <button disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ الفرع'}</button>
      <button type="button" disabled={busy} onClick={() => setDraft(null)}>إلغاء</button>
    </form>}
    {feedback.text && <p role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    <div className="ops-cards">{result?.rows.slice(0, size).map(row => <article key={row.id}>
      <strong>{row.name}</strong><p>{statusText(row.status)} · <bdi>{row.slug}</bdi></p>
      <button disabled={busy} onClick={() => setDraft(row)}>تعديل الفرع</button>
    </article>)}</div>
    <PageState result={result} offset={filter.offset} setOffset={offset => setFilter({ ...filter, offset })} retry={refresh} />
  </section>;
}

const sections = { issued: 'الهدايا الصادرة', reservations: 'الحجوزات', refunds: 'الاستردادات' } as const;
const reservationFilters = ['open','awaiting_payment','paid_pending','cancelled','issued','follow_up'];
const breakdownLabels: Record<string, string> = { package: 'الباقة', theme: 'الثيم', photos: 'الصور', qr: 'QR' };
export function OperationsRecords({ revision, agent, reservation }: { revision: string; agent: string | null; reservation?:string }) {
  const authority = useAuthoritySession();
  const [kind, setKind] = useState<keyof typeof sections>(reservation?'reservations':'issued');
  const [filter, setFilter] = useState({ search: reservation??'', status: '', branch: '', offset: 0 });
  const [notice, setNotice] = useState({ text: '', error: false });
  const [busy, setBusy] = useState(false);
  const {ask,confirmation}=useInlineDecision();
  const { result, refresh } = usePage<RecordRow>('oomniah_operations_records_v1', {
    p_kind: kind, p_search: filter.search, p_status: filter.status, p_branch: filter.branch || null, p_offset: filter.offset, p_agent: agent,
  }, revision);
  const [branchSearch, setBranchSearch] = useState('');
  const branches = usePage<Branch>('oomniah_operations_directory_v1', { p_kind: 'order_branches', p_search: branchSearch }, revision).result?.rows ?? [];
  const canCancel = (row: RecordRow) => authority?.permissions.some(p => p.permission === 'links.fill.cancel' &&
    (p.scope_kind === 'platform' || p.branch_id === row.branch_id && (p.scope_kind === 'branch' || p.agent_user_id === row.agent_id)));
  const canSearchGift=(row:RecordRow)=>authority?.permissions.some(p=>p.permission==='gifts.search'&&
   (p.scope_kind==='platform'||p.branch_id===row.branch_id&&(p.scope_kind==='branch'||p.agent_user_id===row.agent_id)));
  const finance = authority?.permissions.some(p => p.permission === 'finance.view');
  async function cancel(row: RecordRow) {
    if (busy) return;
    setBusy(true);
    try {
      await rpc('oomniah_fill_manage_v1', { p_account: row.account_id, p_revision: revision, p_action: 'cancel', p_id: row.id });
      refresh(); setNotice({ text: 'أُلغي الحجز.', error: false });
    } catch (error) { setNotice({ text: (error as Error).message, error: true }); }
    finally { setBusy(false); }
  }
  return <section className="ops-panel" aria-label="الطلبات والحجوزات">
    <h1>الطلبات والحجوزات</h1>{confirmation}
    {agent && <p>عرض عمليات وكيل محدد · <Link to={adminPath('orders')}>عرض كل العمليات المسموحة</Link></p>}
    <nav className="ops-paging" aria-label="أنواع العمليات">{(Object.keys(sections) as Array<keyof typeof sections>).map(key =>
      <button key={key} aria-pressed={kind === key} onClick={() => { setKind(key); setFilter({ ...filter, status: '', offset: 0 }); }}>{sections[key]}</button>)}</nav>
    <form key={kind} className="ops-filters" onSubmit={e => {
      e.preventDefault(); const data = new FormData(e.currentTarget);
      setFilter({ search: String(data.get('search') ?? ''), status: String(data.get('status') ?? ''), branch: String(data.get('branch') ?? ''), offset: 0 });
    }}>
      <label>معرّف العملية أو رمز الرابط<input name="search" maxLength={100} defaultValue={filter.search} /></label>
      {kind !== 'issued' && <label>الحالة<AdminSelect name="status" defaultValue={filter.status}><option value="">كل الحالات</option>
        {(kind === 'reservations' ? reservationFilters : ['requested','approved','rejected','paid']).map(id => <option key={id} value={id}>{statusText(id)}</option>)}
      </AdminSelect></label>}
      <label>بحث في أسماء الفروع<input name="branch_search" maxLength={100} onBlur={e=>setBranchSearch(e.currentTarget.value.trim())} /></label>
      <label>الفرع<AdminSelect name="branch" defaultValue={filter.branch}><option value="">كل الفروع المسموحة</option>
        {filter.branch&&!branches.some(row=>row.id===filter.branch)&&<option value={filter.branch}>الفرع المحدد</option>}
        {branches.slice(0, size).map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </AdminSelect></label>
      <button>تطبيق الفلاتر</button>
    </form>
    {notice.text && <p role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
    <div className="ops-cards">{result?.rows.slice(0, size).map(row => <article key={row.id}>
      <h2>{row.quote?.theme_name ?? sections[kind]} · {statusText(row.status)}</h2>
      <p>{row.branch_name} ({statusText(row.branch_status)}) · الوكيل {statusText(row.agent_state)}</p>
      <p><bdi>{row.short_id ?? row.id}</bdi> · {iqd(row.total_iqd)}</p>
      <p>{new Date(row.at).toLocaleString('ar-IQ-u-nu-latn', { timeZone: 'Asia/Baghdad' })}</p>
      {row.mode && <p>{row.mode === 'agent_collects' ? 'A · تحصيل الوكيل' : 'B · تحصيل المنصة'}{row.payment_status && ' · ' + statusText(row.payment_status)}{row.recorded_iqd && ' · المسجل ' + iqd(row.recorded_iqd)}</p>}
      {row.source && <p>{channelLabel('source', row.source, row.source_other)} · طريقة الدفع {channelLabel('payment', row.payment_method, row.payment_other)}</p>}
      {row.gift_status && <p>حالة الرابط {statusText(row.gift_status)} · الطلب <bdi>{row.id}</bdi></p>}
      {kind==='issued'&&canSearchGift(row)&&<Link to={adminPath('gift-search')} state={{orderId:row.id}}>عرض هوية الهدية</Link>}
      {row.reference && <p>المرجع <bdi>{row.reference}</bdi></p>}
      {row.quote && <details><summary>السعر المجمد عند الحجز</summary>
        <p>{row.quote.plan_label} {row.quote.days ? `· ${row.quote.days} يوم` : row.quote.months ? `· ${row.quote.months} شهر` : ''} · {row.quote.photo_limit} صورة{row.quote.with_barcode && ' · QR'}</p>
        {Object.entries(row.quote.breakdown ?? {}).map(([key, value]) => <p key={key}>{breakdownLabels[key] ?? key} · {iqd(value)}</p>)}
        {row.quote_stale && <p role="status">يحتاج الحجز مراجعة اللقطة القديمة.</p>}
        {row.exception_hold && <p role="status">توجد حالة قبض استثنائية للمراجعة.</p>}
      </details>}
      {kind === 'reservations' && !['issued','cancelled'].includes(row.status) && canCancel(row) && <button disabled={busy} onClick={() => ask('إلغاء الحجز؟ أي مبلغ مسجّل يبقى ظاهراً للمعالجة المالية.', () => void cancel(row))}>إلغاء الحجز</button>}
      {finance && <Link to={adminLink('finance',new URLSearchParams({financeAgent:row.agent_id,...(kind==='issued'?{financeOrder:row.id}:{})}),'manual')}>المراجعة في المالية</Link>}
    </article>)}</div>
    <PageState result={result} offset={filter.offset} setOffset={offset => setFilter({ ...filter, offset })} retry={refresh} />
  </section>;
}
