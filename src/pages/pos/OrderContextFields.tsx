import AdminSelect from '../../admin-experience/AdminSelect';
import { useState } from 'react';

export interface OrderContextOption {
  id: string;
  label: string;
}

// UI suggestions only; these are not database columns or approved accounting codes.
const defaultSources: readonly OrderContextOption[] = [
  { id: 'branch', label: 'الفرع' },
  { id: 'website', label: 'الموقع' },
  { id: 'whatsapp', label: 'واتساب' },
  { id: 'instagram', label: 'إنستغرام' },
  { id: 'other', label: 'مصدر آخر' },
];
const defaultMethods: readonly OrderContextOption[] = [
  { id: 'cash', label: 'نقداً' },
  { id: 'transfer', label: 'تحويل' },
  { id: 'card', label: 'بطاقة' },
  { id: 'other', label: 'طريقة أخرى' },
];

interface Props {
  sources?: readonly OrderContextOption[];
  paymentMethods?: readonly OrderContextOption[];
  disabled?: boolean;
}

/** Deliberately isolated from formData, drafts, logs and the Supabase sale payload. */
export default function OrderContextFields({ sources = defaultSources, paymentMethods = defaultMethods, disabled = false }: Props) {
  const [orderSource, setOrderSource] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  return (
    <fieldset disabled={disabled} aria-describedby="order-context-note" style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px', minWidth: 0 }}>
      <legend style={{ fontSize: '13px', fontWeight: 'bold', color: '#475569' }}>مصدر الطلب وطريقة الدفع — تجهيز محلي</legend>
      <div className="row-inputs">
        <label style={{ fontSize: '12px', fontWeight: 'bold' }}>
          مصدر الطلب
          <AdminSelect className="custom-input" value={orderSource} onChange={event => setOrderSource(event.target.value)}>
            <option value="">غير محدد</option>
            {sources.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
          </AdminSelect>
        </label>
        <label style={{ fontSize: '12px', fontWeight: 'bold' }}>
          طريقة الدفع
          <AdminSelect className="custom-input" value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}>
            <option value="">غير محددة</option>
            {paymentMethods.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
          </AdminSelect>
        </label>
      </div>
      <p id="order-context-note" style={{ margin: '10px 0 0', fontSize: '12px', color: '#64748b' }}>
        هذه الاختيارات مؤقتة لهذه الشاشة فقط، ولا تُحفظ مع الرابط أو المسودة حالياً. اختيار طريقة الدفع لا يثبت استلام المبلغ.
      </p>
    </fieldset>
  );
}
