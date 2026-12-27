import type {WebsiteAppearance} from './appearance.ts';

export const heroTitle='هدايا مبتكرة وتجارب استثنائية.';
export const heroDestinations={
 catalog:{label:'كتالوج الهدايا',to:'/themes'},
 try:{label:'تجربة هدية مجانية',to:'/themes'},
 prices:{label:'الأسعار',to:'/prices'},
 contact:{label:'التواصل الرسمي',to:'/contact'},
 story:{label:'عن أمنية',to:'/about'},
 agents:{label:'برنامج الوكلاء',to:'/agents'},
} as const;
export type HeroDestination=keyof typeof heroDestinations;
type HeroText={visible:boolean;text:string};
export type HeroAction=HeroText&{destination:HeroDestination};
type HeroMedia={poster:string;width:number;height:number;webp?:string;small?:string;video?:{webm:string;apple?:string}};
export const heroAssets={
 poster:{
  poster:'/brand/v1/website/hero-poster-transparent.png',
  webp:'/brand/v1/website/hero-poster-transparent.webp',
  small:'/brand/v1/website/hero-poster-transparent-small.webp',
  width:1774,height:887,
 },
} satisfies Record<string,HeroMedia>;
export type HeroAsset=keyof typeof heroAssets;
export type HeroConfig={title:HeroText;description:HeroText;primary:HeroAction;secondary:HeroAction;scene:{visible:boolean;asset:HeroAsset}};
export type WebsiteAtmosphere={motion:boolean;greeting:string};
export type HeroSettings=Partial<Record<WebsiteAppearance,HeroConfig>>;
export const defaultHero:HeroConfig={
 title:{visible:true,text:heroTitle},
 description:{visible:true,text:'خصّص هديتك باسم من تحب، برسالة وأغنية وصور.'},
 primary:{visible:true,text:'اكتشف الهدايا',destination:'catalog'},
 secondary:{visible:true,text:'جرّب هديتك',destination:'try'},
 scene:{visible:true,asset:'poster'},
};
export const heroMedia=(key:HeroAsset):HeroMedia=>heroAssets[key]??heroAssets.poster;

const seasonalPath='/brand/v1/website/appearances-final/';
function seasonalHero(name:string,greeting:string,width:number,height:number){
 return {greeting,media:{poster:seasonalPath+name+'.webp',small:seasonalPath+name+'-small.webp',width,height}};
}
const seasonalScenes:Partial<Record<WebsiteAppearance,ReturnType<typeof seasonalHero>>>={
 ramadan:seasonalHero('ramadan','رمضان كريم',1536,1024),
 eid:seasonalHero('eid','عيد مبارك',1536,768),
 christmas:seasonalHero('christmas','ميلاد مجيد',1536,1024),
 valentine:seasonalHero('valentine','عيد حب سعيد',1536,768),
};
export const seasonalHeroScene=(appearance:WebsiteAppearance)=>seasonalScenes[appearance];
