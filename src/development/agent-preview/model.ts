import snapshot from './catalog.snapshot';
import {giftThemeCapabilities} from '../../theme-management/definitions';
export const catalog=snapshot;
export const themes=catalog.themes.filter(t=>t.available&&t.enabled&&giftThemeCapabilities(t.slug));
export const categories=[...new Set(themes.flatMap(t=>t.categories??[]))];
export type Theme=typeof themes[number];
export type Page='home'|'themes'|'details'|'success'|'business'|'links'|'finance'|'sales'|'settlements'|'withdrawals'|'performance'|'account'|'notifications';
export type Status='active'|'waiting'|'expired'|'disabled';
export type Goal='progress'|'achieved'|'exempt'|'warning'|'suspended';
export type Draft={sender:string;recipient:string;gender:string;message:string;youtube:string;audio:File|null;plan:string;photos:boolean;photoCount:number;files:File[];qr:boolean;coupon:boolean;code:string;customer:string;contact:string;source:string;sourceOther:string;payment:string};
export const emptyDraft=():Draft=>({sender:'',recipient:'',gender:'female',message:'',youtube:'',audio:null,plan:catalog.plans[0].code,photos:false,photoCount:1,files:[],qr:false,coupon:false,code:'',customer:'',contact:'',source:'إنستغرام',sourceOther:'',payment:'زين كاش'});
export const covers:Record<string,string>={
 'them-1-hello-kitty':'/themes/them-1-hello-kitty/bg-image1.png','them-2-kitty-box':'/official/kitty-cover.webp',
 'them-3-mekasa':'/themes/them-3-mekasa/eren-mikasa1.png','them-4-kromi':'/themes/them-4-kromi/bg-landscape.jpg',
 'them-6-happy-birthday':'/themes/them-6-happy-birthday/Images/r5.jpg','them-8-love-me1':'/themes/them-8-love-me1/img1.gif',
};
export const statusLabels:Record<Status,string>={active:'فعالة',waiting:'بانتظار أول فتح',expired:'منتهية',disabled:'معطلة'};
export const payments=['ماستر كارد','زين كاش','رصيد آسيا','رصيد أثير','نقداً'];
export const sources=['إنستغرام','تيك توك','واتساب','أخرى'];
export const money=(n:number)=>new Intl.NumberFormat('ar-IQ').format(n)+' د.ع';
export const date=(value:string|null)=>value?new Intl.DateTimeFormat('ar-IQ',{timeZone:'Asia/Baghdad',dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'لم تُفعّل بعد';
export function quote(theme:Theme,draft:Draft){const plan=catalog.plans.find(p=>p.code===draft.plan)??catalog.plans[0];const base=Number(plan.amount_iqd),fee=Number(theme.fee_iqd),photos=draft.photos?draft.photoCount*Number(catalog.addons.photo_iqd):0,qr=draft.qr?Number(catalog.addons.qr_iqd):0;return {plan,base,fee,photos,qr,total:base+fee+photos+qr};}
export type Gift={id:string;theme:Theme;customer:string;contact:string;status:Status;created:string;activated:string|null;expires:string|null;price:number;extras:number;discount:number;qr:boolean;sender:string;recipient:string;message:string;plan:string;source:string;payment:string;invoice:string};
export const demoUrl=(gift:Pick<Gift,'id'>)=>'https://example.invalid/oomniah/'+gift.id;
export function giftFixtures():Gift[]{const names=['مريم أحمد','حسين علي','نور محمد','سارة كريم','حيدر حسن','زينب عمر','يوسف مازن','هدى علي'];return names.map((customer,i)=>({id:'DEMO-'+String(i+1).padStart(3,'0'),theme:themes[i%themes.length],customer,contact:'@customer_demo_'+(i+1),status:i===7?'active':(['active','waiting','expired','disabled'] as Status[])[i%4],created:(i%4===2?'2026-11-01T10:':'2026-12-01T10:')+String(10+i)+':00+03:00',activated:i%4===1?null:'2026-12-01T11:00:00+03:00',expires:i===7?null:i%4===1?null:i%4===2?'2026-11-29T11:00:00+03:00':'2027-01-01T11:00:00+03:00',price:Number((i===7?catalog.plans.find(p=>p.unlimited)!:catalog.plans[i%catalog.plans.length]).amount_iqd)+(i%2===0?Number(catalog.addons.qr_iqd):0),extras:i%2===0?Number(catalog.addons.qr_iqd):0,discount:0,qr:i%2===0,sender:'أحمد',recipient:'مريم',message:'كل لحظة جميلة تستحق أن تبقى في الذاكرة. هذه أمنية صغيرة تحمل لك الكثير من الحب.',plan:(i===7?catalog.plans.find(p=>p.unlimited)!:catalog.plans[i%catalog.plans.length]).code,source:sources[i%sources.length],payment:payments[i%payments.length],invoice:'DEMO-INV-'+String(i+1).padStart(3,'0')}));}
export const titles:Record<Page,string>={home:'الرئيسية',themes:'إنشاء طلب جديد',details:'إنشاء طلب جديد',success:'تم إنشاء الهدية بنجاح!',business:'إدارة أعمالي',links:'روابطي',finance:'المالية',sales:'سجل المبيعات',settlements:'سجل التسديدات',withdrawals:'سجل سحب الأرباح',performance:'أدائي',account:'حسابي',notifications:'الإشعارات'};
