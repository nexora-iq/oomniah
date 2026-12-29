import {collectionPath,matchCollectionRoute,publicCollections,type Collection} from '../../src/website-cms/collections.ts';
import {launchTheme,LAUNCH_THEMES} from '../../src/theme-management/displayNames.ts';
import {launchSeo,publicPageCopy} from '../../src/website-cms/launchSeo.ts';
import {brandName,brandNameEn,brandShare,brandLogo} from '../../src/brand/assets.ts';
import {socialDefaults} from '../../src/website-cms/content.ts';
import type {EditorialMetadata} from '../../src/website-cms/metadata.ts';
import {siteMetadataRoutes,websiteMetadata} from '../../src/website-cms/metadata.ts';
import {giftThemeCapabilities} from '../../src/theme-management/definitions.ts';
import {giftShareArtwork,giftShareDescription,giftShareTitle,previewShareArtwork,themeShareImage} from '../../src/theme-management/launchArtwork.ts';
import {isGiftPublicToken,isShortGiftToken} from '../../src/issuance/giftToken.ts';
import {previewPath,previewSlug} from '../../src/theme-management/previewPaths.ts';
import {publicReviews,reviewsHeading} from '../../src/website-cms/reviews.ts';
import {collectionMetadata} from './metadata.ts';
import {cloudflareAgentOrigin,cloudflareSiteOrigin} from '../../src/routing/production.ts';

type PublishedTheme={id:string;slug:string;name:string;available:boolean;enabled:boolean;fee_iqd?:number};
type WebsiteData={content?:{editorial?:{collections?:Collection[]};seo?:{pages?:Record<string,{indexable?:boolean}>}};maintenance?:{enabled?:boolean}};
export type WebsiteRead=(rpc:'oomniah_website_public_v2'|'oomniah_website_showcase_v1')=>Promise<unknown>;

