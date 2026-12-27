import AdminSelect from '../../admin-experience/AdminSelect';
import MusicPicker from '../../music/MusicPicker';
import {musicInput,previewMusic,type MusicSelection} from '../../music/api';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {adminPath,agentFinancePath,agentOverviewPath,signInPath} from '../../routing/paths';
import {giftThemeCapabilities} from '../../theme-management/definitions';
import {themeCoverUrl} from '../../theme-management/assets';
import { QRCodeSVG } from 'qrcode.react';
import { LayoutDashboard, Gift, Link2, BookOpen, Search, LogOut, Plus, Save, Music2, Copy, ExternalLink, Download, Send, Loader2, Eye } from 'lucide-react';
import { issuanceQuote } from '../../issuance/quote';
import IssuanceMfa from '../../issuance/IssuanceMfa';
import { POSStorage } from './workspaceStorage';
import { workspaceData as api } from './workspaceData';
import { availablePlans, EMPTY_FORM, EMPTY_FILTERS, formErrors, giftUrl, summarize, formatMoney as money } from './workspaceModel';
import type { Context, DeliveryDetails, IssuedReceipt, GiftForm, Filters, LinkRow, Duration, Theme } from './workspaceModel';
import { LinksPanel, Overview, Skeleton } from './WorkspacePanels';
import FillManagerEntry from '../../customer-fill/FillManagerEntry';
import { fillEnabled } from '../../customer-fill/protocol';
import OrderChannels from '../../operations/OrderChannels';
import { channelsPayload, channelsValid, defaultChannels } from '../../operations/channels';
import DirectPhotos from '../../operations/DirectPhotos';
import { useDirectPhotos } from '../../operations/useDirectPhotos';
import { operationsEnabled } from '../../operations/feature';
import '../../operations/operations.css';
import './workspace.css';
import GiftDraftPreview from '../../theme-runtime/GiftDraftPreview';
import {supportsGiftDraft} from '../../theme-runtime/draftMedia';

