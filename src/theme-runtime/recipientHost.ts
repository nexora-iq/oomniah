import {useCallback,useEffect,useRef,useState} from 'react';
import {reportRecipientIssue} from './recipientDiagnostics';

type Start=()=>void|Promise<void>;
type EntryAudio={
 readonly state:string;
 prepare():Promise<unknown>;
 prepareForEntry?():Promise<unknown>;
 prime:()=>void;
 confirm:()=>void;
 cancel:()=>void;
};
export type RecipientEntry={
 ready(start?:Start,focus?:()=>void):void;
 fail(reason?:ResourceIssue):void;
 attachAudio(audio:EntryAudio):void;
 progress(value:number):void;
};
export type ThemeHost={onOpen?:(event:Event)=>Promise<void>;entry?:RecipientEntry};
export type RecipientMode={recipient:string;gender:string;activate:(event:Event,signal:AbortSignal)=>Promise<void>};
export type RecipientPhase='validating'|'loading'|'ready'|'opening'|'revealing'|'open';
export type ResourceIssue='module'|'markup'|'style'|'assets'|'fonts'|'audio'|'activation';

type Port={
 start?:Start;
 focus?:()=>void;
 audio?:EntryAudio;
 signal?:AbortSignal;
};

export function useRecipientHost(recipient?:RecipientMode,audioOptional=false){
 const latest=useRef(recipient);latest.current=recipient;
 const port=useRef<Port>({});
 const pending=useRef(false),completed=useRef(false),mounted=useRef(true);
 const [phase,setPhase]=useState<RecipientPhase>('loading');
 const [error,setError]=useState<ResourceIssue>(),[attempt,setAttempt]=useState(0);
 const [progress,setProgress]=useState(0);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const portFor=useCallback((signal:AbortSignal):RecipientEntry|undefined=>{
  if(!latest.current)return;
  const active:Port={signal};
  port.current=active;
  const alive=()=>!signal.aborted&&port.current===active;
  const advance=(value:number)=>{if(alive())setProgress(previous=>Math.max(previous,value));};
  return {
   ready(start,focus){
    if(!alive())return;
    active.start=start;active.focus=focus;
    // Let synchronous setup finish registering its existing media controller.
    void Promise.resolve().then(async()=>{
     if(!alive())return;
     const audio=active.audio;
     if(audio){
      if(audioOptional)void audio.prepare().catch(()=>{});
      else await (audio.prepareForEntry?.()??audio.prepare());
     }
     if(!alive())return;
     if(!audioOptional&&audio&&audio.state!=='ready'&&audio.state!=='none'){setError('audio');return;}
     advance(1);setPhase(previous=>previous==='loading'?'ready':previous);
    }).catch(()=>{if(alive())setError('audio');});
   },
   fail(reason='assets'){if(alive()){reportRecipientIssue(reason==='audio'?'audio':'assets',reason,undefined,false,active.audio?.state);setError(reason);}},
   attachAudio(audio){if(alive())active.audio=audio;},
   progress:advance,
  };
 },[audioOptional]);
 function retry(){
  if(error!=='activation'){
   setPhase('loading');setProgress(0);setAttempt(n=>n+1);
  }else setPhase('ready');
  setError(undefined);
 }
 const reveal=useCallback(()=>{
  if(!completed.current||!mounted.current||!pending.current)return;
  pending.current=false;
  setPhase('open');
  requestAnimationFrame(()=>{if(mounted.current&&!port.current.signal?.aborted)port.current.focus?.();});
 },[]);
 async function open(event:Event){
  const active=port.current,mode=latest.current,signal=active.signal;
  if(!event.isTrusted||pending.current||completed.current||!mode||!signal||signal.aborted||phase!=='ready'||error)return;
  pending.current=true;
  setPhase('opening');
  try{
   try{active.audio?.prime();}catch{reportRecipientIssue('audio','audio',undefined,true,active.audio?.state);}
   await mode.activate(event,signal);
   if(signal.aborted||!mounted.current){active.audio?.cancel();return;}
   try{active.audio?.confirm();}catch{reportRecipientIssue('audio','audio',undefined,true,active.audio?.state);}
   await active.start?.();
   if(signal.aborted||!mounted.current)return;
   completed.current=true;
   setPhase('revealing');
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)reveal();
  }catch(failure){
   try{active.audio?.cancel();}catch{/* Audio cleanup cannot prevent retrying the gift. */}
   if(!signal.aborted)reportRecipientIssue('opening','activation',(failure as {status?:number}).status,true,active.audio?.state);
   if(!signal.aborted&&mounted.current){setPhase('ready');setError('activation');}
  }finally{if(!completed.current)pending.current=false;}
 }
 useEffect(()=>{
  if(phase!=='revealing')return;
  const timeout=window.setTimeout(reveal,300);
  return()=>clearTimeout(timeout);
 },[phase,reveal]);
 return {phase,error,attempt,progress,open,reveal,retry,portFor,setError};
}
