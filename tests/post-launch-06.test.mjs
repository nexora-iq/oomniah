import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import worker from '../cloudflare/worker.ts';
import {defaultSite,socialDefaults} from '../src/website-cms/content.ts';
import {previewSlugs} from '../src/theme-management/previewPaths.ts';
import {analyticsRoute} from '../src/website-cms/analyticsScope.ts';

const origin='https://oomniah.com';
const build='abcdef0123456789abcdef01';
const imageTag='bcedef0123456789abcdef01bcedef01';
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const catalog={themes:Object.values(previewSlugs).map(slug=>({id:slug,slug,name:slug,available:true,enabled:true,fee_iqd:0})),
 plans:[{code:'permanent',amount_iqd:17000}]};
const site={version:'fixture',content:{...defaultSite,appearance:'christmas',editorial:{testimonials:[
 {name:'',quote:'نص اختبار ظاهر <script> &',visible:true,featured:true},
 {name:'مخفي',quote:'HIDDEN-MARKER',visible:false},
 {name:'مؤرشف',quote:'ARCHIVED-MARKER',visible:true,archived:true},
 {name:'غير مصرح',quote:'UNAPPROVED-MARKER',visible:true,approved_real:false},
]}},linked_accounts:socialDefaults};
const giftId='abcdefghijklmnopqrst';
const alias='AbcDef456789';

