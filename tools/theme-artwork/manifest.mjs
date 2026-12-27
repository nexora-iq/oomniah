import {writeFile,stat} from 'node:fs/promises';
import {LAUNCH_THEMES} from '../../src/theme-management/displayNames.ts';
import {launchArtwork} from '../../src/theme-management/launchArtwork.ts';

const sources={
 'them-1-hello-kitty':['v4/src/kitty-rig.js','v4/src/theme-render.js','v4/assets/props/rose-bouquet.png','v4/assets/props/petal-pink.png'],
 'them-2-kitty-box':['v6-1/src/kitty-rig.js','v6-1/src/box-kitty-motion.js','v6-1/assets/box/closed.webp','v6-1/assets/props/letter-closed.webp'],
 'them-9-wenter-wendow-final':['v4-5/src/render.js','v4-5/src/core.js','v4-5/assets/rain-poster.webp','v4-5/assets/condensation.webp'],
 'them-3-mekasa':['v2/src/scarf.js','v2/assets/scarf.webp','v2/assets/sunset.webp'],
 'them-8-love-me1':['v4/assets/pose-present.webp','v4/assets/pose-hug.webp'],
 'them-6-happy-birthday':['Images/1.png','Images/balloon1.png','Images/balloon2.png','Images/hat.png','Images/heart_letter.png','original-upgrade/src/markup.html'],
 'them-5-stars':['original-upgrade/src/sky.js'],
 'them-4-kromi':['final-handoff/assets/device.webp','final-handoff/assets/duo-frame.webp'],
 'them-10-arrow-letter':['v1/src/artwork.js','v1/src/pixel-cat.js','v1/assets/grain.png'],
};
const sizes={catalog:[1080,800],share:[1200,630]};
const rows=[];
for(const [slug,info] of Object.entries(LAUNCH_THEMES)){
 const artwork=launchArtwork(slug),base='public/themes/'+slug+'/';
 const images={};
 for(const [type,filename] of Object.entries({catalog:artwork.cover,share:artwork.share})){
  images[type]={path:'public'+filename,width:sizes[type][0],height:sizes[type][1],bytes:(await stat('public'+filename)).size};
 }
 const files=sources[slug].map(path=>base+path);
 for(const file of files)await stat(file);
 rows.push({slug,name:info.name,release:info.release,images,sources:files,
  brand:'public/brand/v1/wordmark-'+(['them-9-wenter-wendow-final','them-3-mekasa','them-5-stars'].includes(slug)?'white':'red')+'.png',
  rights:'لم يظهر مستند مستقل يثبت حق الاستخدام التجاري لأصول الرسوم في المجلدات التي تمت مراجعتها.'});
}
await writeFile('tools/theme-artwork/manifest.json',JSON.stringify({revision:'v1',items:rows},null,2)+'\n');
const tags=(kind,info)=>`<figure><a href="${info.path.replace(/^public/,'')}"><img src="${info.path.replace(/^public/,'')}" width="${info.width}" height="${info.height}" alt="${kind}"></a><figcaption>${kind} · <bdi>${info.width}×${info.height}</bdi> · ${(info.bytes/1024).toFixed(1)} KiB</figcaption></figure>`;
const html=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><title>مراجعة صور كتالوج أمنية</title><link rel="stylesheet" href="/brand/v1/fonts.css"><style>
*{box-sizing:border-box}
body{margin:0;background:#f8f6f5;color:#171717;font-family:"IBM Plex Sans Arabic",sans-serif}
main{width:min(100% - 32px,1120px);margin:auto;padding:28px 0 46px}
header img{width:125px;height:auto}
h1,h2{font-family:Cairo,sans-serif}
article{border:1px solid #e8dfde;border-radius:20px;padding:24px;margin-top:18px;background:#fff}
h2{font-size:clamp(20px,4vw,27px);margin:0 0 8px}
.both{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:14px}
figure{margin:0;min-width:0}figure img{display:block;width:100%;height:auto;border-radius:11px;background:#f8f6f5}
figcaption{padding:10px 0;color:#5e4d4e}
a{color:#b0132b}
small{display:block;margin:4px 0 15px;color:#614f50}
@media(max-width:620px){article{padding:12px}.both{gap:7px}figcaption{font-size:.77rem}small{font-size:.72rem}}
</style><main><header><img src="/brand/v1/wordmark-red.svg" alt="أمنية"><h1>صور ثيمات الإطلاق</h1><a href="/themes">فتح الكتالوج المحلي</a></header>${rows.map(info=>`<article><h2>${info.name}</h2><small dir="ltr">${info.slug} · ${info.release}</small><div class="both">${tags('بطاقة الكتالوج',info.images.catalog)}${tags('صورة المشاركة',info.images.share)}</div></article>`).join('')}</main></html>`;
await writeFile('tools/theme-artwork/review.html',html);
console.log('18 artwork entries verified; review board and manifest written.');