const publicFixed=new Set(siteMetadataRoutes);
const candidateTheme=(path:string)=>/^\/themes\/([a-z0-9][a-z0-9_-]{0,99})$/.exec(path)?.[1];
export const routePath=(path:string)=>path.replace(/\/$/,'')||'/';
const privateFallback={title:'أمنية | OOMNIA',description:'افتح الرابط للتحقق من إتاحته.',shareUrl:undefined as string|undefined};
const approvedShareCover=(origin:string)=>({
 image:new URL(origin===cloudflareSiteOrigin?'/brand/v1/share.jpg':brandShare.path,origin).href,
 imageType:origin===cloudflareSiteOrigin?'image/jpeg':brandShare.type,
 imageWidth:brandShare.width,imageHeight:brandShare.height,imageAlt:brandShare.alt,
});
export async function privateWebsiteMetadata(path:string,origin:string,source?:{origin:string;key:string}){
 const clean=routePath(path);
 if(origin===cloudflareSiteOrigin&&clean==='/gift-fill')return {
  title:'تعبئة هدية | أمنية',description:'أضف تفاصيل هديتك في مساحة التعبئة الخاصة من أمنية.',
  shareUrl:origin+clean,...approvedShareCover(origin),
 };
 if(origin===cloudflareSiteOrigin&&clean==='/gift-edit')return {
  title:'تعديل هدية | أمنية',description:'افتح رابط التعديل الخاص بهديتك.',
  shareUrl:origin+clean,...approvedShareCover(origin),
 };
 if(origin===cloudflareSiteOrigin&&clean==='/agent/join')return {
  title:'دعوة انضمام | أمنية',description:'رابط للانضمام إلى برنامج وكلاء أمنية.',
  shareUrl:cloudflareAgentOrigin+clean,...approvedShareCover(origin),
 };
 const preview=/^\/preview\/([a-z0-9_-]+)$/.exec(clean)?.[1]??previewSlug(/^\/p\/([a-z]+)$/.exec(clean)?.[1]);
 if(preview&&source){
  const catalog=await readWebsiteRpc(source.origin,source.key)('oomniah_website_showcase_v1');
  const artwork=previewShareArtwork(preview,origin);
  if(artwork&&(catalog===undefined&&origin===cloudflareSiteOrigin||websiteThemes(catalog).some(theme=>theme.slug===preview)))return {...artwork,shareUrl:new URL(previewPath(preview),origin).href};
 }
 const route=/^\/([a-z0-9][a-z0-9_-]{0,99})\/([A-Za-z0-9_-]{1,128})$/.exec(clean);
 const alias=isShortGiftToken(clean.slice(1));
 const slug=alias?'g':route?.[1],id=alias?clean.slice(1):route?.[2];
 if(!source||!slug||!isGiftPublicToken(id)||!giftThemeCapabilities(slug)&&slug!=='vip'&&slug!=='g')return privateFallback;
 if(origin===cloudflareSiteOrigin){
  const neutral={...privateFallback,...approvedShareCover(origin)};
  try{
   const response=await fetch(new URL('/rest/v1/rpc/oomniah_gift_share_v1',source.origin),{
    method:'POST',headers:{apikey:source.key,Authorization:'Bearer '+source.key,'Content-Type':'application/json',Origin:origin},
    body:JSON.stringify({p_short_id:id,p_route:slug}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3000),
   });
   if(!response.ok)return neutral;
   const data=await response.json() as {available?:boolean;theme_slug?:string}|null;
   if(data?.available!==true)return privateFallback;
   const cover=launchTheme(data.theme_slug)?themeShareImage(data.theme_slug,origin):giftShareArtwork(origin);
   return {title:giftShareTitle,description:giftShareDescription,shareUrl:new URL(clean,origin).href,...cover};
  }catch{return neutral;}
 }
 const vip=slug==='vip';
 try{
  const response=await fetch(new URL('/rest/v1/rpc/'+(vip?'oomniah_read_vip_v1':'oomniah_read_gift_v2'),source.origin),{
   method:'POST',headers:{apikey:source.key,Authorization:'Bearer '+source.key,'Content-Type':'application/json',Origin:origin},
   body:JSON.stringify(vip?{p_id:id}:{p_short_id:id}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(2500),
  });
  if(!response.ok)return privateFallback;
  const data=await response.json() as {status?:string;outcome?:string;link_alias?:string;gift?:{short_id?:string;lifecycle_policy?:string;theme_slug?:string}}|null;
  // The anonymous read verifies current access. Only the boolean decision enters the document.
  const available=vip?data?.status==='active':data?.outcome==='ok'&&!!data.gift&&(data.gift.short_id===id||alias&&data.link_alias===id)&&
   (slug==='g'||data.gift.lifecycle_policy==='legacy'||data.gift.theme_slug===slug||'delivery_slug' in data.gift&&data.gift.delivery_slug===slug);
  if(available){
   const theme=data?.gift?.theme_slug??(data?.gift?.lifecycle_policy==='legacy'&&slug!=='g'?slug:undefined);
   const artwork=launchTheme(theme)?themeShareImage(theme,origin):giftShareArtwork(origin);
   return {title:giftShareTitle,description:giftShareDescription,...artwork};
  }
 }catch{/* Unknown availability retains neutral metadata. */}
 return privateFallback;
}
export const isPublicWebsitePage=(path:string)=>publicFixed.has(routePath(path))||!!candidateTheme(routePath(path))||!!matchCollectionRoute(routePath(path));

export function isPrivateWebsitePage(path:string){
 const clean=routePath(path);
 if(isPublicWebsitePage(clean)||clean==='/sitemap.xml'||clean==='/robots.txt')return false;
 if(clean.startsWith('/official/')||clean.startsWith('/pwa/')||clean.startsWith('/assets/')||clean.startsWith('/theme-runtime/')||clean.startsWith('/themes/')&&clean.endsWith('.html'))return false;
 return isShortGiftToken(clean.slice(1))||/^\/(?:g|p|gift-fill|gift-edit|wedding|preview|vip|vip-setup|workspace|control|auth|account|staff|agent|branch|certificate|verify|master-dashboard|secure-portal-access|app|__developer|__preview)(?:\/|$)/.test(clean)
  ||!!giftThemeCapabilities(clean.split('/')[1])&&/^\/[^/]+\/[^/]+$/.test(clean);
}
export function setPrivateWebsiteHeaders(headers:Headers){
 headers.set('X-Robots-Tag','noindex, nofollow, noarchive');
 headers.set('Referrer-Policy','no-referrer');
 headers.set('Cache-Control','no-store');
}
export function readWebsiteRpc(origin:string,key:string):WebsiteRead{
 return async name=>{
  try{
   const result=await fetch(new URL('/rest/v1/rpc/'+name,origin),{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
    body:'{}',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4200)});
   return result.ok?await result.json():undefined;
  }catch{return undefined;}
 };
}
function websiteThemes(raw:unknown){
 const rows=(raw as {themes?:unknown}|null)?.themes;
 return (Array.isArray(rows)?rows:[]).filter((item):item is PublishedTheme=>
  !!item&&typeof item.id==='string'&&typeof item.name==='string'&&typeof item.slug==='string'&&
  !!candidateTheme('/themes/'+item.slug)&&candidateTheme('/themes/'+item.slug)!=='collections'&&
  item.available===true&&item.enabled===true&&!!launchTheme(item.slug));
}
function collections(site:WebsiteData|undefined,catalog:unknown){
 return publicCollections(site?.content?.editorial?.collections,websiteThemes(catalog));
}
export function publicWebsitePageMetadata(path:string,site:unknown,catalog:unknown,origin:string,assetOrigin?:string):EditorialMetadata|null{
 const clean=routePath(path),collection=matchCollectionRoute(clean);
 if(clean==='/reviews')return {...websiteMetadata(clean,site)!,indexable:publicReviews(site).length>0};
 if(collection)return collectionMetadata(clean,site,{themes:websiteThemes(catalog)},origin,assetOrigin);
 if(clean==='/invitations')return {title:'الدعوات الإلكترونية | أمنية',description:'استكشف الدعوات الإلكترونية المتاحة في كتالوج أمنية.',
  indexable:collections(site as WebsiteData|undefined,catalog).some(row=>row.pattern==='ceremony')};
 if(clean==='/create-message')return websiteMetadata(clean,site);
 const slug=candidateTheme(clean);
 if(slug){
  const theme=websiteThemes(catalog).find(theme=>theme.slug===slug);
  const copy=launchSeo(slug);
  return theme&&copy?{title:copy.title,description:copy.description,
   indexable:true,...themeShareImage(slug,origin)}
   :{title:'الهدية غير متاحة | أمنية',description:'استكشف الهدايا المتاحة من أمنية.',indexable:false};
 }
 return websiteMetadata(clean,site);
}
export const needsWebsiteCatalog=(path:string)=>!!candidateTheme(routePath(path))||!!matchCollectionRoute(routePath(path))||['/invitations','/prices'].includes(routePath(path));

