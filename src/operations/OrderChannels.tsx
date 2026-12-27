import AdminSelect from '../admin-experience/AdminSelect';
import { payments, sources, type OrderChannelsValue } from './channels';

export default function OrderChannels({ value, onChange, sourceName = 'source', paymentName = 'payment', showSource = true }: {
  value: OrderChannelsValue; onChange: (value: OrderChannelsValue) => void; sourceName?: string; paymentName?: string; showSource?: boolean;
}) {
  return <>
    {showSource && <><label>مصدر الطلب<AdminSelect name={sourceName} value={value.source} onChange={e => onChange({ ...value, source: e.target.value, source_other: '' })}>
      {Object.entries(sources).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </AdminSelect></label>
    {value.source === 'other' && <label>اسم مصدر الطلب<input name="source_other" value={value.source_other} maxLength={120} required onChange={e => onChange({ ...value, source_other: e.target.value })} /></label>}</>}
    <label>طريقة الدفع<AdminSelect name={paymentName} value={value.payment_method} onChange={e => onChange({ ...value, payment_method: e.target.value, payment_other: '' })}>
      {Object.entries(payments).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </AdminSelect></label>
    {value.payment_method === 'other' && <label>اسم طريقة الدفع<input name="payment_other" value={value.payment_other} maxLength={120} required onChange={e => onChange({ ...value, payment_other: e.target.value })} /></label>}
  </>;
}
