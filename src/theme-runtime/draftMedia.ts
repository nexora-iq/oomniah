import {activeThemeDefinitions} from '../theme-management/definitions.ts';

export const supportsGiftDraft=(slug?:string)=>activeThemeDefinitions.some(theme=>theme.slug===slug);

export function previewBlob(base64:string,type:string){
 const bytes=Uint8Array.from(atob(base64),char=>char.charCodeAt(0));
 return new Blob([bytes],{type});
}

export function previewSongUrl(input:string,stored=false){
 try{
  const url=new URL(input.trim());
  if(url.protocol!=='https:'||url.username||url.password||url.port)return '';
  if(stored&&/^[a-z]{20}\.supabase\.co$/.test(url.hostname)&&/^\/storage\/v1\/object\/public\/songs\/.+\.mp3$/i.test(url.pathname)){
   return url.href;
  }
  const host=url.hostname;
  const parts=url.pathname.split('/').filter(Boolean);
  const id=host==='youtu.be'?parts[0]:['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(host)
   ?(url.pathname==='/watch'?url.searchParams.get('v'):['shorts','embed','live','v'].includes(parts[0])?parts[1]:null):null;
  return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?'https://www.youtube.com/watch?v='+id:'';
 }catch{return '';}
}