const xmlEscape=(text:string)=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
export async function discoveryDocument(requestUrl:URL,read?:WebsiteRead){
 const {pathname,origin}=requestUrl;
 const headers=new Headers({'Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff'});
 const sitemap=new URL('/sitemap.xml',origin).href;
 if(pathname==='/robots.txt'){
  headers.set('Content-Type','text/plain; charset=utf-8');
  return new Response('User-agent: *\nDisallow: /functions/\nAllow: /functions/v1/website-assets/image\nDisallow: /__local-access/\nSitemap: '+sitemap+'\n',{headers});
 }
 if(pathname!=='/sitemap.xml')return null;
 const [data,catalog]=await Promise.all([read?.('oomniah_website_public_v2'),read?.('oomniah_website_showcase_v1')]);
 const site=data as WebsiteData|undefined;
 if(!read||data===undefined||catalog===undefined||site?.maintenance?.enabled){
  headers.set('Cache-Control','no-store');headers.set('Retry-After','60');
  return new Response('Sitemap temporarily unavailable',{status:503,headers});
 }
 const paths=new Set([...publicFixed].filter(path=>path!=='/invitations'&&
  (path!=='/reviews'||publicReviews(site).length>0)&&site?.content?.seo?.pages?.[path]?.indexable!==false));
 if(site?.content?.seo?.pages?.['/themes']?.indexable!==false){
  for(const theme of websiteThemes(catalog))paths.add('/themes/'+encodeURIComponent(theme.slug));
  const groups=collections(site,catalog);
  if(groups.length)paths.add('/themes/collections');
  if(site?.content?.seo?.pages?.['/invitations']?.indexable!==false&&groups.some(group=>group.pattern==='ceremony'))paths.add('/invitations');
  for(const collection of groups){
   paths.add(collectionPath(collection.slug));
   for(const group of collection.groups)paths.add(collectionPath(collection.slug,group.slug));
  }
 }
 headers.set('Content-Type','application/xml; charset=utf-8');
 const entries=[...paths].map(path=>'<url><loc>'+xmlEscape(new URL(path,origin).href)+'</loc></url>');
 return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+entries.join('\n')+'\n</urlset>\n',{headers});
}

