import {useEffect,useMemo,useRef,useState,type CSSProperties,type MouseEvent,type PointerEvent} from 'react';
import {giftReplayLabel} from '../replayLabel';
import {Copy,FileDown,Image as ImageIcon,Redo2,Share2,Volume2} from 'lucide-react';
import type {RuntimeAssets} from '../../theme-management/runtimeSlots';
import {giftPath} from '../../issuance/giftToken';
import type {HelloKittyData} from '../HelloKittyEdition';
import HelloKittyKeepsake from '../HelloKittyKeepsake';
import {loadPublicModule} from '../publicModules';
import {Album,orderedPhotos,SongCard} from './Media';
import {LinkDialog,PersonalStory,StoryDialog} from './Sharing';
import {character,makeCards,petals,prop,roses,roseNames,type Names,type Rose,type Scene,type Sound} from './story';
import {useKittyEffects,useThemeAudio} from './audio';
import './kitty-v2.css';

type Props = {
 gift:HelloKittyData;
 assets?:RuntimeAssets;
 previewUrl:string;
 giftToken?:string;
};

function Letter({message,names,onContinue}:{message:string;names:Names;onContinue:()=>void}){
 const paper=useRef<HTMLParagraphElement>(null),finish=useRef<()=>void>(undefined);
 const [done,setDone]=useState(!message);
 useEffect(()=>{
  let active=true,completed=false,writer:{finish():void;dispose():void}|undefined;
  const paragraph=paper.current;
  if(!paragraph)return;
  function show(){
   completed=true;
   if(writer)writer.finish();
   else{if(paragraph)paragraph.textContent=message;setDone(true);}
  }
  finish.current=show;
  if(!message||matchMedia('(prefers-reduced-motion: reduce)').matches)show();
  else void loadPublicModule('/theme-runtime/message-runtime.js').then(runtime=>{
   if(active&&!completed)writer=runtime.createWriter(paragraph,message,{interval:28,maxDuration:5500,onComplete:()=>{if(active)setDone(true);}});
  },()=>{if(active)show();});
  return ()=>{active=false;writer?.dispose();finish.current=undefined;};
 },[message]);
 return <section className="kv-reading">
  <div className="kv-letter">
  <img className="kv-letter-bow" src={prop('bow-pink')} alt=""/>
  <div className="kv-letter-caption">
   <h1 className="kv-focus" tabIndex={-1}>رسالة من القلب</h1>
   <span>من <bdi>{names.sender}</bdi> إلى <bdi>{names.recipient}</bdi> ♡</span>
  </div>
  <div className="kv-letter-content" tabIndex={0} role="region" aria-label="نص رسالة الهدية">
   <p className="kv-sr" dir="auto">{message}</p>
   <p dir="auto" aria-hidden="true" ref={paper}/>
  </div>
  </div>
  <div className="kv-letter-tools">
   {!done&&<button type="button" className="kv-text" onClick={()=>finish.current?.()}>إظهار الرسالة كاملة</button>}
   <button className="kv-action" type="button" onClick={onContinue}>متابعة ♡</button>
  </div>
 </section>;
}

