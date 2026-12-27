import {runtimeId} from '../theme-management/runtimeSlots.ts';
import {KITTY_THEME} from './policy.ts';
import {approvedThemeRelease} from '../theme-management/displayNames.ts';

const releases=(import.meta.env?.VITE_KITTY_BOX_V61_VERSIONS??'').split(',')
 .map((id:string)=>id.trim().toLowerCase()).filter((id:string)=>runtimeId.test(id));

export function isKittyBoxV61(slug:string|undefined,version?:string,release?:string){
 return slug===KITTY_THEME&&(approvedThemeRelease(slug,release)||(typeof version==='string'&&releases.includes(version.toLowerCase())));
}

export function hasKittyBoxV61Release(slug:string|undefined){
 return slug===KITTY_THEME&&releases.length>0;
}

export function isKittyBoxV61Review(slug:string|undefined){
 return slug===KITTY_THEME&&import.meta.env?.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
}
