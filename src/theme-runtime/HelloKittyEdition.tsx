import {useEffect,useMemo,useRef,useState,type MouseEvent,type RefObject} from 'react';
import {type GiftImage,type GiftAudioController,type GiftSongSource} from './media/types';
import {type RuntimeAssets} from '../theme-management/runtimeSlots';
import {loadPublicModule} from './publicModules';
import {helloKittyBeats,sceneAfter,senderReveal,type Scene,type StoryNames} from './helloKittyStory';
import {type Keepsake} from './giftKeepsake';
import GiftMediaEnding from './media/GiftMediaEnding';
import HelloKittyKeepsake from './HelloKittyKeepsake';
import {kittyArt, ReviewBackdrop, ReviewEnvelope, ReviewName} from './HelloKittySceneReview';
import type {RecipientEntry} from './recipientHost';
import './hello-kitty-edition.css';
import {giftReplayLabel} from './replayLabel';

export type HelloKittyData = {sender:string;recipient:string;message:string;gender:string;audio:string;start:number;images:readonly GiftImage[]};
type SongController=GiftAudioController&{setVolume(percent:number):void;prime():void;confirm():void;cancel():void};
type Props={gift:HelloKittyData;reception?:RefObject<RecipientEntry|undefined>;assets?:RuntimeAssets;preview?:boolean;sceneReview?:boolean;onOpen?:(event:MouseEvent<HTMLButtonElement>)=>Promise<unknown>};
const logo='/brand/v1/wordmark-red.png',ribbon='/official/ribbon-transition.webp';
const colors=['rose','cream','petal','plum','berry'] as const;
const sceneOrder:Scene[]=['opening','name','welcome','secret','flower','sender','joke','heart','letter','album','goodbye'];
const heartPositions=[[-115,-84],[-86,-112],[-50,-126],[-12,-142],[35,-120],[90,-99],[126,-64],[107,36],[-116,48]];

function Silks({kind}:{kind:'envelope'|'card'|'ribbon'|'heart'|'question'|'spark'|'flower'}){
 if(kind==='flower')return <span className="hk-bouquet" aria-hidden="true">
  <i className="hk-wrap"/><i className="hk-wrap hk-wrap-back"/>
  {[-2,-1,0,1,2].map(i=><span key={i} className="hk-tulip" style={{'--index':i} as React.CSSProperties}>
   <i className="hk-stem"/><i className="hk-leaf"/><i className="hk-bloom"><b/><b/><b/></i>
  </span>)}
  <img className="hk-silk hk-silk-bloom" src={ribbon} alt=""/><span className="hk-sparkles">✦</span>
 </span>;
 if(kind==='heart')return <span className="hk-heart" aria-hidden="true"><i/><span>♡</span></span>;
 if(kind==='question'||kind==='spark')return <span className={'hk-emblem hk-emblem-'+kind} aria-hidden="true">{kind==='question'?'؟':'✦'}<i/><b>✧</b></span>;
 if(kind==='ribbon')return <span className="hk-welcome-silk" aria-hidden="true"><img className="hk-silk" src={ribbon} alt=""/><i>♡</i><b>✦</b></span>;
 return <span className={'hk-envelope hk-envelope-'+kind} aria-hidden="true">
  <i className="hk-envelope-back"/><i className="hk-envelope-paper"/><i className="hk-envelope-fold"/><i className="hk-envelope-flap"/>
  <img className="hk-silk" src={ribbon} alt=""/><b>♡</b>
 </span>;
}

function particles(symbol='✦'){
 return <span className="hk-burst" aria-hidden="true">{heartPositions.map(([x,y],index)=><i key={index} style={{'--x':x+'px','--y':y+'px','--i':index} as React.CSSProperties}>{index%3===0?'♡':symbol}</i>)}</span>;
}

