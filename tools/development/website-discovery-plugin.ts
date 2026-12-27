import type {IncomingMessage,ServerResponse} from 'node:http';
import type {Plugin} from 'vite';
import {readFile} from 'node:fs/promises';
import {discoveryDocument,privateWebsiteMetadata,isPrivateWebsitePage,isPublicWebsitePage,needsWebsiteCatalog,readWebsiteRpc,setPrivateWebsiteHeaders,websiteAssetPath,websiteDocument,websiteNoindex,missingWebsitePage} from '../../server/website-cms/discovery.ts';
import {applyWebsiteMetadata} from '../../server/website-cms/metadata.ts';
import {ARROW_ART,ARROW_NAME,ARROW_REVIEW_PATH} from '../../src/theme-management/displayNames.ts';
import {defaultSite} from '../../src/website-cms/content.ts';
import {isOwnerReviewSupabaseOrigin} from '../../src/development/local-supabase.ts';

let rpcReader:ReturnType<typeof readWebsiteRpc>|undefined;
function localWebsiteRead(){
 const origin=process.env.VITE_SUPABASE_URL,key=process.env.VITE_SUPABASE_ANON_KEY;
 return origin&&isOwnerReviewSupabaseOrigin(origin)&&key?(rpcReader??=readWebsiteRpc(origin,key)):undefined;
}

