import type {Catalog} from '../../pricing/catalog';
import {socialHref,type SocialAccount} from '../../website-cms/social';
import {publicPlanName} from './websiteCatalogModel';
import {estimate} from '../../pricing/catalog';
import {giftThemeCapabilities} from '../../theme-management/definitions';

export const landingSections={
 gifts:'themes-section',prices:'pricing-section',accounts:'verified-pages-section',
 agents:'join-us-section',story:'features-section',faq:'faq-section',
} as const;
export type LandingSection=keyof typeof landingSections;
export const landingViews=['details','order','preview','suggestion','greeting','join','certificate','gifts','prices','directory','faq'] as const;
export type LandingView=typeof landingViews[number];
export const viewSections:Partial<Record<LandingView,string>>={
 gifts:'themes-section',details:'themes-section',preview:'themes-section',order:'themes-section',
 prices:'pricing-section',directory:'verified-pages-section',
 join:'join-us-section',certificate:'join-us-section',
 faq:'faq-section',suggestion:'suggestions-section',greeting:'pages-section',
};
export type LandingSelection={theme:string;plan:string;photos:number;barcode:boolean};
export const initialSelection:LandingSelection={theme:'',plan:'',photos:0,barcode:false};

export function landingPath(id:string,expand?:LandingSection){
 return '/'+(expand?'?open='+expand:'')+'#'+id;
}

export function selectionFromSession():LandingSelection{
 try{
  const value=JSON.parse(sessionStorage.getItem('oomniah.landing-order')??'null');
  if(value&&typeof value.theme==='string'&&typeof value.plan==='string'&&Number.isSafeInteger(value.photos)&&typeof value.barcode==='boolean'){
   return {theme:value.theme,plan:value.plan,photos:value.photos,barcode:value.barcode};
  }
 }catch{/* A visit can continue without browser storage. */}
 return initialSelection;
}

export function lowestPricePlan(plans:Catalog['plans']){
 return plans.reduce<Catalog['plans'][number]|undefined>(
  (lowest,row)=>!row.unlimited&&(!lowest||row.amount_iqd<lowest.amount_iqd)?row:lowest,undefined);
}

export function currentQuote(catalog:Catalog|undefined,choice:LandingSelection){
 if(!catalog)return null;
 const theme=catalog.themes.find(row=>row.slug===choice.theme)??catalog.themes[0];
 const plan=catalog.plans.find(row=>row.code===choice.plan)??lowestPricePlan(catalog.plans);
 if(!theme||!plan)return null;
 const photoRate=giftThemeCapabilities(theme.slug)?.photos?catalog.addons.photo_iqd:null;
 const limit=photoRate===null?0:catalog.addons.photo_limit;
 const photos=Math.max(0,Math.min(limit,Math.trunc(choice.photos)));
 const barcodeRate=catalog.addons.qr_iqd;
 const barcode=choice.barcode&&barcodeRate!==null;
 return {
  theme,plan,photos,limit,photoRate,barcode,barcodeRate,
  subtotalPhotos:photos*(photoRate??0),subtotalBarcode:barcode?(barcodeRate??0):0,
  total:estimate(plan.amount_iqd,theme.fee_iqd??0,photoRate??0,photos,barcode?(barcodeRate??0):0),
 };
}
export type LandingQuote=NonNullable<ReturnType<typeof currentQuote>>;
const number=new Intl.NumberFormat('en-IQ');
export const landingPrice=(value:number)=>number.format(value)+' د.ع';
export const landingPlanName=(plan:Catalog['plans'][number])=>plan.code==='weekly'?'أسبوع':publicPlanName(plan);

export function contactText(account:SocialAccount){
 const href=socialHref(account.platform,account.href);
 if(!href)return null;
 if(account.platform==='whatsapp')return 'الدعم الفني';
 if(account.platform==='email')return href.slice('mailto:'.length);
 if(account.platform!=='instagram'&&account.platform!=='tiktok')return account.label;
 const profile=new URL(href).pathname.split('/').filter(Boolean);
 return profile.length===1?'@'+profile[0].replace(/^@/,''):account.label;
}

export function requestText(quote:LandingQuote){
 return ['مرحباً أمنية، أرغب بطلب هدية.', 'الهدية: '+quote.theme.name,
  'المدة: '+landingPlanName(quote.plan),'الصور: '+quote.photos,
  'الباركود: '+(quote.barcode?'نعم':'لا'),'السعر التقديري: '+landingPrice(quote.total)].join('\n');
}
