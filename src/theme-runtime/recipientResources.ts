import type {ResourceIssue,ThemeHost} from './recipientHost';
import {labelGiftReplay} from './replayLabel';

type Mount=(root:ShadowRoot,input:object,host:ThemeHost)=>()=>void;
type ThemeModule={mountGift?:Mount;mountKittyV4?:Mount};
const pendingMarkup=new Map<string,Promise<string>>();

function fetchMarkup(url:string,retry:boolean){
 const current=pendingMarkup.get(url);
 if(current&&!retry)return current;
 const pending=fetch(url,{signal:AbortSignal.timeout(12000),cache:retry?'reload':'default'}).then(response=>{
  if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))throw 'markup';
  return response.text();
 }).finally(()=>{if(pendingMarkup.get(url)===pending)pendingMarkup.delete(url);});
 pendingMarkup.set(url,pending);
 return pending;
}

export function mountRecipientResources(root:ShadowRoot,source:string,
 files:{js:string;css:string;html:string},input:object,host:ThemeHost,attempt:number,
 abort:AbortController,onError:(issue:ResourceIssue)=>void){
 const {signal}=abort;
 let dispose:undefined|(()=>void),current:ResourceIssue='module',expired=false;
 const moduleUrl=new URL(source+files.js,location.origin);
 // Failed ES module loads are cached by the browser for the life of this document.
 if(attempt)moduleUrl.searchParams.set('retry',String(attempt));
 const style=document.createElement('link');
 style.rel='stylesheet';style.href=source+files.css;
 if(attempt)style.href+='?retry='+attempt;
 const advance=()=>{completed++;host.entry?.progress(completed/4);};
 let completed=0;
 const css=new Promise<void>((resolve,reject)=>{
  style.onload=()=>{advance();resolve();};style.onerror=()=>reject('style');
 });
 // Shadow roots do not receive the application's scrollbar styles.
 const scrollbars=document.createElement('style');
 scrollbars.textContent='*{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}';
 root.replaceChildren(style,scrollbars);
 let timeout:number;
 const armTimeout=()=>{clearTimeout(timeout);timeout=window.setTimeout(()=>{expired=true;onError(current);},24000);};
 armTimeout();
 const js=import(/* @vite-ignore */ moduleUrl.href).then(value=>{advance();return value;}).catch(()=>Promise.reject('module')) as Promise<ThemeModule>;
 const html=fetchMarkup(source+files.html,Boolean(attempt)).then(markup=>{advance();return markup;})
  .catch(()=>Promise.reject('markup'));
 void Promise.all([js,html,css]).then(([module,markup])=>{
  if(signal.aborted||expired)return;
  const mount=module.mountGift??module.mountKittyV4;
  if(!mount)throw 'module';
  current='assets';
  const template=document.createElement('template');
  template.innerHTML=markup;
  for(const node of template.content.querySelectorAll('[src],[poster]')){
   for(const name of ['src','poster']){
    const value=node.getAttribute(name);
    if(value&&/^\.\.?\//.test(value))node.setAttribute(name,new URL(value,new URL(source,location.origin)).href);
   }
  }
  if(host.entry){
   for(const media of template.content.querySelectorAll('video,audio'))media.removeAttribute('autoplay');
   const animations=document.createElement('style');
   animations.textContent=':host([data-paused]) *, :host([data-paused]) *::before, :host([data-paused]) *::after{animation-play-state:paused!important}';
   root.append(animations);
  }
  root.append(template.content);
  const channel=host.entry;
  dispose=mount(root,input,{...host,entry:channel&&{
   ...channel,
   ready(start,focus){if(!expired){clearTimeout(timeout);channel.ready(start,focus);}},
   fail(reason){if(!expired){clearTimeout(timeout);channel.fail(reason);}},
  }});
  labelGiftReplay(root,signal);
  if(!channel)clearTimeout(timeout);
 }).catch((issue:unknown)=>{
  if(signal.aborted)return;
  clearTimeout(timeout);root.replaceChildren();
  onError(issue==='style'||issue==='markup'||issue==='module'?issue:current);
 });
 return ()=>{
  abort.abort();clearTimeout(timeout);style.onload=style.onerror=null;
  try{dispose?.();}finally{root.replaceChildren();}
 };
}
