declare const Netlify:{env:{get(key:string):string|undefined}};
import {applyWebsiteMetadata} from '../../server/website-cms/metadata.ts';
import {discoveryDocument,privateWebsiteMetadata,isPrivateWebsitePage,isPublicWebsitePage,needsWebsiteCatalog,readWebsiteRpc,setPrivateWebsiteHeaders,websiteAssetPath,websiteDocument,websiteNoindex,missingWebsitePage} from '../../server/website-cms/discovery.ts';
import {defaultSite} from '../../src/website-cms/content.ts';
import {productionSiteOrigin,productionSupabaseOrigin} from '../../src/routing/production.ts';
import {continuityResponse} from './_shared/recipient-continuity.ts';

export const config={path:'/*',excludedPath:['/functions/*','/.netlify/*']};

function metadataTarget(configured:string|undefined){
 if(!configured)return null;
 try{
  const url=new URL(configured);
  const local=url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname);
  const hosted=/^https:\/\/[a-z]{20}\.supabase\.co$/.test(url.origin);
  return !url.username&&!url.password&&url.pathname==='/'&&!url.search&&!url.hash&&(local||hosted)?url.origin:null;
 }catch{return null;}
}

const existingOrigin='https://oomniah.netlify.app';
function publicOrigin(){
 const configured=Netlify.env.get('WEBSITE_CANONICAL_ORIGIN')||existingOrigin;
 try{
  const url=new URL(configured);
  if(url.protocol==='https:'&&url.pathname==='/'&&!url.search&&!url.hash&&!url.username&&!url.password&&
   /^(?:[a-z][a-z0-9-]*\.)+[a-z]{2,}$/i.test(url.hostname)&&!/[.](?:localhost|local|internal|test)$/i.test(url.hostname))return url.origin;
 }catch{/* Preserve the existing configured site when invalid. */}
 return existingOrigin;
}

export default async function handler(request:Request,context:{next():Promise<Response>}){
 const route=new URL(request.url),path=route.pathname;
 if(route.origin!==productionSiteOrigin&&Netlify.env.get('OOMNIAH_LOCK_PRODUCTION_DRAFT')==='enabled'){
  return new Response(null,{status:503,headers:{'X-Robots-Tag':'noindex, nofollow, noarchive','Cache-Control':'no-store'}});
 }
 if(route.origin===productionSiteOrigin&&Netlify.env.get('OOMNIAH_RECIPIENT_CONTINUITY')==='enabled'){
  const response=continuityResponse(request);
  if(response)return response;
 }
 if(request.method!=='GET'&&request.method!=='HEAD')return context.next();
 const reviewOrigin=Netlify.env.get('OOMNIAH_REVIEW_SITE_ORIGIN');
 const review=route.origin===reviewOrigin||/^(?:deploy-preview-\d+|final-07-review)--oomniah\.netlify\.app$/.test(route.hostname);
 const origin=review?route.origin:publicOrigin();
 const head=request.method==='HEAD';
 const target=metadataTarget(Netlify.env.get('WEBSITE_CMS_PUBLIC_API')),key=Netlify.env.get('WEBSITE_CMS_PUBLIC_KEY');
 if(review&&(path==='/robots.txt'||path==='/sitemap.xml')){
  const robots=path==='/robots.txt';
  return new Response(head?null:robots?'User-agent: *\nDisallow: /\n':'',{status:robots?200:404,headers:{
   'Content-Type':'text/plain; charset=utf-8','X-Robots-Tag':'noindex, nofollow, noarchive','Cache-Control':'no-store',
  }});
 }
 if(review&&target&&(!target.endsWith('.supabase.co')||target===productionSupabaseOrigin||target!==Netlify.env.get('OOMNIAH_REVIEW_SUPABASE_ORIGIN')))return new Response(null,{status:503,headers:{'X-Robots-Tag':'noindex, nofollow, noarchive','Cache-Control':'no-store'}});
 const read=target&&key?readWebsiteRpc(target,key):undefined;
 const discovery=await discoveryDocument(new URL(path,origin),read);
 if(discovery)return head?new Response(null,{status:discovery.status,headers:discovery.headers}):discovery;
 const response=await context.next();
 const type=response.headers.get('content-type')??'';
 if(websiteAssetPath(path)){
  if(type.includes('text/html')&&!path.endsWith('.html'))return new Response(null,{status:404,headers:{'X-Robots-Tag':'noindex','Cache-Control':'no-store'}});
  if(!review)return response;
  const headers=new Headers(response.headers);
  headers.set('X-Robots-Tag','noindex, nofollow, noarchive');
  return new Response(response.body,{status:response.status,headers});
 }
 if(/^\/(?:themes|pwa)\/.*\.html$/i.test(path)){
  const headers=new Headers(response.headers);setPrivateWebsiteHeaders(headers);
  return new Response(response.body,{status:response.status,headers});
 }
 const headers=new Headers(response.headers);
 const privatePage=isPrivateWebsitePage(path);
 if(privatePage)setPrivateWebsiteHeaders(headers);
 if(!type.includes('text/html'))return privatePage?new Response(response.body,{status:response.status,headers}):response;
 for(const header of ['content-length','content-encoding','etag'])headers.delete(header);
 if(privatePage){
  const metadata=await privateWebsiteMetadata(path,origin,target&&key?{origin:target,key}:undefined);
  return new Response(head?null:applyWebsiteMetadata(await response.text(),metadata,'',true),{status:response.status,headers});
 }
 if(!isPublicWebsitePage(path)){
  setPrivateWebsiteHeaders(headers);
  return new Response(head?null:applyWebsiteMetadata(await response.text(),missingWebsitePage,'',true),{status:404,headers});
 }
 const [site,catalog]=await Promise.all([read?.('oomniah_website_public_v2'),
  needsWebsiteCatalog(path)||path==='/'||path==='/themes'?read?.('oomniah_website_showcase_v1'):undefined]);
 const value=websiteDocument(path,site??{content:defaultSite},catalog,origin,target??undefined);
 if(!value)return response;
 const noindex=review||websiteNoindex(route)||!value.metadata.indexable;
 if(noindex)headers.set('X-Robots-Tag',review?'noindex, nofollow, noarchive':'noindex, follow');
 headers.set('Cache-Control',value.status===200?'no-cache':'no-store');
 if(value.status===503)headers.set('Retry-After','60');
 const metadata=noindex?{...value.metadata,indexable:false,structured:[]}:value.metadata;
 return new Response(head?null:applyWebsiteMetadata(await response.text(),metadata,value.canonical,false,value.copy),{status:value.status,headers});
}