export function websiteDiscoveryPlugin():Plugin{
 function middleware(req:IncomingMessage,res:ServerResponse,next:()=>void){
  if(req.method!=='GET'&&req.method!=='HEAD')return next();
  const host=req.headers.host;
  if(!host||! /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host))return next();
  const url=new URL(req.url??'/', 'http://'+host);
  if(url.origin!=='http://'+host)return next();
  if(url.pathname==='/__preview/theme-artwork'&&process.env.OOMNIAH_LOCAL_READY==='1'){
   const headers=new Headers({'Content-Type':'text/html; charset=utf-8'});
   setPrivateWebsiteHeaders(headers);
   for(const [key,value] of headers)res.setHeader(key,value);
   void readFile(new URL('../theme-artwork/review.html',import.meta.url),'utf8')
    .then(html=>res.end(req.method==='HEAD'?undefined:html))
    .catch(()=>{res.statusCode=404;res.end();});
   return;
  }
  const devAsset=/^\/(?:src\/|node_modules\/|@)/.test(url.pathname);
  if(!devAsset&&isPrivateWebsitePage(url.pathname)){
   const headers=new Headers();
   setPrivateWebsiteHeaders(headers);
   for(const [key,value] of headers)res.setHeader(key,value);
   const writeHead=res.writeHead.bind(res);
   res.writeHead=function(code,...args:unknown[]){
    const explicit=typeof args[0]==='string'?args[1]:args[0];
    if(explicit&&typeof explicit==='object'&&!Array.isArray(explicit)){
     for(const key of Object.keys(explicit))if(headers.has(key))delete (explicit as Record<string,unknown>)[key];
    }
    for(const [key,value] of headers)res.setHeader(key,value);
    return Reflect.apply(writeHead,res,[code,...args]);
   } as typeof res.writeHead;
  }
  if(['/sitemap.xml','/robots.txt'].includes(url.pathname)){
   void discoveryDocument(url,localWebsiteRead()).then(async response=>{
    if(!response)return next();
    res.statusCode=response.status;
    for(const [key,value] of response.headers)res.setHeader(key,value);
    res.end(req.method==='HEAD'?undefined:await response.text());
   }).catch(()=>{res.statusCode=503;res.end();});
   return;
  }
  if(devAsset||url.pathname.endsWith('.html'))return next();
  if(websiteAssetPath(url.pathname)){
   const write=res.writeHead.bind(res),end=res.end.bind(res);
   let rejectHtml=false;
   res.writeHead=function(code,...args:unknown[]){
    const explicit=typeof args[0]==='string'?args[1]:args[0];
    const type=explicit&&!Array.isArray(explicit)&&typeof explicit==='object'?(explicit as Record<string,unknown>)['Content-Type']:undefined;
    rejectHtml=code===200&&String(type??res.getHeader('Content-Type')??'').includes('text/html')&&!url.pathname.endsWith('.html');
    if(rejectHtml){
     res.removeHeader('Content-Length');res.removeHeader('ETag');res.setHeader('Content-Type','text/plain; charset=utf-8');
     return write(404);
    }
    return Reflect.apply(write,res,[code,...args]);
   } as typeof res.writeHead;
   res.end=function(...args:unknown[]){
    if(!res.headersSent)res.writeHead(res.statusCode);
    return rejectHtml?end():Reflect.apply(end,res,args);
   } as typeof res.end;
   return next();
  }
  if(isPrivateWebsitePage(url.pathname))return next();
  if(!String(req.headers.accept||'').includes('text/html')&&req.headers.accept!=='*/*'&&req.headers.accept)return next();
  void (async()=>{
   const candidate=isPublicWebsitePage(url.pathname);
   const read=localWebsiteRead();
   const [site,catalog]=candidate?await Promise.all([read?.('oomniah_website_public_v2'),
    needsWebsiteCatalog(url.pathname)||['/','/themes'].includes(url.pathname)?read?.('oomniah_website_showcase_v1'):undefined]):[];
   const data=candidate?websiteDocument(url.pathname,site??{content:defaultSite},catalog,url.origin):null;
   if(!data||websiteNoindex(url)||!data.metadata.indexable)res.setHeader('X-Robots-Tag','noindex, follow');
   if(!data||data.status!==200){
    const status=data?.status??404;
    if(status===503)res.setHeader('Retry-After','60');
    const write=res.writeHead.bind(res);
    res.writeHead=function(code,...args:unknown[]){return Reflect.apply(write,res,[code===200?status:code,...args]);} as typeof res.writeHead;
   }
   next();
  })().catch(next);
 }
 return {name:'oomniah-website-discovery',configureServer(server){server.middlewares.use(middleware);},
  async transformIndexHtml(html,context){
   const path=ARROW_REVIEW_PATH;
   const request=context.originalUrl?.split('?')[0];
   const address=context.server?.httpServer?.address();
   if(!request||!address||typeof address==='string')return;
   const origin='http://127.0.0.1:'+address.port;
   const url=new URL(context.originalUrl??request,origin),clean=url.pathname;
   if(clean===path)return applyWebsiteMetadata(html,{title:ARROW_NAME+' | أمنية',description:ARROW_ART.description,
    image:new URL(ARROW_ART.share,origin).href},'',true);
   if(isPrivateWebsitePage(clean)){
    const source=process.env.VITE_SUPABASE_URL,key=process.env.VITE_SUPABASE_ANON_KEY;
    const metadata=await privateWebsiteMetadata(clean,origin,source&&key&&isOwnerReviewSupabaseOrigin(source)?{origin:source,key}:undefined);
    return applyWebsiteMetadata(html,metadata,'',true);
   }
   if(!isPublicWebsitePage(clean))return applyWebsiteMetadata(html,missingWebsitePage,'',true);
   const read=localWebsiteRead();
   const [site,catalog]=await Promise.all([read?.('oomniah_website_public_v2'),
    needsWebsiteCatalog(clean)||clean==='/'||clean==='/themes'?read?.('oomniah_website_showcase_v1'):undefined]);
   const value=websiteDocument(clean,site??{content:defaultSite},catalog,origin);
   if(value){
    const metadata=websiteNoindex(url)?{...value.metadata,indexable:false,structured:[]}:value.metadata;
    return applyWebsiteMetadata(html,metadata,value.canonical,false,value.copy);
   }
  },
  configurePreviewServer(server){server.middlewares.use(middleware);}};
}
