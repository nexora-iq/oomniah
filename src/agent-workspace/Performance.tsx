import {Award,Check,Flame,Gift,LockKeyhole,Medal,Rocket,ShieldCheck,Sparkles,Star,Target,TrendingUp,Trophy,Wallet} from 'lucide-react';
import {CountValue,SectionHeading} from './Motion';
import {date,money,monthName,number} from './format';
import type {Goal} from './api';
export type Achievement={key:string;required:number;count:number;achieved:boolean;achieved_at:string|null;event_id:string|null};
export type Experience={lifetime_count:number;month_count:number;month_total_iqd:string;month_profit_iqd:string;week_count:number;week_total_iqd:string;week_profit_iqd:string;best_month:null|{month:string;count:number;total_iqd:string;profit_iqd:string};months:{month:string;count:number;total_iqd:string;profit_iqd:string}[];goal:Goal;achievements:Achievement[];receipt:null|{order_id:string;profit_iqd:string;total_iqd:string};celebration:null|{order_id:string;profit_iqd:string;total_iqd:string}};
const definitions:Record<string,{name:string;description:string;Icon:typeof Award;tone:string}>= {
 'sales:1':{name:'البداية الأولى',description:'أول عملية بيع مدفوعة. هنا تبدأ الحكاية.',Icon:Sparkles,tone:'blue'},
 goal:{name:'حققت الهدف',description:'الهدف الشهري وفق عدد المبيعات المؤهلة.',Icon:Target,tone:'green'},
 'sales:10':{name:'انطلاقة قوية',description:'10 مبيعات مدفوعة مؤهلة.',Icon:Rocket,tone:'orange'},
 'sales:25':{name:'وكيل متميز',description:'25 عملية بيع مدفوعة.',Icon:Medal,tone:'purple'},
 'sales:50':{name:'محترف أمنية',description:'50 عملية بيع تحمل لمستك.',Icon:ShieldCheck,tone:'red'},
 'sales:100':{name:'نخبة أمنية',description:'100 عملية بيع مدفوعة.',Icon:Trophy,tone:'gold'},
};
export default function Performance({data,onRefresh}:{data:Experience;onRefresh:()=>void}){
 const max=Math.max(1,...data.months.map(m=>m.count));
 const medals=data.achievements.filter(item=>!(data.goal.exempt&&item.key.startsWith('goal:'))).sort((a,b)=>a.required-b.required);
 return <div className="aw-performance">
  <section className="aw-performance-hero"><div><span className="aw-kicker">كل خطوة تستحق أن تشوفها</span><h2>أداؤك يحكي قصتك</h2><p>{monthName(data.goal.month)} · مبيعات مدفوعة مؤهلة · الأرباح المستحقة</p></div><span className="aw-performance-emblem"><TrendingUp/></span></section>
  <div className="aw-performance-stats">{[{label:'مبيعات الشهر',value:data.month_total_iqd,money:true,Icon:Gift,tone:'blue'},{label:'أرباح الشهر',value:data.month_profit_iqd,money:true,Icon:Wallet,tone:'green'},{label:'عدد المبيعات',value:data.month_count,money:false,Icon:TrendingUp,tone:'purple'}].map(s=><article className="aw-card aw-insight" data-tone={s.tone} key={s.label}><span><s.Icon/></span><p>{s.label}</p><strong><CountValue value={s.value} currency={s.money}/></strong></article>)}</div>
  <div className="aw-performance-columns"><GoalProgress goal={data.goal} onRefresh={onRefresh}/>
  <section className="aw-card aw-chart-card"><SectionHeading icon={<TrendingUp/>} title="رحلتك بالأشهر" detail="عدد المبيعات المدفوعة، دون الطلبات المعلقة."/><div className="aw-month-chart" style={{gridTemplateColumns:`repeat(${Math.max(1,data.months.length)},minmax(0,1fr))`,maxWidth:data.months.length<4?data.months.length*110:undefined,marginInline:'auto'}} role="img" aria-label={data.months.map(m=>monthName(m.month)+': '+number(m.count)).join('، ')}>{data.months.map((m,i)=><div className={'aw-chart-column '+(i===data.months.length-1?'is-current':'')} key={m.month}><span>{number(m.count)}</span><div className="aw-chart-rail"><i style={{height:Math.max(m.count?4:0,m.count/max*100)+'%'}}/></div><small>{new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{month:'short',timeZone:'Asia/Baghdad'}).format(new Date(m.month))}</small></div>)}</div></section></div>
  <div className="aw-performance-stats"><article className="aw-card aw-mini-insight" data-tone="gold"><span><Trophy/></span><div><h3>أفضل شهر</h3><strong>{data.best_month?monthName(data.best_month.month):'حكايتك تبدأ هنا'}</strong><p>{data.best_month?money(data.best_month.total_iqd)+' · '+number(data.best_month.count)+' مبيعات':'سيظهر بعد أول بيع مدفوع.'}</p></div></article><article className="aw-card aw-mini-insight" data-tone="blue"><span><Gift/></span><div><h3>إجمالي الهدايا المباعة</h3><strong><CountValue value={data.lifetime_count}/></strong><p>إصدارات وتجديدات مدفوعة مؤهلة.</p></div></article><article className="aw-card aw-mini-insight" data-tone="green"><span><Flame/></span><div><h3>آخر 7 أيام</h3><strong>{number(data.week_count)} مبيعات</strong><p>{money(data.week_total_iqd)} · أرباحك {money(data.week_profit_iqd)}</p></div></article></div>
  <section className="aw-achievements"><SectionHeading icon={<Award/>} title="إنجازاتي" detail="أوسمة تحكي تقدمك. لا تغير العمولات أو الصلاحيات." tone="gold"/><div className="aw-achievement-grid">{medals.map(a=>{const d=definitions[a.key.startsWith('goal:')?'goal':a.key];if(!d)return null;return <article className={'aw-achievement aw-card '+(a.achieved?'is-unlocked':'is-locked')} data-tone={d.tone} key={a.key}><span className="aw-medal-icon"><d.Icon/>{a.achieved?<Check className="aw-medal-check"/>:<LockKeyhole className="aw-medal-lock"/>}</span><h3>{d.name}</h3><p>{d.description}</p><span className="aw-medal-state">{a.achieved?'أنجزتها!':`${number(Math.min(a.count,a.required))} / ${number(a.required)}`}</span><div className="aw-medal-progress"><i style={{width:Math.min(100,a.count/a.required*100)+'%'}}/></div><small>{a.achieved&&a.achieved_at?date(a.achieved_at):'بانتظار خطوتك القادمة'}</small></article>;})}</div></section>
 </div>;
}

