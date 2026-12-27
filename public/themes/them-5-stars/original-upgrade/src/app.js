import {prepareNaskh} from '/theme-runtime/naskh.js';
import {createAudioController} from '/theme-runtime/runtime.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {selectBrandPhrase} from '/theme-runtime/brand-memory.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {shareGiftLink} from '/theme-runtime/keepsake-output.js';
import {mountTouchHearts} from '/theme-runtime/touch-hearts.js';
import {touchProfiles} from '/theme-runtime/touch-profiles.js';
import {createSky} from './sky.js';
import {starMemory} from './memory.js';

const duration=2330;
const randomCoordinate=()=>({x:.08+Math.random()*.84,y:.16+Math.random()*.64});
const simpleFrames=new Set(['reading','album','ending']);

export function mountGift(root,config,host={}){
 const life=storyLifetime(),on=life.listen.bind(life);
 const $=id=>root.getElementById(id),set=(id,text)=>{$(id).textContent=text;};
 const gift=$('star-gift'),target=$('target'),sky=createSky($('sky'));
 const feedback=mountTouchHearts(gift,{...touchProfiles.stars,signal:life.signal});
 const scenes=[...root.querySelectorAll('.scene')],motion=matchMedia('(prefers-reduced-motion: reduce)');
 const photos=config.photos??[];
 const male=config.gender==='male',say=(female,masculine)=>male?masculine:female;
 const phrase=selectBrandPhrase({linkId:config.giftId,gender:config.gender},'stars-preview').text;
 let phase='start',coordinate=randomCoordinate(),trigger,elapsed=0,lastFrame,formed=0;
 let queued=false,authorized=!host.onOpen,opening=false,pager,song,photoIndex=0,memoryUrl='',exportRequest,toastTimer;

 set('intro',say('بين كل هالنجوم... أكو نجمة وحدة تحمل اسمج.','بين كل هالنجوم... أكو نجمة وحدة تحمل اسمك.'));
 set('hint',say('دوري على النجمة اللي تلمع أكثر من البقية.','دوّر على النجمة اللي تلمع أكثر من البقية.'));
 set('recipient',config.recipient);
 set('reveal',say('تدرين منو اختار هالنجمة إلج؟','تدري منو اختار هالنجمة إلك؟'));
 set('sender-name',config.sender);
 set('sender-line',say('لأن إنتِ أحلى من كل نجوم الدنيا.','لأن إنت أحلى من كل نجوم الدنيا.'));
 set('open-letter-label',say('افتحي الرسالة','افتح الرسالة'));
 set('letter-name','إلى '+config.recipient);
 set('signature','من '+config.sender);
 set('after-reading',photos.length?'شوف الذكريات':'خلّيها ذكرى');
 set('brand-phrase',phrase);
 set('save',say('احفظي الذكرى','احفظ الذكرى'));
 $('share').hidden=!config.viewerUrl;

 function toast(text){
  life.cancel(toastTimer);set('status',text);$('status').hidden=!text;
  if(text)toastTimer=life.later(()=>{$('status').hidden=true;},3000);
 }
 function fitNames(){
  for(const item of root.querySelectorAll('.fittable')){
   if(!item.getClientRects().length)continue;
   item.style.fontSize='';
   let size=parseFloat(getComputedStyle(item).fontSize),max=item.id==='sender-name'?innerHeight*.31:innerHeight<470?38:58;
   while(item.offsetHeight>max&&size>6){size-=.5;item.style.fontSize=size+'px';}
  }
 }
 function box(element){
  const a=element.getBoundingClientRect(),b=gift.getBoundingClientRect();
  return {x:a.left-b.left,y:a.top-b.top,width:a.width,height:a.height};
 }
 function findPoint(){
  const area=box($('search-field'));
  if(!area.width)return;
  target.style.left=(32+coordinate.x*Math.max(0,area.width-64))+'px';
  target.style.top=(32+coordinate.y*Math.max(0,area.height-64))+'px';
 }
 function formName(){
  const area=box($('name-region')),pad=5;
  const width=Math.max(1,area.width-pad*2),height=Math.max(1,Math.min(440,area.height*.77));
  const from=trigger?{x:trigger.x*gift.clientWidth,y:trigger.y*gift.clientHeight}:{x:gift.clientWidth/2,y:gift.clientHeight/2};
  const points=sky.formation(config.recipient,{x:area.x+pad,y:area.y+(area.height-height)/2,width,height},from);
  gift.dataset.namePoints=String(points);
 }
 function draw(){
  if(document.hidden)return;
  sky.render(elapsed,phase,formed,motion.matches);
 }
 function beginFormation(){
  phase='form';gift.dataset.scene='form';
  $('form').hidden=false;
  $('search').inert=true;
  formName();queue();
  life.later(()=>{$('search').hidden=true;},motion.matches?0:460);
 }
 function tick(now){
  queued=false;
  if(document.hidden||life.signal.aborted)return;
  const delta=lastFrame===undefined?0:Math.min(50,now-lastFrame);
  lastFrame=now;elapsed+=delta;
  if(phase==='form'){
   formed=Math.min(duration,formed+delta);
   if(formed>=duration)showReveal();
  }
  draw();
  queue();
 }
 function queue(){
  if(!queued&&!motion.matches&&!document.hidden&&!simpleFrames.has(phase)){
   queued=true;life.frame(tick);
  }
 }
 function resize(){
  sky.resize(gift.clientWidth,gift.clientHeight,Math.min(devicePixelRatio,1.75));
  if(phase==='search')findPoint();
  if(phase==='form')formName();
  fitNames();draw();
 }
 function display(next,focus){
  if(pager){pager.dispose();pager=undefined;}
  phase=next;gift.dataset.scene=next;
  const active=$(next);scenes.forEach(scene=>{scene.hidden=scene!==active;});
  sky.clear();fitNames();draw();queue();
  focus?.focus({preventScroll:true});
 }
 function prepareSong(){
  song?.dispose();
  song=createAudioController(config.music,config.startSecond,undefined,{youtubeContainer:$('song')});
  host.entry?.attachAudio(song);void song.prepare();
 }
 function open(event){
  if(phase!=='start'||opening||!event.isTrusted)return;
  const begin=()=>{
   song.play();display('search');findPoint();
   if(event.detail===0)target.focus({preventScroll:true});
  };
  if(authorized){begin();return;}
  opening=true;$('open').disabled=true;
  void host.onOpen(event).then(()=>{
   if(life.signal.aborted)return;
   authorized=true;opening=false;begin();
  },()=>{
   if(life.signal.aborted)return;
   opening=false;$('open').disabled=false;toast('جرّب تفتح الهدية مرة ثانية.');
  });
 }
 function showReveal(){
  if($('reveal').hidden){
   $('reveal').hidden=false;gift.dataset.formed='true';
   $('reveal').focus({preventScroll:true});
  }
 }
 on($('open'),'click',open);
 on(gift,'click',event=>{
  if(phase!=='start'&&event.isTrusted&&!event.composedPath().includes($('replay'))&&['ready','blocked'].includes(song.state))song.play();
 },{capture:true});
 on($('search'),'pointermove',event=>{if(!motion.matches&&event.pointerType==='mouse')sky.parallax(event.clientX,event.clientY);},{passive:true});
 on(target,'click',event=>{
  if(phase!=='search'||!event.isTrusted)return;
  const point=box(target);
  trigger={x:(point.x+point.width/2)/gift.clientWidth,y:(point.y+point.height/2)/gift.clientHeight};
  target.disabled=true;formed=0;
  beginFormation();
  if(motion.matches){formed=duration;draw();showReveal();}
 });
 on($('reveal'),'click',()=>{
  if(phase==='form'&&formed>=duration){sky.sender(elapsed);display('sender',$('open-letter'));}
 });
 on($('open-letter'),'click',()=>{
  if(phase!=='sender')return;
  display('reading');
  pager=mountMessagePages($('message'),config.message,{
   signature:$('signature'),actions:[$('after-reading')],nextLabel:say('كمّلي القراءة','كمّل القراءة'),
   interval:29,maxDuration:8000,onStateChange:complete=>{$('after-reading').disabled=!complete;},
  });
  $('message').focus({preventScroll:true});
 });
 on($('after-reading'),'click',()=>{
  if(phase!=='reading'||pager.typing)return;
  if(!photos.length){enterEnding();return;}
  display('album',$('next-photo'));displayPhoto();
 });
 function displayPhoto(){
  const {src,alt}=photos[photoIndex],photo=$('photo');
  photo.alt=alt||'ذكرى '+(photoIndex+1);$('photo-failure').hidden=true;photo.src=src;
  $('previous-photo').disabled=photoIndex===0;
  set('photo-count',(photoIndex+1)+' / '+photos.length);
  set('next-photo',photoIndex===photos.length-1?'خلّيها ذكرى':'بعد صورة');
 }
 on($('photo'),'error',()=>{$('photo-failure').hidden=false;});
 on($('retry-photo'),'click',()=>{if(phase==='album'){ $('photo').removeAttribute('src');displayPhoto(); }});
 on($('previous-photo'),'click',()=>{if(phase==='album'&&photoIndex>0){photoIndex--;displayPhoto();}});
 on($('next-photo'),'click',()=>{
  if(phase!=='album')return;
  if(photoIndex<photos.length-1){photoIndex++;displayPhoto();}else enterEnding();
 });

 function revokeMemory(){
  exportRequest?.abort();exportRequest=undefined;$('memory-image').removeAttribute('src');
  if(memoryUrl)URL.revokeObjectURL(memoryUrl);
  memoryUrl='';
 }
 async function renderMemory(){
  revokeMemory();
  const request=new AbortController();exportRequest=request;
  $('save').disabled=true;set('memory-status','لحظة، دا نجهّز الذكرى…');
  try{
   const png=await starMemory({...config,phrase,coordinate},request.signal);
   if(request.signal.aborted||phase!=='ending')return;
   memoryUrl=URL.createObjectURL(png);
   $('memory-image').src=memoryUrl;set('memory-status','');set('save',say('احفظي الذكرى','احفظ الذكرى'));
  }catch{
   if(request.signal.aborted)return;
   set('memory-status','تعذّر تجهيز الذكرى بكل الصور.');set('save','إعادة المحاولة');
  }
  if(!request.signal.aborted)$('save').disabled=false;
 }
 function enterEnding(){display('ending',$('replay'));void renderMemory();}
 on($('save'),'click',()=>{
  if(!memoryUrl){void renderMemory();return;}
  const anchor=document.createElement('a');anchor.href=memoryUrl;anchor.download='OOMNIA-Star-Memory.png';
  root.append(anchor);anchor.click();anchor.remove();
 });
 on($('share'),'click',async()=>{
  if(!config.viewerUrl)return;
  const result=await shareGiftLink(config.viewerUrl,'نجمة من أمنية',gift);
  if(result==='copied')toast('تم نسخ الرابط');
  if(result==='failed')toast('تعذّر نسخ الرابط.');
 });
 on($('replay'),'click',()=>{
  if(phase!=='ending')return;
  revokeMemory();life.clear();queued=false;elapsed=0;lastFrame=undefined;formed=0;
  feedback?.clear();
  const previous=coordinate;coordinate=randomCoordinate();
  if(Math.hypot(coordinate.x-previous.x,coordinate.y-previous.y)<.14)coordinate.x=coordinate.x<.5?coordinate.x+.34:coordinate.x-.34;
  sky.restart();delete gift.dataset.formed;delete gift.dataset.namePoints;
  $('reveal').hidden=true;target.disabled=false;$('open').disabled=false;$('search').inert=false;
  photoIndex=0;$('photo').removeAttribute('src');prepareSong();toast('');if(host.entry){song.play();display('search');findPoint();}else display('start',$('open'));
 });
 on(document,'visibilitychange',()=>{
  if(document.hidden){life.clear();queued=false;lastFrame=undefined;sky.clear();if(phase==='form')$('search').hidden=true;return;}
  draw();queue();
 });
 on(motion,'change',()=>{
  if(motion.matches&&phase==='form'){formed=duration;showReveal();}
  lastFrame=undefined;draw();queue();
 });
 on(window,'resize',resize,{passive:true});
 if(window.visualViewport)on(window.visualViewport,'resize',resize,{passive:true});
 resize();prepareSong();queue();
 $('open').disabled=true;
 void prepareNaskh().then(()=>{
  if(life.signal.aborted)return;
  host.entry?.ready(()=>{display('search');findPoint();},()=>target.focus({preventScroll:true}));
  $('open').disabled=false;
  fitNames();draw();
 });
 return ()=>{life.dispose();feedback?.();pager?.dispose();song?.dispose();revokeMemory();};
}
