import {useEffect,useMemo,useRef,useState} from 'react';
import {giftReplayLabel} from './replayLabel';
import {Heart, Music2, Pause, Play, RotateCcw, Volume2, FileDown, Share2} from 'lucide-react';
import type {HelloKittyData} from './HelloKittyEdition';
import type {RuntimeAssets} from '../theme-management/runtimeSlots';
import type {GiftAudioController} from './media/types';
import type {Keepsake} from './giftKeepsake';
import {loadPublicModule} from './publicModules';
import {createStorySound,helloKittyBeats,senderReveal,type StoryNames} from './helloKittyStory';
import {KittyPuppet,kittyArt,ReviewEnvelope} from './HelloKittySceneReview';
import GiftMediaEnding from './media/GiftMediaEnding';
import HelloKittyKeepsake from './HelloKittyKeepsake';
import './hello-kitty-edition.css';
import './hello-kitty-pink-story.css';

type Props={gift:HelloKittyData;assets?:RuntimeAssets};
type Chapter='opening'|'name'|'flower'|'sender'|'letter'|'memory'|'end';
type Audio=GiftAudioController & {setVolume(value:number):void};
type Sound=ReturnType<typeof createStorySound>;
const art='/themes/them-1-hello-kitty/';
const upcomingArtwork:Partial<Record<Chapter,string>>={name:'kit3.png',flower:'kit6.jpeg',letter:'kit1.png'};

function Ribbon({className=''}:{className?:string}){
 return <span className={'hkp-ribbon '+className} aria-hidden="true"><i/><i/><b/><em/><em/></span>;
}
function Rose({className=''}:{className?:string}){
 return <span className={'hkp-rose '+className} aria-hidden="true">🌷</span>;
}
function Caption({children}:{children:React.ReactNode}){
 return <div className="hkp-bubble"><Ribbon className="hkp-bubble-bow"/><p>{children}</p></div>;
}
function Artwork({kind,receiving=false,unsealed=false}:{kind:'name'|'flower'|'sender'|'end';receiving?:boolean;unsealed?:boolean}){
 const [unavailable,setUnavailable]=useState(false);
 const file=kind==='flower'?'kit3.png':kind==='sender'?'kit6.jpeg':'kit1.png';
 return <div className={'hkp-art hkp-art-'+kind} data-receiving={receiving||undefined} aria-hidden="true">
  <span className="hkp-art-spark hkp-art-spark-one">✦</span><span className="hkp-art-spark hkp-art-spark-two">✧</span>
  {kind==='name'?<><span className="hkp-question">؟</span><KittyPuppet/></>:
    <img src={art+(unavailable?'bg-image1.png':file)} alt="" onError={()=>setUnavailable(true)}/>}
  {kind==='flower'&&<div className="hkp-petals"><i/><i/><i/></div>}
  {kind==='sender'&&<span className="hkp-seal" data-unsealed={unsealed||undefined}><i/><Heart size={17} fill="currentColor"/></span>}
 </div>;
}