function PetalPlay({color,hint,onComplete,onSwipe,reduced}:{color:'pink'|'purple';hint?:string;onComplete:()=>void;onSwipe:()=>void;reduced:boolean}){
 const start=useRef<{x:number;y:number}|null>(null),front=useRef<number>(0);
 const [cleared,setCleared]=useState(0),[previous,setPrevious]=useState(0);
 const [departure,setDeparture]=useState({x:24,y:-80});
 const finish=useRef<number>(undefined);
 useEffect(()=>()=>{if(finish.current!==undefined)clearTimeout(finish.current);},[]);
 useEffect(()=>{if(reduced&&front.current===petals.length)onComplete();},[reduced,onComplete]);
 function clear(amount:number,x:number,y:number){
  if(front.current===petals.length)return;
  onSwipe();
  const next=Math.min(petals.length,front.current+amount);
  setPrevious(front.current);front.current=next;setDeparture({x,y});setCleared(next);
  if(next===petals.length){
   if(reduced)onComplete();
   else finish.current=window.setTimeout(onComplete,340);
  }
 }
 function swipeEnd(event:PointerEvent<HTMLDivElement>){
  const origin=start.current;
  start.current=null;
  if(!origin)return;
  const dx=event.clientX-origin.x,dy=event.clientY-origin.y;
  if(Math.hypot(dx,dy)>=34)clear(4,Math.min(160,Math.max(-160,dx)),Math.min(160,Math.max(-160,dy)));
 }
 return <>
  <div className="kv-petals" aria-hidden="true"
   onPointerDown={event=>{
    if(!event.isPrimary||event.button!==0)return;
    start.current={x:event.clientX,y:event.clientY};
    event.currentTarget.setPointerCapture(event.pointerId);
   }} onPointerUp={swipeEnd} onPointerCancel={()=>{start.current=null;}}
   style={{'--petal-x':departure.x+'px','--petal-y':departure.y+'px'} as CSSProperties}>
   {petals.map(([x,y,rotate],index)=>index>=previous&&<img data-cleared={index<cleared||undefined} key={index}
    src={prop('petal-'+color)} alt="" draggable={false}
    style={{'--petal-left':x+'%','--petal-top':y+'%','--petal-turn':rotate+'deg','--petal-delay':(index%4)*29+'ms'} as CSSProperties}/>)}
  </div>
  <button type="button" className="kv-petal-assist" disabled={cleared===petals.length} onClick={()=>clear(petals.length,44,-95)}>
   {hint&&<span>{hint}</span>}<small>اسحب البتلات أو اضغط لإزاحتها</small>
  </button>
 </>;
}



const entrances=['right','left','top','bottom'] as const;
const firstArt=['peek','confused','read-note'].map(character);
const nextChoices:Partial<Record<Scene,Scene[]>>={
 name:['found','denied'],denied:['note','caught'],note:['found','caught'],
 'pink-petals':['pink-reply'],'pink-reply':['surprise','purple'],
 'purple-petals':['purple-reply'],'purple-reply':['surprise','bouquet'],
 bouquet:['surprise','annoyed'],heart:['sender'],sender:['letter'],
 letter:['album','media','farewell'],album:['media'],media:['farewell'],farewell:['farewell-wave'],'farewell-wave':['keepsake'],
};
const propLabel:Partial<Record<Scene,string>>={
 pink:'افتح الوردة الوردية',purple:'افتح الوردة البنفسجية',heart:'اضغط القلب',
 sender:'افتح الظرف',album:'افتح ألبوم الذكريات',farewell:'استلم وردة الوداع',
};
const audioFor:Partial<Record<Scene,Sound[]>>={
 name:['happy-hop','question-comedy'],pink:['flower-bloom','petal-swipe'],
 heart:['heart-pulse'],sender:['paper-unfold'],farewell:['farewell-sparkle'],
};
const preloaded=new Map<string,Promise<boolean>>();
function preload(src:string){
 const known=preloaded.get(src);
 if(known)return known;
 const img=new Image();
 img.src=src;
 const result=img.decode().then(()=>true,()=>{preloaded.delete(src);return false;});
 preloaded.set(src,result);
 return result;
}

function World(){
 return <div className="kv-world" aria-hidden="true">
  <span className="kv-drift kv-drift-heart">♡</span>
  <img className="kv-drift kv-drift-bow" src={prop('bow-pink')} alt=""/>
  <span className="kv-drift kv-drift-glint">✧</span>
  <img className="kv-drift kv-drift-petal" src={prop('petal-pink')} alt=""/>
  <span className="kv-drift kv-drift-small">♡</span>
 </div>;
}

