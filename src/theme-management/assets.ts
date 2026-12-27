import {runtimeExtension,runtimeId,runtimeKey,runtimeSlots,type RuntimeAssets,type RuntimeSlot} from './runtimeSlots.ts';
import {hasHelloKittyV4Release} from '../theme-runtime/helloKittyRelease';
import {hasKittyBoxV61Release} from '../theme-runtime/kittyBoxRelease';
import {launchArtwork} from './launchArtwork.ts';

export function runtimeAssetUrls(surface:'gift'|'preview',key:string,manifest:unknown):RuntimeAssets {
 if(!manifest||typeof manifest!=='object'||!runtimeKey.test(key))return {};
 const {version,slots}=manifest as {version?:unknown;slots?:unknown};
 if(typeof version!=='string'||!runtimeId.test(version)||!Array.isArray(slots))return {};
 const endpoint=themeAssetEndpoint();
 if(!endpoint)return {};
 return Object.fromEntries(runtimeSlots.filter(slot=>slots.includes(slot)).map(slot=>[
  slot,endpoint+'/runtime.'+runtimeExtension(slot)+'?'+new URLSearchParams({surface,key,version,slot}),
 ]));
}

export function draftAssetUrl(slot:RuntimeSlot,mime:string,content:string){
 const bytes=Uint8Array.from(atob(content),char=>char.charCodeAt(0));
 return URL.createObjectURL(new Blob([bytes],{type:mime}))+'#preview.'+runtimeExtension(slot);
}

function themeAssetEndpoint(){
 const endpoint=new URL(import.meta.env.VITE_THEME_ASSETS_API||'/functions/v1/theme-assets',location.origin);
 if(endpoint.username||endpoint.password||endpoint.search||endpoint.hash||
    (endpoint.origin!==location.origin&&(endpoint.protocol!=='https:'||(!/^[a-z]{20}\.supabase\.co$/.test(endpoint.hostname)||endpoint.hostname==='oqrjziudqmjkvgxydwwc.supabase.co'))))return null;
 return endpoint.href.replace(/\/$/,'');
}
export function themeCoverUrl(theme:{slug?:string;cover_id?:string|null;img_url?:string|null}){
 const endpoint=theme.cover_id&&themeAssetEndpoint();
 if(endpoint)return endpoint+'/cover?'+new URLSearchParams({id:theme.cover_id!});
 const launch=launchArtwork(theme.slug);
 if(launch)return launch.cover;
 if(hasHelloKittyV4Release(theme.slug))return '/themes/them-1-hello-kitty/v4/assets/props/rose-bouquet.png';
 if(hasKittyBoxV61Release(theme.slug))return '/themes/them-2-kitty-box/v6-1/assets/box/closed.webp';
 return theme.img_url??undefined;
}
export async function uploadThemeAsset(token:string,revision:string,theme:string,kind:string,label:string,file:File){
 const endpoint=themeAssetEndpoint();
 if(!endpoint)throw Error('THEME_ASSET_UNAVAILABLE');
 const response=await fetch(endpoint+'/upload',{method:'POST',headers:{
  Authorization:'Bearer '+token,'Content-Type':file.type,'x-theme-id':theme,'x-theme-kind':kind,
  'x-theme-label':encodeURIComponent(label),'x-authority-revision':revision,
 },body:file,cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(30000)});
 const result=await response.json();
 if(!response.ok||typeof result.id!=='string')throw Error(result.error??'THEME_ASSET_UNAVAILABLE');
 return result.id as string;
}
