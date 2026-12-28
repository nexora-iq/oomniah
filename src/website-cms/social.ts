import {latinDigits,normalizeIraqiPhone} from '../shared/contactValidation.ts';
export const socialPlatforms = {
 instagram:['Instagram','instagram.com','www.instagram.com'],
 tiktok:['TikTok','tiktok.com','www.tiktok.com','vm.tiktok.com','vt.tiktok.com'],
 facebook:['Facebook','facebook.com','www.facebook.com','m.facebook.com','fb.me','fb.watch'],
 messenger:['Messenger','m.me','messenger.com','www.messenger.com'],
 whatsapp:['WhatsApp','wa.me','api.whatsapp.com','chat.whatsapp.com'],
 telegram:['Telegram','t.me','telegram.me'],
 youtube:['YouTube','youtube.com','www.youtube.com','m.youtube.com','youtu.be'],
 snapchat:['Snapchat','snapchat.com','www.snapchat.com','t.snapchat.com'],
 x:['X','x.com','www.x.com','twitter.com','www.twitter.com'],
 threads:['Threads','threads.com','www.threads.com','threads.net','www.threads.net'],
 pinterest:['Pinterest','pinterest.com','www.pinterest.com','pin.it'],
 linkedin:['LinkedIn','linkedin.com','www.linkedin.com','lnkd.in'],
 discord:['Discord','discord.com','discord.gg'],
 reddit:['Reddit','reddit.com','www.reddit.com','redd.it'],
 twitch:['Twitch','twitch.tv','www.twitch.tv'],
 github:['GitHub','github.com','www.github.com'],
 website:['موقع إلكتروني'],email:['بريد إلكتروني'],phone:['هاتف'],other:['آخر'],
} as const;
export type SocialPlatform = keyof typeof socialPlatforms;
export type SocialAccount = {id:string;platform:SocialPlatform;label:string;href:string;visible:boolean};
export const isSocialPlatform=(key:unknown):key is SocialPlatform=>typeof key==='string'&&Object.hasOwn(socialPlatforms,key);
export const legacySiteAnchors=['home-hero','features-section','story-ads-section','pages-section','themes-section','how-to-buy-section','pricing-section','payment-section','verified-pages-section','official-pages-section','join-us-section','faq-section'] as const;
export const siteAnchors=[...legacySiteAnchors,'occasions-section','partners-section'] as const;
export const sitePages=['/','/about','/contact','/terms','/privacy-policy','/create-message','/agent/join','/themes','/prices','/how-it-works','/faq','/agents','/agents/guide','/invitations'] as const;

const profileUrls:Partial<Record<SocialPlatform,string>>={
 instagram:'https://www.instagram.com/',tiktok:'https://www.tiktok.com/@',facebook:'https://www.facebook.com/',
 messenger:'https://m.me/',telegram:'https://t.me/',youtube:'https://www.youtube.com/@',snapchat:'https://www.snapchat.com/add/',
 x:'https://x.com/',threads:'https://www.threads.com/@',pinterest:'https://www.pinterest.com/',linkedin:'https://www.linkedin.com/in/',
 reddit:'https://www.reddit.com/user/',twitch:'https://www.twitch.tv/',github:'https://github.com/',
};
const userPattern=/^[A-Za-z0-9_.-]{1,60}$/;
function phoneLink(input:string){
 const value=latinDigits(input).replace(/[\s()-]/g,'').replace(/^00/,'+');
 const iraqi=normalizeIraqiPhone(value);
 if(iraqi)return '+964'+iraqi.slice(1);
 return /^\+[1-9]\d{6,14}$/.test(value)?value:null;
}
export function socialInputHref(platform:SocialPlatform,raw:string){
 const input=raw.trim();
 if(/^https:\/\//i.test(input)||/^(mailto:|tel:)/i.test(input))return socialHref(platform,input);
 if(platform==='email')return socialHref(platform,'mailto:'+input);
 if(platform==='phone'||platform==='whatsapp'){
  const phone=phoneLink(input);
  return phone?socialHref(platform,platform==='phone'?'tel:'+phone:'https://wa.me/'+phone.slice(1)):null;
 }
 const profile=input.replace(/^@/,'');
 return profileUrls[platform]&&userPattern.test(profile)?socialHref(platform,profileUrls[platform]+profile):null;
}
export function storeSocialHandle(platform:'instagram'|'tiktok',raw:string){
 if(!raw.trim())return '';
 const href=socialInputHref(platform,raw);
 if(!href)return null;
 const parts=new URL(href).pathname.split('/').filter(Boolean),profile=parts[0]?.replace(/^@/,'')??'';
 if(parts.length!==1||!/^[A-Za-z0-9_.]{1,50}$/.test(profile))return null;
 return profile;
}

export function socialHref(platform:SocialPlatform,raw:string):string|null{
 const input=raw.trim();
 if(!input||input.length>1000||Array.from(input).some(char=>char.charCodeAt(0)<=32||char.charCodeAt(0)===127||char==='\\'))return null;
 if(platform==='email')return /^mailto:[A-Za-z0-9._+%-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/i.test(input)?input:null;
 if(platform==='phone')return /^tel:\+?[0-9]{7,15}$/.test(input)?input:null;
 if(!/^https:\/\/[A-Za-z0-9.-]+(?:[/?#]|$)/.test(input)||/%(?:0[0-9a-f]|1[0-9a-f]|7f|5c|2e|2f)/i.test(input))return null;
 try{
  const url=new URL(input);
  if(!/[a-z]/.test(url.hostname)||!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(url.hostname))return null;
  if(platform==='website'||platform==='other')return url.href;
  const [, ...hosts]=socialPlatforms[platform];
  if(!(hosts as readonly string[]).includes(url.hostname)||url.pathname==='/')return null;
  if((platform==='instagram'||platform==='tiktok')&&/^\/@?oomnia\.1\/?$/i.test(url.pathname))
   return profileUrls[platform]+'oomniah.co';
  if(/(?:^|\/)(?:redirect|away\.php|l\.php|out|url|linkshim)(?:[/.]|$)/i.test(url.pathname))return null;
  return url.href;
 }catch{return null;}
}

export function siteTarget(raw:string){
 if((sitePages as readonly string[]).includes(raw)||siteAnchors.some(anchor=>raw==='/#'+anchor))return raw;
 return null;
}
