import AdminSelect from '../admin-experience/AdminSelect';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { canManagePricing, useAuthoritySession } from '../authority/client';
import CatalogEstimate from './CatalogEstimate';
import { iqd, readAdminCatalog, saveCatalog, type Addons, type AdminCatalog, type CatalogAction, type CatalogTheme, type Plan } from './catalog';
import './pricing.css';

const newPlan: Plan = { code: '', label: '', days: 1, months: null, unlimited: false, capture: false, sort: 160, active: true, amount_iqd: 5000 };
const descriptions: Record<string, string> = {
  CATALOG_STALE: 'تغيّر الكتالوج أثناء التعديل. راجع النسخة الجديدة قبل الحفظ.',
  CATALOG_INVALID: 'بعض القيم خارج الحدود المسموحة. راجع المدخلات.',
  CATALOG_THEME_UNAVAILABLE: 'الثيم غير متاح حالياً في منصة الروابط.',
  CATALOG_PACKAGE_EXISTS_OR_MISSING: 'معرّف الباقة مكرر أو لم يعد متاحاً.',
};
const sectionLabels = { package: 'الباقات', theme: 'الثيمات', addons: 'الإضافات' };
const number = (value: string) => Number(value);

export default function PricingAdmin() {
  const actor = useAuthoritySession();
  const revision = actor?.revision;
  const allowed = canManagePricing(actor);
  if (!allowed || !revision) return <p role="status">لا تتوفر صلاحية إدارة الأسعار لهذا الحساب.</p>;
  return <PricingWorkspace key={actor?.user_id + ':' + revision} actorRevision={revision} />;
}

