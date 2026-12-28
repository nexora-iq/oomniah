import {FIRST_WISH_ART} from '../../theme-management/firstWish.ts';

export const scenes=['door','tree','box','globe','letter','album','finale'] as const;
export type WishScene=typeof scenes[number];
export type WishFraming='portrait'|'wide';
export const wideWishQuery='(min-aspect-ratio: 1/1)';
export const wishFraming=():WishFraming=>matchMedia(wideWishQuery).matches?'wide':'portrait';
export const sceneArt:Record<WishScene,string>={
 door:'01-winter-door',tree:'02-wish-tree',box:'03-gift-box',globe:'04-midnight-globe',
 letter:'05-first-letter',album:'06-photo-album',finale:'07-memory-finale',
};
export const sceneImage=(scene:WishScene,framing:WishFraming='portrait')=>
 FIRST_WISH_ART+(framing==='wide'?'/wide/':'/')+sceneArt[scene]+'.webp';
export const wishAsset=(name:string)=>FIRST_WISH_ART+'/'+name+'.webp';
export const shotAsset=(name:string,framing:WishFraming)=>wishAsset(framing==='wide'?'wide/'+name:name);

export function nextWishScene(scene:WishScene,hasPhotos:boolean){
 if(scene==='letter'&&!hasPhotos)return 'finale';
 return scenes[Math.min(scenes.indexOf(scene)+1,scenes.length-1)];
}

export function wishWords(gender:string){
 const male=gender==='male'||gender==='ذكر';
 return {
  door:['بآخر ليلة من هالسنة...','عندي أمنية وحدة.',`وأريد السنة الجديدة تبدي ${male?'وياك':'وياج'}.`],
  tree:['كل سنة عدنا هواي أمنيات...','بس هاي السنة، أمنيتي بيها اسم.'],
  box:['قبل لا تبدي السنة الجديدة...',`خليت ${male?'لك':'لج'} هدية صغيرة،`,`بس أتمنى تبقى ${male?'بذاكرتك':'بذاكرتج'} هواي سنين.`],
  globe:['مو لازم ننتظر الساعة 12...','خلّينا نبدي السنة سوه، من هسه.'],
  letter:['وهسه بعد ما بدت سنتنا الجديدة...',`بقى حچي من قلبي، بس ${male?'إلك':'إلج'}.`],
  album:['بعض اللحظات تستاهل نعيشها مرة ثانية...','وتبقى ويانا بكل سنة.'],
  finale:['وإذا سألوني شنو أول أمنية بهالسنة...',`أگول: ${male?'تبقى':'تبقين'} بخير وبقربي.`,`كل عام ${male?'وإنت':'وإنتِ'} بخير.`],
  treeReveal:[male?'وإنت أول أمنياتي.':'وإنتِ أول أمنياتي.'],
  midnight:['سنة جديدة...','ويا أغلى شخص بقلبي.'],
  letterEnd:'أخليها بقلبي',
  albumEnd:'أطوي الألبوم',
  instructions:{
   door:male?'افتح الباب':'افتحي الباب',tree:male?'المس النجمة':'لمسي النجمة',
   box:male?'اسحب الشريط':'اسحبي الشريط',globe:male?'خلي إصبعك عالكرة':'خلي إصبعج عالكرة',
   letter:male?'افتح الرسالة':'افتحي الرسالة',paper:male?'اسحب الورقة':'اسحبي الورقة',
   album:male?'قلّب الصور':'قلّبي الصور',
  },
 };
}

export const holdMillis=3000;
export const advanceHold=(elapsed:number,interval:number)=>Math.min(holdMillis,elapsed+Math.max(0,interval));
export const countdown=(elapsed:number)=>Math.max(1,Math.ceil((holdMillis-elapsed)/1000));
export const ribbonDistance=(width:number)=>Math.max(52,Math.min(width*.52,190));

export function wishPage<T>(items:readonly T[],pageSize:number):T[][]{
 const pages:T[][]=[];
 for(let index=0;index<items.length;index+=pageSize)pages.push(items.slice(index,index+pageSize));
 return pages.length?pages:[[]];
}
