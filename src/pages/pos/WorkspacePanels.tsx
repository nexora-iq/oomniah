import DateField from '../../admin-experience/DateField';
import AdminSelect from '../../admin-experience/AdminSelect';
import LinkMaintenanceActions from '../../issuance/LinkMaintenanceActions';
import { ArrowUpLeft, Copy, ExternalLink, Plus, RefreshCw, Search, Link2, Clock3 } from 'lucide-react';
import { EMPTY_FILTERS, giftUrl, formatMoney as money, formatDate as date } from './workspaceModel';
import type { Filters, LinkRow, Theme, summarize } from './workspaceModel';
export function Skeleton() { return <div className="pw-skeletons" role="status" aria-label="جاري التحميل">{[1, 2, 3, 4].map(n => <div className="pw-skeleton" key={n} />)}</div>; }
type Stats = ReturnType<typeof summarize>;
export function Overview({ stats, loading, error, create, openLinks }: { stats: Stats; loading: boolean; error: string; create: () => void; openLinks: () => void }) {
  if (loading) return <Skeleton />;
  const comparison = stats ? stats.today.count - stats.yesterday.count : null;
  return <>
    <section className="pw-welcome"><div><span className="pw-eyebrow">كل هدية تبدأ من هنا</span><h2>مساحة صغيرة، لأمنيات كبيرة.</h2><p>ابدأ هدية جديدة، أو أكمل يومك من حيث توقفت.</p><button className="pw-primary" onClick={create}><Plus size={18} /> إنشاء هدية جديدة <ArrowUpLeft size={18} /></button></div><div className="pw-gift-art" aria-hidden="true">🎁<span>صُنعت بمحبة</span></div></section>
    <div className="pw-section-title"><div><h2>يومك في أمنية</h2><p>روابطك أنت في هذا الفرع · توقيت بغداد</p></div><span className="pw-tag">الأسبوع يبدأ السبت</span></div>
    {error && <p className="pw-notice" role="alert">{error}</p>}
    {!stats && <p className="pw-notice">الإحصائيات غير متاحة: تعذر الجلب أو تجاوزت الفترة 500 رابط. لا نعرض أرقاماً جزئية.</p>}
    <div className="pw-metrics">
      {[['روابط اليوم', stats?.today.count, comparison == null ? '' : `${comparison > 0 ? '+' : ''}${comparison} مقارنة بأمس`], ['قيمة روابط اليوم', stats ? money(stats.today.value) + ' د.ع' : null, 'أسعار مخزنة، وليست مبالغ مقبوضة'], ['روابط الأسبوع', stats?.week.count, stats ? `الأسبوع السابق: ${stats.previousWeek.count} (أسبوع كامل)` : ''], ['روابط الشهر', stats?.month.count, stats ? `الشهر السابق: ${stats.previousMonth.count} (شهر كامل)` : '']].map(([label, value, hint]) => <article className="pw-card pw-metric" key={String(label)}><span>{label}</span><strong>{value ?? 'غير متاح'}</strong><small>{hint}</small></article>)}
    </div>
    <div className="pw-overview-grid"><section className="pw-card"><div className="pw-section-title"><h3>إيقاع آخر 7 أيام</h3><span className="pw-tag">عدد الروابط</span></div><div className="pw-bars">{stats?.days.map(day => <div key={day.date}><strong>{day.count}</strong><span style={{ height: `${Math.max(4, day.count / Math.max(1, ...stats.days.map(d => d.count)) * 100)}px` }} /><small>{new Date(day.date).toLocaleDateString('ar-IQ', { timeZone: 'Asia/Baghdad', weekday: 'short' })}</small></div>)}</div><p className="pw-muted">المصدر: gift_links · creator_id للحساب الحالي وpage_id للفرع الحالي. تشمل روابط التصوير المجانية والتجديدات المتراكمة.</p></section>
      <section className="pw-card pw-followup"><Clock3 size={25} /><h3>تحتاج نظرة منك</h3><strong>{stats?.followup ?? '—'}</strong><p>روابط حالتها نشطة وانتهت أو تنتهي خلال 24 ساعة، ضمن فترة الإحصاء المقروءة.</p><button onClick={openLinks}>عرض الروابط <ArrowUpLeft size={16} /></button><hr /><p>عمولة الموظف والطلبات المدفوعة: <b>غير متاحة</b>. حصة الفرع ليست عمولة، ولا يوجد سجل دفع موثوق لهذه المؤشرات.</p></section></div>
  </>;
}
interface LinksProps { rows: LinkRow[]; themes: Theme[]; filters: Filters; setFilters: (f: Filters) => void; loading: boolean; error: string; page: number; hasMore: boolean; setPage: (page: number) => void; copy: (url: string) => void; refresh: () => void; compact?: boolean }
export function LinksPanel({ rows, themes, filters, setFilters, loading, error, page, hasMore, setPage, copy, refresh, compact = false }: LinksProps) {
  const change = (field: keyof Filters, value: string) => { setFilters({ ...filters, [field]: value }); setPage(0); };
  return <section className="pw-card pw-links"><div className="pw-section-title"><div><h2>{compact ? 'آخر روابطك' : 'الطلبات والروابط'}</h2><p>هدايا أنشأتها في هذا الفرع فقط · السعر المعروض ليس إثبات دفع</p></div><button onClick={refresh} disabled={loading} aria-label="تحديث الروابط"><RefreshCw size={17} /></button></div>
    {!compact && <div className="pw-filters">
      <label className="pw-search"><Search size={17} /><input aria-label="البحث برمز الرابط" placeholder="ابحث برمز الرابط…" value={filters.search} onChange={e => change('search', e.target.value)} /></label>
      <label>الفترة<AdminSelect value={filters.period} onChange={e => change('period', e.target.value)}><option value="today">اليوم</option><option value="week">هذا الأسبوع</option><option value="month">هذا الشهر</option><option value="all">كل الفترات</option><option value="custom">فترة مخصصة</option></AdminSelect></label>
      <label>الحالة المسجلة<AdminSelect value={filters.status} onChange={e => change('status', e.target.value)}><option value="">كل الحالات</option><option value="active">نشط</option><option value="expired">منتهٍ</option><option value="disabled">موقوف</option></AdminSelect></label>
      <label>الثيم<AdminSelect value={filters.theme} onChange={e => change('theme', e.target.value)}><option value="">كل الثيمات</option>{themes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</AdminSelect></label>
      {filters.period === 'custom' && <><label>من<DateField aria-label="من تاريخ" type="date" value={filters.from} onChange={e => change('from', e.target.value)} /></label><label>إلى<DateField aria-label="إلى تاريخ" type="date" value={filters.to} onChange={e => change('to', e.target.value)} /></label></>}
    </div>}
    {error && <div className="pw-notice" role="alert">{error} <button onClick={refresh}>إعادة المحاولة</button></div>}
    {loading ? <Skeleton /> : !rows.length ? <div className="pw-empty"><Link2 size={30} /><h3>مساحة لأمنية جديدة</h3><p>لا توجد روابط ضمن هذه الفلاتر.</p><button onClick={() => { setFilters({ ...EMPTY_FILTERS, period: 'all' }); setPage(0); }}>إزالة الفلاتر</button></div> : <div className="pw-link-list" role="list">{(compact ? rows.slice(0, 5) : rows).map(row => {
      const theme = themes.find(t => t.id === row.theme_id), url = giftUrl(row.theme_slug ? {slug:row.theme_slug} : theme, row.short_id, location.origin);
      const elapsed = row.expires_at!==null&&+new Date(row.expires_at)<=Date.now();
      return <article className="pw-link-row" role="listitem" key={row.id}><div className="pw-link-icon"><Link2 size={19} /></div><div className="pw-link-main"><strong>{row.recipient_name || 'هدية'} <span className={'pw-badge ' + (elapsed || row.status !== 'active' ? 'pw-badge-muted' : '')}>{row.status === 'disabled' ? 'موقوف' : elapsed || row.status === 'expired' || row.lifecycle_state==='activation_expired' ? 'منتهٍ' : row.lifecycle_state==='waiting'?'بانتظار أول فتح':'نشط'}</span></strong><small>{theme?.name || 'ثيم غير متاح'} · <bdi>{row.short_id}</bdi></small><small>أُنشئ {date(row.created_at)} · ينتهي {row.expires_at===null&&row.lifecycle_state==='active'?'بلا انتهاء':date(row.expires_at)}</small></div><div className="pw-link-value">{money(row.price)} <small>د.ع · قيمة مخزنة</small>{row.mode&&<small>{row.mode==='agent_collects'?'A · استلام الوكيل':row.order_status==='confirmed'?'B · قبض المنصة مؤكد':'B · بانتظار تأكيد القبض'}</small>}</div><div className="pw-row-actions"><button disabled={!url} onClick={() => url && copy(url)} aria-label={'نسخ ' + row.short_id}><Copy size={17} /></button>{url && <a href={url} target="_blank" rel="noopener noreferrer" aria-label={'فتح ' + row.short_id}><ExternalLink size={17} /></a>}{row.lifecycle_policy==='first_open_v1'&&row.status==='active'&&<LinkMaintenanceActions gift={row.id} edit={!elapsed&&row.lifecycle_state!=='activation_expired'} renew={row.lifecycle_state==='active'&&row.expires_at!==null} onChanged={refresh}/>}</div></article>;
    })}</div>}
    {!compact && <div className="pw-pagination"><button disabled={loading || page === 0} onClick={() => setPage(page - 1)}>السابق</button><span>صفحة {page + 1} · حتى 20 رابطاً</span><button disabled={loading || !hasMore} onClick={() => setPage(page + 1)}>التالي</button></div>}
  </section>;
}