const deliveryStatuses:Record<string,string>={agent_attested:'أقرّ الوكيل باستلام مبلغ الزبون',pending:'بانتظار تأكيد المنصة',verified_partial:'قبض جزئي مؤكد',verified_full:'قبض مؤكد',approved_free:'لا يتطلب دفعاً',reversed:'معكوس'};
const Library = lazy(() => import('./WorkspaceLibrary'));
const views = [{ id: 'overview', label: 'نظرة عامة', Icon: LayoutDashboard }, { id: 'create', label: 'إنشاء هدية', Icon: Gift }, ...(operationsEnabled && fillEnabled ? [{ id: 'fill', label: 'الحجوزات وروابط التعبئة', Icon: Link2 } as const] : []), { id: 'links', label: 'طلباتي وروابطي', Icon: Link2 }, { id: 'library', label: 'مساحتي المحفوظة', Icon: BookOpen }] as const;
type View = typeof views[number]['id'];
function initialForm(context: Context): GiftForm {
  const available = availablePlans(context)[0]?.code;
  return { ...EMPTY_FORM, theme_id: context.themes.find(t=>!t.agent_blocked)?.id || '', duration_type: available ?? EMPTY_FORM.duration_type };
}
export default function POS({branchSlug,administration=false,initialMode}:{branchSlug?:string;administration?:boolean;initialMode?:'create'|'fill'}={}) {
  const { slug:routeSlug = '' } = useParams(), navigate = useNavigate();
  const slug=branchSlug??routeSlug;
  const homePath=administration?adminPath('overview'):agentOverviewPath,financialPath=administration?adminPath('finance','payments'):agentFinancePath;
  const [searchParams]=useSearchParams();
  const reservation=operationsEnabled&&fillEnabled?searchParams.get('reservation')??undefined:undefined;
  const [context, setContext] = useState<Context | null>(null), [initialError, setInitialError] = useState(''), [boot, setBoot] = useState(0);
  const [view, setView] = useState<View>(reservation?'fill':initialMode??'overview'), [notice, setNotice] = useState({ text: '', error: false });
  const [form, setForm] = useState<GiftForm>({ ...EMPTY_FORM }), [withBarcode, setWithBarcode] = useState(false), [barcodeColor, setBarcodeColor] = useState('#b91c1c'), [barcodeIcon, setBarcodeIcon] = useState('');
  const [music,setMusic]=useState<MusicSelection>(),[musicAwaiting,setMusicAwaiting]=useState(false),[previewAudio,setPreviewAudio]=useState<Blob>(), [couponCode, setCouponCode] = useState(''), [coupon, setCoupon] = useState<any>(null), [couponBusy, setCouponBusy] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false), [progress, setProgress] = useState(''), [submitted, setSubmitted] = useState(false), [themeSearch, setThemeSearch] = useState('');
  const [success, setSuccess] = useState<{ url: string; barcode: boolean; price: number; orderId?:string; theme:string; plan?:string } | null>(null), [privateDraft, setPrivateDraft] = useState(false);
  const [filters, setFilters] = useState<Filters>({ ...EMPTY_FILTERS }), [queryFilters, setQueryFilters] = useState(filters), [page, setPage] = useState(0), [revision, setRevision] = useState(0);
  const [linkThemes, setLinkThemes] = useState<Theme[]>([]);
  const [links, setLinks] = useState<LinkRow[]>([]), [hasMore, setHasMore] = useState(false), [linksBusy, setLinksBusy] = useState(false), [linksError, setLinksError] = useState('');
  const [stats, setStats] = useState<ReturnType<typeof summarize>>(null), [statsBusy, setStatsBusy] = useState(true), [statsError, setStatsError] = useState('');
  const [channels,setChannels]=useState(defaultChannels),[acknowledged,setAcknowledged]=useState(false);
  const directPhotos = useDirectPhotos(context);
  const photoLimit = operationsEnabled && context?.addons?.photo_iqd != null ? context.addons.photo_limit : 0;
  const photoUnit = context?.addons?.photo_iqd ?? 0;
  const [previousFailed,setPreviousFailed]=useState(false);
  const [delivery,setDelivery]=useState<DeliveryDetails>(),[deliveryError,setDeliveryError]=useState(false),[deliveryRetry,setDeliveryRetry]=useState(0);
  const [mfaRequired,setMfaRequired]=useState(false);
  const attemptId = useRef('');
  const submitLock = useRef(false), formRef = useRef<HTMLFormElement>(null);
  const announce = (text: string, error = false) => setNotice({ text, error });
  useEffect(() => {
    let live = true;
    attemptId.current = ''; setContext(null); setLinkThemes([]); setInitialError(''); setLinks([]); setStats(null); setSuccess(null); setForm({ ...EMPTY_FORM }); setMusic(undefined);setMusicAwaiting(false);setPreviewAudio(undefined); setCoupon(null); setFilters({ ...EMPTY_FILTERS }); setPage(0);
    api.context(slug).then(c => { if (!live) return; POSStorage.configure(c.userId, c.branchId); setContext(c); setForm(initialForm(c));if(reservation){setView('fill');return;}if(c.recoveredIssue){const url=giftUrl({slug:c.recoveredIssue.theme_slug},c.recoveredIssue.short_id,location.origin);if(!url){announce('تعذّر استعادة عنوان رابط الهدية.',true);return;}setSuccess({url,barcode:c.recoveredIssue.barcode,price:Number(c.recoveredIssue.price),orderId:c.recoveredIssue.order_id,theme:c.recoveredIssue.theme_slug,plan:c.recoveredIssue.duration_type});setView('create');announce('استعدنا الرابط الصادر بعد انقطاع الاستجابة؛ لم ننشئ بيعاً جديداً.');}else if(c.issueRecovery){setPreviousFailed(c.issueRecovery==='failed');setView('create');announce('تحقق من نتيجة الطلب السابق قبل بدء طلب مختلف.',true);} }).catch(e => { if(live){setInitialError(e.message);setMfaRequired(e.code==='AUTHORITY_AAL2_REQUIRED');} });
    return () => { live = false; };
  }, [slug, boot, reservation]);
  useEffect(() => {
    const id = setTimeout(() => setQueryFilters(current => JSON.stringify(current) === JSON.stringify(filters) ? current : filters), 250);
    return () => clearTimeout(id);
  }, [filters]);
  useEffect(() => {
    if (!context || JSON.stringify(filters) !== JSON.stringify(queryFilters)) return;
    let live = true; setLinksBusy(true); setLinksError(''); setLinks([]);
    api.links(context, queryFilters, page).then(r => { if (live) {
      setLinks(r.rows);
      setLinkThemes([...new Map([...r.historicalThemes, ...context.themes].map(theme => [theme.id, theme])).values()]);
      setHasMore(r.hasMore);
    } }).catch(e => { if (live) { setLinksError(e.message); setHasMore(false); } }).finally(() => { if (live) setLinksBusy(false); });
    return () => { live = false; };
  }, [context, filters, queryFilters, page, revision]);
  useEffect(() => {
    if (!context) return;
    let live = true; setStatsBusy(true); setStatsError('');
    api.stats(context).then(r => { if (live) setStats(summarize(r.rows, r.capped)); }).catch(e => { if (live) { setStats(null); setStatsError(e.message); } }).finally(() => { if (live) setStatsBusy(false); });
    return () => { live = false; };
  }, [context, revision]);
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if (event.altKey && ['1', '2', '3', '4'].includes(event.key)) { event.preventDefault(); setView(views[Number(event.key) - 1].id); }
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && view === 'create' && !success) { event.preventDefault(); formRef.current?.requestSubmit(); }
    };
    window.addEventListener('keydown', keyboard); return () => window.removeEventListener('keydown', keyboard);
  }, [view, success]);
  const [draftPreview,setDraftPreview]=useState(false);
  const selectedTheme = context?.themes.find(t => t.id === form.theme_id);
  const capabilities=giftThemeCapabilities(selectedTheme?.slug);
  const plans = availablePlans(context);
  const plan = plans.find(item => item.code === form.duration_type);
  const themeFee = form.duration_type !== 'trial' && (selectedTheme?.fee_mode ? selectedTheme.fee_mode === 'paid' : selectedTheme?.is_multiplayer) ? Number(selectedTheme?.price || 0) : 0;
  const basePrice=plan?.amount_iqd??0;
  const qrPrice=context?.qrPrice??0;
  const photoTotal = directPhotos.photos.length * photoUnit;
  const quote=useMemo(()=>issuanceQuote(basePrice+themeFee+photoTotal,withBarcode&&form.duration_type!=='trial'?qrPrice:0,context?.percentage??0,form.duration_type==='trial'?null:coupon),[context,basePrice,themeFee,photoTotal,withBarcode,form.duration_type,qrPrice,coupon]);
  const errors = formErrors(form);
  if(!plan) errors.duration_type='اختر باقة معتمدة من الكتالوج.';
  const change = <K extends keyof GiftForm>(field: K, value: GiftForm[K]) => {setForm(prev => ({ ...prev, [field]: value }));if(field==='theme_id'){setCoupon(null);setCouponCode('');setAcknowledged(false);}};
  const copy = async (url: string) => { try { await navigator.clipboard.writeText(url); announce('نُسخ الرابط. جاهز للمشاركة.'); } catch { announce('تعذر النسخ. يمكنك تحديد الرابط ونسخه يدوياً.', true); } };
  function saveDraft() {
    try { POSStorage.saveDraft('مسودة هدية · ' + new Date().toLocaleTimeString('ar-IQ'), { ...form }, privateDraft); announce(privateDraft ? 'حُفظت المسودة بموافقتك في هذه الجلسة، لمدة أقصاها 24 ساعة.' : 'حُفظ إعداد الثيم والباقة فقط، دون الأسماء أو الرسالة.'); } catch { announce('المتصفح لم يسمح بحفظ المسودة. المدخلات باقية في الشاشة.', true); }
  }
  async function newGift() { if(directPhotos.busy||submitLock.current)return; if(context){try{await api.beginNew(context);}catch(e){announce((e as Error).message,true);return;}}setAcknowledged(false);setPreviousFailed(false);directPhotos.clear();attemptId.current = ''; setSuccess(null); setForm(context ? initialForm(context) : { ...EMPTY_FORM }); setCoupon(null); setCouponCode(''); setMusic(undefined);setMusicAwaiting(false);setPreviewAudio(undefined); setWithBarcode(false); setSubmitted(false); setTouched({}); setView('create'); }
  const deliveryOrder=success?.orderId;
  useEffect(()=>{
    if(!context||!deliveryOrder)return;
    let live=true;
    setDelivery(undefined);setDeliveryError(false);
    void api.delivery(context,deliveryOrder).then(value=>{if(live)setDelivery(value);}).catch(()=>{if(live)setDeliveryError(true);});
    return()=>{live=false;};
  },[context,deliveryOrder,deliveryRetry]);
  function present(result:IssuedReceipt,barcode:boolean){
    const url=giftUrl({slug:result.theme_slug},result.short_id,location.origin);
    if(!url)throw Error('صدر الطلب وتعذّر بناء عنوانه. تحقق من الطلب السابق.');
    setSuccess({url,barcode,price:Number(result.price),orderId:result.order_id,theme:result.theme_slug,plan:result.duration_type??form.duration_type});
    setView('create');setRevision(n=>n+1);setPage(0);
  }
  async function recover(){
    if(!context||submitLock.current)return;
    submitLock.current=true;setBusy(true);
    try{
      const result=await api.recover(context);
      setPreviousFailed(result.outcome==='failed');
      if(result.outcome==='issued'&&result.result){
        present(result.result,result.barcode===true);
        announce('استُعيد الرابط الصادر للطلب السابق.');
      }else announce(result.outcome==='failed'?'الطلب السابق لم يُصدر. أعد المحاولة بالمدخلات نفسها أو ابدأ طلباً جديداً.':result.outcome==='none'?'لا يوجد طلب معلّق في هذه الجلسة.':'الطلب غير محسوم. أعد الإرسال بالمدخلات نفسها.',result.outcome!=='none');
    }catch(e){announce((e as Error).message,true);}
    finally{submitLock.current=false;setBusy(false);}
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (submitLock.current || directPhotos.busy || !context || musicAwaiting) return;
    if(context.themes.find(t=>t.id===form.theme_id)?.agent_blocked){announce('لا يمكنك إنشاء روابط من هذا الثيم',true);return;}
    if (!acknowledged) { announce('أكّد شروط التحصيل قبل إنشاء الهدية.', true); return; }
    if (!channelsValid(channels)) { announce('أدخل اسم المصدر وطريقة الدفع عند اختيار آخر.', true); return; }
    if (directPhotos.photos.length && (form.duration_type === 'trial' || directPhotos.photos.length > photoLimit)) {
      announce('أزل الصور الزائدة أو اختر باقة تسمح بإرفاق الصور.', true); return;
    }
    setSubmitted(true);
    if (Object.keys(errors).length || !selectedTheme) { announce('راجع الحقول المطلوبة قبل إنشاء الهدية.', true); requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return; }
    submitLock.current = true; setBusy(true); setProgress('التحقق من الطلب…');
    try {

      setProgress('إنشاء رابط الهدية…');
      // A retry keeps the request ID. The server owns the short ID, price and expiry.
      const requestId = attemptId.current || crypto.randomUUID();
      attemptId.current = requestId;
      const result = await api.create(context, {
        request_id: requestId, quote_revision: context.quoteRevision, theme_id: form.theme_id,
        duration_type: form.duration_type, sender_name: form.sender_name.trim(),
        recipient_name: form.recipient_name.trim(), recipient_gender: form.recipient_gender,
        message: form.message.trim(), song_url:'', ...musicInput(music),
        with_barcode: withBarcode, discount_code: coupon?.code||null, ...channelsPayload(channels), acknowledged, ...directPhotos.payload(),
      });
      present(result,withBarcode);
      directPhotos.clear();
      announce('هدية جديدة أصبحت جاهزة للمشاركة.');
    } catch (e) {
      if ((e as { code?: string }).code === 'ISSUANCE_QUOTE_CHANGED') {
        attemptId.current = '';
        setAcknowledged(false);
        setCoupon(null);
        setCouponCode('');
        try {
          setContext(await api.context(slug));
          announce('تغيّرت الأسعار. راجع الخيارات والمجموع قبل تأكيد طلب جديد.', true);
        } catch {
          announce('تغيّرت الأسعار وتعذّر تحديث الكتالوج. المدخلات محفوظة بالشاشة.', true);
        }
      } else if((e as{code?:string}).code==='SALES_USE_FREE_PERMISSION'){attemptId.current='';setCoupon(null);setCouponCode('');setAcknowledged(false);announce((e as Error).message,true);
      } else {
        announce((e as Error).message + ' المدخلات محفوظة بالشاشة. إذا انقطع الاتصال أثناء الإنشاء، تحقق من روابطك قبل إعادة الإرسال.', true);
      }
    }
    finally { submitLock.current = false; setBusy(false); setProgress(''); }
  }
  async function logout() { if (busy) return; try { await api.logout(); try { POSStorage.clear(); } catch { /* storage can be disabled */ } navigate(signInPath,{replace:true}); } catch (e) { announce((e as Error).message, true); } }
  async function downloadQR() {
    const svg = document.querySelector('#workspace-qr svg'); if (!svg) return;
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
    try { const image = new window.Image(); await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = reject; image.src = url; }); const canvas = document.createElement('canvas'); canvas.width = 400; canvas.height = 440; const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 400, 440); ctx.drawImage(image, 40, 30, 320, 320); ctx.fillStyle = '#b91c1c'; ctx.font = 'bold 22px Arial'; ctx.textAlign = 'center'; ctx.fillText('هدية من أمنية', 200, 397); const a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = 'oomniah-gift-qr.png'; a.click(); } catch { announce('تعذر تنزيل QR. حاول مرة أخرى.', true); } finally { URL.revokeObjectURL(url); }
  }
  const errorFor = (field: string) => (submitted || touched[field]) && errors[field] ? <small className="pw-error" id={'error-' + field}>{errors[field]}</small> : null;
  if (!context) return <main className="pos-workspace" dir="rtl"><div className="pw-boot"><img src="/brand/v1/wordmark-red.png" alt="أمنية" /><h1>مساحة عملك في أمنية</h1>{initialError ? <div role="alert"><p>{initialError}</p>{mfaRequired&&<IssuanceMfa onVerified={()=>setBoot(n=>n+1)}/>}<button onClick={() => setBoot(n => n + 1)}>إعادة المحاولة</button><button onClick={() => navigate(signInPath,{replace:true})}>تسجيل الدخول</button></div> : <><p>نتحقق من الحساب والفرع ونجهز مساحة العمل…</p><Skeleton /></>}</div></main>;
  return <div className="pos-workspace" dir="rtl">
    <a className="pw-skip" href="#workspace-content">انتقل للمحتوى</a>
    <aside className="pw-sidebar"><a className="pw-brand" href="#workspace-content"><img src="/brand/v1/wordmark-red.png" alt="" /><span>أُمنية<small>مساحة العمل</small></span></a><p className="pw-nav-caption">يومك، بكل بساطة</p><nav aria-label="أقسام مساحة العمل">{views.map(({ id, label, Icon }, index) => <button key={id} data-view={id} aria-current={view === id ? 'page' : undefined} onClick={() => setView(id)}><Icon size={20} /><span>{label}</span><kbd>{index + 1}</kbd></button>)}</nav><div className="pw-sidebar-note"><Gift size={24} /><strong>تفاصيل صغيرة، أثر جميل.</strong><p>امنح كل هدية لمستها الخاصة.</p></div><button className="pw-logout" onClick={logout} disabled={busy}><LogOut size={18} /> تسجيل الخروج</button></aside>
    <div className="pw-main"><header className="pw-topbar"><div><span className="pw-eyebrow">مساحة عمل الموظف</span><h1>{views.find(v => v.id === view)?.label}</h1></div><div className="pw-header-actions"><label className="pw-search pw-global-search"><Search size={17} /><input aria-label="بحث سريع في روابطي" placeholder="ابحث عن رابطك…" value={filters.search} onChange={e => { setFilters({ ...filters, search: e.target.value, period: 'all' }); setPage(0); setView('links'); }} /></label><div className="pw-account"><span>{context.employeeName.slice(0, 1)}</span><div><strong>{context.employeeName}</strong><small>{context.branchName}</small></div></div></div></header>
    <main id="workspace-content" tabIndex={-1}><div className={'pw-toast ' + (notice.error ? 'pw-toast-error' : '')} role={notice.error ? 'alert' : 'status'} aria-live="polite">{notice.text && <><span>{notice.text}</span>{notice.error&&view==='create'&&!success&&<button disabled={busy} onClick={()=>void recover()}>التحقق من الطلب السابق</button>}<button aria-label="إغلاق الإشعار" onClick={() => announce('')}>×</button></>}</div>
      {context.accountId&&(!operationsEnabled||view==='fill')&&<FillManagerEntry key={context.accountId} account={context.accountId} expanded={operationsEnabled} reservation={reservation} workspace={administration} catalog={context}/>}
      <div hidden={view !== 'overview'}>{operationsEnabled&&<section className="pw-card">
        <h2>العمليات المتاحة</h2><p>{context.collectionMode==='agent_collects'?'A · استلام الوكيل وتسوية الحصة':'B · تحصيل المنصة وتأكيد القبض'}</p>
        <div className="pw-inline">{fillEnabled&&<button onClick={()=>setView('fill')}>الحجوزات وروابط التعبئة</button>}
        <Link to={financialPath}>كشف عملياتي المالية</Link> <Link to={homePath}>العودة إلى حساب الوكيل</Link></div>
      </section>}<Overview stats={stats} loading={statsBusy} error={statsError} create={newGift} openLinks={() => setView('links')} /><LinksPanel rows={links} themes={linkThemes} filters={queryFilters} setFilters={setFilters} loading={linksBusy} error={linksError} page={page} hasMore={hasMore} setPage={setPage} copy={copy} refresh={() => setRevision(n => n + 1)} compact /></div>
      <div hidden={view !== 'links'}><LinksPanel rows={links} themes={linkThemes} filters={filters} setFilters={setFilters} loading={linksBusy} error={linksError} page={page} hasMore={hasMore} setPage={setPage} copy={copy} refresh={() => setRevision(n => n + 1)} /></div>
      {view === 'library' && <Suspense fallback={<Skeleton />}><Library onClose={() => setView('create')} onSelectData={(data: Partial<GiftForm>) => { setForm(prev => ({ ...prev, ...data })); setView('create'); announce('أُدرجت البيانات. راجعها قبل الإنشاء.'); }} todayLinks={links} /></Suspense>}
      <div hidden={view !== 'create'}>
        {draftPreview&&selectedTheme&&<GiftDraftPreview newOrder slug={selectedTheme.slug} draft={{...form,song_start_seconds:music?.start??0}} audio={previewAudio}
          images={directPhotos.photos.map((photo,order)=>({id:photo.id,url:photo.preview+'#preview.png',order}))} onClose={()=>setDraftPreview(false)}/>}
        {success ? <section className="pw-card pw-success" role="status"><div className="pw-success-icon">✓</div><span className="pw-eyebrow">تفاصيلك صارت هدية</span><h2>أمنية جميلة، جاهزة للمشاركة.</h2><p>الحالة: صادرة · الثيم: {context.themes.find(t=>t.slug===success.theme)?.name??success.theme} · الباقة: {availablePlans(context).find(p=>p.code===success.plan)?.label??success.plan??'—'}</p>{success.orderId&&<p>رقم الطلب <bdi>{success.orderId}</bdi></p>}<p>قيمة الرابط: {money(success.price)} د.ع</p>
         {success.orderId&&(deliveryError?<p role="alert">تعذّر عرض تفاصيل الطلب. <button onClick={()=>setDeliveryRetry(n=>n+1)}>إعادة التحقق</button></p>:delivery?.order_id===success.orderId?
          <div><p>القبض: {deliveryStatuses[delivery.payment_status]??'غير متاح'}</p>
           {delivery.internal_code&&<p>رمز التعريف الداخلي <bdi>{delivery.internal_code}</bdi> <button type="button" onClick={()=>void copy(delivery.internal_code!)}>نسخ الرمز</button></p>}
          </div>:<p role="status">جارٍ تحميل حالة القبض ورمز التعريف…</p>)}<label>رابط الهدية<input readOnly dir="ltr" value={success.url} onFocus={e => e.currentTarget.select()} /></label><div className="pw-success-actions"><button className="pw-primary" onClick={() => copy(success.url)}><Copy size={17} /> نسخ الرابط</button><a className="pw-button" href={success.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} /> فتح الهدية</a><a className="pw-button" href={'https://wa.me/?text=' + encodeURIComponent(success.url)} target="_blank" rel="noopener noreferrer"><Send size={17} /> مشاركة واتساب</a></div>{success.barcode && <div id="workspace-qr"><QRCodeSVG value={success.url} size={220} fgColor={barcodeColor} level="H" marginSize={3} /><span className="pw-qr-icon">{barcodeIcon}</span><button onClick={downloadQR}><Download size={16} /> تنزيل بطاقة QR</button></div>}<button onClick={newGift}><Plus size={17} /> إنشاء هدية أخرى</button><button onClick={() => setView('links')}>العودة إلى روابطي</button></section> :
        <form ref={formRef} onSubmit={submit} onBlurCapture={event => { const name = event.target.getAttribute('name'); if (name) setTouched(prev => ({ ...prev, [name]: true })); }} noValidate className="pw-create">
          <div className="pw-editor"><div className="pw-section-title"><div><span className="pw-eyebrow">أمنية على ذوقهم</span><h2>لنصنع هدية تستحق اللحظة.</h2></div><button type="button" onClick={saveDraft} disabled={busy}><Save size={17} /> حفظ مسودة</button></div>
          <fieldset disabled={busy}><section className="pw-card"><div className="pw-step-heading"><span>01</span><div><h3>اختر الحكاية</h3><p>لكل مناسبة، ثيم يحكيها.</p></div></div><label className="pw-search"><Search size={17} /><input placeholder="بحث في الثيمات" aria-label="بحث في الثيمات" value={themeSearch} onChange={e => setThemeSearch(e.target.value)} /></label><div className="pw-themes" role="group" aria-label="الثيمات المتاحة">{context.themes.filter(t => t.name.toLowerCase().includes(themeSearch.toLowerCase()) && (!t.gender || t.gender === 'all' || t.gender === form.recipient_gender)).map(t => <div className={'pw-theme '+(t.agent_blocked?'pw-theme-blocked ':'') + (form.theme_id === t.id ? 'selected' : '')} key={t.id}><button type="button" disabled={t.agent_blocked} aria-pressed={form.theme_id === t.id} onClick={() => change('theme_id', t.id)}><div className="pw-theme-image">{themeCoverUrl(t) ? <img src={themeCoverUrl(t)} alt="" loading="lazy" decoding="async" /> : <Gift size={30} />}</div><strong>{t.name}</strong><small>{t.agent_blocked?'لا يمكنك إنشاء روابط من هذا الثيم':t.is_multiplayer ? 'تجربة تفاعلية' : 'هدية رقمية'}</small></button><a href={'/preview/' + encodeURIComponent(t.slug)} target="_blank" rel="noopener noreferrer"><Eye size={14} /> معاينة</a></div>)}</div>{!context.themes.length && <p className="pw-notice">لا توجد ثيمات متاحة لهذا الفرع.</p>}{errorFor('theme_id')}
          <label>الباقة والمدة<AdminSelect name="duration_type" value={form.duration_type} onChange={e => change('duration_type', e.target.value as Duration)}>{plans.map(p => <option key={p.code} value={p.code}>{p.label} · {money(p.amount_iqd)} د.ع</option>)}</AdminSelect></label></section>
          <section className="pw-card"><div className="pw-step-heading"><span>02</span><div><h3>لمن تحمل هذه الأمنية؟</h3><p>الكلمات منك، واللحظة لهم.</p></div></div><div className="pw-fields"><label>اسم المرسل<input name="sender_name" autoComplete="off" value={form.sender_name} onChange={e => change('sender_name', e.target.value)} /></label><label>اسم المستلم <span aria-hidden="true">*</span><input name="recipient_name" required aria-invalid={(submitted || touched.recipient_name) && !!errors.recipient_name} aria-describedby={(submitted || touched.recipient_name) && errors.recipient_name ? 'error-recipient_name' : undefined} value={form.recipient_name} onChange={e => change('recipient_name', e.target.value)} />{errorFor('recipient_name')}</label><label>المستلم<AdminSelect value={form.recipient_gender} onChange={e => change('recipient_gender', e.target.value)}><option value="female">أنثى</option><option value="male">ذكر</option></AdminSelect></label></div><label>رسالة الهدية<textarea name="message" rows={6} value={form.message} onChange={e => change('message', e.target.value)} placeholder="اكتب ما تود أن يبقى في الذاكرة…" /></label><div className="pw-inline"><small>{form.message.length.toLocaleString('ar-IQ')} حرف</small><button type="button" onClick={() => setView('library')}><BookOpen size={15} /> الرسائل والأغاني المحفوظة</button></div></section>
          <section className="pw-card"><div className="pw-step-heading"><span>03</span><div><h3>تفاصيل تجعلها أقرب</h3><p>الأغنية مجانية · مصدر واحد فقط.</p></div></div>{(capabilities?.song!==false||capabilities?.mp3!==false)&&<MusicPicker agent value={music} onChange={setMusic} awaiting={musicAwaiting} onAwaiting={setMusicAwaiting}/>}
          <label className="pw-checkbox"><input type="checkbox" checked={withBarcode} onChange={e => setWithBarcode(e.target.checked)} /> QR مميز اختياري <b>{form.duration_type === 'trial' ? 'مجاني للتصوير' : '+ ' + money(qrPrice) + ' د.ع'}</b></label>{withBarcode && <div className="pw-fields"><label>لون QR<input aria-label="لون QR" type="color" value={barcodeColor} onChange={e => setBarcodeColor(e.target.value)} /></label><label>رمز البطاقة<input maxLength={2} value={barcodeIcon} onChange={e => setBarcodeIcon(e.target.value)} placeholder="🤍" /></label></div>}</section>
          {(capabilities?.photos!==false && photoLimit > 0 && form.duration_type !== 'trial' || directPhotos.photos.length > 0) && <DirectPhotos
            photos={directPhotos.photos} limit={form.duration_type === 'trial' ? 0 : photoLimit} unit={photoUnit} busy={directPhotos.busy}
            error={directPhotos.error} select={files => void directPhotos.select(files, photoLimit)} remove={photo => void directPhotos.remove(photo)} />}
          <section className="pw-card"><div className="pw-step-heading"><span>04</span><div><h3>اللمسات الأخيرة</h3><p>راجع التفاصيل، ثم أرسل الفرح.</p></div></div>{form.duration_type !== 'trial' && <div className="pw-coupon"><label>كود الخصم<input value={couponCode} disabled={!!coupon || couponBusy} onChange={e => setCouponCode(e.target.value)} /></label><button type="button" disabled={couponBusy} onClick={async () => { if (coupon) { setCoupon(null); setCouponCode(''); return; } setCouponBusy(true); try { setCoupon(await api.coupon(couponCode,form.theme_id)); announce('تم تطبيق الكوبون على الإجمالي.'); } catch (e) { announce((e as Error).message, true); } finally { setCouponBusy(false); } }}>{couponBusy ? 'جارٍ التحقق…' : coupon ? 'إلغاء الكوبون' : 'تطبيق'}</button></div>}<div data-testid="order-contract"><OrderChannels value={channels} onChange={setChannels} sourceName="order_source" paymentName="payment_method" /><label className="pw-checkbox"><input type="checkbox" name="acknowledged" required checked={acknowledged} onChange={e=>setAcknowledged(e.target.checked)}/>{context.collectionMode==='agent_collects'?'أؤكد استلام مبلغ الزبون وألتزم بتسوية حصة أمنية.':'إصدار الرابط لا يثبت قبض المنصة؛ العمولة غير قابلة للسحب قبل التأكيد اليدوي.'}</label></div><label className="pw-checkbox"><input type="checkbox" checked={privateDraft} onChange={e => setPrivateDraft(e.target.checked)} /> تضمين الأسماء والرسالة عند حفظ المسودة، بموافقتي على هذا الجهاز.</label><small className="pw-muted">المسودات والقوالب معزولة للحساب والفرع، داخل جلسة المتصفح، لمدة أقصاها 24 ساعة. لا تحفظ أسراراً أو معلومات دفع.</small></section></fieldset>
          </div><aside className="pw-review"><div className="pw-card"><span className="pw-eyebrow">واضحة من البداية</span><h3>ملخص هديتك</h3><div className="pw-order-theme"><Gift size={25} /><div><strong>{selectedTheme?.name || 'اختر الثيم'}</strong><small>{plan?.label ?? 'اختر الباقة'}</small></div></div><dl>{[['سعر الباقة', basePrice], ['رسم الثيم', themeFee], ['الصور', photoTotal], ['QR اختياري', withBarcode && form.duration_type !== 'trial' ? qrPrice : 0], ['الخصم', -quote.discountAmount]].map(([label, value]) => <div key={String(label)}><dt>{label}</dt><dd>{money(Number(value))} د.ع</dd></div>)}<div className="pw-total"><dt>الإجمالي</dt><dd data-testid="final-price">{money(quote.finalPrice)} <small>د.ع</small></dd></div></dl><p className="pw-muted">هذا سعر الرابط، وليس تأكيداً لاستلام دفعة. يعتمد الخادم السعر والكمية قبل الإصدار.</p>{supportsGiftDraft(selectedTheme?.slug)&&<button className="pw-button" type="button" disabled={busy||directPhotos.busy} onClick={()=>{setPreviewAudio(undefined);setDraftPreview(true);if(music)void previewMusic(music.track).then(setPreviewAudio).catch(()=>{});}}>معاينة الهدية قبل الإصدار</button>}<button className="pw-primary pw-submit" type="submit" disabled={busy || couponBusy || directPhotos.busy}>{busy ? <Loader2 className="pw-spin" size={18} /> : <Plus size={19} />}{busy ? progress : 'إنشاء رابط الهدية'}</button><small className="pw-shortcut">Ctrl + Enter للإنشاء · Alt + 1–4 للتنقل</small>{!success&&<button className="pw-button" type="button" disabled={busy} onClick={()=>void recover()}>استعادة الطلب السابق</button>}{previousFailed&&<button type="button" disabled={busy} onClick={()=>void newGift()}>بدء طلب جديد</button>}{busy && <p role="status">أبقِ الصفحة مفتوحة حتى اكتمال العملية. لا توجد نسبة تقدم تقديرية.</p>}</div><div className="pw-review-note"><span>✦</span><p>راجع الأسماء والرسالة مرة أخيرة.<br />أجمل الهدايا تشبه أصحابها.</p></div></aside>
        </form>}
      </div>
    </main><footer className="pw-footer"><span>أُمنية · هدايا تصنع اللحظة</span><span>نطاق العرض: حسابك / {context.branchName}</span><button onClick={logout} disabled={busy}>تسجيل الخروج <LogOut size={14} /></button></footer></div>
  </div>;
}
