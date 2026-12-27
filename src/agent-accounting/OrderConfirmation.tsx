import type { CollectionMode } from './api';
const confirmations: Record<CollectionMode, string> = {
  agent_collects: 'أؤكد أنني استلمت مبلغ الرابط بالكامل من الزبون، وألتزم بتحويل حصة منصة أمنية وفق موعد التسوية المحدد',
  platform_collects: 'أؤكد صحة بيانات الطلب، وأعلم أن الرابط المدفوع لا يُفعّل حتى يتم تأكيد وصول المبلغ للمنصة',
};
export function OrderConfirmation({ mode, checked, onChange, disabled = false }: { mode: CollectionMode; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  return <label className="ac-confirm"><input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} /><span>{confirmations[mode]}<small>هذا إقرار مسجّل، وليس إثباتاً مصرفياً. تُسجل الهوية والتوقيت في الخادم.</small></span></label>;
}
