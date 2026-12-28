import {FIRST_WISH_NAME,FIRST_WISH_RELEASE,FIRST_WISH_SLUG} from './firstWish.ts';

export const ARROW_SLUG = 'them-10-arrow-letter';
export const LAUNCH_THEMES = {
  'them-1-hello-kitty': {name:'وردة كيتي', release:'v4'},
  'them-2-kitty-box': {name:'صندوق كيتي', release:'v6-1'},
  'them-9-wenter-wendow-final': {name:'تحت المطر', release:'v4-5'},
  'them-3-mekasa': {name:'السكارف الأحمر', release:'v2'},
  'them-8-love-me1': {name:'تحبني لو لا؟', release:'v4'},
  'them-6-happy-birthday': {name:'يوم ميلادك', release:'original-upgrade'},
  'them-5-stars': {name:'بين النجوم', release:'original-upgrade'},
  'them-4-kromi': {name:'مقياس الحب', release:'final-handoff'},
  [ARROW_SLUG]: {name:'سهم الرسالة', release:'v1'},
  [FIRST_WISH_SLUG]: {name:FIRST_WISH_NAME,release:FIRST_WISH_RELEASE},
} as const;

export function launchTheme(slug?:string|null){
  return slug&&Object.hasOwn(LAUNCH_THEMES,slug)?LAUNCH_THEMES[slug as keyof typeof LAUNCH_THEMES]:undefined;
}

export function approvedThemeRelease(slug?:string,release?:unknown){
  return typeof release==='string' && (themePolishRelease(slug)===release || themePost05Release(slug)===release || launchTheme(slug)?.release===release || slug===STARS_SLUG&&release===STARS_V2_RELEASE || slug===BIRTHDAY_SLUG&&release===BIRTHDAY_V2_RELEASE || slug===ARROW_SLUG&&release===ARROW_V2_RELEASE || slug===RAIN_SLUG&&release===RAIN_V5_RELEASE || slug===RED_SCARF_SLUG&&release===RED_SCARF_V3_RELEASE);
}

export const KUROMI_SLUG = 'them-4-kromi';
export const STARS_SLUG = 'them-5-stars';
export const STARS_V2_RELEASE = 'v2';
export const STARS_V2_REVIEW_PATH = '/__preview/stars-v2';
export const ARROW_NAME = 'سهم الرسالة';
export const ARROW_REVIEW_PATH = '/__preview/arrow-letter';
export const ARROW_V2_RELEASE = 'v2';
export const ARROW_V2_REVIEW_PATH = '/__preview/arrow-letter-v2';
export const ARROW_ART = {
  cover: `/themes/${ARROW_SLUG}/v1/assets/catalog.png`,
  share: `/themes/${ARROW_SLUG}/v1/assets/share.png`,
  description: 'أطلِق سهم القلب لتفتح رسالةً وذكرى تخصّك.',
} as const;
export const BIRTHDAY_SLUG = 'them-6-happy-birthday';
export const BIRTHDAY_NAME = LAUNCH_THEMES[BIRTHDAY_SLUG].name;
export const BIRTHDAY_V2_RELEASE = 'v2';
export const BIRTHDAY_V2_REVIEW_PATH = '/__preview/birthday-v2';
export const LOVE_ME_SLUG = 'them-8-love-me1';
export const LOVE_ME_NAME = 'تحبني لو لا؟';
export const RAIN_SLUG = 'them-9-wenter-wendow-final';
export const RAIN_V5_RELEASE = 'v5';
export const RAIN_V5_REVIEW_PATH = '/__preview/rain-v5';
export const RED_SCARF_SLUG = 'them-3-mekasa';
export const RED_SCARF_V3_RELEASE = 'v3';
export const RED_SCARF_V3_REVIEW_PATH = '/__preview/red-scarf-v3';
const polishReleases: Record<string,string> = {
  [RED_SCARF_SLUG]: 'v3-polish',
  [RAIN_SLUG]: 'v5-polish',
  [STARS_SLUG]: 'v2-polish',
  [BIRTHDAY_SLUG]: 'v2-polish',
  [ARROW_SLUG]: 'v2-polish',
};
export const themePolishRelease = (slug?:string) => slug && Object.hasOwn(polishReleases,slug) ? polishReleases[slug] : undefined;
export const themePost05Release = (slug?:string) => themePolishRelease(slug)?.replace(/-polish$/, '-post05');
export const isCurrentGiftTheme = (slug?:string) => slug===FIRST_WISH_SLUG || Boolean(themePost05Release(slug));
export const RAIN_NAME = 'تحت المطر';
export const RED_SCARF_NAME = LAUNCH_THEMES[RED_SCARF_SLUG].name;

/** Presentation only. Historical stored labels, slugs, and order snapshots are kept. */
export function themeDisplayName(slug: string | null | undefined, name: string) {
  return launchTheme(slug)?.name??name;
}
