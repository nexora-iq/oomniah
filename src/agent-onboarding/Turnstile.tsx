import {useEffect,useRef} from 'react';
declare global {interface Window {turnstile?:{render(element:HTMLElement,options:Record<string,unknown>):string;remove(id:string):void}}}
export default function Turnstile({action,onToken,compact=false,unavailable='فحص مكافحة الإساءة يحتاج إعداداً قبل إرسال بيانات حقيقية.'}:{action:string;onToken:(token:string)=>void;unavailable?:string;compact?:boolean}){
 const target=useRef<HTMLDivElement>(null);const callback=useRef(onToken);callback.current=onToken;
 const sitekey=import.meta.env.VITE_TURNSTILE_SITE_KEY;
 useEffect(()=>{
  if(!sitekey||!target.current)return;let widget:string|undefined,stopped=false;
  const mount=()=>{if(!stopped&&window.turnstile&&target.current)widget=window.turnstile.render(target.current,{sitekey,action,...(compact?{size:'compact'}:{}),callback:(v:string)=>callback.current(v),'expired-callback':()=>callback.current(''),'error-callback':()=>callback.current('')});};
  const existing=document.querySelector<HTMLScriptElement>('script[data-agent-turnstile]');
  if(window.turnstile)mount();else if(existing)existing.addEventListener('load',mount,{once:true});else{
   const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.dataset.agentTurnstile='true';script.addEventListener('load',mount,{once:true});document.head.appendChild(script);
  }
  return()=>{stopped=true;if(widget)window.turnstile?.remove(widget);existing?.removeEventListener('load',mount);};
 },[sitekey,action,compact]);
 return sitekey?<div ref={target} className="agent-challenge"/>:<p className="agent-muted">{unavailable}</p>;
}