function clock(seconds:number){
 if(!Number.isFinite(seconds)||seconds<0)return '0:00';
 const time=Math.floor(seconds);
 return Math.floor(time/60)+':'+String(time%60).padStart(2,'0');
}
function SongCard({audio,state}:{audio:Audio;state:string}){
 const [time,setTime]=useState(()=>audio.current()),[length,setLength]=useState(()=>audio.duration());
 const [position,setPosition]=useState<number|null>(null);
 useEffect(()=>{
  const read=()=>{setTime(audio.current());setLength(audio.duration());};
  read();
  const interval=window.setInterval(read,240);
  return ()=>window.clearInterval(interval);
 },[audio]);
 const seeking=useRef(false);
 const current=position??time;
 const duration=Number.isFinite(length)&&length>0?length:0;
 const play=()=>audio.toggle();
 const seek=(value:number)=>{audio.seek(value);setTime(value);};
 return <section className="hkp-song" aria-label="أغنيتنا">
  <div className="hkp-song-heading">
   <img src={art+'music-art.jpeg'} alt="" loading="lazy"/>
   <h2><Music2 size={18} aria-hidden="true"/> أغنيتنا</h2>
  </div>
  <label className="hkp-progress">
   <span className="hk-sr">موضع الأغنية</span>
   <input type="range" min="0" max={duration||1} step=".1" value={Math.min(current,duration)} disabled={!duration}
    style={{'--played':(duration?Math.min(100,current/duration*100):0)+'%'} as React.CSSProperties}
    onPointerDown={event=>{seeking.current=true;setPosition(Number(event.currentTarget.value));}}
    onPointerUp={event=>{if(seeking.current)seek(Number(event.currentTarget.value));seeking.current=false;setPosition(null);}}
    onPointerCancel={()=>{seeking.current=false;setPosition(null);}}
    onBlur={()=>{seeking.current=false;setPosition(null);}}
    onChange={event=>{const value=Number(event.target.value);if(seeking.current)setPosition(value);else seek(value);}}/>
   <span className="hkp-time"><span aria-label="الوقت الحالي">{clock(current)}</span><span aria-label="مدة الأغنية">{clock(duration)}</span></span>
  </label>
  <div className="hkp-transport">
   <button type="button" onClick={()=>seek(Math.max(0,audio.current()-10))} disabled={!duration} aria-label="إرجاع 10 ثوانٍ">↶ <small>10</small></button>
   <button type="button" className="hkp-play" onClick={play} disabled={state==='preparing'} aria-label={state==='playing'?'إيقاف الأغنية':'تشغيل الأغنية'}>{state==='playing'?<Pause size={22}/>:<Play size={22}/>}</button>
   <button type="button" onClick={()=>seek(Math.min(duration,audio.current()+10))} disabled={!duration} aria-label="تقديم 10 ثوانٍ"><small>10</small> ↷</button>
  </div>
  {['unavailable','blocked'].includes(state)&&<p role="status">تقدر تشغّل الأغنية من هنا.</p>}
 </section>;
}

