import {useEffect,useRef,useState} from 'react';
import {campaignImage,kinds,safeUrl,type Card,type Content,type Scope} from './api';
import './communications.css';

export function CampaignCard({card,scope,preview=false}:{card:Content&{image_id:string|null};scope:Scope;preview?:boolean}){
 const {surface,key,revision}=scope,id=card.image_id;
 const [image,setImage]=useState<{id:string;url:string;mime:string}>();
 const [broken,setBroken]=useState<string>();
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  if(!id)return;
  setBroken(undefined);setImage(undefined);
  const ctrl=new AbortController();
  const timeout=setTimeout(()=>{ctrl.abort();setBroken(id);},6500);
  let url:string|undefined;
  void Promise.resolve().then(()=>ctrl.signal.aborted?undefined:campaignImage(id,{surface,key,revision},ctrl.signal)).then(blob=>{
   if(blob&&!ctrl.signal.aborted){url=URL.createObjectURL(blob);setImage({id,url,mime:blob.type});}
  }).catch(()=>{if(!ctrl.signal.aborted)setBroken(id);}).finally(()=>clearTimeout(timeout));
  return()=>{ctrl.abort();clearTimeout(timeout);if(url)URL.revokeObjectURL(url);};
 },[id,surface,key,revision,retry]);
 const url=safeUrl(card.url);
 return <div className="campaign-card" dir="rtl">
  <p className="campaign-kind">{kinds[card.kind]} <span>· إدارة أمنية</span></p>
  {card.title&&<h2 dir="auto">{card.title}</h2>}
  {card.coupon_code&&<p>كوبون الحملة: <bdi>{card.coupon_code}</bdi> · يخضع لشروط الأهلية عند الطلب.</p>}
  {card.body&&<p className="campaign-body" dir="auto">{card.body}</p>}
  {id&&(broken===id?<p className="campaign-image-error">تعذّر تحميل الصورة. <button className="campaign-button" type="button" onClick={()=>setRetry(n=>n+1)}>إعادة تحميل الصورة</button></p>:image?.id===id?
   image.mime==='video/mp4'?<CampaignVideo src={image.url} label={card.alt} onError={()=>setBroken(id)}/>:<img src={image.url} alt={card.alt} className="campaign-image" onError={()=>setBroken(id)}/>:<p role="status" className="campaign-image-error">جارٍ تحميل الصورة…</p>)}
  {url&&card.button&&(preview?<span className="campaign-action">{card.button}</span>:
   <a className="campaign-action" href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{card.button}</a>)}
 </div>;
}

export function CampaignDialog({card,scope,onDismiss}:{card:Card;scope:Scope;onDismiss:(hide:boolean)=>void}){
 const [element,setElement]=useState<HTMLDialogElement|null>(null);
 useEffect(()=>{
  if(!element)return;
  const active=document.activeElement instanceof HTMLElement?document.activeElement:null;
  if(!element.open)element.showModal();
  element.querySelector<HTMLButtonElement>('.campaign-close')?.focus();
  return()=>{if(element.open)element.close();if(active?.isConnected)active.focus();};
 },[element]);
 return <dialog ref={setElement} className="campaign-dialog" aria-label={card.title||kinds[card.kind]} dir="rtl"
  onCancel={e=>{e.preventDefault();onDismiss(false);}}>
  <header className="campaign-dialog-tools"><button className="campaign-close" type="button" aria-label="إغلاق الإعلان" onClick={()=>onDismiss(false)}>×</button></header>
  <CampaignCard card={card} scope={scope}/>
  <footer><button className="campaign-button" type="button" onClick={()=>onDismiss(true)}>إخفاء الإعلان</button></footer>
 </dialog>;
}

function CampaignVideo({src,label,onError}:{src:string;label:string;onError:()=>void}){const ref=useRef<HTMLVideoElement>(null);useEffect(()=>{const element=ref.current;if(element&&element.getAttribute('src')!==src){element.src=src;element.load();}return()=>{if(element){element.pause();element.removeAttribute('src');element.load();}};},[src]);return <video ref={ref} className="campaign-image" src={src} aria-label={label||'فيديو الإعلان'} controls playsInline preload="metadata" onError={onError}/>;}
