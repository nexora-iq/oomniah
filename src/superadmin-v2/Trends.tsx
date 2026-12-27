import {useState} from 'react';
import {Area,AreaChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import type {SeriesPoint} from './data';
import {dateText,money} from './display';

const financial=['sales_iqd','receipts_iqd','refunds_iqd'] as const;
const labels={sales_iqd:'المبيعات',receipts_iqd:'المبالغ المستلمة',refunds_iqd:'الاسترجاعات',outstanding:'حجوزات غير مكتملة'};
const tones={sales_iqd:'var(--sa-accent)',receipts_iqd:'var(--sa-teal)',refunds_iqd:'var(--sa-gold)',outstanding:'var(--sa-accent)'};
const compact=new Intl.NumberFormat('ar-IQ',{notation:'compact',maximumFractionDigits:1});
const units={year:'سنوي',day:'يومي',week:'أسبوعي',month:'شهري'};
export default function Trends({series,grouping}:{series:SeriesPoint[];grouping:keyof typeof units}){
 const [showBookings,setShowBookings]=useState(false);
 const keys=showBookings?['outstanding'] as const:financial;
 const points=series.map(point=>({
  ...point,sales_iqd:Number(point.sales_iqd),receipts_iqd:Number(point.receipts_iqd),refunds_iqd:Number(point.refunds_iqd),exact:point,
 }));
 const empty=!points.some(point=>keys.some(key=>point[key]!==0));
 return <section className="sa-surface sa-trends" data-testid="dashboard-trends">
  <div className="sa-panel-head"><div><h2>{showBookings?'الحجوزات المدفوعة غير المكتملة':'حركة المبيعات واستلام المبلغ'}</h2><p>تجميع {units[grouping]} · {showBookings?'رصيد عند نهاية الفترة الجزئية':'بالدينار العراقي'}</p></div></div>
  <div className="sa-switch" aria-label="نوع الرسم">
   <button aria-pressed={!showBookings} onClick={()=>setShowBookings(false)}>الحركة المالية</button>
   <button aria-pressed={showBookings} onClick={()=>setShowBookings(true)}>الحجوزات</button>
  </div>
  <div className="sa-legend">{keys.map(k=><span key={k}><i style={{background:tones[k]}}/>{labels[k]}</span>)}</div>
  {empty?<div className="sa-chart sa-empty">لا توجد حركة مسجلة لهذه الفترة.</div>:<div className="sa-chart" dir="ltr">
   <ResponsiveContainer width="100%" height="100%" minWidth={0}>
    <AreaChart data={points} margin={{top:10,right:7,bottom:4,left:0}} accessibilityLayer>
     <CartesianGrid stroke="var(--sa-line)" vertical={false} strokeDasharray="4 5"/>
     <XAxis dataKey="day" reversed minTickGap={40} tickLine={false} axisLine={false} tick={{fill:'var(--sa-muted)',fontSize:11}} tickFormatter={d=>d.slice(5)}/>
     <YAxis orientation="right" width={53} tickLine={false} axisLine={false} tick={{fill:'var(--sa-muted)',fontSize:11}} tickFormatter={x=>compact.format(x)}/>
     <Tooltip contentStyle={{background:'var(--sa-surface)',color:'var(--sa-text)',border:'1px solid var(--sa-line)',borderRadius:10,direction:'rtl'}}
      labelFormatter={d=>dateText(String(d))}
      formatter={(value,name,item)=>{
       const key=name as keyof typeof labels,exact=item.payload?.exact as SeriesPoint|undefined;
       const display=key==='outstanding'?String(value):money(exact?.[key]??'0')+' د.ع';
       return [display,labels[key]];
      }}/>
     {keys.map(key=><Area key={key} type="linear" dataKey={key} name={key} stroke={tones[key]} strokeWidth={2.5}
      fill={tones[key]} fillOpacity={0.07} dot={points.length===1} activeDot={{r:4}} isAnimationActive={false}/>)}
    </AreaChart>
   </ResponsiveContainer>
  </div>}
  <details><summary>جدول بيانات الرسم</summary>
   <div className="sa-table-scroll" tabIndex={0}><table><thead><tr><th>الفترة</th>{keys.map(key=><th key={key}>{labels[key]}</th>)}</tr></thead>
    <tbody>{series.map(row=><tr key={row.day}><th scope="row">{dateText(row.day)}</th>{keys.map(key=><td key={key}>{key==='outstanding'?row[key]:money(row[key])+' د.ع'}</td>)}</tr>)}</tbody>
   </table></div>
  </details>
 </section>;
}