function Story({gift,assets,onReplay}:Props&{onReplay:()=>void}){
 const [chapter,setChapter]=useState<Chapter>('opening'),[phase,setPhase]=useState<'still'|'moving'|'seen'>('still');
 const [rose,setRose]=useState(false),[opening,setOpening]=useState<'loading'|'ready'|'error'>('loading'),[attempt,setAttempt]=useState(0);
 const [song,setSong]=useState<Audio|null>(null),[songState,setSongState]=useState('none'),[audioHint,setAudioHint]=useState(false);
 const [dialog,setDialog]=useState<'keep'|'share'>();
 const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [letterDone,setLetterDone]=useState(false);
 const sound=useRef<Sound|null>(null),root=useRef<HTMLElement|null>(null),heading=useRef<HTMLHeadingElement|null>(null);
 const letter=useRef<HTMLParagraphElement|null>(null),revealNow=useRef<(()=>void)|null>(null);
 const heartControl=useRef<HTMLButtonElement|null>(null);
 const transition=useRef<number|undefined>(undefined),pending=useRef(false),gainFrame=useRef<number|undefined>(undefined);
 const volume=useRef(100),baseVolume=useRef(100),reading=useRef(false),interacting=useRef(false),songRef=useRef<Audio|null>(null);
 const names=useMemo<StoryNames>(()=>({sender:gift.sender||'مرسل الهدية',recipient:gift.recipient||'صاحب الهدية',
  voice:['male','ذكر'].includes(gift.gender)?'male':['female','أنثى'].includes(gift.gender)?'female':'neutral'}),[gift.sender,gift.recipient,gift.gender]);
 const beats=useMemo(()=>helloKittyBeats(names),[names]);
 const keepsake=useMemo<Keepsake>(()=>({sender:names.sender,recipient:names.recipient,message:gift.message,photos:gift.images.map(photo=>photo.url)}),[names,gift.message,gift.images]);
 const songUrl=gift.audio||assets?.audio||'';
 const offset=gift.audio?gift.start:0;
 const memoryAvailable=!!song||!!songUrl&&songState!=='unavailable'||gift.images.length>0;
 const quieter=chapter==='letter'||chapter==='sender'&&phase==='moving';

 function fadeVolume(target:number,duration=720){
  if(gainFrame.current!==undefined)cancelAnimationFrame(gainFrame.current);
  const audio=songRef.current;
  if(!audio){volume.current=target;return;}
  if(reduced){volume.current=target;audio.setVolume(target);return;}
  const from=volume.current;
  if(Math.abs(from-target)<.1){audio.setVolume(target);return;}
  const started=performance.now();
  function tick(time:number){
   const progress=Math.max(0,Math.min(1,(time-started)/duration));
   volume.current=from+(target-from)*(progress*progress*(3-2*progress));
   audio!.setVolume(volume.current);
   gainFrame.current=progress<1?requestAnimationFrame(tick):undefined;
  }
  gainFrame.current=requestAnimationFrame(tick);
 }

 useEffect(()=>{
  const query=matchMedia('(prefers-reduced-motion: reduce)');
  const changed=()=>setReduced(query.matches);
  query.addEventListener('change',changed);
  const effects=createStorySound(value=>{if(!reading.current)fadeVolume(Math.min(baseVolume.current,value),value===100?460:180);});
  sound.current=effects;
  return ()=>{
   effects.dispose();window.clearTimeout(transition.current);
   if(gainFrame.current!==undefined)cancelAnimationFrame(gainFrame.current);
   query.removeEventListener('change',changed);
  };
 },[]);

 useEffect(()=>{
  const abort=new AbortController();setOpening('loading');
  void loadPublicModule('/theme-runtime/runtime.js').then(runtime=>Promise.all([
   runtime.prepareImages(root.current,abort.signal),runtime.prepareFonts(document,abort.signal),
  ])).then(()=>{if(!abort.signal.aborted)setOpening('ready');},()=>{if(!abort.signal.aborted)setOpening('error');});
  return ()=>abort.abort();
 },[attempt]);

 useEffect(()=>{
  if(!songUrl)return;
  let disposed=false,instance:Audio|undefined;
  void loadPublicModule('/theme-runtime/runtime.js').then(runtime=>{
   if(disposed)return;
   const source=runtime.parseAudio(songUrl);
   if(source.kind==='none'||source.kind==='invalid'){setSongState('unavailable');return;}
   const next:Audio=runtime.createAudioController(songUrl,offset,(state:string)=>{
    if(!disposed){
     setSongState(state);
     if(interacting.current&&['blocked','unavailable','ready'].includes(state))setAudioHint(true);
     if(state==='playing'){setAudioHint(false);songRef.current?.setVolume(volume.current);}
    }
   },{timeout:5000});
   instance=next;songRef.current=next;setSong(next);setSongState('preparing');
   void next.prepare();
  }).catch(()=>{if(!disposed)setSongState('unavailable');});
  return ()=>{disposed=true;instance?.dispose();if(songRef.current===instance)songRef.current=null;};
 },[songUrl,offset]);

 useEffect(()=>{
  root.current?.scrollTo({top:0});
  if(chapter!=='opening')heading.current?.focus({preventScroll:true});
  const next=upcomingArtwork[chapter];
  if(next){
   const image=new Image();
   image.src=art+next;
  }
 },[chapter]);

 useEffect(()=>{
  if(chapter==='sender'&&phase==='seen')heartControl.current?.focus({preventScroll:true});
 },[chapter,phase]);

 useEffect(()=>{
  if(chapter!=='letter'||!letter.current)return;
  const element=letter.current;
  let alive=true,revealed=false;
  let writer:{finish():void;dispose():void}|undefined;
  const show=()=>{
   revealed=true;
   if(writer)writer.finish();
   else{element.textContent=gift.message;setLetterDone(true);}
  };
  revealNow.current=show;
  if(reduced||!gift.message)show();
  else void loadPublicModule('/theme-runtime/message-runtime.js').then(module=>{
   if(alive&&!revealed)writer=module.createWriter(element,gift.message,{interval:29,maxDuration:5300,onComplete:()=>{if(alive)setLetterDone(true);}});
  }).catch(()=>{if(alive)show();});
  return ()=>{alive=false;writer?.dispose();if(revealNow.current===show)revealNow.current=null;};
 },[chapter,gift.message,reduced]);

 function go(next:Chapter,wait=0){
  if(pending.current)return;
  const arrive=()=>{pending.current=false;setChapter(next);setPhase('still');};
  if(!wait||reduced){arrive();return;}
  pending.current=true;setPhase('moving');transition.current=window.setTimeout(arrive,wait);
 }
 function open(){
  if(opening!=='ready'||interacting.current)return;
  interacting.current=true;
  sound.current?.unlock();
  songRef.current?.play();
  if(songUrl)setAudioHint(true);
  sound.current?.play('silk');
  go('name',1650);
 }
 function receiveRose(){
  if(phase==='moving')return;
  sound.current?.unlock();sound.current?.play('bloom');
  setRose(true);go('sender',670);
 }
 function showSender(){
  if(phase!=='still')return;
  sound.current?.unlock();sound.current?.play('reveal');setPhase('seen');
 }
 function openLetter(){
  if(phase!=='seen')return;
  reading.current=true;baseVolume.current=75;fadeVolume(75,850);
  sound.current?.unlock();sound.current?.play('pulse');
  go('letter',720);
 }
 function afterLetter(){
  reading.current=false;baseVolume.current=100;fadeVolume(100,1050);
  go(memoryAvailable?'memory':'end');
 }

 const senderSeen=chapter==='sender'&&phase!=='still';
 const avatar=chapter==='name'||chapter==='flower'||chapter==='sender'||chapter==='end';
 return <main ref={root} className="hkp-experience" dir="rtl" data-chapter={chapter} data-phase={phase} data-quiet={quieter||undefined} data-rose={rose||undefined}>
   <div className="hkp-wall" aria-hidden="true"/>
   <div className="hkp-vignette" aria-hidden="true"/>
   <div className="hkp-shell">
    <img src="/brand/v1/wordmark-red.png" alt="أمنية" className="hkp-logo" width="43" height="43" data-gift-essential/>
    <div className="hkp-corners" aria-hidden="true"><span>♡<b>✧</b></span><span>✧</span><span>♡</span></div>
    <article className="hkp-card" data-long={chapter==='letter'||chapter==='memory'||undefined}>
     <Ribbon className="hkp-card-bow"/>
     {rose&&chapter!=='opening'&&chapter!=='letter'&&<Rose className={'hkp-carried-rose'+(chapter==='flower'?' hkp-rose-arrives':'')}/>}
     {chapter==='opening'&&<>
      <img className="hkp-essential" key={attempt} src={kittyArt} alt="" data-gift-essential/>
      <ReviewEnvelope ready={opening==='ready'} failed={opening==='error'} opening={false} untying={phase==='moving'}
       issue="" retryKey={attempt} onOpen={open} onRetry={()=>setAttempt(value=>value+1)}/>
     </>}
     {avatar&&<Artwork key={chapter} kind={chapter} receiving={chapter==='flower'&&phase==='moving'} unsealed={senderSeen}/>}
     {chapter==='name'&&<>
      <h1 className="hk-sr" ref={heading} tabIndex={-1}>التعارف</h1>
      <Caption>{beats.name.line}</Caption>
      <button className="hkp-reply" type="button" onClick={()=>{sound.current?.play('wonder');go('flower');}}>{beats.name.reply}</button>
     </>}
     {chapter==='flower'&&<>
      <h1 className="hk-sr" ref={heading} tabIndex={-1}>وردة إلك</h1>
      <Caption><span className="hkp-greeting">يا هلا بـ {names.recipient}! 🎀</span>{beats.flower.line}</Caption>
      <button type="button" className="hkp-reply" disabled={phase==='moving'} onClick={receiveRose}>استلم وردتك 🌷</button>
     </>}
     {chapter==='sender'&&<>
      <h1 className="hk-sr" ref={heading} tabIndex={-1}>مفاجأة المرسل</h1>
      {!senderSeen?<><Caption>{beats.sender.line}</Caption><button type="button" className="hkp-reply" onClick={showSender}>منو؟ 👀</button></>:
      <div className="hkp-reveal-sender">
       <Caption>{senderReveal(names)}</Caption>
       <p className="hkp-soft-line">{names.voice==='female'?'زين زين… الرسالة إلج، دوسي عالقلب 🤍':names.voice==='male'?'زين زين… الرسالة إلك، دوس عالقلب 🤍':'زين زين… الرسالة إلك، دوس عالقلب 🤍'}</p>
       <button ref={heartControl} type="button" className="hkp-heart" aria-label="افتح الرسالة بلمس القلب" disabled={phase==='moving'} onClick={openLetter}>
        <Heart aria-hidden="true" size={40} fill="currentColor"/>
       </button>
      </div>}
     </>}
     {chapter==='letter'&&<section className="hkp-letter" aria-labelledby="hkp-letter-title">
      <div className="hkp-letter-rose">{rose&&<Rose/>}</div>
      <h1 id="hkp-letter-title" ref={heading} tabIndex={-1}>رسالة من القلب</h1>
      <p className="hkp-names">إلى <b>{names.recipient}</b> <span aria-hidden="true">♡</span> من <b>{names.sender}</b></p>
      <p className="hkp-message" ref={letter} dir="auto" tabIndex={0}/>
      {letterDone?<button className="hkp-reply" type="button" onClick={afterLetter}>{memoryAvailable?'بعد أكو ذكرى 🤍':'نكمل اللحظة 🤍'}</button>:
        <button className="hkp-link" type="button" onClick={()=>revealNow.current?.()}>إظهار الرسالة كاملة</button>}
     </section>}
     {chapter==='memory'&&<div className="hkp-memories">
      <h1 ref={heading} tabIndex={-1}>ألبوم الذكريات</h1>
      {gift.images.length>0&&<div className="hkp-polaroid"><link rel="stylesheet" href="/theme-runtime/gift-media.css"/><GiftMediaEnding images={gift.images}/></div>}
      {song&&<SongCard audio={song} state={songState}/>}
      {!song&&songUrl&&<p role="status">الأغنية مو متاحة هسه.</p>}
      <button className="hkp-reply" type="button" onClick={()=>go('end')}>لحظة أخيرة 🎀</button>
     </div>}
     {chapter==='end'&&<section className="hkp-ending">
      <h1 ref={heading} tabIndex={-1}>انتهت المفاجأة… بس الذكرى تبقى. 🎀</h1>
      <div className="hkp-end-actions">
       <button className="hkp-reply" type="button" onClick={()=>setDialog('keep')}><FileDown size={19}/> احتفظ برسالتك</button>
       <button className="hkp-secondary" type="button" onClick={()=>setDialog('share')}><Share2 size={18}/> شارك لحظتك</button>
       <button className="hkp-link" type="button" onClick={onReplay}><RotateCcw size={16}/> {giftReplayLabel}</button>
      </div>
     </section>}
    </article>
    {audioHint&&song&&['blocked','ready','unavailable'].includes(songState)&&['name','flower','sender'].includes(chapter)&&!quieter&&
     <aside className="hkp-audio-hint" aria-label="صوت الهدية">
      <button type="button" onClick={()=>song.play()}><Volume2 size={16} aria-hidden="true"/> تشغيل الأغنية</button>
      <button type="button" onClick={()=>setAudioHint(false)} aria-label="متابعة دون صوت">×</button>
     </aside>}
   </div>
   <div className="hk-youtube" id="youtube-container" aria-hidden="true" inert/>
   {dialog&&<HelloKittyKeepsake kind={dialog} gift={keepsake} onClose={()=>setDialog(undefined)}/>}
 </main>;
}

export default function HelloKittyPinkStory(props:Props){
 const [round,setRound]=useState(0);
 return <Story key={round} {...props} onReplay={()=>setRound(value=>value+1)}/>;
}
