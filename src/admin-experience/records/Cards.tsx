import ActionMenu from '../ActionMenu';
import {useEffect, useState} from 'react';
import {CalendarDays, Clock3, Gift, Layers, Tag, UserRound, Wallet} from 'lucide-react';
import {Link} from 'react-router-dom';
import {Card, Button, Contacts, Status} from '../ui';
import {money} from '../model';
import {giftUrl} from '../../pages/pos/workspaceModel';
import {channelLabel} from '../../operations/channels';
import {displayTime, labels, type Row} from './api';
import {durationText} from './model';

export type Action = {type: 'extend' | 'contact' | 'renew' | 'share' | 'access'; row: Row};
type CardProps = {
  row: Row; asOf?: string; onAction: (action: Action) => void; onDetail: (row: Row) => void; inDetail?: boolean; allowReminder?: boolean;
};

function GiftTime({row, asOf}: {row: Row; asOf?: string}) {
  const end = Date.parse(row.expires_at ?? '');
  const start = Date.parse(row.activated_at ?? '');
  const [elapsed,setElapsed] = useState(0);
  const initialSeconds=row.remaining_seconds;
  const running = row.state === 'active' && !row.permanent && !row.maintenance && Number.isFinite(end);
  useEffect(() => {
    if (!running) return;
    const received=performance.now();
    const update = () => setElapsed((performance.now()-received)/1000);
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [running, end, initialSeconds, asOf]);
  if (row.permanent) return <p className="adm-record-time"><Clock3 size={16}/>رابط دائم</p>;
  if (row.maintenance) return <p className="adm-record-time"><Clock3 size={16}/>العرض متوقف أثناء الصيانة</p>;
  if (row.state === 'waiting') return <p className="adm-record-time"><Clock3 size={16}/>تبدأ المدة عند أول فتح</p>;
  if (!running || initialSeconds == null) return <p className="adm-record-time"><Clock3 size={16}/>{row.state === 'expired' ? 'انتهت الصلاحية' : 'موعد الانتهاء ' + displayTime(row.expires_at)}</p>;
  const seconds = Math.max(0, Math.ceil(initialSeconds - elapsed));
  const time = [Math.floor(seconds / 86400) ? Math.floor(seconds / 86400) + ' يوم' : '',
    [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
      .map(value => String(value).padStart(2, '0')).join(':')].filter(Boolean).join(' · ');
  const ratio = end > start ? Math.max(0, Math.min(1, seconds / ((end - start) / 1000))) : null;
  return <div className="adm-record-time">
    <span><Clock3 size={16}/>{seconds > 0 ? <>المتبقي <bdi>{time}</bdi></> : 'انتهت الصلاحية'}</span>
    {ratio !== null && <progress aria-label="المدة المتبقية من الفترة المسجلة" max={1} value={ratio}/>}
  </div>;
}

export function GiftCard({row, asOf, onAction, onDetail, inDetail = false, allowReminder = false}: CardProps) {
  const fill = row.record_kind === 'reservation';
  const url = fill ? null : giftUrl({slug: row.theme_slug ?? ''}, row.short_id ?? '', location.origin);
  const image = row.theme_image && (/^(https?:\/\/|\/[^/])/.test(row.theme_image)) ? row.theme_image : null;
  const state = row.admin_disabled ? 'disabled' : row.maintenance ? 'maintenance' :
    row.permanent && row.state === 'active' ? 'permanent' : row.state;
  const tone = state === 'active' || state === 'issued' ? 'green' : state === 'expired' || state === 'disabled' ?
    'red' : state === 'permanent' ? 'violet' : state === 'maintenance' || state === 'waiting' ? 'amber' : 'blue';
  const stateLabel = state === 'maintenance' ? 'متأثر بالصيانة' : state === 'permanent' ? 'دائم' :
    state === 'disabled' ? 'معطّل' : labels[state ?? ''] || 'حالة محفوظة';
  const purchaser = row.kind === 'free' ? 'مجانية' : row.paid_iqd != null &&
    ['confirmed', 'agent_attested'].includes(row.payment_status ?? '') ? money(row.paid_iqd) : '—';

  const remaining=row.expires_at?Math.ceil((Date.parse(row.expires_at)-Date.now())/1000):0;
  const reminder=allowReminder&&url&&state==='active'&&remaining>0&&remaining<=86400;
  function copyReminder(){
    if(!url)return;
    const when=row.expires_at?displayTime(row.expires_at):durationText(row.remaining_seconds??0);
    const message='هلا '+(row.customer_name?.trim()||'صديق أمنية')+'، نحب نذكّرك إن رابط هدية «'+(row.theme_name||'أمنية')+'» ينتهي '+when+'.\n'+url+'\nإذا تحب تمدد الرابط نفسه، تواصل ويّانا. شكراً على ثقتك بأمنية 🤍';
    const notify=(detail:string)=>window.dispatchEvent(new CustomEvent('oomniah:record-notice',{detail}));
    void navigator.clipboard.writeText(message).then(()=>notify('نُسخت رسالة التذكير.')).catch(()=>notify('تعذّر نسخ التذكير.'));
  }
  function copy() {
    if (!url) return;
    const notify = (detail: string) => window.dispatchEvent(new CustomEvent('oomniah:record-notice', {detail}));
    void navigator.clipboard.writeText(url).then(() => notify('نُسخ رابط الهدية.'))
      .catch(() => notify('تعذر النسخ. افتح التفاصيل لنسخ الرابط يدوياً.'));
  }

  return <Card className="ap-gift-card adm-record-card adm-gift-summary" entity={row.id}>
    <header>
      <div className="ap-gift-art"><Gift size={30}/>
        {image && <img key={image} src={image} alt="" loading="lazy" referrerPolicy="no-referrer"
          onError={event => {event.currentTarget.hidden = true;}}/>}
      </div>
      <div>
        <div className="adm-compact-badges">{fill && <Status tone="violet">رابط تعبئة</Status>}
          <Status tone={tone}>{stateLabel}</Status>{reminder&&<Status tone="amber">قرب الانتهاء</Status>}
        </div>
        <h3>{row.theme_name || (fill ? 'طلب تعبئة' : 'هدية محفوظة')}</h3>
        <p><Layers size={14}/>{row.plan_label || 'باقة محفوظة'}</p>
      </div>
    </header>
    {!fill && <GiftTime row={row} asOf={asOf}/>}
    <dl className="ap-link-facts adm-card-facts">
      <div><dt><UserRound size={15}/>الزبون</dt><dd>{row.customer_name || '—'}</dd></div>
      <div><dt><Tag size={15}/>جهة الإصدار</dt><dd>{row.agent_name || (row.source ? channelLabel('source', row.source) : '—')}</dd></div>
      <div><dt><Wallet size={15}/>{fill ? 'السعر المعتمد' : 'قيمة الشراء المؤكدة'}</dt>
        <dd>{fill ? row.price_iqd == null ? '—' : money(row.price_iqd) : purchaser}</dd></div>
      <div><dt><CalendarDays size={15}/>تاريخ الإنشاء</dt><dd>{displayTime(row.created_at)}</dd></div>
    </dl>
    {inDetail && <>
      <section className="adm-detail-group"><h3>الصلاحية والإصدار</h3>
        <dl className="ap-link-facts"><div><dt>أول فتح مسجّل</dt><dd>{displayTime(row.activated_at)}</dd></div>
          <div><dt>الانتهاء المسجّل</dt><dd>{row.permanent ? 'دائم' : displayTime(row.expires_at)}</dd></div>
          <div><dt>تعبئة المعلومات</dt><dd>{labels[row.fill_source ?? ''] || '—'}</dd></div>
          {row.admin_disabled && <div><dt>الحالة قبل التعطيل</dt><dd>{labels[row.underlying_state ?? ''] || '—'}</dd></div>}
        </dl>
      </section>
      <section className="adm-detail-group"><h3>التواصل والدفع</h3>
        {row.contact && <Contacts phone={row.contact} email={row.contact.includes('@') ? row.contact : undefined}/>}
        {row.agent_contact && <Contacts phone={row.agent_contact}/>}
        <p>{labels[row.payment_status ?? ''] || 'غير مسجل'}{row.payment_method ? ' · ' + channelLabel('payment', row.payment_method) : ''}</p>
      </section>
    </>}
    <footer className="adm-card-actions">
      {!inDetail && <Button onClick={() => onDetail(row)}>التفاصيل</Button>}
      {url && <Button kind="quiet" onClick={copy}>نسخ الرابط</Button>}
      {reminder&&<Button kind="quiet" onClick={copyReminder}>نسخ رسالة التذكير</Button>}
      {fill && row.can_share && <Button kind="quiet" onClick={() => onAction({type: 'share', row})}>رابط التعبئة والتسليم</Button>}
      {(url || row.can_contact || row.can_disable || row.can_enable || row.can_renew || row.can_extend || row.gift_id) &&
        <ActionMenu label="إجراءات الرابط">
            {url && <a href={url} target="_blank" rel="noopener noreferrer">فتح الرابط</a>}
            {row.gift_id && <Link to={'/control/platform/gifts?recordKind=gift&record=' + row.gift_id}>الهدية الصادرة</Link>}
            {row.can_contact && <Button kind="quiet" onClick={() => onAction({type: 'contact', row})}>التواصل والمتابعة</Button>}
            {row.can_renew && !row.admin_disabled && !row.maintenance && <Button kind="quiet" onClick={() => onAction({type: 'renew', row})}>{state === 'expired' ? 'إعادة التفعيل بتجديد مدفوع' : 'تجديد مدفوع'}</Button>}
            {row.can_extend && <Button kind="quiet" onClick={() => onAction({type: 'extend', row})}>تمديد مجاني</Button>}
            {(row.can_disable || row.can_enable) && <Button kind={row.admin_disabled ? 'quiet' : 'danger'}
              onClick={() => onAction({type: 'access', row})}>{row.admin_disabled ? 'رفع التعطيل الإداري' : 'تعطيل الرابط'}</Button>}
          </ActionMenu>}
    </footer>
  </Card>;
}