function KittenStory({gift,assets,previewUrl,giftToken,replay}:Props&{replay:()=>void}){
 const [entrance]=useState(()=>entrances[Math.floor(Math.random()*entrances.length)]);
 const [scene,setScene]=useState<Scene>('intro'),[earned,setEarned]=useState<Rose[]>([]);
 const [visiblePose,setVisiblePose]=useState('peek');
 const [dialog,setDialog]=useState<'letter'|'story'|'link'|'copy'>();
 const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [retry,setRetry]=useState(0),[readiness,setReadiness]=useState<'loading'|'ready'|'error'>('loading');
 const [hasInteracted,setHasInteracted]=useState(false);
 const sceneRef=useRef<Scene>('intro'),root=useRef<HTMLElement>(null);
 const interacted=useRef(false),lockedUntil=useRef(0);
 const effects=useKittyEffects();
 const names=useMemo<Names>(()=>({
  recipient:gift.recipient||'صاحب الهدية',sender:gift.sender||'مرسل الهدية',
  voice:['أنثى','female'].includes(gift.gender)?'female':['ذكر','male'].includes(gift.gender)?'male':'neutral',
 }),[gift.recipient,gift.sender,gift.gender]);
 const cards=useMemo(()=>makeCards(names),[names]),card=cards[scene];
 const photos=useMemo(()=>orderedPhotos(gift.images),[gift.images]);
 const story=useMemo(()=>({sender:names.sender,recipient:names.recipient,message:gift.message,photos:photos.map(image=>image.url),earned}),[names,gift.message,photos,earned]);
 const reading=scene==='letter';
 const song=useThemeAudio(gift.audio||assets?.audio||'',gift.audio?gift.start:0,reading);
 const publicPath=giftToken?giftPath('them-1-hello-kitty',giftToken):null;
 const shareUrl=publicPath?new URL(publicPath,location.origin).href:previewUrl;
 const petalColor=scene==='pink-petals'?'pink':scene==='purple-petals'?'purple':undefined;
 const lines=petalColor?card.lines.slice(0,1):card.lines;
 const compact=scene==='letter'||scene==='media'||scene==='keepsake';

 function go(to:Scene,sound?:Sound,rose?:Rose,event?:MouseEvent){
  if(sceneRef.current!==scene||performance.now()<lockedUntil.current||(event?.detail??0)>1)return;
  if(!interacted.current){
   interacted.current=true;
   setHasInteracted(true);
   song.start();
   effects.current?.unlock();
  }
  sceneRef.current=to;
  lockedUntil.current=performance.now()+ (reduced?150:to==='letter'?420:240);
  if(rose)setEarned(list=>list.includes(rose)?list:[...list,rose]);
  if(sound)void effects.current?.play(sound);
  setScene(to);
 }

 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>setReduced(media.matches);
  media.addEventListener('change',update);
  return ()=>media.removeEventListener('change',update);
 },[]);

 useEffect(()=>{
  if(!root.current)return;
  const abort=new AbortController(),element=root.current;
  void loadPublicModule('/theme-runtime/runtime.js').then(runtime=>
   Promise.all([runtime.prepareImages(element,abort.signal,8000),runtime.prepareFonts(document,abort.signal)])
  ).then(()=>{if(!abort.signal.aborted)setReadiness('ready');},()=>{if(!abort.signal.aborted)setReadiness('error');});
  return ()=>abort.abort();
 },[retry]);

 useEffect(()=>{
  if(readiness!=='ready')return;
  root.current?.scrollTo({top:0});
  root.current?.querySelector<HTMLElement>('.kv-focus')?.focus({preventScroll:true});
 },[scene,readiness]);

 useEffect(()=>{
  let active=true;
  void preload(character(card.pose)).then(decoded=>{
   if(active&&decoded)setVisiblePose(card.pose);
  });
  return ()=>{active=false;};
 },[card.pose]);

 useEffect(()=>{
  if(readiness!=='ready')return;
  const targets=card.next?[card.next]:nextChoices[scene]??[];
  for(const upcoming of targets){
   const frame=cards[upcoming];
   void preload(character(frame.pose));
   if(frame.prop)void preload(prop(frame.prop));
  }
  if(scene==='pink'||scene==='purple')void preload(prop('petal-'+scene));
  if(scene==='sender'){
   void preload(prop('envelope-open'));
   void preload(prop('letter-card-blank'));
  }
  if(scene==='album')void preload(prop('album-open'));
 },[scene,card,cards,readiness]);

 useEffect(()=>{
  if(hasInteracted)for(const effect of audioFor[scene]??[])effects.current?.preload(effect);
 },[scene,hasInteracted,effects]);

 function talk(event:MouseEvent){
  if(card.next)go(card.next,scene==='intro'?'knock-double':'dialogue-pop',undefined,event);
 }
 function touchProp(event:MouseEvent){
  if(scene==='pink'||scene==='purple')go(scene==='pink'?'pink-petals':'purple-petals','flower-bloom',scene,event);
  else if(scene==='heart')go('sender','heart-pulse',undefined,event);
  else if(scene==='sender')go('letter','paper-unfold',undefined,event);
  else if(scene==='album')go('media','paper-unfold',undefined,event);
  else if(scene==='farewell')go('farewell-wave','farewell-sparkle','farewell',event);
 }

 const label=propLabel[scene];
 const keepsakeHeading=names.voice==='female'?'ذكراج صارت جاهزة ♡':'ذكراك صارت جاهزة ♡';
 const canTalk=!!card.next;
 return <main ref={root} className="kv-experience" dir="rtl" data-scene={scene} data-reading={reading||undefined}
  data-entrance={entrance} data-compact={compact||undefined} data-ready={readiness==='ready'||undefined}>
  <World/>
  <div className="kv-dim" aria-hidden="true"/><div className="kv-glow" aria-hidden="true"/>
  <article className="kv-shell" aria-label="هدية هلو كيتي">
   {scene==='intro'&&readiness!=='ready'&&<div className="kv-preflight" aria-hidden="true" key={retry}>
    {firstArt.map(src=><img key={src} src={src} alt="" data-gift-essential/>)}
   </div>}
   {readiness==='ready'&&lines.length>0&&(canTalk?
    <button className="kv-dialogue kv-dialogue-button kv-focus" type="button" onClick={talk} key={scene}><span dir="auto">{lines[0]}</span></button>:
    <div className="kv-dialogue kv-focus" tabIndex={-1} key={scene}>{lines.map(line=><p key={line} dir="auto">{line}</p>)}</div>)}
   <div className="kv-stage" data-effect={card.effect}>
    <div className="kv-character" data-talk={canTalk||undefined} data-pose={visiblePose}>
     <div className="kv-character-motion">
      <img className="kv-character-image" src={character(visiblePose)} alt="" draggable={false}/>
      {visiblePose==='read-note'&&<span className="kv-note" title={names.recipient} aria-hidden="true"><bdi>{names.recipient}</bdi></span>}
     </div>
     {canTalk&&readiness==='ready'&&<button type="button" className="kv-character-touch" onClick={talk} aria-label="المس كيتي للمتابعة"/>}
    </div>
    {scene==='caught'&&<div className="kv-questions" aria-hidden="true"><i>؟</i><i>؟!</i></div>}
    {scene==='heart'&&<div className="kv-hearts" aria-hidden="true"><i>♡</i><i>♥</i><i>♡</i><i>♥</i></div>}
    {petalColor?<div className="kv-bloom" aria-hidden="true">
     <img src={prop('rose-'+petalColor+'-bud')} alt=""/><img src={prop(roses[petalColor])} alt=""/>
    </div>:card.prop&&(label?
     <button className="kv-prop kv-touch" data-prop={card.prop} type="button" aria-label={label} onClick={touchProp}>
      <img src={prop(card.prop)} alt="" draggable={false}/>
     </button>:<img src={prop(card.prop)} alt="" draggable={false} className="kv-prop" data-prop={card.prop}/>)}
    {scene==='sender'&&!reduced&&<img className="kv-morph-heart" src={prop('heart-pink')} alt=""/>}
   </div>
   {readiness==='ready'&&(canTalk||label)&&<p className="kv-prop-hint" aria-hidden="true"><span>♡</span>{label??'المس كيتي أو الفقاعة'}</p>}
   {petalColor&&<PetalPlay key={petalColor} color={petalColor} hint={card.lines[1]} reduced={reduced}
    onComplete={()=>go(petalColor==='pink'?'pink-reply':'purple-reply')}
    onSwipe={()=>{void effects.current?.play('petal-swipe');}}/>}
   {card.actions&&<div className="kv-actions">
    {card.actions.map((action,index)=><button className={'kv-action'+(index?' kv-secondary':'')} type="button"
     key={action.label} onClick={event=>go(action.to,action.sound??'dialogue-pop',action.earns,event)}>{action.label}</button>)}
   </div>}
   {scene==='intro'&&readiness==='loading'&&<p className="kv-load" role="status">نجهّز هديتك…</p>}
   {scene==='intro'&&readiness==='error'&&<button className="kv-text" type="button" onClick={()=>{setReadiness('loading');setRetry(value=>value+1);}}>إعادة المحاولة</button>}
   {scene==='letter'&&<>
    {!reduced&&<div className="kv-envelope-sequence" aria-hidden="true">
     <img className="kv-envelope-closed" src={prop('envelope-closed')} alt=""/>
     <img className="kv-envelope-open" src={prop('envelope-open')} alt=""/>
     <img className="kv-envelope-note" src={prop('letter-card-blank')} alt=""/>
    </div>}
    <Letter message={gift.message} names={names} onContinue={()=>go(photos.length?'album':song.audio||song.state==='preparing'?'media':'farewell')}/>
   </>}
   {scene==='media'&&<div className="kv-media" data-photos={photos.length>0||undefined}>
    <h1 className="kv-sr kv-focus" tabIndex={-1}>{photos.length?'ألبوم الذكريات':'أغنيتنا'}</h1>
    {photos.length>0&&<><p className="kv-dialogue">{cards.album.lines[0]}</p><Album images={photos}/></>}
    {song.audio&&<SongCard audio={song.audio} state={song.state}/>}
    <button className="kv-action" type="button" onClick={event=>go('farewell','dialogue-pop',undefined,event)}>متابعة ♡</button>
   </div>}
   {scene==='keepsake'&&<section className="kv-keepsake">
    <h1 className="kv-focus" tabIndex={-1}>{keepsakeHeading}</h1>
    <PersonalStory gift={story}/>
    <div className="kv-actions kv-closing">
     <button className="kv-action kv-secondary" type="button" onClick={()=>setDialog('link')}><Share2 size={17}/> مشاركة الرابط</button>
     <button className="kv-action kv-secondary" type="button" onClick={replay}><Redo2 size={17}/> {giftReplayLabel}</button>
     <button className="kv-text" type="button" onClick={()=>setDialog('copy')}><Copy size={16}/> {publicPath?'نسخ رابط الهدية':'نسخ رابط المعاينة'}</button>
     <button className="kv-text" type="button" onClick={()=>setDialog('letter')}><FileDown size={17}/> حفظ الرسالة</button>
     <button className="kv-text" type="button" onClick={()=>setDialog('story')}><ImageIcon size={17}/> مشاركة بطاقة</button>
    </div>
   </section>}
   {song.canResume&&!reading&&scene!=='media'&&<button className="kv-sound-prompt" type="button"
    aria-label="تشغيل الأغنية" onClick={()=>song.audio?.play()}><Volume2 size={18}/></button>}
   <footer className="kv-brand"><span>أمنية</span> <span aria-hidden="true">♡</span> <span lang="en">OOMNIA</span></footer>
  </article>
  <div id="youtube-container" className="kv-youtube" aria-hidden="true" inert/>
  {dialog==='story'&&<StoryDialog gift={story} onClose={()=>setDialog(undefined)}/>}
  {dialog==='letter'&&<HelloKittyKeepsake kind="keep" gift={story} onClose={()=>setDialog(undefined)}/>}
  {(dialog==='link'||dialog==='copy')&&<LinkDialog url={shareUrl} isSample={!publicPath} copyFirst={dialog==='copy'} onClose={()=>setDialog(undefined)}/>}
 </main>;
}

export default function HelloKittyV2(props:Props){
 const [attempt,setAttempt]=useState(0);
 return <KittenStory key={attempt} {...props} replay={()=>setAttempt(value=>value+1)}/>;
}
