import {isGiftPublicToken,isShortGiftToken} from '../../../src/issuance/giftToken.ts';
import {giftThemeCapabilities} from '../../../src/theme-management/definitions.ts';

const staticAsset = /^\/(?:assets|audio|brand|official|pwa|qr|theme-runtime|themes)\/.+\.(?:html|png|webp|svg|jpe?g|gif|ico|mp[34]|webm|avif|woff2?|ttf|css|m?js|json|webmanifest)$/i;
const rootAssets = new Set(['/favicon.ico','/favicon.svg','/icons.svg','/logo-oomniah5.jpg','/oomniah-logo.png','/oomniah-sw.js']);

export function continuityDocument(path:string){
 if(isShortGiftToken(path.slice(1).replace(/\/$/,'')))return true;
 const match=/^\/([a-z0-9_-]+)\/([A-Za-z0-9_-]+)\/?$/.exec(path);
 return Boolean(match&&isGiftPublicToken(match[2])&&(giftThemeCapabilities(match[1])||match[1]==='vip'||match[1]==='g'));
}

export function continuityGatewayAllowed(request:Request){
 const {pathname,searchParams}=new URL(request.url);
 if(/^\/functions\/v1\/gift-recipient-open(?:\/(?:challenge|open))?\/?$/.test(pathname))return request.method==='POST'||request.method==='OPTIONS';
 if(request.method!=='GET'&&request.method!=='HEAD')return false;
 if(pathname==='/functions/v1/music-library/gift.mp3')return true;
 if(/^\/functions\/v1\/gift-link-media\/read(?:\.mp3)?$/.test(pathname))return true;
 return /^\/functions\/v1\/theme-assets\/runtime\.[a-z0-9]+$/.test(pathname)&&
  searchParams.getAll('surface').length===1&&searchParams.get('surface')==='gift';
}

const maintenanceBody='<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>أمنية | صيانة مؤقتة</title><main><h1>أمنية تحت الصيانة مؤقتاً</h1><p>إذا وصلتك هدية، افتح رابطها الأصلي.</p></main></html>';

export function continuityResponse(request:Request):Response|null{
 if(request.method==='GET'||request.method==='HEAD'){
  const path=new URL(request.url).pathname;
  if(continuityDocument(path)||staticAsset.test(path)||rootAssets.has(path))return null;
 }
 const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow, noarchive',
  'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Retry-After':'60',
  'Content-Type':'text/html; charset=utf-8'};
 return new Response(request.method==='HEAD'?null:maintenanceBody,{status:503,headers});
}
