import {brandName,brandNameEn} from '../brand/assets.ts';

export const brandTitle=brandName+' | '+brandNameEn;
export const brandTagline='من أمنية إلى ذكرى';
export const brandDescription='اكتشف هدايا أمنية وتجاربها، واختر ما يليق بمناسبتك.';
const developmentCopy='ثيم أصلي — بيانات كتالوج تطوير اصطناعية';

export function storyHeading(value:string){
 const title=value.trim();
 return !title||title==='عن أمنية'?'حكاية أمنية':title;
}

export function storyDescription(value:string){
 return value.includes('منصة للهدايا الرقمية')?'لكل أمنية حكاية.':value;
}

export function giftDescription(value?:string){
 return value?.trim()===developmentCopy?'':value?.trim()??'';
}

const oldSeoTitles=new Set([
 'أمنية | OOMNIA · هدايا مبتكرة وتجارب استثنائية',
 'منصة أمنية | Oomniah - هدايا رقمية وثيمات تفاعلية',
 'منصة أمنية | Oomniah',
]);
export function brandSeo(value:unknown,field:'title'|'description'){
 if(typeof value!=='string'||!value.trim())return field==='title'?brandTitle+' · '+brandTagline:brandDescription;
 if(field==='title'&&oldSeoTitles.has(value.trim()))return brandTitle+' · '+brandTagline;
 if(field==='description'&&(/^منصة أمنية للهدايا الرقمية/.test(value)||value.includes('الوجهة الأولى لتصميم المواقع التفاعلية')))return brandDescription;
 return value.replace(/\bOomniah\b/gi,brandNameEn);
}
