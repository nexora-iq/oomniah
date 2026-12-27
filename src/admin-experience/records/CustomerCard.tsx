import ActionMenu from '../ActionMenu';
import {ArrowUpLeft, CalendarDays, Gift, MessageCircle, Phone, ShoppingBag, UserRound, Wallet} from 'lucide-react';
import {Button, Card} from '../ui';
import {CountUp} from '../CountUp';
import {phoneNumber} from '../model';
import {displayTime, type Row} from './api';

export default function CustomerCard({row, open, followUp}: {
  row: Row; open: () => void; followUp: () => void;
}) {
  const phone = phoneNumber(row.contact);
  return <Card className="adm-agent-card adm-record-card adm-customer-card" entity={row.id}>
    <header className="adm-agent-header">
      <span className="adm-store-photo"><UserRound size={25}/></span>
      <div className="adm-agent-name"><h3>{row.name || 'زبون مسجل'}</h3>{row.contact && <p><bdi>{row.contact}</bdi></p>}</div>
    </header>
    <dl className="adm-card-facts">
      <div><dt><ShoppingBag size={16}/>المشتريات</dt><dd><CountUp value={row.purchases_count}/></dd></div>
      <div><dt><Wallet size={16}/>إجمالي المشتريات</dt><dd>{row.purchases_iqd != null ? <CountUp value={row.purchases_iqd} currency/> : '—'}</dd></div>
      <div><dt><Gift size={16}/>الهدايا الفعّالة</dt><dd>{row.active_gifts != null ? <CountUp value={row.active_gifts}/> : '—'}</dd></div>
      <div><dt><CalendarDays size={16}/>أول تعامل مسجل</dt><dd>{displayTime(row.first_purchase??row.created_at)}</dd></div>
      <div><dt><CalendarDays size={16}/>آخر شراء</dt><dd>{displayTime(row.last_purchase)}</dd></div>
    </dl>
    <footer className="adm-card-actions">
      <Button onClick={open}>ملف الزبون<ArrowUpLeft size={17}/></Button>
      {phone && <><a className="ap-icon" href={'tel:' + phone} aria-label="اتصال"><Phone size={17}/></a>
        <a className="ap-icon" href={'https://wa.me/' + phone.slice(1)} target="_blank" rel="noopener noreferrer" aria-label="واتساب"><MessageCircle size={17}/></a></>}
      {row.can_contact && <ActionMenu label="إجراءات الزبون"><Button kind="quiet" onClick={followUp}>التواصل والمتابعة</Button></ActionMenu>}
    </footer>
  </Card>;
}
