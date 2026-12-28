import {lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react';
import {Pause,Play} from 'lucide-react';
import {brandLogo} from '../../brand/assets';
import {FIRST_WISH_NAME,FIRST_WISH_SLUG} from '../../theme-management/firstWish';
import {analyticsRoute} from '../../website-cms/analyticsScope';
import type {GiftDraft} from '../policy';
import type {GiftAudioController,GiftImage} from '../media/types';
import RecipientOpening from '../RecipientOpening';
import {useRecipientHost,type RecipientMode} from '../recipientHost';
import {loadPublicModule} from '../publicModules';
import {Album,Letter} from './Readings';
import {ActionCue,Box,Door,Envelope,FinaleDecoration,Globe,ScenePicture,Tree} from './SceneObjects';
import {nextWishScene,sceneImage,scenes,shotAsset,wideWishQuery,wishAsset,wishFraming,wishWords,type WishFraming,type WishScene} from './story';
import TypedLines from './TypedLines';
import Finale from './Finale';
import './first-wish.css';

const Keepsake=lazy(()=>import('./Keepsake'));
const memoryModule=()=>loadPublicModule('/theme-runtime/shared-memory.js');
type Audio=GiftAudioController&{prime():void;confirm():void;cancel():void;seek(seconds:number):void};
const assets:Record<WishScene,string[]> = {
 door:[],tree:[],box:['box-bare','box-open'],globe:[],letter:[],album:[],finale:['keepsake-album'],
};
const loaded=new Map<string,Promise<void>>();

function preload(src:string){
 const current=loaded.get(src);
 if(current)return current;
 const image=new Image();
 const pending=new Promise<void>((resolve,reject)=>{
  const timer=window.setTimeout(()=>done(false),6500);
  function done(ok:boolean){
   clearTimeout(timer);
   image.onload=null;image.onerror=null;
   if(ok)resolve();else reject(Error('FIRST_WISH_IMAGE'));
  }
  image.onerror=()=>done(false);
  image.onload=()=>{void image.decode().then(()=>done(true),()=>done(false));};
  image.src=src;
 }).catch(error=>{loaded.delete(src);throw error;});
 loaded.set(src,pending);
 return pending;
}

async function prepareScene(scene:WishScene,framing:WishFraming){
 const layers=scene==='box'?assets[scene].map(name=>shotAsset(name,framing)):assets[scene].map(wishAsset);
 if(scene==='door')layers.push(sceneImage('tree',framing));
 await Promise.all([sceneImage(scene,framing),...layers].map(preload));
}

const reportPreview=(action:string)=>{
 const current=analyticsRoute(location.pathname);
 if(current?.preview&&current.theme===FIRST_WISH_SLUG){
  window.dispatchEvent(new CustomEvent('oomnia-public-preview',{detail:{slug:FIRST_WISH_SLUG,action}}));
 }
};

export default function FirstWish({gift,photos,mode,shortId,issuedAt}:{
 gift:GiftDraft;photos:readonly GiftImage[];mode:RecipientMode;shortId?:string;issuedAt?:string;
}){
 const [scene,setScene]=useState<WishScene>('door'),[intro,setIntro]=useState(false),[interacted,setInteracted]=useState(false);
 const [framing,setFraming]=useState(wishFraming);
 const [incoming,setIncoming]=useState<{scene:WishScene;framing:WishFraming}>();
 const [letterPhase,setLetterPhase]=useState<'closed'|'opening'|'open'|'reading'>('closed');
 const [keep,setKeep]=useState(false),[run,setRun]=useState(0),[sound,setSound]=useState(gift.song_url?'preparing':'none');
 const [failedScene,setFailedScene]=useState<WishScene>();
 const [phrase,setPhrase]=useState('');
 const stage=useRef<HTMLElement>(null),youtube=useRef<HTMLDivElement>(null),player=useRef<Audio>(null);
 const timer=useRef(0),transitioning=useRef(false),action=useRef(false),opened=useRef(false),mounted=useRef(false);
 const images=photos.toSorted((a,b)=>a.order-b.order);
 const words=wishWords(gift.recipient_gender);
 const entry=useRecipientHost(mode,true);
 const {portFor,attempt}=entry;
 const active=entry.phase==='open';
 const memoryKey=shortId??FIRST_WISH_SLUG;

 useEffect(()=>{
  mounted.current=true;
  return()=>{mounted.current=false;clearTimeout(timer.current);};
 },[]);
 useEffect(()=>{
  const controller=new AbortController();
  const signal=controller.signal;
  const port=portFor(signal);
  let audio:Audio|undefined;
  if(gift.song_url)void loadPublicModule('/theme-runtime/runtime.js').then(runtime=>{
   if(signal.aborted)return;
   audio=runtime.createAudioController(gift.song_url,gift.song_start_seconds,(state:string)=>{
    if(!signal.aborted)setSound(state);
   },{youtubeContainer:youtube.current,timeout:6500}) as Audio;
   player.current=audio;
   port?.attachAudio(audio);
   if(opened.current)audio.play();
   else void audio.prepare();
  }).catch(()=>{if(!signal.aborted)setSound('unavailable');});
  const firstFraming=wishFraming();
  void Promise.all([
   prepareScene('door',firstFraming),
   document.fonts.load('400 24px "First Wish Naskh"','أمنية').catch(()=>[]),
  ]).then(()=>{
   if(signal.aborted)return;
   setFraming(firstFraming);
   port?.progress(.94);
   port?.ready(()=>{
    opened.current=true;
    if(!shortId)reportPreview('theme_preview_start');
   },()=>stage.current?.focus());
  }).catch(()=>{if(!signal.aborted)port?.fail('assets');});
  return()=>{controller.abort();audio?.dispose();if(player.current===audio)player.current=null;};
 },[attempt,portFor,gift.song_url,gift.song_start_seconds,shortId]);
 useEffect(()=>{
  if(!active)return;
  const media=matchMedia(wideWishQuery);
  let latest=0,cancelled=false;
  function resize(){
   const wanted=wishFraming(),request=++latest;
   if(wanted===framing)return;
   void prepareScene(scene,wanted).then(()=>{
    if(!cancelled&&request===latest)setFraming(wanted);
   }).catch(()=>{/* Keep the complete current frame until the replacement is available. */});
  }
  media.addEventListener('change',resize);resize();
  return()=>{cancelled=true;media.removeEventListener('change',resize);};
 },[active,scene,framing]);
 useEffect(()=>{
  if(!active)return;
  let live=true;
  void memoryModule().then(memory=>{if(live)setPhrase(memory.memoryPhrase(memoryKey));}).catch(()=>{});
  return()=>{live=false;};
 },[active,memoryKey]);
 useEffect(()=>{
  if(!active)return;
  const following=scenes.slice(scenes.indexOf(scene)+1).filter(item=>item!=='album'||photos.length>0);
  const next=following[0];if(!next)return;
  const saveData=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection;
  const more=!saveData?.saveData&&!['slow-2g','2g'].includes(saveData?.effectiveType??'');
  let cancelled=false;
  void prepareScene(next,framing).then(()=>{
   if(!cancelled&&more&&following[1])return prepareScene(following[1],framing);
  }).catch(()=>{/* The transition retries it on demand. */});
  return()=>{cancelled=true;};
 },[active,scene,framing,photos.length]);

 const introDone=useCallback(()=>setIntro(true),[]);
 function delay(callback:()=>void,time:number){
  clearTimeout(timer.current);
  timer.current=window.setTimeout(callback,time);
 }
 function change(next:WishScene,time=0){
  if(transitioning.current)return;
  transitioning.current=true;
  setFailedScene(undefined);
  const nextFraming=wishFraming();
  const prepared=prepareScene(next,nextFraming).then(()=>true,()=>false);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  delay(()=>{
   void prepared.then(ready=>{
    if(!mounted.current)return;
    if(!ready){transitioning.current=false;setFailedScene(next);return;}
    setIncoming({scene:next,framing:nextFraming});
    delay(()=>{
     if(!mounted.current)return;
     transitioning.current=false;action.current=false;
     setFraming(nextFraming);setIntro(false);setInteracted(false);setLetterPhase('closed');setScene(next);setIncoming(undefined);
     if(scene==='finale'){setRun(value=>value+1);player.current?.seek(gift.song_start_seconds);player.current?.play();}
     if(next==='finale'&&!shortId)reportPreview('theme_preview_complete');
    },reduced?160:720);
   });
  },reduced?Math.min(time,700):time);
 }
 function advance(time=0){change(nextWishScene(scene,images.length>0),time);}
 function interact(){
  if(action.current||transitioning.current)return;
  action.current=true;
  setInteracted(true);
  if(scene==='door')advance(1710);
  if(scene==='box')advance(2170);
 }
 function openEnvelope(){
  if(action.current||transitioning.current)return;
  action.current=true;setLetterPhase('opening');
  delay(()=>setLetterPhase('open'),880);
 }

 const storyAction=scene==='letter'?words.instructions.letter:scene==='finale'?'':words.instructions[scene];
 const instructions=scene==='letter'&&letterPhase!=='closed'?words.instructions.paper:storyAction;
 const reading=scene==='letter'&&letterPhase==='reading';
 const reveal=interacted&&(scene==='tree'||scene==='globe');
 const lines=reveal?scene==='tree'?words.treeReveal:words.midnight:words[scene];
 const showHint=intro&&!interacted&&!reading&&!incoming&&scene!=='finale'&&scene!=='album'&&!(scene==='letter'&&letterPhase==='opening');

 return <>
  <main className="fw-stage" ref={stage} tabIndex={-1} dir="rtl" data-scene={scene}
   data-action={interacted||undefined} data-letter={scene==='letter'?letterPhase:undefined} data-framing={framing}
   data-fading={!!incoming||undefined}
   aria-label={FIRST_WISH_NAME} inert={!active} aria-hidden={!active||undefined}>
   <header className="fw-brand"><span>أمنية | <bdi>OOMNIA</bdi></span><img src={brandLogo('mark','white')} alt="أمنية"/></header>
   <div className="fw-media-host" aria-hidden="true" ref={youtube}/>
   {active&&gift.song_url&&<button className="fw-audio" type="button" onClick={()=>{
    if(sound==='playing')player.current?.toggle();else player.current?.play();
   }} aria-label={sound==='playing'?'إيقاف الأغنية مؤقتاً':'تشغيل أغنية الهدية'}>
    {sound==='playing'?<Pause size={17}/>:<Play size={17}/>}
    {sound==='blocked'||sound==='unavailable'?'إعادة تشغيل الأغنية':null}
   </button>}
   {active&&<>
    <div key={run+':'+scene} className="fw-plate">
     <ScenePicture scene={scene} framing={framing}/>
     {scene==='door'&&<Door framing={framing} ready={!interacted&&!incoming} complete={interact} label={words.instructions.door}/>}
     {scene==='tree'&&<Tree ready={!interacted&&!incoming} complete={interact} label={words.instructions.tree} recipient={gift.recipient_name}/>}
     {scene==='box'&&<Box framing={framing} ready={!interacted&&!incoming} complete={interact} label={words.instructions.box} sender={gift.sender_name}/>}
     {scene==='globe'&&<Globe ready={!interacted&&!incoming} complete={interact} label={words.instructions.globe}/>}
     {scene==='letter'&&<Envelope ready={!incoming} complete={openEnvelope} label={words.instructions.letter} framing={framing}
       paperLabel={words.instructions.paper} phase={letterPhase} onPull={()=>setLetterPhase('reading')}/>}
     {scene==='album'&&<Album photos={images} enabled={!incoming} framing={framing} prompt={words.instructions.album}
       finishLabel={words.albumEnd} finish={()=>advance()} controlsTarget={stage.current}/>}
     {scene==='finale'&&<FinaleDecoration album={images.length>0}/>}
     {showHint&&<ActionCue>{instructions}</ActionCue>}
    </div>
    {incoming&&<div className="fw-incoming" data-shot={incoming.framing} aria-hidden="true">
     <ScenePicture scene={incoming.scene} framing={incoming.framing}/>
    </div>}
    {!reading&&scene!=='finale'&&<div className="fw-top-copy" data-reveal={reveal||undefined}>
     <TypedLines key={scene+(reveal?'-reveal':'')} lines={lines}
      onComplete={reveal?()=>{if(!transitioning.current&&!failedScene)advance(scene==='globe'?2900:1800);}:introDone}/>
    </div>}
    {reading&&<Letter message={gift.message} sender={gift.sender_name} recipient={gift.recipient_name}
      finishLabel={words.letterEnd} finish={()=>advance()}/>}
    {scene==='finale'&&<Finale framing={framing} lines={words.finale} phrase={phrase}
     save={()=>setKeep(true)} replay={()=>change('door')}/>}
    {failedScene&&<aside className="fw-scene-error" role="alert">
     تعذّر تجهيز جزء من الهدية. <button type="button" onClick={()=>change(failedScene)}>إعادة المحاولة</button>
    </aside>}
   </>}
  </main>
  {keep&&<Suspense fallback={<p className="fw-scene-error" role="status">جارٍ تجهيز الذكرى…</p>}>
   <Keepsake gift={gift} giftKey={memoryKey} issuedAt={issuedAt} album={images.length>0} close={()=>setKeep(false)}/>
  </Suspense>}
  <RecipientOpening slug={FIRST_WISH_SLUG} giftKey={shortId} recipient={mode.recipient} gender={mode.gender}
   phase={entry.phase} progress={entry.progress} error={entry.error} onOpen={entry.open} onReveal={entry.reveal} onRetry={entry.retry}/>
 </>;
}
