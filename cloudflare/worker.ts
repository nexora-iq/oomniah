import {cloudflareAdminOrigin,cloudflareAgentOrigin,cloudflareAnalyticsOrigin,cloudflareOrigin,cloudflareRecipientPath,cloudflareSiteOrigin,cloudflareWorkspaceOrigin,productionProjectRef,productionSupabaseOrigin,salesAssetPrefix} from '../src/routing/production.ts';
import {applyWebsiteMetadata} from '../server/website-cms/metadata.ts';
import {discoveryDocument,isPrivateWebsitePage,isPublicWebsitePage,missingWebsitePage,needsWebsiteCatalog,privateWebsiteMetadata,readWebsiteRpc,setPrivateWebsiteHeaders,websiteAssetPath,websiteDocument,websiteNoindex} from '../server/website-cms/discovery.ts';
import {defaultSite} from '../src/website-cms/content.ts';
import {withPublishedWebsite} from '../server/website-cms/bootstrap.ts';
import {createReportExportHandler} from '../server/reports/export.ts';
import {continuityDocument,continuityGatewayAllowed,continuityResponse} from '../netlify/edge-functions/_shared/recipient-continuity.ts';

type Binding={fetch(request:Request):Promise<Response>};
type Env={ASSETS:Binding;BROWSER?:{quickAction(kind:'pdf',input:object):Promise<Response>};SUPABASE_PUBLIC_KEY?:string;OOMNIAH_CLOUDFLARE_ENABLED?:string;OOMNIAH_RECIPIENT_CONTINUITY?:string};
const noCache={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const secured={...noCache,'X-Robots-Tag':'noindex, nofollow, noarchive'};
const customerEditAssetPrefix='/gift-edit-runtime/';
const unavailable=(status:number,error='GATEWAY_UNAVAILABLE')=>Response.json({error},{status,headers:secured});
const gateways=new Set(['authentication','agent-onboarding','manual-accounting-proofs','gift-recipient-open','gift-order-media','gift-link-media','customer-gift-fill','customer-gift-edit','campaign-media','theme-assets','website-assets','website-suggestions','website-account-reports','music-library','system-operations','push-config']);
const acceptedHeaders=['accept','authorization','content-type','range','x-music-meta','x-document-kind','x-application-token','x-file-name','x-pos-slug','x-request-id','x-account-id','x-authority-revision','x-campaign-id','x-communication-channel','x-fill-asset','x-fill-kind','x-issuance-account','x-link-id','x-media-id','x-media-kind','x-proof-purpose','x-sales-kind','x-target-user','x-theme-id','x-theme-kind','x-theme-label','x-website-label'];

let buildVersion:string|undefined;
async function assetVersion(assets:Binding){
 if(buildVersion)return buildVersion;
 try{
  const response=await assets.fetch(new Request(cloudflareSiteOrigin+'/pwa/version.json'));
  if(response.ok){
   const {build}=await response.json() as {build?:unknown};
   if(typeof build==='string'&&/^[a-f0-9]{24}$/.test(build))buildVersion=build;
  }
 }catch{/* Local and recovery builds can serve assets without a version suffix. */}
 return buildVersion;
}

const artworkVersions=new Map<string,string>();
const artworkManifests=new WeakMap<Binding,Promise<Record<string,string>>>();
function shareArtworkManifest(assets:Binding){
 let manifest=artworkManifests.get(assets);
 if(!manifest){
  manifest=(async()=>{
   try{
    const result=await assets.fetch(new Request(cloudflareSiteOrigin+'/pwa/share-artwork.json'));
    if(result.ok&&result.headers.get('Content-Type')?.includes('application/json'))return await result.json() as Record<string,string>;
   }catch{/* Use the approved source in environments without a generated map. */}
   return {};
  })();
  artworkManifests.set(assets,manifest);
 }
 return manifest;
}
async function versionArtwork<T extends {image?:string}>(metadata:T,assets:Binding):Promise<T>{
 if(!metadata.image)return metadata;
 const url=new URL(metadata.image);
 if(url.origin!==cloudflareSiteOrigin||!/^\/(brand|official)\//.test(url.pathname))return metadata;
 const fingerprint=(await shareArtworkManifest(assets))[url.pathname];
 if(typeof fingerprint==='string'&&/^\/official\/share-assets\/[a-f0-9]{24}\/[a-z0-9-]+\.jpg$/.test(fingerprint))
  return {...metadata,image:new URL(fingerprint,url.origin).href};
 let version=artworkVersions.get(url.pathname);
 if(!version){
  try{
   const asset=await assets.fetch(new Request(url.origin+url.pathname,{method:'HEAD'}));
   version=asset.ok?asset.headers.get('etag')?.match(/^"([a-f0-9]{16,64})"$/i)?.[1]:undefined;
   if(version)artworkVersions.set(url.pathname,version);
  }catch{/* The approved image URL remains usable without the asset tag. */}
 }
 if(version)url.searchParams.set('v',version);
 return {...metadata,image:url.href};
}

async function gateway(request:Request,url:URL,env:Env){
 if(!['GET','HEAD','POST','OPTIONS'].includes(request.method))return unavailable(405);
 const origin=request.headers.get('Origin');
 if((origin&&origin!==url.origin)||request.headers.get('Sec-Fetch-Site')==='cross-site'||request.method==='POST'&&origin!==url.origin)return unavailable(403);
 const name=/^\/functions\/v1\/([a-z-]+)(?:\/[a-zA-Z0-9._-]+)*\/?$/.exec(url.pathname)?.[1];
 if(!name)return unavailable(404);
 if(name==='recipient-diagnostics'){
  if(url.pathname!=='/functions/v1/recipient-diagnostics')return unavailable(404);
  if(request.method!=='POST')return unavailable(405);
  const reader=request.body?.getReader();if(!reader)return unavailable(400);
  const bytes=new Uint8Array(512);let offset=0;
  try{
   for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>bytes.length){await reader.cancel();return unavailable(413);}bytes.set(value,offset);offset+=value.length;}
   const data=JSON.parse(new TextDecoder().decode(bytes.subarray(0,offset)));
   if(!['read','opening','assets','audio'].includes(data.stage)||!['network','response','module','markup','style','assets','fonts','audio','activation'].includes(data.kind))return unavailable(400);
   console.warn(JSON.stringify({event:'recipient_issue',stage:data.stage,kind:data.kind,status:Number.isInteger(data.status)&&data.status>=0&&data.status<=599?data.status:undefined}));
   return new Response(null,{status:204,headers:noCache});
  }catch{return unavailable(400);}finally{reader.releaseLock();}
 }
 if(name==='admin-report-export'){
  if(url.pathname!=='/functions/v1/admin-report-export')return unavailable(404);
  if(url.origin!==cloudflareAdminOrigin||!env.SUPABASE_PUBLIC_KEY)return unavailable(403);
  const config:Record<string,string>={AUTH_WEB_ORIGIN:url.origin,AUTH_ENVIRONMENT:'approved-production',OOMNIAH_PRODUCTION_PROJECT_REF:productionProjectRef,SUPABASE_URL:productionSupabaseOrigin,SUPABASE_ANON_KEY:env.SUPABASE_PUBLIC_KEY};
  return createReportExportHandler(key=>config[key],{
   async asset(path){const r=await env.ASSETS.fetch(new Request(url.origin+path));return r.ok?new Uint8Array(await r.arrayBuffer()):null;},
   async pdf(html){
    if(!env.BROWSER)throw Error('REPORT_PDF_RENDERER_UNAVAILABLE');
    const r=await env.BROWSER.quickAction('pdf',{html,pdfOptions:{printBackground:true,preferCSSPageSize:true},rejectRequestPattern:['^https?://']});
    if(!r.ok)throw Error('REPORT_PDF_RENDERER_UNAVAILABLE');
    return new Uint8Array(await r.arrayBuffer());
   },
  })(request);
 }
 if(!gateways.has(name)||name==='push-config'&&url.pathname.replace(/\/$/,'')!=='/functions/v1/push-config')return unavailable(404);
 const length=Number(request.headers.get('Content-Length')??0);
 if(!Number.isSafeInteger(length)||length<0||length>24*1024*1024)return unavailable(413);
 const headers=new Headers({Origin:url.origin});
 for(const name of acceptedHeaders){const value=request.headers.get(name);if(value!==null)headers.set(name,value);}
 const timeout=new AbortController();
 // Keep uploads and streaming recipients on their existing budgets. Bound the interactive JSON reads.
 const interactiveRead=name==='authentication'&&url.pathname.endsWith('/session')||
  name==='customer-gift-fill'&&/\/(?:status|delivery)$/.test(url.pathname)||
  name==='agent-onboarding'&&/\/enrollment\/(?:open|age|status)$/.test(url.pathname);
 const timer=interactiveRead?setTimeout(()=>timeout.abort(),12000):undefined;
 const started=Date.now();
 const operation=name==='customer-gift-fill'&&/\/(status|delivery|publish|upload|save|recover|remove)$/.test(url.pathname)?
  url.pathname.slice(url.pathname.lastIndexOf('/')+1):undefined;
 const logFailure=(status:number)=>console.warn(JSON.stringify({
  event:'gateway_upstream_failure',service:name,operation,status,milliseconds:Date.now()-started,
 }));
 try{
  const target=new URL(url.pathname+url.search,productionSupabaseOrigin);
  const upstream=await fetch(target,{method:request.method,headers,body:request.method==='POST'?request.body:null,
   redirect:'error',signal:interactiveRead?timeout.signal:undefined});
  if(upstream.status>=500||upstream.status===429)logFailure(upstream.status);
  const outgoing=new Headers(upstream.headers);
  for(const name of ['set-cookie','server','location','content-length','content-encoding','access-control-allow-origin'])outgoing.delete(name);
  for(const [name,value] of Object.entries(noCache))outgoing.set(name,value);
  if(url.pathname==='/functions/v1/music-library/theme-preview.png'&&upstream.ok&&
    !request.headers.has('authorization')&&!url.searchParams.has('draft')&&upstream.headers.get('Cache-Control')==='public, max-age=86400')
   outgoing.set('Cache-Control','public, max-age=86400');
  return new Response(upstream.body,{status:upstream.status,headers:outgoing});
 }catch{
  const status=timeout.signal.aborted?504:502;
  logFailure(status);
  return unavailable(status,status===504?'GATEWAY_UPSTREAM_TIMEOUT':'GATEWAY_UPSTREAM_UNAVAILABLE');
 }finally{clearTimeout(timer);}
}

