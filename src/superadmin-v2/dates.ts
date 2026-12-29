export const presets = [
 ['today','اليوم'], ['yesterday','أمس'], ['week','آخر 7 أيام'], ['recent','آخر 30 يوماً'],
 ['month','هذا الشهر'], ['previous','الشهر السابق'], ['year','هذه السنة'], ['custom','فترة مخصصة'],
] as const;
export const financePresets=[['all','جميع الفترات'],['this_week','هذا الأسبوع'],['previous_week','الأسبوع الماضي'],['three_months','آخر 3 أشهر'],['previous_year','السنة الماضية'],...presets] as const;
export type Preset = typeof financePresets[number][0];
export type Range = { from:string; to:string };
export const allRange:Range={from:'0001-01-01',to:''};
export const zone='Asia/Baghdad';
const millisecondsPerDay=86400000;
const formatter=new Intl.DateTimeFormat('en',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'});
export function baghdadDay(at=new Date()){
 const {year,month,day}=Object.fromEntries(formatter.formatToParts(at).map(({type,value})=>[type,value]));
 return [year.padStart(4,'0'),month,day].join('-');
}
const displayFormat = new Intl.DateTimeFormat('ar-IQ', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
export function displayDate(day:string) {
 const date = new Date(day + 'T00:00:00Z');
 return Number.isNaN(+date) ? day : displayFormat.format(date);
}
const key=(day:Date)=>day.toISOString().slice(0,10);
export const addDays=(day:string,n:number)=>key(new Date(Date.parse(day+'T00:00:00Z')+n*millisecondsPerDay));
export function rangeFor(preset:Exclude<Preset,'custom'>,today:string):Range{
 const [year,month]=today.split('-').map(Number);
 const monthStart=today.slice(0,7)+'-01';
 const end=addDays(today,1);
 switch(preset){
  case 'all':return allRange;
  case 'this_week':return {from:addDays(today,-((new Date(today+'T00:00:00Z').getUTCDay()+6)%7)),to:end};
  case 'previous_week':{const monday=addDays(today,-((new Date(today+'T00:00:00Z').getUTCDay()+6)%7));return {from:addDays(monday,-7),to:monday};}
  case 'three_months':return {from:key(new Date(Date.UTC(year,month-3,1))),to:end};
  case 'previous_year':return {from:(year-1)+'-01-01',to:year+'-01-01'};
  case 'today':return {from:today,to:end};
  case 'yesterday':return {from:addDays(today,-1),to:today};
  case 'week':return {from:addDays(today,-6),to:end};
  case 'recent':return {from:addDays(today,-29),to:end};
  case 'month':return {from:monthStart,to:end};
  case 'previous':return {from:key(new Date(Date.UTC(year,month-2,1))),to:monthStart};
  case 'year':return {from:year+'-01-01',to:end};
 }
}
export function customRange(from:string,through:string,today:string,allowLong=false):Range|null{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(through)
  ||!Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(through))
  ||addDays(from,0)!==from||addDays(through,0)!==through||through>today||through<from)return null;
 const to=addDays(through,1);
 return allowLong||(Date.parse(to)-Date.parse(from))/millisecondsPerDay<=366?{from,to}:null;
}