export default function HelloKittyEdition({gift,assets,preview,sceneReview=false,onOpen,reception}:Props){
 const [scene,setScene]=useState<Scene>('opening'),[phase,setPhase]=useState<'idle'|'change'|'sender'|'joke'>('idle');
 const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading'),[retry,setRetry]=useState(0),[issue,setIssue]=useState(''),[opening,setOpening]=useState(false);
 const [dialog,setDialog]=useState<'keep'|'share'|'legal'>();
 const [songPrepared,setSongPrepared]=useState(false);
 const [songState,setSongState]=useState('none'),[audioNotice,setAudioNotice]=useState(false);
 const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [reviewDone,setReviewDone]=useState(false);
 const [letterDone,setLetterDone]=useState(false),[playLogo,setPlayLogo]=useState(false);
 const heading=useRef<HTMLElement>(null),stage=useRef<HTMLDivElement>(null),root=useRef<HTMLElement>(null),info=useRef<HTMLDialogElement>(null),letter=useRef<HTMLParagraphElement>(null);
 const motionSeen=useRef(false),audio=useRef<SongController>(null),timer=useRef<number>(undefined),busy=useRef(false),first=useRef(true);
 const finishLetter=useRef<()=>void>(undefined),openedOnce=useRef(false);
 const dialogue=useRef<HTMLSpanElement>(null);
 const names=useMemo<StoryNames>(()=>({recipient:gift.recipient||'صاحب الهدية',sender:gift.sender||'مرسل الهدية',
  voice:['female','أنثى'].includes(gift.gender)?'female':['male','ذكر'].includes(gift.gender)?'male':'neutral'}),[gift.recipient,gift.sender,gift.gender]);
 const beats=useMemo(()=>helloKittyBeats(names),[names]),beat=beats[scene];
 const songUrl=gift.audio||'';
 const [song,setSong]=useState<GiftSongSource|null>(null);
 const hasMedia=!!song||gift.images.length>0;
 const keepsake=useMemo<Keepsake>(()=>({sender:names.sender,recipient:names.recipient,message:gift.message,photos:gift.images.map(image=>image.url)}),[names,gift.message,gift.images]);

 useEffect(()=>{
  const key=matchMedia('(prefers-reduced-motion: reduce)');
  const change=()=>setReduced(key.matches);key.addEventListener('change',change);
  return ()=>{key.removeEventListener('change',change);window.clearTimeout(timer.current);};
 },[]);
 useEffect(()=>{
  const abort=new AbortController();
  const images=root.current;
  setStatus('loading');setIssue('');
  void loadPublicModule('/theme-runtime/runtime.js').then(module=>Promise.all([
   module.prepareImages(images,abort.signal),module.prepareFonts(document,abort.signal),
  ])).then(()=>{if(!abort.signal.aborted)setStatus('ready');},()=>{if(!abort.signal.aborted)setStatus('error');});
  return ()=>abort.abort();
 },[retry]);
 useEffect(()=>{
  let cancelled=false;
  const container=document.getElementById('youtube-container');
  let player:SongController|undefined;
  setSong(null);setSongState('none');setSongPrepared(!songUrl);
  if(songUrl)void loadPublicModule('/theme-runtime/runtime.js').then(module=>{
   if(cancelled)return;
   const source=module.parseAudio(songUrl);
   if(source.kind!=='mp3'&&source.kind!=='youtube'){reception?.current?.fail('audio');return;}
   const controller:SongController=module.createAudioController(songUrl,gift.audio?gift.start:0,(state:string)=>{if(!cancelled)setSongState(state);},{timeout:5000});
   player=controller;audio.current=controller;
   setSong({kind:source.kind,url:songUrl,startSeconds:gift.audio?gift.start:0,title:'أغنيتنا المفضلة'});
   void controller.prepare().then(()=>{if(!cancelled)setSongPrepared(true);});
  }).catch(()=>{if(!cancelled)reception?.current?.fail('audio');});
  return ()=>{cancelled=true;player?.dispose();if(audio.current===player)audio.current=null;container?.replaceChildren();};
 },[songUrl,gift.audio,gift.start,reception]);
 useEffect(()=>{
  if(first.current){first.current=false;return;}
  heading.current?.focus({preventScroll:true});
  stage.current?.scrollTo({top:0});
 },[scene,phase]);
 useEffect(()=>{
  if(scene!=='letter'||!letter.current)return;
  const element=letter.current;
  if(reduced||!gift.message){element.textContent=gift.message;setLetterDone(true);return;}
  let active=true,writer:{finish():void;dispose():void}|undefined,shown=false;
  finishLetter.current=()=>{shown=true;if(writer)writer.finish();else{element.textContent=gift.message;setLetterDone(true);}};
  void loadPublicModule('/theme-runtime/message-runtime.js').then(module=>{
   if(!active||shown)return;
   writer=module.createWriter(element,gift.message,{interval:31,maxDuration:6000,onComplete:()=>{if(active)setLetterDone(true);}});
  }).catch(()=>{if(active)finishLetter.current?.();});
  return ()=>{active=false;writer?.dispose();};
 },[scene,gift.message,reduced]);
 useEffect(()=>{
  if(dialog!=='legal')return;
  const modal=info.current;modal?.showModal();
  return ()=>modal?.close();
 },[dialog]);

 function settle(next:Scene){
  busy.current=false;setPhase('idle');setScene(next);setIssue('');
  if(next==='letter')setLetterDone(false);
  if(next==='goodbye'&&!reduced&&!motionSeen.current){motionSeen.current=true;setPlayLogo(true);}
 }
 function change(next:Scene,wait=510){
  if(busy.current)return;
  if(reduced){settle(next);return;}
  busy.current=true;setPhase('change');
  timer.current=window.setTimeout(()=>settle(next),wait);
 }
 async function open(event:MouseEvent<HTMLButtonElement>){
  if(busy.current||status!=='ready')return;
  busy.current=true;setOpening(true);
  try{
   if(onOpen&&!openedOnce.current){await onOpen(event);openedOnce.current=true;}
   audio.current?.play();
   setAudioNotice(!!songUrl);
   busy.current=false;change('name',sceneReview?1740:780);
  }catch{busy.current=false;setIssue('تعذّر فتح الهدية الآن. حاول مرة أخرى.');}
  finally{setOpening(false);}
 }
 useEffect(()=>{
  if(!reception)return;
  if(status==='error'){reception.current?.fail('assets');return;}
  if(status!=='ready'||!songPrepared)return;
  if(audio.current)reception.current?.attachAudio(audio.current);
  reception.current?.ready(()=>{setAudioNotice(!!songUrl);settle('name');},()=>heading.current?.focus({preventScroll:true}));
 },[status,songPrepared,reception,songUrl]);
 function advance(){
  if(busy.current)return;
  if(scene==='sender'&&phase==='idle'){
   setPhase('sender');return;
  }
  if(scene==='joke'&&phase==='idle'){
   setPhase('joke');
   busy.current=true;
   timer.current=window.setTimeout(()=>{busy.current=false;settle('heart');},reduced?1700:2300);
   return;
  }
  if(sceneReview&&scene==='name'){
   setPhase('change');busy.current=true;
   timer.current=window.setTimeout(()=>{busy.current=false;setReviewDone(true);},reduced?0:810);
   return;
  }
  if(scene==='letter'){change(hasMedia?'album':'goodbye');return;}
  const next=sceneAfter[scene];
  if(next)change(next,scene==='heart'?830:scene==='flower'?690:510);
 }
 function replay(){
  window.clearTimeout(timer.current);setDialog(undefined);setLetterDone(false);setReviewDone(false);
  if(audio.current?.state==='playing')audio.current.toggle();
  audio.current?.seek(gift.audio?gift.start:0);setAudioNotice(false);setPlayLogo(false);
  settle('opening');
 }
 const displayLine=scene==='sender'&&phase==='sender'?senderReveal(names):
  scene==='joke'&&phase==='joke'?'زين زين، لا تستعجل'+(names.voice==='female'?'ين':'')+' عليّ! 😂':beat.line;
 useEffect(()=>{
  const element=dialogue.current;
  if(scene==='opening'||phase==='change'||!element)return;
  if(reduced){element.textContent=displayLine;return;}
  let active=true,writer:{dispose():void}|undefined;
  void loadPublicModule('/theme-runtime/message-runtime.js').then(module=>{
   if(!active)return;
   const duration=scene==='joke'&&phase==='joke'?850:1210;
   writer=module.createWriter(element,displayLine,{interval:23,maxDuration:duration});
  }).catch(()=>{if(active)element.textContent=displayLine;});
  return ()=>{active=false;writer?.dispose();};
 },[scene,phase,displayLine,reduced]);
 const canPlay=audioNotice&&['unavailable','blocked','ready'].includes(songState)&&scene!=='opening';
 const playerOptions=useMemo(()=>audio.current?{audio:{mode:'borrowed' as const,controller:audio.current},theme:{accent:'#9c2f59',background:'#fff4f8',foreground:'#452238'}}:undefined,[song]);
 const localStory=scene!=='opening'&&(!['letter','album','goodbye'].includes(scene))&&!(sceneReview&&scene==='name');
 const reviewing=sceneReview&&(scene==='opening'||scene==='name');
 return <main ref={root} className="hk-experience" dir="rtl" data-scene-review={reviewing||undefined} data-scene={scene} data-phase={phase} data-preview={preview||undefined}
   data-palette={colors[sceneOrder.indexOf(scene)%colors.length]}>
  {reviewing?<ReviewBackdrop retryKey={retry}/>:<div className="hk-film" aria-hidden="true"><i/><i/><i/><b>✧</b><b>♡</b></div>}
  <header className="hk-top">
   <img src={logo} alt="أمنية" width="44" height="44" data-gift-essential/>
   <div className="hk-top-controls">
    <button type="button" onClick={()=>setDialog('legal')} aria-label="الوثائق والمساعدة">؟</button>
   </div>
  </header>
  <div className="hk-frame" ref={stage}>
   {!!assets?.background&&<img className="hk-versioned-bg" src={assets.background} alt=""/>}
   {sceneReview&&scene==='opening'&&<>
    <img key={'kitty-'+retry} className="hk-essential" src={kittyArt} alt="" data-gift-essential/>
    <ReviewEnvelope ready={status==='ready'} failed={status==='error'} opening={opening} untying={phase==='change'}
     issue={issue} retryKey={retry} onOpen={event=>void open(event)} onRetry={()=>setRetry(value=>value+1)}/>
   </>}
   {sceneReview&&scene==='name'&&<ReviewName displayLine={displayLine} answer={beat.reply??'إي، أني 🎀'}
    confirmed={phase==='change'} done={reviewDone} heading={heading} dialogue={dialogue} onConfirm={advance} onReplay={replay}/>}
   {!sceneReview&&scene==='opening'&&<section className="hk-shot hk-intro" data-status={status}>
    <div className="hk-halo"/>
    {assets?.decoration&&<img className="hk-intro-decoration" src={assets.decoration} alt=""/>}
    <button className="hk-touch-prop" type="button" onClick={event=>void open(event)}
      disabled={status!=='ready'||opening||phase==='change'} aria-label="افتح الهدية بلمس الفيونكة">
      <Silks kind="envelope"/><img key={retry} className="hk-essential" src={ribbon} alt="" data-gift-essential/>{phase==='change'&&particles('✦')}
    </button>
    <h1 ref={heading as React.RefObject<HTMLHeadingElement>} tabIndex={-1}>{beat.line}</h1>
    {(status==='loading'||opening)&&<p role="status">نجهّز هديتك…</p>}
    {status==='ready'&&!opening&&phase!=='change'&&<p className="hk-touch-hint">المس الفيونكة</p>}
    {status==='error'&&<button className="hk-pill" type="button" onClick={()=>setRetry(value=>value+1)}>إعادة المحاولة</button>}
    {issue&&<p role="alert">{issue}</p>}
   </section>}
   {localStory&&<section className="hk-shot hk-dialogue" key={scene}>
    <div className="hk-prop-set">
     <div className="hk-halo"/>
     {scene==='name'&&<span className="hk-drift" aria-hidden="true">✦</span>}
     {['flower','heart'].includes(scene)?<button type="button" className="hk-touch-prop" onClick={advance}
      disabled={phase==='change'} aria-label={scene==='flower'?'استلم وردتك':'افتح الرسالة من القلب'}>
       <Silks kind={beat.prop}/>{phase==='change'&&particles(scene==='flower'?'❀':'✦')}
       {scene==='heart'&&phase==='change'&&<span className="hk-transform-envelope"><Silks kind="envelope"/></span>}
     </button>:<div className="hk-prop">
       <Silks kind={beat.prop}/>{(scene==='welcome'||phase==='sender'||phase==='joke')&&particles(phase==='joke'?'❋':'✦')}
     </div>}
    </div>
    <article className="hk-writing">
     <p key={displayLine} className="hk-bubble" ref={heading as React.RefObject<HTMLParagraphElement>} tabIndex={-1}>
      <span className="hk-reserve" aria-hidden="true">{displayLine}</span><span className="hk-typed" aria-hidden="true" ref={dialogue}/><span className="hk-sr">{displayLine}</span>
     </p>
     {(beat.reply||scene==='heart')&&phase!=='joke'&&<button className="hk-pill" type="button" onClick={advance} disabled={phase==='change'}>
      {scene==='sender'&&phase==='sender'?'شنو دزلي؟ 🥺':scene==='heart'?'المس القلب':beat.reply}
     </button>}
     {phase==='joke'&&<button type="button" className="hk-pill" onClick={()=>{window.clearTimeout(timer.current);settle('heart');}}>كمّل 🩷</button>}
    </article>
   </section>}
   {scene==='letter'&&<section className="hk-shot hk-letter">
    <div className="hk-letter-envelope" aria-hidden="true"><Silks kind="envelope"/></div>
    <article className="hk-note">
     <h1 ref={heading as React.RefObject<HTMLHeadingElement>} tabIndex={-1}>رسالة من القلب</h1>
     <div className="hk-names"><span>إلى <b>{names.recipient}</b></span><span>من <b>{names.sender}</b></span></div>
     <p className="hk-message" tabIndex={0} dir="auto" ref={letter}/>
    </article>
    {!letterDone&&<button type="button" className="hk-text-button" onClick={()=>finishLetter.current?.()}>إظهار الرسالة كاملة</button>}
    {letterDone&&<button type="button" className="hk-pill" disabled={phase==='change'} onClick={advance}>{hasMedia?'بعد أكو شي؟ 🥺':'كمّل للحظة الأخيرة 🎀'}</button>}
   </section>}
   {scene==='album'&&<section className="hk-shot hk-album">
    <h1 ref={heading as React.RefObject<HTMLHeadingElement>} tabIndex={-1}>ألبوم الذكريات</h1>
    <link rel="stylesheet" href="/theme-runtime/gift-media.css"/>
    <div className="hk-polaroid" onClick={event=>{
     const target=event.target;
     if(target instanceof HTMLButtonElement&&target.closest('.gift-media__navigation')&&['التالي','السابق'].includes(target.textContent??'')){
     }
    }}><GiftMediaEnding images={gift.images} song={playerOptions?song:null} options={playerOptions}/></div>
    <button className="hk-pill" type="button" onClick={advance} disabled={phase==='change'}>لحظة أخيرة 🤍</button>
   </section>}
   {scene==='goodbye'&&<section className="hk-shot hk-goodbye">
    <div className="hk-goodbye-art"><Silks kind="card"/>{particles('♡')}</div>
    <h1 ref={heading as React.RefObject<HTMLHeadingElement>} tabIndex={-1}>{beat.line}</h1>
    <div className="hk-goodbye-actions">
     <button className="hk-pill" type="button" onClick={()=>setDialog('keep')}>احتفظ برسالتك</button>
     <button className="hk-pill" type="button" onClick={()=>setDialog('share')}>شارك لحظتك</button>
     <button className="hk-text-button" type="button" onClick={replay}>{giftReplayLabel}</button>
    </div>
    <div className="hk-brand-end">
     <img src={playLogo&&!reduced?'/brand/v1/mark-draw-red.svg':'/brand/v1/mark-red.svg'} alt="أمنية"/>
     <p>شكراً لأنك سمحت لنا بأن نكون جزءاً من لحظتك الجميلة</p>
     <a href="/themes">استكشف هدايا أمنية</a>
    </div>
   </section>}
  </div>
  {canPlay&&<aside className="hk-audio-helper" aria-label="صوت الهدية">
   <button type="button" onClick={()=>audio.current?.play()}>تشغيل الصوت</button>
   <button type="button" onClick={()=>setAudioNotice(false)}>متابعة دون صوت</button>
  </aside>}
  <div className="hk-youtube" id="youtube-container" aria-hidden="true" inert/>
  {dialog&&dialog!=='legal'&&<HelloKittyKeepsake kind={dialog} gift={keepsake} onClose={()=>setDialog(undefined)}/>}
  {dialog==='legal'&&<dialog ref={info} className="hk-dialog" aria-label="وثائق أمنية" onCancel={event=>{event.preventDefault();setDialog(undefined);}}>
   <header><h2>أمنية</h2><button type="button" aria-label="إغلاق" onClick={()=>setDialog(undefined)}>×</button></header>
   <nav><a href="/terms">الشروط والأحكام</a><a href="/privacy-policy">سياسة الخصوصية</a><a href="/contact">التواصل والدعم</a></nav>
  </dialog>}
 </main>;
}
