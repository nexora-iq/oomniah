import {useEffect,useState} from 'react';
import {supabase} from '../supabase';
import {musicEndpoint} from '../music/api';
import {runtimeId} from './runtimeSlots';
import type {GiftImage} from '../theme-runtime/media/types';

const digest=/^[a-f0-9]{64}$/;
export type PreviewSettings={track:string|null;start:number;photos:string[];music_authorized:boolean};

function mediaUrl(file:string,args:Record<string,string>){
 return musicEndpoint()+'/'+file+'?'+new URLSearchParams(args);
}
export const themePreviewPhotoUrl=(slug:string,photo:string)=>mediaUrl('theme-preview.png',{theme:slug,photo});
export const themePreviewMusicUrl=(slug:string,track:string)=>mediaUrl('theme-preview.mp3',{theme:slug,track});

export function usePublishedPreviewMedia(slug:string|undefined){
 const [loaded,setLoaded]=useState<{slug:string;photos?:GiftImage[];music?:string;start?:number}>();
 useEffect(()=>{
  if(!slug)return;
  const abort=new AbortController();
  const limit=setTimeout(()=>{abort.abort();setLoaded({slug});},3500);
  void Promise.resolve(supabase.rpc('oomniah_theme_preview_content_v1',{p_slug:slug}).abortSignal(abort.signal)).then(({data,error})=>{
   if(abort.signal.aborted)return;
   if(error||!data){setLoaded({slug});return;}
   const refs:unknown[]=Array.isArray(data.photos)?data.photos:[];
   const photos=refs.length===5&&refs.every((value):value is string=>typeof value==='string'&&digest.test(value))?
    refs.map((id,order)=>({id,order,url:themePreviewPhotoUrl(slug,id)})):undefined;
   const music=typeof data.track==='string'&&runtimeId.test(data.track)?themePreviewMusicUrl(slug,data.track):undefined;
   setLoaded({slug,photos,music,start:music&&Number.isInteger(data.start)?data.start:0});
  }).catch(()=>{if(!abort.signal.aborted)setLoaded({slug});}).finally(()=>clearTimeout(limit));
  return ()=>{clearTimeout(limit);abort.abort();};
 },[slug]);
 return {ready:!slug||loaded?.slug===slug,config:loaded?.slug===slug?loaded:undefined};
}
