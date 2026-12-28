import {launchTheme} from '../theme-management/displayNames.ts';
import type {Testimonial} from './editorial.ts';

export const reviewsHeading='آراء من عاشوا التجربة';
export const anonymousReviewer='بدون اسم';
export const reviewImageId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function publicReviews(site:unknown){
 const rows=(site as {content?:{editorial?:{testimonials?:unknown}}}|null)?.content?.editorial?.testimonials;
 if(!Array.isArray(rows))return [];
 return rows.flatMap((row:Testimonial)=>{
  // The public RPC has already checked publication consent and removes the consent field.
  if(row?.visible!==true||row.archived===true||row.approved_real===false||typeof row.quote!=='string'||!row.quote.trim())return [];
  return [{
   name:typeof row.name==='string'?row.name.trim():'',
   quote:row.quote.trim(),
   theme:launchTheme(row.theme_slug)?row.theme_slug:undefined,
   image:typeof row.image==='string'&&reviewImageId.test(row.image)?row.image:undefined,
   featured:row.featured===true,
  }];
 });
}
