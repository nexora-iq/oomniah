import {publicPageCopy} from './launchSeo.ts';
import {publicReviews} from './reviews.ts';

export type EditorialMetadata={title:string;description:string;image?:string;imageType?:string;indexable?:boolean;shareTitle?:string;shareDescription?:string};
export const siteMetadataRoutes=['/','/about','/terms','/privacy-policy','/themes','/prices','/how-it-works','/faq','/contact','/agents','/agents/guide','/agents/terms','/agents/privacy','/invitations','/create-message','/reviews'];
export function websiteMetadata(path:string,value:unknown):EditorialMetadata|null{
 const copy=publicPageCopy[path];
 if(!copy)return null;
 const {content}=(value??{}) as {content?:{terms?:{description?:string};privacy?:{description?:string};seo?:{pages?:Record<string,{indexable?:boolean}>}}};
 const legal=path==='/terms'?content?.terms:path==='/privacy-policy'?content?.privacy:undefined;
 return {
  title:path==='/'?'أمنية OOMNIA | هدايا إلكترونية تفاعلية في العراق':copy.heading+' | أمنية OOMNIA',
  description:legal?.description||copy.description,
  indexable:path==='/reviews'&&!publicReviews(value).length?false:content?.seo?.pages?.[path]?.indexable,
 };
}
