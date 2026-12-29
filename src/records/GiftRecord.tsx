import {recipientSiteOrigin} from '../routing/production';
import {lazy,Suspense,useState, type ReactNode} from 'react';
import {Clock3, Copy, CreditCard, ExternalLink, Gift, Link2, MoreHorizontal, Pencil, ShieldOff} from 'lucide-react';
import DetailSheet, {DetailSkeleton} from '../admin-experience/DetailSheet';
import {Button, ErrorState, Loading, Modal} from '../admin-experience/ui';
import {labels as adminLabels} from '../admin-experience/records/api';
import History from '../admin-experience/records/History';
import {useAuthoritySession} from '../authority/client';
import {date, durationLabel, money} from '../agent-workspace/format';
import {channelLabel} from '../operations/channels';
import {customerProfileUrl} from '../operations/customerProfile';
import {approvedCover} from '../theme-management/launchArtwork';
import {giftUrl} from '../pages/pos/workspaceModel';
import {auditKinds} from '../superadmin-v2/audit';
import LinkMaintenance from '../issuance/LinkMaintenance';
import SalesEditor from '../sales/SalesEditor';
import {useRecordDetail} from './useRecordDetail';
import GiftRecordMedia from './GiftRecordMedia';
import SaleCorrection from './SaleCorrection';
import type {Area, Entry, RecordKind} from './api';

const tabLabels = {details: 'التفاصيل', content: 'المحتوى', payment: 'الدفع', history: 'السجل'};
const CustomerEditAdmin=lazy(()=>import('../customer-gift-edit/CustomerEditAdmin'));
type Tab = keyof typeof tabLabels;
type GiftSummary = Pick<Entry, 'id' | 'theme_name' | 'theme_slug' | 'theme_image' | 'state' | 'status' | 'plan_label' | 'duration_type' | 'source' | 'payment_method' | 'contact'> & {
  paid_iqd?: string;
  payment_status?: string;
  can_disable?: boolean;
  can_enable?: boolean;
};

function Fields({items}: {items: [string, ReactNode][]}) {
  return <dl className="om-record-fields">{items.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value ?? '—'}</dd></div>)}</dl>;
}

function Panel({title, icon, children}: {title: string; icon: ReactNode; children: ReactNode}) {
  return <section className="om-record-card"><h3>{icon}{title}</h3>{children}</section>;
}

type Props = {
  area: Area; id: string; row?: GiftSummary; onClose: () => void; onChanged: () => void;
  go: (kind: RecordKind, id: string) => void; onAccess?: () => void; onRenew?: () => void;
};

