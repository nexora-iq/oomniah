import {useEffect} from 'react';

export default function PwaIdentity({kind}:{kind:'manifest'|'admin'|'agent'}){
 useEffect(()=>{
  const manifest=document.createElement('link');
  manifest.rel='manifest';
  manifest.href='/pwa/'+kind+'.webmanifest';
  const icon=document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  const title=document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
  const privateApp=kind!=='manifest';
  if(icon)icon.href=kind==='admin'?'/pwa/admin-red-v2-apple.png':'/pwa/'+(privateApp?kind+'-':'')+'apple-180.png';
  if(title)title.content=kind==='admin'?'إدارة أمنية':kind==='agent'?'وكيل أمنية':'أمنية';
  document.head.append(manifest);
  return()=>{
   manifest.remove();
   if(icon)icon.href='/pwa/apple-180.png';
   if(title)title.content='أمنية';
  };
 },[kind]);
 return null;
}
