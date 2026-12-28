import {themeShareImage,launchArtwork} from '../../theme-management/launchArtwork.ts';
import {giftDescription} from '../../website-cms/publicBrand.ts';
import {launchSeo} from '../../website-cms/launchSeo.ts';
import {launchTheme,themeDisplayName} from '../../theme-management/displayNames.ts';
import type {CatalogTheme,Plan} from '../../pricing/catalog';
import {giftThemeCapabilities} from '../../theme-management/definitions.ts';
import {FIRST_WISH_SLUG} from '../../theme-management/firstWish.ts';

export function publicPlanName(plan:Pick<Plan,'label'|'capture'|'unlimited'|'days'|'months'>){
 if(plan.capture)return '5 دقائق';
 if(plan.unlimited)return 'مدى الحياة';
 if(plan.months===12||plan.days===365)return 'سنة كاملة';
 if(plan.months!==null)return plan.months===1?'شهر واحد':plan.months===2?'شهران':
  plan.months>=3&&plan.months<=10?plan.months+' أشهر':plan.months+' شهراً';
 if(plan.days!==null)return plan.days===1?'يوم واحد':plan.days===2?'يومان':plan.days>=3&&plan.days<=10?plan.days+' أيام':plan.days+' يوماً';
 return plan.label;
}

export const publicThemePath=(slug:string)=>'/themes/'+encodeURIComponent(slug);
export {previewPath as publicPreviewPath} from '../../theme-management/previewPaths';

export const officialGiftSlugs=['them-9-wenter-wendow-final','them-3-mekasa','them-5-stars','them-10-arrow-letter','them-6-happy-birthday',FIRST_WISH_SLUG] as const;
const officialGifts=new Set<string>(officialGiftSlugs);

export function publicGiftThemes(themes:CatalogTheme[]){
 return themes.filter(theme=>theme.available&&theme.enabled&&officialGifts.has(theme.slug)&&launchTheme(theme.slug)&&giftThemeCapabilities(theme.slug)).map(theme=>({...theme,name:themeDisplayName(theme.slug,theme.name)}));
}

export function themesBySlug(themes:CatalogTheme[],slugs:readonly string[]|undefined){
 const bySlug=new Map(themes.map(theme=>[theme.slug,theme]));
 return (slugs??[]).flatMap(slug=>bySlug.get(slug)??[]);
}

export const baseGiftPrice=(plan:Plan,theme:CatalogTheme)=>Number(plan.amount_iqd)+Number(theme.fee_iqd??0);
export function giftStartingPrice(plans:Plan[],theme:CatalogTheme){
 return plans.length?Math.min(...plans.map(plan=>baseGiftPrice(plan,theme))):null;
}
const features={
 photos:(capabilities:ReturnType<typeof giftThemeCapabilities>)=>capabilities?.photos,
 audio:(capabilities:ReturnType<typeof giftThemeCapabilities>)=>capabilities?.song||capabilities?.mp3,
 message:(capabilities:ReturnType<typeof giftThemeCapabilities>)=>capabilities?.message,
};
export function filterGiftThemes(themes:CatalogTheme[],plans:Plan[],category:string,budget:number|null,feature:string){
 return themes.filter(theme=>{
  const labels=theme.categories??[];
  if(category&&!labels.includes(category))return false;
  const price=giftStartingPrice(plans,theme);
  if(budget!==null&&(price===null||price>budget))return false;
  if(Object.hasOwn(features,feature)&&!features[feature as keyof typeof features](giftThemeCapabilities(theme.slug)))return false;
  return true;
 });
}


export function giftPageMetadata(theme:CatalogTheme|undefined,origin:string){
 const story=theme&&launchSeo(theme.slug);
 return {
  title:story?.title??(theme?theme.name+' | أمنية':'الهدية غير متاحة | أمنية'),
  description:story?.description||launchArtwork(theme?.slug)?.description||giftDescription(theme?.description)||'اختر تصميماً يليق بمناسبتك وجرّب الهدية مجاناً.',
  indexable:!!theme,...themeShareImage(theme?.slug,origin),
 };
}
