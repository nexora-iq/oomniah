import {useEffect,useRef,useState} from 'react';
import {loadPublicModule} from '../publicModules';
import type {GiftAudioController} from '../media/types';
import {kitAssets,type Sound} from './story';

export type ThemeAudio = GiftAudioController & {setVolume(percent:number):void};

export function useThemeAudio(url:string,offset:number,reading:boolean){
 const controller=useRef<ThemeAudio>(null);
 const [audio,setAudio]=useState<ThemeAudio|null>(null),[state,setState]=useState(url?'preparing':'none');
 const [started,setStarted]=useState(false);
 const gain=useRef(100),frame=useRef<number>(undefined),waitingForSong=useRef(false);

 useEffect(()=>{
  let active=true;
  let current:ThemeAudio|undefined;
  if(url)void loadPublicModule('/theme-runtime/runtime.js').then(runtime=>{
   if(!active)return;
   const source=runtime.parseAudio(url);
   if(source.kind==='none'||source.kind==='invalid'){setState('none');return;}
   const instance:ThemeAudio=runtime.createAudioController(url,offset,(next:string)=>{
    if(!active)return;
    setState(next);
    if(next==='playing')current?.setVolume(gain.current);
    if(next==='ready'&&waitingForSong.current){
     waitingForSong.current=false;
     current?.play();
    }
   },{timeout:6000});
   current=instance;
   controller.current=instance;
   setAudio(instance);
   void instance.prepare();
  }).catch(()=>{if(active)setState('none');});
  return ()=>{
   active=false;
   current?.dispose();
   if(controller.current===current)controller.current=null;
  };
 },[url,offset]);

 useEffect(()=>{
  const target=reading?75:100,from=gain.current;
  let start:number|undefined;
  function animate(time:number){
   start??=time;
   const phase=Math.min((time-start)/780,1);
   gain.current=from+(target-from)*(phase*phase*(3-2*phase));
   controller.current?.setVolume(gain.current);
   if(phase<1)frame.current=requestAnimationFrame(animate);
  }
  if(from!==target)frame.current=requestAnimationFrame(animate);
  return ()=>{if(frame.current!==undefined)cancelAnimationFrame(frame.current);};
 },[reading]);

 function start(){
  setStarted(true);
  const current=controller.current;
  if(current&&current.state!=='preparing')current.play();
  else waitingForSong.current=true;
 }

 return {audio,state,start,canResume:started&&!!audio&&['ready','blocked','unavailable'].includes(state)};
}

type Effects = ReturnType<typeof soundEffects>;

function soundEffects(){
 const abort=new AbortController();
 const buffers=new Map<Sound,Promise<AudioBuffer|undefined>>();
 let context:AudioContext|undefined,node:AudioBufferSourceNode|undefined,volume:GainNode|undefined;
 let turn=0;
 function unlock(){
  if(typeof AudioContext==='undefined'||abort.signal.aborted)return;
  try{
   context??=new AudioContext();
   if(context.state==='suspended')return context.resume().catch(()=>{});
  }catch{/* Audio is optional on devices without a usable context. */}
 }
 function preload(id:Sound){
  if(!context||context.state==='closed'||abort.signal.aborted)return;
  const engine=context;
  let loading=buffers.get(id);
  if(!loading){
   loading=fetch(kitAssets+'audio/'+id+'.wav',{signal:abort.signal}).then(response=>{
    if(!response.ok)throw Error('Effect unavailable');
    return response.arrayBuffer();
   }).then(bytes=>engine.decodeAudioData(bytes)).catch(()=>undefined);
   buffers.set(id,loading);
  }
  return loading;
 }
 function clear(){
  turn++;
  if(node){node.onended=null;try{node.stop();}catch{/* Already ended. */}node.disconnect();node=undefined;}
  volume?.disconnect();volume=undefined;
 }
 async function play(id:Sound){
  clear();
  const request=turn;
  const resumed=unlock(),loading=preload(id);
  await resumed;
  const buffer=await loading;
  if(!context||context.state!=='running'||!buffer||abort.signal.aborted||turn!==request)return;
  const source=context.createBufferSource(),level=context.createGain();
  source.buffer=buffer;
  level.gain.value=id==='petal-swipe'?.17:id==='heart-pulse'?.23:.26;
  source.connect(level).connect(context.destination);
  node=source;volume=level;
  source.onended=()=>{if(node===source){source.disconnect();level.disconnect();node=undefined;volume=undefined;}};
  source.start();
 }
 function dispose(){
  abort.abort();clear();
  if(context&&context.state!=='closed')void context.close().catch(()=>{});
  buffers.clear();
 }
 return {unlock,preload,play,dispose};
}

export function useKittyEffects(){
 const effects=useRef<Effects>(null);
 useEffect(()=>{
  const instance=soundEffects();
  effects.current=instance;
  return ()=>{instance.dispose();effects.current=null;};
 },[]);
 return effects;
}
