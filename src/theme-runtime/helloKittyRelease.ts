import {runtimeId} from '../theme-management/runtimeSlots.ts';
import {approvedThemeRelease} from '../theme-management/displayNames.ts';

export const HELLO_KITTY_SLUG='them-1-hello-kitty';
export function isHelloKittyCinematic(slug:string|undefined,version?:string, configured=import.meta.env?.VITE_HELLO_KITTY_CINEMATIC_VERSION){
 return slug===HELLO_KITTY_SLUG&&typeof configured==='string'&&runtimeId.test(configured)&&version===configured;
}
const configuredV4=import.meta.env?.VITE_HELLO_KITTY_V4_VERSIONS;
function v4Versions(known:string|undefined){
 return (known??'').split(',').map(id=>id.trim().toLowerCase()).filter(id=>runtimeId.test(id));
}
export function hasHelloKittyV4Release(slug:string|undefined){
 return slug===HELLO_KITTY_SLUG&&v4Versions(configuredV4).length>0;
}
export function isHelloKittyV4(slug:string|undefined,version?:string,known=configuredV4){
 return slug===HELLO_KITTY_SLUG&&typeof version==='string'&&v4Versions(known).includes(version.toLowerCase());
}
export function usesHelloKittyV4(slug?:string,version?:string,release?:string){
 return slug===HELLO_KITTY_SLUG&&(approvedThemeRelease(slug,release)||isHelloKittyV4(slug,version));
}
export function isHelloKittyV4Review(slug:string|undefined){
 return slug===HELLO_KITTY_SLUG&&import.meta.env?.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
}
