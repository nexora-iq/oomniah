import {money} from '../agent-workspace/format';
import type {FinanceData} from './api';
export default function TreasuryBalances({data}:{data:FinanceData}){
 const t=data.treasury;if(!t)return null;
 return <section className="ad-card" data-testid="treasury-balances"><h2>أرصدة الخزينة الحالية</h2><div className="ad-metrics">{[['recorded_total_iqd','إجمالي الأرصدة المسجلة'],['electronic_iqd','أرصدة المحافظ الإلكترونية'],['cash_iqd','رصيد الكاش']].map(([k,label])=><article className="ad-metric" key={k}><span>{label}</span><strong>{money(t[k] as string|null)}</strong></article>)}</div><p>هذه أرصدة حالية مستقلة عن فترة التقرير. {t.complete?'جميع المحافظ المسجلة لديها افتتاح موثق.':'الافتتاحيات غير مكتملة؛ إجمالي المسجل لا يثبت إجمالي النقد الفعلي، وتظهر المجموعة غير المكتملة كغير متاحة.'} رسوم السحب مصروف مثبت مرة واحدة، وحركة المحفظة إلى الكاش لا تُنشئ إيراداً.</p></section>;
}
