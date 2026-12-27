
import {useEffect,useMemo,useRef} from 'react';
import {giftPath} from '../issuance/giftToken';
import type {GiftImage} from './media/types';
import {HELLO_KITTY_SLUG} from './helloKittyRelease';

import {KITTY_THEME} from './policy';
import RecipientOpening from './RecipientOpening';
import {useRecipientHost,type RecipientMode} from './recipientHost';
import {mountRecipientResources} from './recipientResources';

const kittyRuntime={
 hello:{slug:HELLO_KITTY_SLUG,root:'/themes/them-1-hello-kitty/v4/src/',marker:'data-hello-kitty-v4'},
 box:{slug:KITTY_THEME,root:'/themes/them-2-kitty-box/v6-1/src/',marker:'data-kitty-box-v6-1'},
};
type Props={
 sender:string;recipient:string;gender:string;message:string;photos:readonly GiftImage[];
 music?:string;startSecond?:number;shortId?:string;onOpen?:(event:Event)=>Promise<void>;kind?:keyof typeof kittyRuntime;recipientMode?:RecipientMode;
};
function photoSource(source:string){
 try{
  const url=new URL(source,location.origin);
  const local=url.origin===location.origin;
  if(url.username||url.password)return false;
  return url.protocol==='https:'||(local&&(url.protocol==='http:'||
    (url.protocol==='blob:'&&url.hash==='#preview.png')));
 }catch{return false;}
}
export default function KittyCanvasGift({sender,recipient,gender,message,photos,music,startSecond,shortId,onOpen,recipientMode,kind='hello'}:Props){
 const runtime=kittyRuntime[kind];
 const host=useRef<HTMLDivElement>(null);
 const activate=useRef(onOpen);
 activate.current=onOpen;
 const entry=useRecipientHost(recipientMode),enabled=!!recipientMode;
 const publicPath=shortId&&giftPath(runtime.slug,shortId);
 // Draft autosave can recreate the same photo array while the preview is open.
 const photoSnapshot=JSON.stringify(photos.map(({url,order,alt})=>({url,order,alt})));
 const config=useMemo(()=>{
  const orderedPhotos=(JSON.parse(photoSnapshot) as Pick<GiftImage,'url'|'order'|'alt'>[]).sort((a,b)=>a.order-b.order);
  return {sender,recipient,message,male:gender==='male'||gender==='ذكر',music,startSecond,giftId:publicPath?shortId:undefined,
   viewerUrl:publicPath?new URL(publicPath,location.origin).href:'',
   photos:orderedPhotos.map(photo=>({
   src:photoSource(photo.url)?new URL(photo.url,location.origin).href:runtime.root+'missing-photo',
   alt:photo.alt,
   })),
  };
 },[sender,recipient,gender,message,photoSnapshot,music,startSecond,publicPath,shortId,runtime]);
 const requiresGesture=!!onOpen;
 const {attempt,portFor,setError}=entry;
 useEffect(()=>{
  const element=host.current;
  if(!element)return;
  const shadow=element.shadowRoot??element.attachShadow({mode:'open'});
  const abort=new AbortController();
  return mountRecipientResources(shadow,runtime.root,{js:'theme-app.js',css:'theme.css',html:'theme-markup.html'},config,{
   entry:portFor(abort.signal),onOpen:requiresGesture&&!enabled?async event=>{await activate.current?.(event);}:undefined,
  },attempt,abort,setError);
 },[config,attempt,requiresGesture,enabled,runtime,portFor,setError]);
 return <>
  <div ref={host} className={enabled?'recipient-host':undefined} inert={enabled&&entry.phase!=='open'} aria-hidden={enabled&&entry.phase!=='open'||undefined} data-revealing={enabled&&entry.phase==='revealing'||undefined} data-paused={enabled&&['loading','ready','opening'].includes(entry.phase)||undefined} {...{[runtime.marker]:''}}/>
  {recipientMode?<RecipientOpening slug={runtime.slug} recipient={recipientMode.recipient} gender={recipientMode.gender}
   phase={entry.phase} progress={entry.progress} error={entry.error} onRetry={entry.retry} onOpen={entry.open} onReveal={entry.reveal}/>
   :entry.error&&<button type="button" onClick={entry.retry}>إعادة تجهيز الهدية</button>}
 </>;
}
