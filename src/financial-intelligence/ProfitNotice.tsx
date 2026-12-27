import {useEffect,useState} from 'react';
import {cashText,dateText} from '../superadmin-v2/display';
import {readFinance,type Data,type Notice,type Profit} from './api';
import type {Range} from '../superadmin-v2/dates';
import './finance.css';



export function ProfitNotice({profit,title}:{profit?:Profit;title:string}){
 if(!profit||profit.state==='incomplete')return <section className="sa-surface fi-notice" data-state="incomplete">
  <h2>{title}</h2><p>نتيجة الربح غير مكتملة. تحتاج الفترة إلى سياسة وإقفالات محاسبية معتمدة تغطي كامل نطاقها.</p>
  {profit&&profit.covered_days>0&&<p>صافي الأيام المُقفلة فقط ({profit.covered_days} من {profit.days} يوم): {cashText(profit.covered_net_iqd)}</p>}
 </section>;
 const warning=profit.state==='warning';
 return <section className="sa-surface fi-notice" data-state={profit.state} role={warning?'alert':undefined}>
  <h2>{title}</h2><p>صافي الربح = الإيراد المعترف به − التكاليف المعترف بها، وفق سياسة الفترة المعتمدة.</p><p>{warning?'التكاليف تساوي الإيراد المعترف به أو تتجاوزه.':'الإيراد المعترف به يغطي التكاليف.'}</p>
  <dl className="tr-metrics">
   <div><dt>الإيراد المعترف به</dt><dd>{cashText(profit.recognized_iqd)}</dd></div>
   <div><dt>التكاليف</dt><dd>{cashText(profit.costs_iqd)}</dd></div>
   <div><dt>نسبة التكاليف</dt><dd>{profit.cost_pct==null?'غير متاحة عند إيراد صفر':profit.cost_pct+'٪'}</dd></div>
   <div><dt>صافي الربح</dt><dd><strong>{cashText(profit.net_iqd)}</strong></dd></div>
  </dl>
  <details><summary>تفاصيل التكاليف المعترف بها</summary><dl className="tr-metrics">
   <div><dt>حصص الوكلاء</dt><dd>{cashText(profit.commission_iqd)}</dd></div>
   <div><dt>التشغيل</dt><dd>{cashText(profit.operating_iqd)}</dd></div>
   <div><dt>الرواتب</dt><dd>{cashText(profit.payroll_iqd)}</dd></div>
   <div><dt>تكاليف أخرى</dt><dd>{cashText(profit.other_iqd)}</dd></div>
  </dl></details>
 </section>;
}

export function WeeklyNotice({notice}:{notice:Notice}){
 const fields=[['commercial_iqd','قيمة المبيعات والخدمات'],['receipts_iqd','المبالغ المستلمة المؤكدة'],['refunds_paid_iqd','الرد المدفوع'],
  ['commission_paid_iqd','العمولة المصروفة من المنصة'],['expenses_paid_iqd','المصروف المدفوع شاملاً الرواتب']];
 return <div className="fi-weekly-notice">
  <ProfitNotice title={'ملخص الخميس '+dateText(notice.week)} profit={notice.profit}/>
  <details className="sa-surface fi-row"><summary>حركة المال والقيمة التجارية خلال الأسبوع</summary>
   <dl className="tr-metrics">{fields.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{cashText(notice.recorded[key])}</dd></div>)}</dl>
  </details>
 </div>;
}

export function FinancePulse({revision,range,openWeekly}:{revision:string;range:Range;openWeekly?:()=>void}){
 const [result,setResult]=useState<{overview:Data;weeks?:Data|null}>();
 const [error,setError]=useState(false),[retry,setRetry]=useState(0);
 const {from,to}=range;
 const hasWeekly=!!openWeekly;
 useEffect(()=>{
  const ctrl=new AbortController();
  setResult(undefined);setError(false);
  const overview=readFinance(revision,{kind:'overview',range:{from,to}},ctrl.signal);
  const weeks=hasWeekly?readFinance(revision,{kind:'weeks'},ctrl.signal).catch(()=>null):undefined;
  void Promise.all([overview,weeks])
   .then(([overview,weeks])=>{if(!ctrl.signal.aborted)setResult({overview,weeks});})
   .catch(()=>{if(!ctrl.signal.aborted)setError(true);});
  return()=>ctrl.abort();
 },[revision,from,to,retry,hasWeekly]);
 if(error)return <section className="sa-surface fi-notice"><p role="alert">تعذّر تحميل نتيجة الربح والتنبيه الأسبوعي.</p>
  <button className="sa-button" onClick={()=>setRetry(v=>v+1)}>إعادة محاولة التقارير</button></section>;
 if(!result)return <p role="status">جارٍ تحميل نتيجة الربح…</p>;
 const notice=result.weeks?.notice;
 const totals=result.overview.totals;
 return <div className="fi-pulse">
  <ProfitNotice title="نتيجة الفترة المختارة" profit={result.overview.profit}/>
  {totals&&<section className="sa-surface fi-notice"><h2>المصروفات المدفوعة خلال الفترة</h2>
   <dl className="tr-metrics">
    <div><dt>تشغيل</dt><dd>{cashText(totals.operating_paid_iqd)}</dd></div>
    <div><dt>رواتب</dt><dd>{cashText(totals.salary_paid_iqd)}</dd></div>
    <div><dt>مصروفات أخرى</dt><dd>{cashText(totals.other_paid_iqd)}</dd></div>
   </dl>
  </section>}
  {openWeekly&&<section className="fi-weekly-notice" aria-label="ملخص الخميس">
   {notice?<WeeklyNotice notice={notice}/>:<div className="sa-surface fi-notice"><h2>ملخص الخميس</h2>{result.weeks===null?<><p role="alert">تعذّر تحميل حالة الكشف الأسبوعي.</p><button className="sa-button" onClick={()=>setRetry(v=>v+1)}>إعادة المحاولة</button></>:<p>لم يُجهّز كشف أسبوعي بعد.</p>}</div>}
   {openWeekly&&<button className="sa-button" onClick={openWeekly}>فتح تسويات الخميس</button>}
  </section>}
 </div>;
}
