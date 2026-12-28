import {brandShare} from '../brand/assets.ts';
import {LAUNCH_THEMES, launchTheme} from './displayNames.ts';
import {FIRST_WISH_ART,FIRST_WISH_SLUG} from './firstWish.ts';

const descriptions:Record<keyof typeof LAUNCH_THEMES,string>={
 'them-1-hello-kitty':'تستقبلك كيتي بالورود، وترافقك حتى تفتح رسالة الهدية وتستعيد الذكريات.',
 'them-2-kitty-box':'فك شريط صندوق كيتي واكتشف الرسالة والمفاجآت التي تنتظرك داخله.',
 'them-9-wenter-wendow-final':'ارسم قلباً على نافذة يبلّلها المطر، واتبع أثره حتى تصل إلى الرسالة.',
 'them-3-mekasa':'اتبع السكارف الأحمر عبر مشاهد الغروب، حتى يقودك إلى رسالة الهدية.',
 'them-8-love-me1':'دبّان وحوار عراقي مرح يقودانك إلى مفاجأة ورسالة خاصة.',
 'them-6-happy-birthday':'شغّل الضوء، تمنَّ أمنية وأطفئ الشموع قبل فتح رسالة عيد الميلاد.',
 'them-5-stars':'في سماء ليلية هادئة، اختر نجمة تقودك نحو رسالة بين النجوم.',
 'them-4-kromi':'جرّب جهاز قياس الحب مع كورومي وماي ميلودي قبل كشف الرسالة.',
 'them-10-arrow-letter':'وجّه سهم القلب نحو الظرف، واكتشف رسالة وذكرى ترافقهما قطة بكسلية.',
 [FIRST_WISH_SLUG]:'افتح باب الكوخ، وأضئ شجرة الأمنيات، وابدأ 2027 برسالة مخصصة وذكرى من أمنية.',
};

const approvedCovers:Partial<Record<keyof typeof LAUNCH_THEMES,string>>={
 'them-9-wenter-wendow-final':'rain',
 'them-3-mekasa':'red-scarf',
 'them-5-stars':'stars',
 'them-10-arrow-letter':'arrow-letter',
 'them-6-happy-birthday':'birthday',
};
const finalArtwork='/official/final-02';

export function approvedCover(slug?:string|null){
 if(slug===FIRST_WISH_SLUG)return FIRST_WISH_ART+'/catalog.webp';
 const filename=approvedCovers[slug as keyof typeof LAUNCH_THEMES];
 return filename?finalArtwork+'/catalog/'+filename+'.png':undefined;
}

export const approvedCatalogCovers=[...Object.keys(approvedCovers),FIRST_WISH_SLUG].map(slug=>approvedCover(slug)!);

export function previewShareArtwork(slug:string,origin:string){
 const filename=approvedCovers[slug as keyof typeof LAUNCH_THEMES],theme=launchTheme(slug);
 if(!theme||!filename&&slug!==FIRST_WISH_SLUG)return;
 return {title:theme.name+' | أمنية',description:descriptions[slug as keyof typeof LAUNCH_THEMES]+' جرّب الهدية مجاناً.',
  ...themeShareImage(slug,origin)};
}

export function launchArtwork(slug?:string|null){
 const theme=launchTheme(slug);
 if(!theme||!slug)return;
 const directory=slug===FIRST_WISH_SLUG?FIRST_WISH_ART:`/official/launch-artwork/v1/${slug}/${theme.release}`;
 return {cover:approvedCover(slug)??directory+'/catalog.webp',share:directory+'/share.jpg',name:theme.name,
  description:descriptions[slug as keyof typeof LAUNCH_THEMES]};
}

export const giftShareTitle='هدية من القلب | أمنية';
export const giftShareDescription='هدية من أمنية تخبّي لحظة حلوة. اكتشفها من رابطك الخاص.';
export const giftShareArtwork=(origin:string)=>({
 image:new URL(finalArtwork+'/share/gift-from-the-heart.jpg',origin).href,imageType:'image/jpeg',
 imageWidth:1200,imageHeight:628,imageAlt:'هدية من القلب | أمنية',
});
export function themeShareImage(slug:string|undefined,origin:string){
 const art=launchArtwork(slug);
 const approved=approvedCovers[slug as keyof typeof LAUNCH_THEMES];
 const path=approved?finalArtwork+'/share/'+approved+'.jpg':art?.share??brandShare.path;
 return {image:new URL(path,origin).href,imageType:art?'image/jpeg':brandShare.type,
  imageWidth:1200,imageHeight:approved||slug===FIRST_WISH_SLUG?628:630,imageAlt:art?art.name+' | أمنية':brandShare.alt};
}
