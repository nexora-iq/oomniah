import {money} from '../agent-workspace/format';
import type {FinanceData} from './api';
const amount=(value:unknown)=>value!=null&&/^-?\d+$/.test(String(value))?BigInt(String(value)):null;
export default function FounderSummary({data}:{data:FinanceData}){
 const e=data.equity??{},profit=amount(e.documented_profit_iqd),draws=amount(e.profit_drawings_iqd),deposits=amount(e.contributions_iqd),withdrawals=amount(e.drawings_iqd);
 return <><div className="ad-owner-banner"><div><span>مساحة خاصة بالمؤسس</span><h2>حساب المؤسس</h2><p>الإيداعات والسحوبات الشخصية للمؤسس.</p></div></div>
 <div className="ad-metrics">{[['documented_profit_iqd','صافي أرباح أمنية'],['drawings_iqd','إجمالي السحوبات الشخصية'],['contributions_iqd','إجمالي الإيداعات الشخصية'],['profit_drawings_iqd','السحوبات المصنفة من الأرباح'],['review_iqd','حركات تحتاج مراجعة التصنيف']].map(([k,label])=><article className="ad-metric" key={k}><span>{label}</span><strong>{money(amount(e[k]))}</strong></article>)}
 <article className="ad-metric"><span>الأرباح ناقص السحوبات المصنفة من الأرباح</span><strong>{money(profit!=null&&draws!=null?profit-draws:null)}</strong></article><article className="ad-metric"><span>صافي حركة الإيداع والسحب الشخصي</span><strong>{money(deposits!=null&&withdrawals!=null?deposits-withdrawals:null)}</strong></article></div>
 <p className="ad-notice">الأرباح تختلف عن رصيد النقد المتاح. الإيداعات والسحوبات الشخصية منفصلة عن المبيعات والمصاريف. المجاميع تراكمية، والسجل بحسب الفترة.</p></>;
}