function PricingWorkspace({ actorRevision }: { actorRevision: string }) {
  const [catalog, setCatalog] = useState<AdminCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [section, setSection] = useState<CatalogAction>('package');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<{ signature: string; id: string } | null>(null);
  const locked = useRef(false);

  useEffect(() => {
    let current = true;
    readAdminCatalog(actorRevision).then(value => {
      if (current) setCatalog(value);
    }).catch(() => {
      if (current) setError('تعذّر تحميل كتالوج الإدارة. تحقق من اتصالك وصلاحيتك.');
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [actorRevision, refresh]);

  function reload() {
    setLoading(true);
    setRefresh(value => value + 1);
  }

  async function save(input: object) {
    if (locked.current || !catalog) return;
    const signature = JSON.stringify([section, catalog.revision, input]);
    const id = pending.current?.signature === signature ? pending.current.id : crypto.randomUUID();
    pending.current = { signature, id };
    locked.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await saveCatalog(actorRevision, catalog.revision, id, section, input);
      pending.current = null;
      if (result.status === 'saved') {
        setMessage('حُفظ التغيير في الكتالوج وسجل التدقيق.');
        reload();
      } else {
        setError(descriptions[result.code] ?? 'تعذّر حفظ التغيير.');
        if (result.code === 'CATALOG_STALE') reload();
      }
    } catch {
      setError('تعذّر تأكيد الحفظ. أعد المحاولة بالقيم نفسها للتحقق من النتيجة.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return <section className="pricing-admin" aria-label="إدارة كتالوج الهدايا" dir="rtl">
    <h1>الباقات والأسعار</h1>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {loading ? <p role="status">جارٍ تحميل الكتالوج…</p> : !catalog ? <button onClick={reload}>إعادة المحاولة</button> : <>
      <nav aria-label="أقسام الكتالوج">{(Object.keys(sectionLabels) as CatalogAction[]).map(item =>
        <button key={item} type="button" disabled={busy} aria-pressed={item === section}
          onClick={() => setSection(item)}>{sectionLabels[item]}</button>)}</nav>
      <CatalogEditor key={section + catalog.revision} catalog={catalog} section={section} busy={busy} save={save} />
      <section className="pricing-audit">
        <h2>آخر تعديلات الكتالوج</h2>
        {!catalog.audit.length && <p>لا توجد تعديلات مسجلة.</p>}
        {catalog.audit.map(event => <details key={event.id}>
          <summary>{sectionLabels[event.action as CatalogAction] ?? 'الكتالوج'} · {event.result.status === 'saved' ? 'تم الحفظ' : 'رُفض'} · {new Date(event.occurred_at).toLocaleString('ar-IQ-u-nu-latn', { timeZone: 'Asia/Baghdad' })}</summary>
          <p>معرّف المنفذ <bdi>{event.actor_id}</bdi></p>
          {event.before_state && <><h3>قبل التعديل</h3><pre>{JSON.stringify(event.before_state, null, 2)}</pre></>}
          {event.after_state && <><h3>بعد التعديل</h3><pre>{JSON.stringify(event.after_state, null, 2)}</pre></>}
          {event.result.code && <p>{descriptions[event.result.code] ?? 'رُفض التغيير.'}</p>}
        </details>)}
      </section>
    </>}
  </section>;
}

function CatalogEditor({ catalog, section, busy, save }: {
  catalog: AdminCatalog; section: CatalogAction; busy: boolean; save: (input: object) => Promise<void>;
}) {
  const [plan, setPlan] = useState(catalog.plans[0] ?? newPlan);
  const [creating, setCreating] = useState(catalog.plans.length === 0);
  const [theme, setTheme] = useState<CatalogTheme | undefined>(catalog.themes[0]);
  const [addons, setAddons] = useState<Addons>(catalog.addons);
  const [term, setTerm] = useState(plan.unlimited ? 'unlimited' : plan.months !== null ? 'months' : 'days');
  const [length, setLength] = useState(plan.days ?? plan.months ?? 1);
  const setPackage = (value: Plan, create: boolean) => {
    setCreating(create);
    setPlan(value);
    setTerm(value.unlimited ? 'unlimited' : value.months !== null ? 'months' : 'days');
    setLength(value.days ?? value.months ?? 1);
  };
  const planDraft = { ...plan, days: term === 'days' ? length : null, months: term === 'months' ? length : null };
  const preview = {
    plans: (section === 'package' ? [planDraft, ...catalog.plans.filter(item => item.code !== plan.code)] : catalog.plans).filter(item => item.active),
    themes: (section === 'theme' && theme ? [theme, ...catalog.themes.filter(item => item.id !== theme.id)] : catalog.themes).filter(item => item.enabled && item.available),
    addons,
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (section === 'package') void save({
      code: plan.code, label: plan.label, amount_iqd: plan.amount_iqd, sort: plan.sort,
      active: plan.active, term, duration: length, create: creating,
    });
    if (section === 'theme' && theme) void save({
      id: theme.id, enabled: theme.enabled, fee_mode: theme.fee_mode, amount_iqd: theme.fee_iqd,
    });
    if (section === 'addons') void save({ photo_iqd: addons.photo_iqd, qr_iqd: addons.qr_iqd, photo_limit: addons.photo_limit });
  }

  return <>
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="pricing-fields">
        <legend>{sectionLabels[section]}</legend>
        {section === 'package' && <>
          <label>الباقة<AdminSelect value={creating ? '' : plan.code} onChange={e => setPackage(catalog.plans.find(p => p.code === e.target.value) ?? newPlan, !e.target.value)}>
            <option value="">إضافة باقة</option>
            {catalog.plans.map(item => <option key={item.code} value={item.code}>{item.label}{!item.active ? ' (معطلة)' : ''}</option>)}
          </AdminSelect></label>
          {creating && <label>معرّف ثابت<input dir="ltr" value={plan.code} pattern="[a-z][a-z0-9_]{0,39}" required onChange={e => setPlan({ ...plan, code: e.target.value })} /></label>}
          <label>الاسم<input value={plan.label} required maxLength={100} onChange={e => setPlan({ ...plan, label: e.target.value })} /></label>
          <label>السعر (د.ع)<input type="number" min={1} max={999999999999} required value={plan.amount_iqd} onChange={e => setPlan({ ...plan, amount_iqd: number(e.target.value) })} /></label>
          {!plan.unlimited && <>
            <label>وحدة المدة<AdminSelect value={term} onChange={e => setTerm(e.target.value)}><option value="days">يوم</option><option value="months">شهر</option></AdminSelect></label>
            <label>المدة<input type="number" min={1} max={term === 'days' ? 3650 : 120} required value={length} onChange={e => setLength(number(e.target.value))} /></label>
          </>}
          <label>ترتيب العرض<input type="number" min={0} max={100000} required value={plan.sort} onChange={e => setPlan({ ...plan, sort: number(e.target.value) })} /></label>
          <label className="pricing-checkbox"><input type="checkbox" checked={plan.active} onChange={e => setPlan({ ...plan, active: e.target.checked })} /> باقة مفعّلة</label>
        </>}
        {section === 'theme' && (theme ? <>
          <label>الثيم<AdminSelect value={theme.id} onChange={e => setTheme(catalog.themes.find(item => item.id === e.target.value))}>
            {catalog.themes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </AdminSelect></label>
          <label>رسوم الثيم<AdminSelect value={theme.fee_mode} onChange={e => setTheme({ ...theme, fee_mode: e.target.value as CatalogTheme['fee_mode'] })}>
            <option value="free">بدون رسوم</option><option value="paid">برسوم إضافية</option>
          </AdminSelect></label>
          {theme.fee_mode === 'paid' && <label>السعر (د.ع)<input type="number" min={1} max={999999999999} required value={theme.fee_iqd} onChange={e => setTheme({ ...theme, fee_iqd: number(e.target.value) })} /></label>}
          <label className="pricing-checkbox"><input type="checkbox" checked={theme.enabled} disabled={!theme.available} onChange={e => setTheme({ ...theme, enabled: e.target.checked })} /> ثيم مفعّل</label>
          {!theme.available && <p>الثيم غير منشور في إعدادات الثيمات.</p>}
        </> : <p>لا توجد ثيمات معتمدة.</p>)}
        {section === 'addons' && <>
          <label>سعر الصورة (د.ع)<input type="number" min={0} max={999999999999} required value={addons.photo_iqd ?? ''} onChange={e => setAddons({ ...addons, photo_iqd: number(e.target.value) })} /></label>
          <label>حد الصور في الحجز<input type="number" min={0} max={20} required value={addons.photo_limit} onChange={e => setAddons({ ...addons, photo_limit: number(e.target.value) })} /></label>
          <label>سعر QR (د.ع)<input type="number" min={0} max={999999999999} required value={addons.qr_iqd ?? ''} onChange={e => setAddons({ ...addons, qr_iqd: number(e.target.value) })} /></label>
          <p>تعديل محتوى الرابط الدائم · {iqd(addons.permanent_edit_iqd)} لكل تحديث كامل</p>
        </>}
        <div><button type="submit" disabled={section === 'theme' && !theme}>{busy ? 'جارٍ الحفظ…' : 'حفظ التغيير'}</button></div>
      </fieldset>
    </form>
    <CatalogEstimate catalog={preview} />
  </>;
}