test('Cloudflare sharing, indexing, and first response',async t=>{
 let published=site;
 t.mock.method(globalThis,'fetch',async (request,options)=>{
  const rpc=new URL(request).pathname.split('/').at(-1);
  if(rpc==='oomniah_website_public_v2')return Response.json(published);
  if(rpc==='oomniah_website_showcase_v1')return Response.json(catalog);
  if(rpc==='oomniah_gift_share_v1'){
   const {p_short_id:id,p_route:route}=JSON.parse(options.body);
   if(id==='historical')return Response.json({available:true,theme_slug:route});
   if(id!==giftId&&id!==alias)return Response.json(null);
   return Response.json({available:true,theme_slug:previewSlugs.rain,
    recipient_name:'RECIPIENT-MARKER',sender_name:'SENDER-MARKER',message:'MESSAGE-MARKER',images:['IMAGE-MARKER'],
   });
  }
  assert.fail('Unexpected RPC '+rpc);
 });
 const env={OOMNIAH_CLOUDFLARE_ENABLED:'true',SUPABASE_PUBLIC_KEY:'test',
  ASSETS:{fetch:async request=>{
   const path=new URL(request.url).pathname;
   if(path==='/pwa/version.json')return Response.json({build});
   if(path==='/index.html')return new Response(html);
   if(request.method==='HEAD'&&/^\/(brand|official)\/.+\.(png|jpg)$/.test(path))
    return new Response(null,{headers:{ETag:'"'+imageTag+'"'}});
   if(path==='/website-analytics.html'||path==='/website-analytics.js')return new Response('analytics fixture');
   return new Response(null,{status:404});
  }},
 };
 const get=(path,host=origin)=>worker.fetch(new Request(host+path),env);
 const analyticsFrame=await get('/website-analytics.html','https://www.oomniah.com');
 assert.equal(analyticsFrame.status,200);
 assert.equal(analyticsFrame.headers.get('Content-Security-Policy'),'frame-ancestors '+origin);
 assert.match(analyticsFrame.headers.get('X-Robots-Tag'),/noindex/);
 assert.equal((await get('/themes?q=gift','https://www.oomniah.com')).headers.get('Location'),origin+'/themes?q=gift');
 const meta=(body,name)=>body.match(new RegExp('<meta (?:name|property)="'+name+'" content="([^"]*)"'))?.[1];
 const home=await (await get('/')).text();
 assert.equal(meta(home,'og:image'),origin+'/brand/v1/share.jpg?v='+imageTag);
 assert.equal(meta(home,'og:image:type'),'image/jpeg');
 assert.match(home,/html:has\(#root:not\(\[data-mounted\]\)\)\{background:#101c31/);
 assert.match(home,/"appearance":"christmas"/);
 assert.match(home,/<blockquote>نص اختبار ظاهر &lt;script&gt; &amp;<\/blockquote>/);
 assert.doesNotMatch(home,/HIDDEN-MARKER|ARCHIVED-MARKER|UNAPPROVED-MARKER/);
 assert.match(home,new RegExp('favicon\\.ico\\?v='+build));
 const reviewResponse=await get('/reviews');
 assert.equal(reviewResponse.headers.get('X-Robots-Tag'),null);
 assert.match(await reviewResponse.text(),/<h1>آراء من عاشوا التجربة<\/h1>/);
 const sitemap=await (await get('/sitemap.xml')).text();
 assert.match(sitemap,/<loc>https:\/\/oomniah.com\/reviews<\/loc>/);
 assert.doesNotMatch(sitemap,/\/preview\/|\/p\/|\/control\/|\/account\//);
 const prices=await (await get('/prices')).text();
 assert.match(prices,/17,000 دينار عراقي/);

 for(const [path,host] of [['/gift-fill',origin],['/agent/join','https://agent.oomniah.com']]){
  const response=await get(path+'?token=PRIVATE-MARKER',host);
  const body=await response.text();
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.match(response.headers.get('X-Robots-Tag'),/noindex/);
  assert.equal(meta(body,'og:image'),origin+'/brand/v1/share.jpg?v='+imageTag);
  assert.equal(meta(body,'og:url'),host+path);
  assert.equal(meta(body,'og:image:secure_url'),meta(body,'og:image'));
  assert.equal(meta(body,'twitter:card'),'summary_large_image');
  assert.doesNotMatch(body,/PRIVATE-MARKER/);
 }

 const images=await Promise.all(Object.entries(previewSlugs).map(async ([name,slug])=>{
  const preview=await (await get('/p/'+name)).text();
  const long=await (await get('/preview/'+slug)).text();
  const response=await get('/themes/'+slug);
  const description=await response.text();
  const image=meta(preview,'og:image');
  assert.equal(image,meta(long,'og:image'));
  assert.equal(image,meta(description,'og:image'));
  assert.equal(meta(preview,'og:image:type'),'image/jpeg');
  assert.equal(meta(preview,'twitter:image'),image);
  assert.match(preview,/noindex, nofollow, noarchive/);
  assert.ok(description.includes('href="/p/'+name+'"'));
  const asset=await readFile(new URL('../public'+new URL(image).pathname,import.meta.url));
  assert.ok(asset.length<300_000);
  return image;
 }));
 assert.equal(new Set(images).size,Object.keys(previewSlugs).length);

 for(const path of ['/'+alias,'/g/'+giftId,'/'+previewSlugs.rain+'/'+giftId]){
  const response=await get(path);
  assert.match(response.headers.get('X-Robots-Tag'),/noindex/);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  const body=await response.text();
  assert.equal(meta(body,'og:image'),images[0]);
  assert.doesNotMatch(body,/RECIPIENT-MARKER|SENDER-MARKER|MESSAGE-MARKER|IMAGE-MARKER|oomniah-published-website/);
  assert.equal(meta(body,'og:url'),origin+path);
  assert.doesNotMatch(body,/<link rel="canonical"/);
 }
 const expired=await get('/g/expired');
 assert.match(expired.headers.get('X-Robots-Tag'),/noindex/);
 assert.equal(meta(await expired.text(),'og:image'),undefined);
 const historical=await get('/'+previewSlugs.scarf+'/historical');
 assert.equal(meta(await historical.text(),'og:image'),images[1]);
 assert.match((await get('/control/platform/website','https://admin.oomniah.com')).headers.get('X-Robots-Tag'),/noindex/);

 published={...site,content:{...site.content,appearance:'red',editorial:{testimonials:[]}}};
 assert.match(await (await get('/')).text(),/"appearance":"red"/);
 assert.match((await get('/reviews')).headers.get('X-Robots-Tag'),/noindex/);
 assert.doesNotMatch(await (await get('/sitemap.xml')).text(),/\/reviews/);
});

test('Cloudflare emits a single fingerprinted image for sharing crawlers',async t=>{
 const source='/brand/v1/share.jpg',fingerprint='/official/share-assets/1234567890abcdef12345678/share.jpg';
 t.mock.method(globalThis,'fetch',async input=>new URL(input).pathname.endsWith('oomniah_website_public_v2')?Response.json(site):Response.json(catalog));
 const env={OOMNIAH_CLOUDFLARE_ENABLED:'true',SUPABASE_PUBLIC_KEY:'test',ASSETS:{fetch:async request=>{
  const path=new URL(request.url).pathname;
  if(path==='/pwa/share-artwork.json')return Response.json({[source]:fingerprint});
  if(path==='/index.html')return new Response(html);
  if(path===fingerprint)return new Response('approved JPEG fixture',{headers:{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=31536000, immutable'}});
  return new Response(null,{status:404});
 }}};
 const body=await (await worker.fetch(new Request(origin+'/gift-fill?session=PRIVATE-MARKER',{headers:{'User-Agent':'facebookexternalhit/1.1'}}),env)).text();
 const tags=[...body.matchAll(/<meta property="og:image" content="([^"]*)"/g)];
 assert.deepEqual(tags.map(match=>match[1]),[origin+fingerprint]);
 assert.doesNotMatch(body,/PRIVATE-MARKER/);
 const image=await worker.fetch(new Request(tags[0][1]),env);
 assert.equal(image.headers.get('Content-Type'),'image/jpeg');
 assert.match(image.headers.get('Cache-Control'),/immutable/);
});

test('Analytics aliases share one public route and private paths are excluded',()=>{
 assert.deepEqual(analyticsRoute('/p/rain'),analyticsRoute('/preview/'+previewSlugs.rain));
 for(const path of ['/'+alias,'/g/'+giftId,'/vip/'+giftId,'/account','/control/platform/website']){
  assert.equal(analyticsRoute(path),undefined);
 }
});
