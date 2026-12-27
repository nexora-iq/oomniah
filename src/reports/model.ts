import{addDays,baghdadDay}from'../superadmin-v2/dates.ts';export type Column={key:string;label:string;type:'text'|'money'|'number'|'time'};
export type ReportSeries={day:string;sales_iqd:string;count?:number|string|null;agent_iqd?:string|null;revenue_iqd?:string|null;costs_iqd?:string|null;net_iqd?:string|null};
export type Report={
 title:string;columns:Column[];rows:Record<string,unknown>[];more:boolean;at:string;
 period:{from:string;to:string};agents:{id:string;name:string}[];
 summary?:Record<string,unknown>;series?:ReportSeries[];
 base?:{financial?:{totals:Record<string,string>;comparison?:Record<string,string>};operations?:Record<string,unknown>;series?:ReportSeries[]};
};
export type ReportScope='platform'|'official'|'agents'|'selected';
export const reportScopes:Record<ReportScope,string>={platform:'المنصة بالكامل',official:'مبيعات أمنية الرسمية',agents:'جميع الوكلاء',selected:'وكلاء محددون'};
export const scopedReports=['sales','catalog','customers','agents','agent_goals'];
export const reportOperations={'':'كل العمليات',issue:'إصدار',renew:'تجديد مدفوع',edit:'تعديل مدفوع'} as const;
export const reportGrains={day:'يومي',week:'أسبوعي',month:'شهري',year:'سنوي'} as const;
export type ReportGrain=keyof typeof reportGrains;
export type ReportQuery={scope:ReportScope;agents:string[];operation:keyof typeof reportOperations;grain?:ReportGrain;view?:'sales_day'};
export type ReportFormat='pdf'|'xlsx'|'docx'|'print';

const time=new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad',dateStyle:'medium',timeStyle:'short'});
const integer=/^-?\d+$/;
export function reportValue(value:unknown,type:Column['type']){
 if(value===null||value===undefined)return 'غير متاح';
 if(type==='time'){const date=new Date(String(value));return Number.isFinite(date.valueOf())?time.format(date):'غير متاح';}
 if(type==='money')return integer.test(String(value))?BigInt(String(value)).toLocaleString('ar-IQ-u-nu-latn')+' د.ع':'غير متاح';
 return typeof value==='string'||typeof value==='number'?String(value):'غير متاح';
}

type Metric={label:string;value:string};
export function reportPresentation(report:Report,kind:string,query:ReportQuery){
 const operation=reportOperations[query.operation];
 const scope=query.scope==='selected'?query.agents.map(id=>report.agents.find(agent=>agent.id===id)?.name).filter(Boolean).join('، ')||reportScopes.selected:
  (kind==='agents'||kind==='agent_goals')&&query.scope==='platform'?reportScopes.agents:reportScopes[query.scope];
 const range=report.period.from+' — '+addDays(report.period.to,-1)+' · بغداد';
 const totals=report.summary??(kind==='finance'||kind==='general'?report.base?.financial?.totals:undefined);
 const ops=kind==='general'?report.base?.operations:undefined;
 const metrics:Metric[]=[];
 function metric(label:string,value:unknown,type:Column['type']='number'){
  if(value!==undefined&&value!==null)metrics.push({label,value:reportValue(value,type)});
 }
 if(query.view==='sales_day'){
  metric('عدد المبيعات الرسمية',totals?.official_sales_count);metric('قيمة المبيعات الرسمية',totals?.sales_iqd,'money');metric('الروابط المنشأة',totals?.links);
 }else if(report.summary){
  metric(kind==='customers'?'الزبائن':'المبيعات المؤكدة',totals?.count);
  metric('الطلبات',totals?.orders);
  metric(kind==='customers'?'قيمة المشتريات':'قيمة المبيعات',totals?.sales_iqd,'money');
  metric('إيرادات أمنية من المبيعات',totals?.sales_revenue_iqd,'money');
  if(query.scope==='platform'&&['sales','catalog'].includes(kind)){
   metric('المبيعات الرسمية',totals?.official_iqd,'money');
   metric('مبيعات الوكلاء',totals?.agent_sales_iqd,'money');
  }
  if(kind==='agents')metric('أرباح الوكلاء من مبيعات الفترة',totals?.agent_iqd,'money');
 }else if(kind==='finance'){
  for(const [key,label] of Object.entries({sales_iqd:'إجمالي المبيعات',revenue_iqd:'إجمالي إيرادات أمنية',costs_iqd:'المصروفات',net_iqd:'صافي الأرباح',receipts_iqd:'المدفوعات المسجلة'}))metric(label,totals?.[key],'money');
 }else if(kind==='general'){
  metric('المبيعات المؤكدة',ops?.confirmed);
  metric('المبيعات الرسمية',ops?.official_iqd,'money');
  metric('مبيعات الوكلاء',ops?.agent_iqd,'money');
  metric('الطلبات',ops?.orders);
 }
 const comparisons:Metric[]=[];
 const previousSales=report.summary?.previous_sales_iqd??ops?.previous_sales_iqd??report.base?.financial?.comparison?.sales_iqd;
 if(previousSales!==undefined&&previousSales!==null)comparisons.push({label:'المبيعات في الفترة السابقة',value:reportValue(previousSales,'money')});
 if(report.summary?.previous_count!==undefined)comparisons.push({label:'عدد عمليات الفترة السابقة',value:reportValue(report.summary.previous_count,'number')});
 const series=report.series??(kind==='general'||kind==='finance'?report.base?.series:undefined)??[];
 const chartColumns=([{key:'sales_iqd',label:'المبيعات',color:'#b51945'},{key:'revenue_iqd',label:'الإيرادات',color:'#086f64'},
  {key:'costs_iqd',label:'المصروفات',color:'#a65708'},{key:'net_iqd',label:'صافي الأرباح',color:'#4f52a3'},
  {key:'agent_iqd',label:'أرباح الوكلاء',color:'#006c97'},{key:'count',label:'الهدايا المباعة',color:'#9835a0'}] as const)
  .filter(c=>series.some(row=>row[c.key]!=null));
 return {scope,range,operation,metrics,comparisons,series,chartColumns};
}
export const reportKinds={general:'المنصة',sales:'المبيعات',finance:'المالية',allocations:'توزيع الأرباح الشهري',development:'صندوق تطوير أمنية',founder:'أرباح المؤسس',subscriptions:'الاشتراكات والمصاريف المتكررة',months:'المقارنة الشهرية',agents:'الوكلاء',agent_goals:'أهداف الوكلاء',customers:'الزبائن',catalog:'الثيمات والباقات',coupons:'الكوبونات',ads:'الإعلانات',notifications:'الإشعارات',maintenance:'الصيانة والتعويض'};export function reportRange(preset:string,from:string,through:string,today=baghdadDay()){let first=today,last=addDays(today,1);const date=new Date(today+'T00:00:00Z');if(preset==='yesterday'){first=addDays(today,-1);last=today;}else if(preset==='week')first=addDays(today,-((date.getUTCDay()+6)%7));else if(preset==='month')first=today.slice(0,7)+'-01';else if(preset==='last_month'){last=today.slice(0,7)+'-01';first=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()-1,1)).toISOString().slice(0,10);}else if(preset==='year')first=today.slice(0,4)+'-01-01';else if(preset==='custom'){first=from;last=addDays(through,1);}return{from:first,to:last};}