export default function GiftRecord({area, id, row, onClose, onChanged, go, onAccess, onRenew}: Props) {
  const {revision, user_id, owner} = useAuthoritySession()!;
  const [tab, setTab] = useState<Tab>('details');
  const [offset, setOffset] = useState(0);
  const [edit, setEdit] = useState(false);
  const [renew, setRenew] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [customerEdit,setCustomerEdit]=useState(false),[customerEditBusy,setCustomerEditBusy]=useState(false);
  const [more, setMore] = useState(false);
  const [status, setStatus] = useState('');
  const [historyPart, setHistoryPart] = useState<'events' | 'extensions' | 'contacts'>('events');
  const record = useRecordDetail(area, 'gift', id, offset);
  const data = record.data, r = data?.record;
  const slug = r?.theme_slug ?? row?.theme_slug;
  const cover = approvedCover(slug) ?? r?.theme_image ?? row?.theme_image;
  const state = r?.state ?? row?.state ?? r?.status;
  const duration = r?.plan_label ?? row?.plan_label ?? durationLabel(r?.duration_type ?? row?.duration_type ?? '');
  const legacySlug = r?.delivery_slug ?? slug;
  const href = r ? giftUrl({slug: legacySlug ?? ''}, r.link_alias ?? r.short_id ?? '', recipientSiteOrigin(location.origin)) : null;
  const received = r?.received_iqd ?? row?.paid_iqd;
  const payment = r?.payment_status ?? row?.payment_status;
  const contact = r?.contact ?? row?.contact, source = r?.source ?? row?.source;
  const paymentMethod = r?.payment_method ?? row?.payment_method;
  const social = customerProfileUrl(contact ?? '', source);
  const offerMore = !!(onRenew || data?.actions.renew || r?.order_id || r?.customer_id);
  const updated = () => {record.refresh(); onChanged();};
  const paymentLabel = payment ? (payment === 'reversed' ? 'صُحّح البيع' : payment === 'confirmed' ? 'مدفوع' : adminLabels[payment] ?? '—') : received != null && Number(received) > 0 ? 'مدفوع' : '—';

  async function copy() {
    if (!href) return;
    try {await navigator.clipboard.writeText(href); setStatus('تم نسخ الرابط.');}
    catch {setStatus('تعذّر النسخ. يمكنك تحديد الرابط ونسخه.');}
  }

  return <>
    <DetailSheet title="ملف الهدية" onClose={onClose} footer={data && (data.actions.edit || onAccess || offerMore) ? () => <>
      {data.actions.edit && <Button onClick={() => setEdit(true)}><Pencil size={17}/>تعديل الهدية</Button>}
      {onAccess && <Button kind="danger" onClick={onAccess}><ShieldOff size={17}/>{row?.can_enable ? 'إعادة تفعيل الرابط' : 'تعطيل الرابط'}</Button>}
      {offerMore && <div className="om-record-more">
        <button type="button" className="ap-button ap-quiet" aria-expanded={more} aria-label="المزيد" onClick={() => setMore(value => !value)}><MoreHorizontal size={19}/><span>المزيد</span></button>
        {more && <div className="om-record-more-menu">
          {(onRenew || data.actions.renew) && <Button kind="quiet" onClick={() => {setMore(false); if (onRenew) onRenew(); else setRenew(true);}}>تجديد الهدية</Button>}
          {r?.order_id && <Button kind="quiet" onClick={() => go('order', r.order_id!)}>ملف الطلب</Button>}
          {r?.customer_id && <Button kind="quiet" onClick={() => go('customer', r.customer_id!)}>ملف الزبون</Button>}
        </div>}
      </div>}
    </> : undefined}>
      <div className="om-gift-record">
        {(r || row) && <section className="om-record-card om-gift-summary">
          {cover ? <img src={cover} alt=""/> : <span className="om-gift-cover"><Gift size={27}/></span>}
          <div className="om-gift-identity">
            <h3>{r?.theme_name ?? row?.theme_name ?? 'الهدية'}</h3>
            {state && <span className="om-record-state" data-good={state === 'active'}>{state === 'active' ? 'فعّال' : adminLabels[state] ?? '—'}</span>}
            <small>{duration}</small>
          </div>
          <div className="om-gift-price">
            <strong>{received != null ? money(received) : '—'}</strong>
            <span className="om-record-state" data-good={payment === 'confirmed' || payment === 'agent_attested' || paymentLabel === 'مدفوع'}>{paymentLabel}</span>
          </div>
        </section>}
        <nav className="om-record-tabs" aria-label="أقسام ملف الهدية">
          {(Object.keys(tabLabels) as Tab[]).map(key => <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => {setTab(key); setMore(false);}}>{tabLabels[key]}</button>)}
        </nav>
        {record.error && <ErrorState message={record.error} retry={record.refresh}/>}
        {!r && !record.error && <DetailSkeleton/>}
        {r && tab === 'details' && <>
          {owner&&area!=='agent'&&<section className="om-record-card om-record-link">
            <div><h3>تعديلات الزبون</h3></div>
            <Button kind="quiet" onClick={()=>setCustomerEdit(true)}><Link2 size={17}/>رابط تعديل الهدية</Button>
          </section>}
          {href && <section className="om-record-card om-record-link">
            <div><h3>رابط الهدية</h3><span dir="ltr">{href.replace(/^https?:\/\//, '')}</span></div>
            <div className="om-record-actions">
              <Button kind="quiet" onClick={() => void copy()}><Copy size={17}/>نسخ الرابط</Button>
              <a className="ap-button ap-quiet" href={href} target="_blank" rel="noopener noreferrer"><ExternalLink size={17}/>فتح الهدية</a>
            </div>
          </section>}
          {status && <p role="status">{status}</p>}
          <Panel title="معلومات الهدية" icon={<Gift size={21}/>}><Fields items={[
            ['اسم المستلم', r.recipient_name], ['اسم المُهدي', r.sender_name],
            ['تاريخ أول فتح', r.activated_at ? date(r.activated_at) : 'لم تُفتح بعد'],
            ['تاريخ الانتهاء', r.expires_at ? date(r.expires_at) : r.permanent ? 'دائم' : '—'],
            ['تاريخ الإصدار', date(r.created_at)], ['مدة الباقة', duration],
          ]}/></Panel>
          <Panel title="المصدر والدفع" icon={<CreditCard size={21}/>}><Fields items={[
            ['طريقة الدفع', paymentMethod && channelLabel('payment', paymentMethod, r.payment_other)],
            ['مصدر الطلب', source && channelLabel('source', source, r.source_other)],
            ['يوزر الزبون', social ? <a key="contact" href={social} target="_blank" rel="noopener noreferrer" dir="ltr">{contact} <ExternalLink size={14}/></a> : contact],
          ]}/></Panel>
          <section className="om-record-card om-record-latest"><div><Clock3 size={18}/><span>آخر تحديث <strong>{date(r.updated_at ?? r.created_at)}</strong></span></div><Button kind="quiet" onClick={() => setTab('history')}>عرض السجل</Button></section>
        </>}
        {r && tab === 'content' && <GiftRecordMedia area={area} revision={revision ?? ''} record={r}/>}
        {r && tab === 'payment' && <>
          <Panel title="تفاصيل الدفع" icon={<CreditCard size={21}/>}><Fields items={[
            ['حالة الدفع', paymentLabel], ['السعر الأصلي', r.price == null ? undefined : money(r.price)],
            ['الخصم', r.discount_iqd == null ? undefined : money(r.discount_iqd)],
            ['التحصيل المؤكد', received == null ? undefined : money(received)],
            ['المتبقي', r.total_iqd != null && received != null ? money(BigInt(r.total_iqd) > BigInt(received) ? (BigInt(r.total_iqd) - BigInt(received)).toString() : '0') : undefined],
          ]}/></Panel>
          {!!r.items?.length && <Panel title="بنود التسعير" icon={<CreditCard size={21}/>}><Fields items={r.items.map(line => [line.label, money(line.line_iqd)])}/></Panel>}
          {!!r.later_orders?.length && <Panel title="التعديلات والتجديدات" icon={<Clock3 size={21}/>}><ul className="om-record-events">{r.later_orders.map(order => <li key={order.id}><Button kind="quiet" onClick={() => go('order', order.id)}>{order.kind === 'edit' ? 'تعديل مدفوع' : 'تجديد'} · {money(order.total_iqd)}</Button><time>{date(order.created_at)}</time></li>)}</ul></Panel>}
          {owner && r.kind === 'paid' && data?.actions.correct_sale && <Button kind="quiet" onClick={() => setCorrect(true)}>تصحيح البيع</Button>}
        </>}
        {r && data && tab === 'history' && <>
          {area === 'admin' && <nav className="om-record-actions" aria-label="أقسام السجل">
            <Button kind={historyPart === 'events' ? 'primary' : 'quiet'} onClick={() => setHistoryPart('events')}>العمليات</Button>
            <Button kind={historyPart === 'extensions' ? 'primary' : 'quiet'} onClick={() => setHistoryPart('extensions')}>التمديدات المجانية</Button>
            {row && 'can_view_contact' in row && row.can_view_contact === true && <Button kind={historyPart === 'contacts' ? 'primary' : 'quiet'} onClick={() => setHistoryPart('contacts')}>التواصل</Button>}
          </nav>}
          {historyPart !== 'events' ? <History kind="gift" id={id} part={historyPart}/> : <Panel title="سجل الهدية" icon={<Clock3 size={21}/>}>
          <ul className="om-record-events">
            {offset === 0 && <li><strong>إصدار الهدية</strong><time>{date(r.created_at)}</time></li>}
            {offset === 0 && r.versions?.filter(version => version.version > 0).map(version => <li key={'version-' + version.version}><strong>تعديل محتوى الهدية</strong><span>{version.actor_name}</span><time>{date(version.created_at)}</time></li>)}
            {offset === 0 && r.periods?.map((period, index) => <li key={'renewal-' + index}><strong>تجديد الهدية</strong><span>{period.actor_name}</span><time>{date(period.created_at)}</time></li>)}
            {data.history.map(event => <li key={event.id}><strong>{auditKinds[event.event] ?? 'إجراء موثق'}</strong><span>{event.actor_name}</span><time>{date(event.occurred_at)}</time></li>)}
          </ul>
          {(offset > 0 || data.history_more) && <div className="om-record-actions"><Button kind="quiet" disabled={!offset} onClick={() => setOffset(n => Math.max(0, n - 50))}>أحدث</Button><Button kind="quiet" disabled={!data.history_more} onClick={() => setOffset(n => n + 50)}>أقدم</Button></div>}
          </Panel>}
        </>}
      </div>
    </DetailSheet>
    {customerEdit&&<Modal title="رابط تعديل الهدية" sheet closeDisabled={customerEditBusy} onClose={()=>setCustomerEdit(false)}>
      <Suspense fallback={<Loading/>}><CustomerEditAdmin gift={id} revision={revision??''} busyChange={setCustomerEditBusy}/></Suspense>
    </Modal>}
    {edit && r && <Modal title="تعديل الهدية" wide onClose={() => setEdit(false)}>
      {r.kind === 'free' || r.kind === 'studio' ? <SalesEditor kind={r.kind} editing={{...r,...r.content} as unknown as import('../sales/api').SalesRow} onChanged={updated} onClose={() => setEdit(false)}/> :
       <LinkMaintenance gift={id} kind="edit" adminDialog workspace={false} onChanged={() => {updated(); setEdit(false);}} onClose={() => setEdit(false)}/>}
    </Modal>}
    {renew && <Modal title="تجديد الهدية" onClose={() => setRenew(false)}><LinkMaintenance gift={id} kind="renew" adminDialog workspace={false} onChanged={() => {updated(); setRenew(false);}} onClose={() => setRenew(false)}/></Modal>}
    {correct && <SaleCorrection gift={id} revision={revision ?? ''} actor={user_id} onClose={() => setCorrect(false)} onChanged={() => {setTab('details'); setStatus('حُفظ تصحيح البيع.'); updated();}}/>}
  </>;
}
