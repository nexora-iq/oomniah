import {useCallback,useEffect,useRef,useState} from 'react';
import {Volume2,VolumeX} from 'lucide-react';
import {musicEndpoint} from '../../music/api';
import type {PublicWebsiteMusic} from '../../website-cms/content';

const mutedKey='oomnia:public-website-sound';
const readMuted=()=>{try{return sessionStorage.getItem(mutedKey)==='paused';}catch{return false;}};

export default function WebsiteSound({music}:{music:PublicWebsiteMusic}){
 const audio=useRef<HTMLAudioElement>(null),intent=useRef(false),queued=useRef(false),reached=useRef(false);
 const [paused,setPaused]=useState(readMuted),[playing,setPlaying]=useState(false);
 const control=useRef<HTMLButtonElement>(null);
 const seek=useCallback((player:HTMLAudioElement)=>{
  try{player.currentTime=Math.max(0,Math.min(music.start,Number.isFinite(player.duration)?Math.max(0,player.duration-.03):music.start));}catch{/* Wait for metadata. */}
 },[music.start]);
 const play=useCallback((rewind=false)=>{
  const player=audio.current;if(!player)return;
  if(rewind||!reached.current)seek(player);
  intent.current=true;
  if(!player.paused||queued.current)return;
  queued.current=true;
  void player.play().catch(()=>{setPlaying(false);}).finally(()=>{queued.current=false;});
 },[seek]);
 useEffect(()=>{
  if(paused)return;
  const start=(event:Event)=>{
   if(!event.isTrusted||event.defaultPrevented||control.current?.contains(event.target as Node)||reached.current)return;
   if(event instanceof KeyboardEvent&&!['Enter',' '].includes(event.key))return;
   play();
  };
  window.addEventListener('click',start,true);
  window.addEventListener('keydown',start);
  return()=>{window.removeEventListener('click',start,true);window.removeEventListener('keydown',start);};
 },[paused,play]);
 useEffect(()=>{
  const player=audio.current;
  if(!player)return;
  player.src=musicEndpoint()+'/website.mp3?'+new URLSearchParams({v:music.revision});
  return()=>{player.pause();player.removeAttribute('src');player.load();};
 },[music.revision]);
 function toggle(){
  const player=audio.current;if(!player)return;
  if(paused){setPaused(false);play();try{sessionStorage.removeItem(mutedKey);}catch{/* Optional preference. */}}
  else if(playing||intent.current){intent.current=false;player.pause();setPaused(true);try{sessionStorage.setItem(mutedKey,'paused');}catch{/* Optional preference. */}}
  else play();
 }
 return <>
  <audio ref={audio} preload="metadata"
   onLoadedMetadata={event=>{if(!reached.current)seek(event.currentTarget);}}
   onPlaying={()=>{if(!intent.current)return;reached.current=true;setPlaying(true);}} onPause={()=>setPlaying(false)} onError={()=>setPlaying(false)}
   onEnded={()=>{if(intent.current&&!paused)play(true);}}/>
  <button ref={control} className="of-website-sound" type="button" aria-pressed={playing} aria-label={playing?'إيقاف موسيقى الموقع':'تشغيل موسيقى الموقع'} onClick={toggle}>
   {playing?<Volume2 size={19}/>:<VolumeX size={19}/>}
  </button>
 </>;
}
