import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import type {GiftDraft} from './policy';
import type {GiftImage} from './media/types';

import type {RuntimeAssets} from '../theme-management/runtimeSlots';
import './giftDraftPreview.css';
import {previewSongUrl} from './draftMedia';
import {lockDialogPage} from './dialogLifecycle';

const ThemePreview=lazy(()=>import('../pages/ThemePreview'));


export default function GiftDraftPreview({slug,draft,images,assets,audio,storedSong,newOrder,runtimeVersion,runtimeRelease,onClose}:{
 slug:string; draft:GiftDraft; images?:readonly GiftImage[]; assets?:RuntimeAssets; audio?:Blob; storedSong?:boolean; newOrder?:boolean; runtimeVersion?:string; runtimeRelease?:string; onClose:()=>void;
}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [round,setRound]=useState(0),[song,setSong]=useState<{file:Blob;url:string}>();
 useEffect(()=>{
  const current=dialog.current,previous=document.activeElement as HTMLElement|null,release=lockDialogPage();
  current?.showModal();
  return()=>{current?.close();release();if(previous?.isConnected)previous.focus();};
 },[]);
 useEffect(()=>{
  if(!audio)return;
  const url=URL.createObjectURL(audio);
  setSong({file:audio,url:url+'#preview.mp3'});
  return()=>URL.revokeObjectURL(url);
 },[audio]);
 const ready=!audio||song?.file===audio;
 const content={...draft,song_url:audio?song?.url??'':previewSongUrl(draft.song_url,storedSong)};
 return <dialog dir="rtl" className="gift-draft-dialog" ref={dialog} aria-label="معاينة الهدية" onCancel={event=>{event.preventDefault();onClose();}}>
  <button type="button" className="gift-draft-close" onClick={onClose}>إغلاق معاينة الهدية</button>
  <div className="gift-draft-stage">{ready&&<Suspense fallback={<p role="status">جارٍ تحميل العارض…</p>}>
   <ThemePreview key={round} draftSlug={slug} draftGift={content} draftAssets={assets} images={images} newOrder={newOrder} runtimeVersion={runtimeVersion} runtimeRelease={runtimeRelease} onRetry={()=>setRound(n=>n+1)}/>
  </Suspense>}</div>
 </dialog>;
}
