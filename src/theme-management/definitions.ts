import {ARROW_SLUG, ARROW_NAME, themeDisplayName} from './displayNames.ts';
import {FIRST_WISH_NAME,FIRST_WISH_SLUG} from './firstWish.ts';
const interactive={sender:true,recipient:true,message:true,song:true,mp3:true,photos:true,video:false,recording:false,colors:false,fonts:false,motion:false} as const;
const legacy={...interactive,photos:false} as const;

const definitions=[
 {slug:'them-1-hello-kitty',name:'Hello Kitty',renderer:'prepared',capabilities:interactive},
 {slug:'them-2-kitty-box',name:'Kitty Box',renderer:'kitty',capabilities:interactive},
 {slug:'them-3-mekasa',name:'Mekasa',renderer:'prepared',capabilities:interactive},
 {slug:'them-4-kromi',name:'Kromi',renderer:'prepared',capabilities:interactive},
 {slug:'them-5-stars',name:'Stars',renderer:'prepared',capabilities:interactive},
 {slug:'them-6-happy-birthday',name:'Happy Birthday',renderer:'prepared',capabilities:interactive},
 {slug:'them-8-love-me1',name:'Love Me',renderer:'prepared',capabilities:interactive},
 {slug:'them-9-wenter-wendow-final',name:'Winter Window',renderer:'prepared',capabilities:interactive},
 {slug:ARROW_SLUG,name:ARROW_NAME,renderer:'prepared',capabilities:interactive},
 {slug:FIRST_WISH_SLUG,name:FIRST_WISH_NAME,renderer:'first-wish',capabilities:interactive},
 {slug:'voice-gift1',name:'الثيم الصوتي',renderer:'voice',capabilities:interactive},
 {slug:'them-7-love-u',name:'Love U',renderer:'legacy',capabilities:legacy},
 {slug:'one-soul',name:'One Soul',renderer:'legacy',capabilities:{...legacy,song:false,mp3:true}},
] as const;
export const themeDefinitions=definitions.map(theme=>({...theme,name:themeDisplayName(theme.slug,theme.name)}));
export const themeCapabilityLabels={
 sender:'اسم المرسل',recipient:'اسم المستلم',message:'رسالة',song:'رابط أغنية YouTube',mp3:'ملف MP3',photos:'صور شخصية',
 video:'فيديو مخصص',recording:'تسجيل مباشر',colors:'اختيار الألوان',fonts:'اختيار الخطوط',motion:'اختيار الحركة',
};
export const activeThemeDefinitions=themeDefinitions.filter(d=>d.renderer!=='legacy');
type GiftCapabilities = Record<keyof typeof interactive,boolean>;
export function giftThemeCapabilities(slug?:string|null): GiftCapabilities | undefined {
 return themeDefinitions.find(definition=>definition.slug===slug)?.capabilities;
}