export const websiteAssetPath=(path:string)=>/\.(?:png|webp|svg|jpe?g|gif|ico|mp[34]|webm|woff2?|ttf|css|m?js|json|xml|txt|webmanifest|map|pdf|zip)(?:$|\/)/i.test(path);
export function websiteDocument(path:string,site:unknown,catalog:unknown,origin:string,assetOrigin?:string){
 const route=routePath(path),slug=candidateTheme(route),collection=matchCollectionRoute(route);
 const defaults=approvedShareCover(origin);
 const result=publicWebsitePageMetadata(route,site,catalog,origin,assetOrigin);
 if(!result)return null;
 const cms=site as WebsiteData|undefined;
 const hasCatalog=catalog!==undefined;
 const unavailable=!!(slug||collection?.collection)&&result.indexable===false;
 const status=unavailable?(slug&&!launchTheme(slug)||hasCatalog?404:503):200;
 const blocked=cms?.maintenance?.enabled||cms?.content?.seo?.pages?.[route]?.indexable===false;
 const indexable=result.indexable!==false&&!blocked&&status===200;
 const canonical=new URL(route,origin).href;
 const brand=brandName+' | '+brandNameEn;
 const structured:unknown[]=[];
 const plans=(catalog as {plans?:unknown}|null)?.plans;
 const activePlans=Array.isArray(plans)?plans.filter(plan=>plan?.active!==false&&plan?.capture!==true&&Number.isSafeInteger(plan?.amount_iqd)&&plan.amount_iqd>0):[];
 const permanent=activePlans.find(plan=>plan.code==='permanent');
 const description=route==='/prices'&&permanent?`${result.description} سعر الرابط الدائمي الأساسي ${new Intl.NumberFormat('en-IQ').format(permanent.amount_iqd)} دينار عراقي.`:result.description;
 if(indexable){
  const siteId=origin+'/#website';
  if(route==='/'){
   structured.push({'@context':'https://schema.org','@type':'Organization','@id':origin+'/#organization',name:brand,alternateName:[brandNameEn,'OOMNIAH'],slogan:'من أمنية إلى ذكرى',url:origin+'/',logo:new URL(brandLogo('wordmark','red','png'),origin).href,sameAs:socialDefaults.filter(account=>account.platform==='instagram'||account.platform==='tiktok').map(account=>account.href)},
    {'@context':'https://schema.org','@type':'WebSite','@id':siteId,name:brand,alternateName:['OOMNIA','OOMNIAH'],url:origin+'/',inLanguage:'ar',publisher:{'@id':origin+'/#organization'}});
  }else{
   const parents=[{name:brand,item:origin+'/'}];
   if(slug||collection)parents.push({name:'استكشف الهدايا',item:origin+'/themes'});
   parents.push({name:slug?launchTheme(slug)?.name??result.title:publicPageCopy[route]?.heading??result.title,item:canonical});
   structured.push({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:parents.map((item,i)=>({'@type':'ListItem',position:i+1,...item}))});
   if(slug){
    const approved=websiteThemes(catalog).find(theme=>theme.slug===slug);
    const validFee=Number.isSafeInteger(approved?.fee_iqd)&&approved!.fee_iqd!>=0;
    const prices=validFee?activePlans.map(plan=>plan.amount_iqd+approved!.fee_iqd!):[];
    if(prices.length)structured.push({'@context':'https://schema.org','@type':'Product',name:launchTheme(slug)?.name,
     description:result.description,image:result.image,url:canonical,brand:{'@type':'Brand',name:brandName},
     offers:{'@type':'AggregateOffer',priceCurrency:'IQD',lowPrice:Math.min(...prices),highPrice:Math.max(...prices),offerCount:prices.length,url:canonical}});
   }
  }
 }
 const catalogLinks=(route==='/'||route==='/themes')?websiteThemes(catalog).map(item=>({href:'/themes/'+item.slug,label:LAUNCH_THEMES[item.slug as keyof typeof LAUNCH_THEMES].name})):[];
 const reviews=blocked?[]:publicReviews(site);
 const featured=reviews.filter(review=>review.featured);
 const links=[...(route==='/'?[]:[{href:'/',label:'أمنية'}]),...(route==='/themes'?[]:[{href:'/themes',label:'استكشف الهدايا'}]),
  {href:'/how-it-works',label:'طريقة الطلب'},{href:'/contact',label:'التواصل'},
  ...(slug&&status===200?[{href:previewPath(slug),label:'جرّب الهدية مجاناً'}]:[]),
  ...(route==='/'?[{href:'/about',label:'حكاية أمنية'},...(reviews.length?[{href:'/reviews',label:reviewsHeading}]:[])]:[]),...catalogLinks];
 return {status,canonical,metadata:{...defaults,...result,...(!result.image||route==='/'?defaults:{}),description,indexable,structured},
  copy:status===200&&!blocked?{heading:slug?launchSeo(slug)?.heading??result.title:publicPageCopy[route]?.heading??result.title,
   description,body:slug?launchSeo(slug)?.occasions:publicPageCopy[route]?.body,links,
   reviews:route==='/reviews'?reviews:route==='/'?(featured.length?featured:reviews).slice(0,3):[]}:undefined};
}
export function websiteNoindex(url:URL){
 const route=routePath(url.pathname);
 return route==='/themes'&&['q','budget','occasion','feature'].some(key=>url.searchParams.has(key))||
  ['/terms','/privacy-policy','/agents/terms','/agents/privacy'].includes(route)&&url.searchParams.has('version');
}
export const missingWebsitePage={title:'الصفحة غير موجودة | أمنية',description:'تحقق من الرابط أو ارجع إلى موقع أمنية.',indexable:false};