export function GoalProgress({goal,onRefresh}:{goal:Goal;onRefresh?:()=>void}) {
 const minimum=Math.max(0,goal.minimum);
 const percent=minimum?Math.round(goal.count/minimum*100):0;
 const remaining=Math.max(0,minimum-goal.count);
 const status=goal.exempt?'أنت معفى من هدف المبيعات لهذا الشهر':
  !minimum?'لا يوجد هدف محدد لهذا الشهر':remaining===0?'حققت هدف هذا الشهر':'متبقي '+number(remaining)+' مبيعات';
 return <section className="aw-card aw-target-card" data-tone="purple">
  <SectionHeading icon={<Target/>} title="هدف المبيعات الشهري" detail={monthName(goal.month)} tone="purple"/>
  <div className="aw-target-number"><strong><CountValue value={goal.count}/></strong><span>من {number(minimum)} مبيعات مطلوبة</span></div>
  {minimum>0&&<><div className="aw-goal-track" role="progressbar" aria-label="نسبة المبيعات إلى الهدف الشهري"
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(percent,100)}><i style={{width:Math.min(percent,100)+'%'}}/></div>
    <p><CountValue value={percent} suffix="%"/> · {status}</p></>}
  {minimum===0&&<p>{status}</p>}
  {goal.held&&<p className="aw-note">البيع موقوف حالياً بسبب هدف شهر سابق. تواصل مع الإدارة للمراجعة.</p>}
  {goal.warning&&!goal.exempt&&<span className="aw-status aw-status-pending">اقتربت نهاية الشهر</span>}
  {onRefresh&&<button className="aw-text-button" type="button" onClick={onRefresh}>تحديث أدائي</button>}
 </section>;
}
