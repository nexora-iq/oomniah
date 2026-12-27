export type QrDesign={version:1;frame:'square'|'heart'|'circle'|'soft';modules:'square'|'dots'|'rounded';eyes:'square'|'rounded'|'circle';foreground:string;background:string;center:'none'|'heart'|'logo';border?:'none'|'soft'|'gold'|'ribbon';caption?:string;transparent?:boolean};
export const defaultQrDesign:QrDesign={version:1,frame:'square',modules:'square',eyes:'square',foreground:'#111111',background:'#ffffff',center:'none'};
export const qrPreviewValue='https://example.invalid/oomniah/qr-preview';
export const unreadableQr='هذا التصميم قد يصعب قراءته بالكاميرا. يرجى تعديل الألوان أو اختيار تصميم آخر.';
export const qrDesignKey=(d:QrDesign)=>JSON.stringify([d.version,d.frame,d.modules,d.eyes,d.foreground.toLowerCase(),d.background.toLowerCase(),d.center,d.border,d.caption,d.transparent]);
export const qrPalette=[['الأسود','#111111'],['الأحمر','#b71935'],['الوردي','#b91c5d'],['الأزرق','#1e40af'],['البنفسجي','#6b21a8'],['الذهبي','#806000']] as const;
export function luminance(hex:string){if(!/^#[\da-f]{6}$/i.test(hex))return NaN;const rgb=[1,3,5].map(at=>parseInt(hex.slice(at,at+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];}
export function qrContrast(design:QrDesign){const fg=luminance(design.foreground),bg=luminance(design.background);return bg>=.5&&fg<bg?(bg+.05)/(fg+.05):0;}