export default {async fetch(request:Request,env:Env){
 const url=new URL(request.url),path=url.pathname,head=request.method==='HEAD';
 if(url.origin===cloudflareAnalyticsOrigin){
  if((head||request.method==='GET')&&env.OOMNIAH_CLOUDFLARE_ENABLED==='true'&&
     (path==='/website-analytics.html'||path==='/website-analytics.js')){
   const asset=await env.ASSETS.fetch(request);
   const headers=new Headers(asset.headers);
   for(const [name,value] of Object.entries(secured))headers.set(name,value);
   headers.set('Content-Security-Policy',"frame-ancestors "+cloudflareSiteOrigin);
   return new Response(asset.body,{status:asset.status,headers});
  }
  return new Response(null,{status:308,headers:{Location:cloudflareSiteOrigin+path+url.search,...secured}});
 }
 if(!cloudflareOrigin(url.origin)||env.OOMNIAH_CLOUDFLARE_ENABLED!=='true')return unavailable(503);
 const continuity=env.OOMNIAH_RECIPIENT_CONTINUITY==='enabled';
 if(path.startsWith('/functions/'))return continuity&&!continuityGatewayAllowed(request)?unavailable(503):gateway(request,url,env);
 if(continuity){const maintenance=continuityResponse(request);if(maintenance)return maintenance;}
 if(request.method!=='GET'&&!head)return unavailable(405);
 const directAssets=path.startsWith(salesAssetPrefix)?{prefix:salesAssetPrefix,origin:cloudflareAdminOrigin}:
  path.startsWith(customerEditAssetPrefix)?{prefix:customerEditAssetPrefix,origin:cloudflareSiteOrigin}:undefined;
 if(directAssets){
  const assetPath=path.slice(directAssets.prefix.length);
  const filename=/^(?:[a-f0-9]{24}\/)?([-\w][.\w-]*\.(?:m?js|css|woff2?|ttf|wasm))$/i.exec(assetPath)?.[1];
  if(url.origin!==directAssets.origin||!filename)return unavailable(404);
  const assetUrl=new URL('/assets/'+filename+url.search,url);
  const asset=await env.ASSETS.fetch(new Request(assetUrl,request));
  if(asset.ok||asset.status===304)return asset;
  const headers=new Headers(asset.headers);
  for(const [name,value] of Object.entries(secured))headers.set(name,value);
  return new Response(asset.body,{status:asset.status,headers});
 }
 if(path.startsWith('/.netlify/')||/^\/__(?:preview|developer)(?:\/|$)/.test(path))return unavailable(404);
 if(path==='/website-analytics.html'&&url.origin===cloudflareSiteOrigin)return env.ASSETS.fetch(request);
 const manifestOrigin=path==='/pwa/admin.webmanifest'?cloudflareAdminOrigin:path==='/pwa/agent.webmanifest'?cloudflareAgentOrigin:path==='/pwa/manifest.webmanifest'?cloudflareSiteOrigin:undefined;
 if(manifestOrigin&&url.origin!==manifestOrigin)return unavailable(404);
 const workspace=cloudflareWorkspaceOrigin(path);
 if(workspace&&workspace!==url.origin)return new Response(null,{status:307,headers:{Location:workspace+path+url.search,...secured}});
 if(path==='/'&&url.origin!==cloudflareSiteOrigin)return new Response(null,{status:302,headers:{Location:url.origin+'/app',...secured}});
 if(url.origin!==cloudflareSiteOrigin&&(path==='/robots.txt'||path==='/sitemap.xml'))return new Response(head||path!=='/robots.txt'?null:'User-agent: *\nDisallow: /\n',{status:path==='/robots.txt'?200:404,headers:{...secured,'Content-Type':'text/plain; charset=utf-8'}});
 if(!workspace&&url.origin!==cloudflareSiteOrigin&&(isPublicWebsitePage(path)||cloudflareRecipientPath(path)))return new Response(null,{status:307,headers:{Location:cloudflareSiteOrigin+path+url.search,...secured}});
 const source=env.SUPABASE_PUBLIC_KEY?{origin:productionSupabaseOrigin,key:env.SUPABASE_PUBLIC_KEY}:undefined;
 const read=source?readWebsiteRpc(source.origin,source.key):undefined;
 const discovery=await discoveryDocument(new URL(path,cloudflareSiteOrigin),read);
 if(discovery)return head?new Response(null,{status:discovery.status,headers:discovery.headers}):discovery;
 if(/^\/(?:assets|audio|brand|official|qr|pwa|theme-runtime)\//.test(path)||websiteAssetPath(path)){
  const asset=await env.ASSETS.fetch(request);
  if(manifestOrigin){
   const headers=new Headers(asset.headers);
   headers.set('Content-Type','application/manifest+json');
   headers.set('Cache-Control','no-cache');
   return new Response(asset.body,{status:asset.status,headers});
  }
  return asset;
 }
 if(/^\/themes\/[^/]+\//.test(path)&&!isPublicWebsitePage(path)){
  const asset=await env.ASSETS.fetch(request);
  if(asset.ok&&!asset.headers.get('Content-Type')?.includes('text/html'))return asset;
  if(asset.ok&&path.endsWith('.html')){const headers=new Headers(asset.headers);setPrivateWebsiteHeaders(headers);return new Response(asset.body,{status:asset.status,headers});}
 }
 const [document,version]=await Promise.all([
  env.ASSETS.fetch(new Request(new URL('/index.html',url),{method:request.method})),
  head?undefined:assetVersion(env.ASSETS),
 ]);
 let body=head?'':(await document.text()).replace(/href="(\/brand\/v1\/favicon\.(?:ico|svg)|\/pwa\/apple-180\.png)"/g,
  (tag,icon:string)=>version?`href="${icon}?v=${version}"`:tag);
 const directEntry=url.origin===cloudflareAdminOrigin&&/^\/workspace\/sales(?:\/|$)/.test(path)?salesAssetPrefix:
  url.origin===cloudflareSiteOrigin&&/^\/gift-edit\/?$/.test(path)?customerEditAssetPrefix:undefined;
 if(directEntry){
  // This prefix is outside the service worker's static asset interceptor.
  body=body.replace(/((?:src|href)=")\/assets\/([-\w][.\w-]*\.(?:m?js|css))"/g,
   (_tag,attribute:string,filename:string)=>attribute+directEntry+(version?version+'/':'')+filename+'"');
 }
 const headers=new Headers({'Content-Type':'text/html; charset=utf-8'});
 if(url.origin!==cloudflareSiteOrigin||isPrivateWebsitePage(path)||continuityDocument(path)){
  setPrivateWebsiteHeaders(headers);
  const metadata=head?null:await privateWebsiteMetadata(path,cloudflareSiteOrigin,source);
  return new Response(metadata?applyWebsiteMetadata(body,await versionArtwork(metadata,env.ASSETS),'',true):null,{headers});
 }
 if(!isPublicWebsitePage(path)){
  setPrivateWebsiteHeaders(headers);
  return new Response(head?null:applyWebsiteMetadata(body,missingWebsitePage,'',true),{status:404,headers});
 }
 const clean=path.replace(/\/$/,'')||'/';
 const [site,catalog]=await Promise.all([read?.('oomniah_website_public_v2'),needsWebsiteCatalog(clean)||clean==='/'||clean==='/themes'?read?.('oomniah_website_showcase_v1'):undefined]);
 const page=websiteDocument(path,site??{content:defaultSite},catalog,cloudflareSiteOrigin,cloudflareSiteOrigin);
 if(!page)return unavailable(404);
 const noindex=websiteNoindex(url)||!page.metadata.indexable;
 if(noindex)headers.set('X-Robots-Tag','noindex, follow');
 headers.set('Cache-Control','no-store');
 if(page.status===503)headers.set('Retry-After','60');
 const metadata=head?page.metadata:await versionArtwork(noindex?{...page.metadata,indexable:false,structured:[]}:page.metadata,env.ASSETS);
 return new Response(head?null:withPublishedWebsite(applyWebsiteMetadata(body,metadata,page.canonical,false,page.copy),site),{status:page.status,headers});
}};
