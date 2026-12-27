import {sceneAssets} from '/theme-runtime/scene-assets.js';
import {mountSharedGift} from '/theme-runtime/shared-gift.js';
import {mountSharedMemory} from '/theme-runtime/shared-memory.js';
import {createAudioController,giftAudioRecovery} from '/theme-runtime/runtime.js';
import {launchLetterPacing,mountMessagePages} from '/theme-runtime/message-runtime.js';
import {keepsakeImage} from '/theme-runtime/keepsake-output.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {envelopePaper} from '/theme-runtime/envelope-paper.js';
import {giftSceneCopy} from '/theme-runtime/gift-scene-copy.js';
import {giftReplayLabel} from '/theme-runtime/replay-label.js';
import {asset,artPack,drawMemory,embroidery,senderInk} from './art.js';
import {clamp,ease,hangingCloth,pullProgress} from './cloth.js';

const panels={'02':'pull','03':'recipient','04':'sender','05':'envelope-scene','06':'reading','07':'album','08':'ending'};
const props={bench:'03-bench',folded:'scarf-bench','packet-back':'envelope-open','packet-front':'envelope-open','packet-flap':'envelope-open',
 'packet-closed':'envelope-closed','lifting-letter':'letter-blank',wax:'wax-seal-blank','tag-art':'sender-tag-blank'};
const text=value=>typeof value==='string'?value.trim():'';

export function mountGift(root,input,host={}){
 const life=storyLifetime(),{signal}=life,on=life.listen,$=id=>root.getElementById(id);
 const story=$('scarf-story'),grip=$('grip'),hanging=$('hanging'),packet=$('envelope'),gallery=$('gallery');
 const paperHandle=$('pull-paper'),paper=envelopePaper(paperHandle,story);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),portrait=matchMedia('(orientation:portrait)');
 const names={recipient:text(input.recipient),sender:text(input.sender)};
 const photos=input.photos??[],female=input.gender==='female';
 const say=(woman,man)=>female?woman:man;
 const set=(node,value)=>{$(node).textContent=value;};
 const focus=id=>$(id).focus({preventScroll:true});
 const audioRecovery=giftAudioRecovery(root,signal);
 const player=createAudioController(input.music,input.startSecond,audioRecovery.update,{youtubeContainer:$('song')});
 audioRecovery.bind(player);
 host.entry?.attachAudio(player);
 const cloth=hangingCloth($('cloth'),grip);
 let state='waiting',time=0,last,frame,motion,resourceJob,sceneArt,memoryArt,lastClothPaint=-Infinity;
 let drag,keyboardProgress=0,clothState={p:0,offsetX:0,offsetY:0,fall:0},ink,inkProgress=0;
 let backImage,backgroundSequence=0,renderedWidth=0,renderedHeight=0,stageBusy=false,reader;
 let currentPhoto=0,photoJob,records=[],swipe;
 let paperDrag,paperProgress=0,currentFrame;

 set('pull-title',say('اسحبي طرف السكارف من الأسفل وشوفي شنو ينتظرج','اسحب طرف السكارف من الأسفل وشوف شنو ينتظرك'));
 set('recipient-copy',say('حتى بأبسط تفاصيله... إنتِ موجودة.','حتى بأبسط تفاصيله... إنتَ موجود.'));
 set('reveal-sender',say('تدرين منو دزّه إلج؟','تدري منو دزّه إلك؟'));
 set('reveal-envelope',say('افتحي الرسالة','افتح الرسالة'));
 set('envelope-line',say('وبقى شي لازم تعرفيه.','وبقى شي لازم تعرفه.'));
 set('seal-hint',say('المسي الختم','المس الختم'));$('seal').setAttribute('aria-label',$('seal-hint').textContent);
 grip.setAttribute('aria-label',say('اسحبي طرف السكارف للأسفل','اسحب طرف السكارف للأسفل'));
 set('to',names.recipient?'إلى '+names.recipient:'');
 set('signature',names.sender?'من '+names.sender:'');
 $('embroidery').setAttribute('aria-label',names.recipient);
 $('tag-text').setAttribute('aria-label',names.sender?'من '+names.sender:'');
 set('save','احفظ الذكرى');set('replay',giftReplayLabel);

 function loop(){if(frame===undefined&&!document.hidden&&!signal.aborted)frame=requestAnimationFrame(tick);}
 function tick(now){
  frame=undefined;time+=last===undefined?0:Math.min(50,now-last);last=now;
  if(motion){
   const active=motion,p=clamp((time-active.start)/active.duration);
   active.update(p);
   if(p===1){motion=undefined;active.end?.();}
  }
  if(!hanging.hidden&&time-lastClothPaint>=(drag?0:motion?22:34)){
   lastClothPaint=time;cloth.paint({...clothState,time,reduced:reduced.matches});
  }
  if(motion||(!hanging.hidden&&!reduced.matches))loop();else last=undefined;
 }
 function timeline(ms,update,end){
  motion={start:time,duration:reduced.matches?20:ms,update,end};loop();
 }
 function moveCloth(to,duration,end){
  const from=clothState;
  timeline(duration,p=>{
   const t=ease(p);
   clothState={p:from.p+(to.p-from.p)*t,offsetX:from.offsetX+(to.offsetX-from.offsetX)*t,
    offsetY:from.offsetY+(to.offsetY-from.offsetY)*t,fall:from.fall+(to.fall-from.fall)*t};
  },end);
 }
 function focusNext(id){if(story.matches(':focus-within'))focus(id);}
 function show(next){
  state=next;story.dataset.scene=next;
  for(const [code,id] of Object.entries(panels))$(id).hidden=code!==next&&!(next==='opening'&&code==='05');
  hanging.hidden=next!=='02';grip.hidden=next!=='02';
  $('table').hidden=!['02','03','04','05','opening','06','07','08'].includes(next);
  $('embroidery').hidden=!names.recipient||!['03','04','05'].includes(next);
  $('laid-scarf').hidden=!['03','04','05','opening','06','07'].includes(next);
  $('tag').hidden=!['04','05','opening'].includes(next)||!names.sender;
  packet.hidden=!['04','05','opening','06'].includes(next);
  $('seal').disabled=next!=='05';
  $('envelope-copy').hidden=next==='opening';
  $('seal-hint').hidden=!['05','opening'].includes(next);
  $('seal-hint').textContent=next==='opening'?giftSceneCopy('paper',input.gender):say('المسي الختم','المس الختم');
  paperHandle.hidden=next!=='opening';
  if(next==='02')layoutCloth();
  if(next==='03'||next==='04'||next==='05'||next==='opening')layoutInk();
  loop();
 }
 function layoutCloth(){
  const w=story.clientWidth,h=story.clientHeight;if(!w||!h||!backImage)return;
  const tall=portrait.matches,seat=$('bench').getBoundingClientRect(),stage=story.getBoundingClientRect();
  const height=Math.min(h*(tall?.26:.34),w*.56),width=height*1.58;
  cloth.resize({width:w,height:h,anchorX:clamp(w*.56,width*.73+12,w-width*.31-12),
   anchorY:seat.top-stage.top+seat.height*.15,clothWidth:width,clothHeight:height});
  cloth.paint({...clothState,time,reduced:reduced.matches});
 }
 function layoutInk(){
  const name=names.recipient;
  if(name&&!$('embroidery').hidden){ink=embroidery($('embroidery'),name);ink?.(inkProgress);}
  if(!$('tag').hidden)senderInk($('tag-text'),names.sender);
 }
 function reset(){
  motion=undefined;drag=undefined;keyboardProgress=0;inkProgress=0;
  clothState={p:0,offsetX:0,offsetY:0,fall:0};currentPhoto=0;stageBusy=false;
  hanging.removeAttribute('data-dragging');hanging.removeAttribute('data-returning');
  reader?.dispose();reader=undefined;disposePhotos();memory.close();
  paper.reset();paperDrag=undefined;paperProgress=0;paperHandle.disabled=true;
  packet.dataset.step='closed';show('02');prepareScenes();focusNext('grip');
 }
 function start(){if(state==='waiting')reset();}
 function startPull(event){
  if(state!=='02'||stageBusy||drag||event.button!==0)return;
  event.preventDefault();
  const free=story.clientHeight-event.clientY;
  const stage=story.getBoundingClientRect();
  cloth.grab(event.clientX-stage.left,event.clientY-stage.top);
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,maxSide:story.clientWidth*.17,travel:clamp(free*.65,46,170)};
  hanging.dataset.dragging='';hanging.setPointerCapture(drag.id);
 }
 function movePull(event){
  if(event.pointerId!==drag?.id)return;
  const x=event.clientX-drag.x,y=event.clientY-drag.y;
  const p=pullProgress(x,y,drag.travel);
  clothState={p,offsetX:clamp(x,-drag.maxSide,drag.maxSide),
   offsetY:clamp(y,-20,drag.travel*1.08),fall:0};
  loop();
 }
 function settle(){
  stageBusy=true;hanging.dataset.returning='';
  moveCloth({p:0,offsetX:0,offsetY:0,fall:0},510,()=>{
   stageBusy=false;delete hanging.dataset.dragging;delete hanging.dataset.returning;
  });
 }
 function land(){
  stageBusy=true;hanging.dataset.dragging='';
  void prepareScenes().then(()=>{if(signal.aborted)return;
   moveCloth({p:1,offsetX:clothState.offsetX*.28,offsetY:Math.max(clothState.offsetY,story.clientHeight*.16),fall:1},700,()=>{
    delete hanging.dataset.dragging;inkProgress=0;
    $('reveal-sender').disabled=true;$('reveal-sender').style.visibility='hidden';
    show('03');timeline(2020,p=>{inkProgress=p;ink?.(p);},()=>{
     $('reveal-sender').disabled=false;$('reveal-sender').style.visibility='';stageBusy=false;focusNext('reveal-sender');
    });
   });
  },()=>{if(!signal.aborted){settle();$('retry').hidden=false;}});
 }
 function releasePull(event){
  if(event.pointerId!==drag?.id)return;
  if(event.type==='pointerup'&&clothState.p<.85)movePull(event);
  drag=undefined;
  if(event.type==='pointerup'&&clothState.p>=.85)land();else settle();
 }
 on(grip,'pointerdown',startPull);
 on(window,'pointermove',movePull,{capture:true});
 for(const event of ['pointerup','pointercancel'])on(window,event,releasePull,{capture:true});
 function keyboardStep(){
  if(state!=='02'||stageBusy||drag)return;
  keyboardProgress=clamp(keyboardProgress+.34);
  if(keyboardProgress>=.99){land();return;}
  clothState={p:keyboardProgress,offsetX:0,offsetY:keyboardProgress*story.clientHeight*.115,fall:0};loop();
 }
 on(grip,'keydown',event=>{
  if(event.key==='ArrowDown'){event.preventDefault();keyboardStep();}
  if(event.key==='Escape'&&keyboardProgress&&state==='02'&&!stageBusy){keyboardProgress=0;settle();}
 });
 on(grip,'click',event=>{if(event.detail===0)keyboardStep();});
 on($('reveal-sender'),'click',()=>{if(state==='03'&&!stageBusy){show('04');focusNext('reveal-envelope');}});
 on($('reveal-envelope'),'click',()=>{if(state==='04'){show('05');focusNext('seal');}});
 on($('seal'),'click',()=>{
  if(state!=='05'||stageBusy)return;
  stageBusy=true;show('opening');packet.dataset.step='open';
  timeline(720,()=>{},()=>{
   stageBusy=false;paperHandle.disabled=false;paper.measure();focusNext('pull-paper');
  });
 });
 on(packet,'click',event=>{if(state==='05'&&!event.target.closest('button'))$('seal').click();});
 function openLetter(){
  if(state!=='opening'||stageBusy)return;
  stageBusy=true;paperHandle.disabled=true;
  const start=paperProgress;
  timeline(420,p=>paper.move(start+(1-start)*ease(p)),()=>{
   show('06');fitLetter();if(!photos.length)prepareMemory();
   let letterComplete=false;
   reader=mountMessagePages($('message'),input.message,{
    signature:$('signature'),actions:[$('finish-letter')],wait:true,...launchLetterPacing,interval:36,maxDuration:15000,transition:'paper',
    nextLabel:say('كمّلي القراءة','كمّل القراءة'),onStateChange(complete){
     letterComplete=complete;$('finish-letter').disabled=stageBusy||!complete;
    },
   });
   $('pages').append(root.querySelector('.gift-message-nav'));
   timeline(590,()=>{},()=>{
    stageBusy=false;reader?.start();$('finish-letter').disabled=!letterComplete;focusNext('message');
   });
  });
 }
 function movePaper(event){
  if(paperDrag?.id!==event.pointerId)return;
  paperProgress=clamp((paperDrag.y-event.clientY)/paperDrag.travel);
  if(currentFrame===undefined)currentFrame=life.frame(()=>{currentFrame=undefined;paper.move(paperProgress);});
 }
 on(paperHandle,'pointerdown',event=>{
  if(state!=='opening'||stageBusy||paperDrag||event.button!==0)return;
  event.preventDefault();paper.measure();
  paperDrag={id:event.pointerId,y:event.clientY,travel:clamp(paperHandle.offsetHeight*.57,45,145)};
  paperHandle.setPointerCapture(event.pointerId);
 });
 on(window,'pointermove',movePaper,{capture:true});
 function releasePaper(event){
  if(paperDrag?.id!==event.pointerId)return;
  if(event.type==='pointerup')movePaper(event);
  paperDrag=undefined;
  if(event.type==='pointerup'&&paperProgress>=.9){openLetter();return;}
  stageBusy=true;const start=paperProgress;
  timeline(410,p=>{paperProgress=start*(1-ease(p));paper.move(paperProgress);},()=>{stageBusy=false;});
 }
 for(const type of ['pointerup','pointercancel'])on(window,type,releasePaper,{capture:true});
 on(window,'blur',()=>{
  if(drag)releasePull({pointerId:drag.id,type:'pointercancel'});
  if(paperDrag)releasePaper({pointerId:paperDrag.id,type:'pointercancel'});
 });
 on(paperHandle,'click',event=>{if(event.detail===0)openLetter();});
 paperHandle.setAttribute('aria-label',say('اسحبي الرسالة','اسحب الرسالة'));
 function fitLetter(){
  if(state!=='06')return;
  for(const id of ['to','signature']){
   const node=$(id);if(!node.textContent)continue;
   node.style.fontSize='';
   let size=parseFloat(getComputedStyle(node).fontSize);
   const maxHeight=node.parentElement.clientHeight;
   while(size>8&&node.offsetHeight>maxHeight){size-=.5;node.style.fontSize=size+'px';}
  }
 }

 function disposePhotos(){
  photoJob?.abort();photoJob=undefined;swipe=undefined;gallery.removeAttribute('data-moving');
  $('photos').style.removeProperty('--drag');
  records.forEach(record=>record.image?.removeAttribute('src'));records=[];
  $('photos').replaceChildren();$('dots').replaceChildren();
 }
 function setPhoto(index){
  if(state!=='07')return;
  currentPhoto=clamp(index,0,photos.length-1);
  const dots=$('dots');
  if(photos.length>9)dots.textContent=(currentPhoto+1)+' / '+photos.length;
  else for(const [i,dot] of [...dots.children].entries())dot.setAttribute('aria-current',String(i===currentPhoto));
  $('prev').disabled=currentPhoto===0;$('next').disabled=currentPhoto===photos.length-1;
  for(const [i,record] of records.entries()){
   const delta=i-currentPhoto,{slot}=record;
   slot.classList.toggle('current',delta===0);slot.style.setProperty('--offset',clamp(delta,-2,2));
   slot.style.setProperty('--angle',clamp(delta,-1,1)*11+'deg');slot.style.setProperty('--size',delta?.73:1);
   slot.style.zIndex=delta===0?'3':'1';slot.hidden=Math.abs(delta)>1;
   slot.setAttribute('aria-hidden',String(delta!==0));
   record.retry.tabIndex=delta===0?0:-1;
   if(Math.abs(delta)<=1)void loadPhoto(i);
  }
 }
 async function loadPhoto(index){
  const record=records[index],lifetime=photoJob;
  if(!record||record.image||record.pending||!lifetime)return;
  record.pending=true;record.retry.hidden=true;record.status.hidden=false;
  try{
   const image=await keepsakeImage(photos[index].src,lifetime.signal);
   if(lifetime.signal.aborted)return;
   record.image=image;image.className='photo-image';image.alt=photos[index].alt||'صورة الذكرى '+(index+1);
   record.slot.prepend(image);record.status.hidden=true;
  }catch{if(!lifetime.signal.aborted){record.retry.hidden=false;record.status.hidden=true;}}
  finally{record.pending=false;}
 }
 function toAlbum(){
  disposePhotos();photoJob=new AbortController();
  for(const [i] of photos.entries()){
   const slot=document.createElement('figure');slot.className='photo';slot.dataset.index=String(i);
   const artwork=document.createElement('img');artwork.src=asset('photo-frame');artwork.alt='';artwork.className='photo-frame';
   const status=document.createElement('span');status.className='photo-status';status.textContent='جارٍ تحميل الصورة…';
   const retry=document.createElement('button');retry.type='button';retry.className='photo-retry';retry.textContent='إعادة تحميل الصورة';retry.hidden=true;
   retry.addEventListener('click',event=>{event.stopPropagation();void loadPhoto(i);},{signal:photoJob.signal});
   slot.append(status,artwork,retry);records.push({slot,status,retry});$('photos').append(slot);
   if(photos.length>1&&photos.length<=9){
    const dot=document.createElement('button');dot.type='button';dot.setAttribute('aria-label','الصورة '+(i+1));
    dot.addEventListener('click',()=>setPhoto(i),{signal:photoJob.signal});$('dots').append(dot);
   }
  }
  for(const id of ['prev','next','dots'])$(id).hidden=photos.length===1;
  show('07');setPhoto(0);focusNext('gallery');
 }
 on($('prev'),'click',()=>setPhoto(currentPhoto-1));on($('next'),'click',()=>setPhoto(currentPhoto+1));
 on(gallery,'click',event=>{
  if(event.target.closest('button'))return;
  const clicked=event.target.closest('.photo');
  if(clicked)setPhoto(Number(clicked.dataset.index));
 });
 on(gallery,'pointerdown',event=>{
  if(state!=='07'||photos.length<2||event.button!==0||event.target.closest('button'))return;
  swipe={id:event.pointerId,from:event.clientX,delta:0,card:event.target.closest('.photo')?.dataset.index};gallery.setPointerCapture(swipe.id);
 });
 on(gallery,'pointermove',event=>{
  if(event.pointerId!==swipe?.id)return;
  swipe.delta=event.clientX-swipe.from;
  if(Math.abs(swipe.delta)<5)return;
  gallery.dataset.moving='';$('photos').style.setProperty('--drag',clamp(swipe.delta,-gallery.clientWidth*.36,gallery.clientWidth*.36)+'px');
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])on(gallery,type,event=>{
  if(event.pointerId!==swipe?.id)return;
  const {card}=swipe,delta=type==='pointerup'?event.clientX-swipe.from:swipe.delta;
  swipe=undefined;
  delete gallery.dataset.moving;$('photos').style.removeProperty('--drag');
  if(type!=='pointerup')return;
  if(Math.abs(delta)>=clamp(gallery.clientWidth*.13,38,122))setPhoto(currentPhoto-Math.sign(delta));
  else if(Math.abs(delta)<5&&card!==undefined)setPhoto(Number(card));
 });
 on(gallery,'keydown',event=>{
  if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
  event.preventDefault();setPhoto(currentPhoto+(event.key==='ArrowRight'?1:-1));
 });

 async function ending(){
  if(stageBusy||!['06','07'].includes(state))return;
  stageBusy=true;
  try{
   const [pack,backdrop]=await prepareMemory();
   if(signal.aborted)return;
   reader?.dispose();reader=undefined;disposePhotos();
   drawMemory($('memory'),pack,backdrop,names);show('08');focusNext('save');
  }catch{if(!signal.aborted)$('retry').hidden=false;}
  finally{stageBusy=false;}
 }
 on($('finish-letter'),'click',()=>{
  if(state!=='06'||stageBusy||$('finish-letter').disabled)return;
  if(photos.length){reader?.dispose();reader=undefined;toAlbum();}else void ending();
 });
 on($('finish-album'),'click',()=>void ending());
 const memory=mountSharedMemory(root,input,{signal,edition:'post05',name:'OOMNIA-Scarf',kind:'scarf',async paint(canvas,personal){
   const [pack,backdrop]=await prepareMemory();drawMemory(canvas,pack,backdrop,personal?names:undefined,true);
 }});
 on($('replay'),'click',event=>{
  if(state!=='08')return;
  reset();
  if(event.isTrusted){player.seek(input.startSecond);player.play();}
 });
 on(story,'click',event=>{if(state!=='waiting'&&event.isTrusted&&!event.composedPath().includes($('replay'))&&player.state==='blocked')player.play();},{capture:true});

 async function loadBackdrop(){
  const sequence=++backgroundSequence;
  const image=await keepsakeImage(asset(portrait.matches?'02-environment-mobile':'01-environment-desktop'),signal);
  if(signal.aborted||sequence!==backgroundSequence)return;
  backImage=image;$('landscape').src=image.src;
  if(!hanging.hidden)layoutCloth();
 }
 const resize=new ResizeObserver(()=>{
  const w=story.clientWidth,h=story.clientHeight;
  if(w===renderedWidth&&h===renderedHeight)return;
  renderedWidth=w;renderedHeight=h;
  if(drag)releasePull({pointerId:drag.id,type:'pointercancel'});
  if(paperDrag)releasePaper({pointerId:paperDrag.id,type:'pointercancel'});
  if(!hanging.hidden)layoutCloth();
  layoutInk();fitLetter();if(state==='opening')paper.measure();
 });
 resize.observe(story);
 on(portrait,'change',()=>void loadBackdrop().catch(()=>{}));
 on(reduced,'change',loop);
 on(document,'visibilitychange',()=>{
  story.toggleAttribute('data-inactive',document.hidden);
  if(document.hidden){cancelAnimationFrame(frame);frame=last=undefined;}else loop();
 });
 const assets=sceneAssets(signal);
 function prepareScenes(){
  if(sceneArt)return sceneArt;
  for(const [id,name] of Object.entries(props))$(id).src=asset(name);
  sceneArt=assets.decode(Object.keys(props).map($)).catch(error=>{sceneArt=undefined;throw error;});
  sceneArt.catch(()=>{});
  return sceneArt;
 }
 function prepareMemory(){
  if(!memoryArt){
   memoryArt=Promise.all([artPack(signal),keepsakeImage(asset('02-environment-mobile'),signal)]);
   memoryArt.catch(()=>{});
  }
  return memoryArt;
 }
 async function prepare(){
  if(resourceJob)return;
  $('retry').hidden=true;
  resourceJob=Promise.all([loadBackdrop(),keepsakeImage(asset('scarf-bench'),signal),prepareScenes()]);
  try{
   const [,base]=await resourceJob;if(signal.aborted)return;
   cloth.prepare(base);
   if(host.entry){host.entry.progress(.84);host.entry.ready(start,()=>focus('grip'));}
   else{void player.prepare();start();}
  }catch{if(!signal.aborted){if(host.entry)host.entry.fail('assets');else $('retry').hidden=false;}}
  finally{resourceJob=undefined;}
 }
 on($('retry-assets'),'click',()=>{
  $('retry').hidden=true;
  if(state==='waiting')void prepare();
  else{
   if(['06','07'].includes(state)){memoryArt=undefined;void ending();}
   else{sceneArt=undefined;void prepareScenes().catch(()=>{$('retry').hidden=false;});}
  }
 });
 mountSharedGift(root,$('scarf-story'),'scarf','.scene .copy :is(h1,p),#recipient-copy,#seal-hint',signal,{interval:47,maxDuration:9500});
 void prepare();
 return ()=>{
  life.dispose();resize.disconnect();cancelAnimationFrame(frame);reader?.dispose();disposePhotos();memory.close();player.dispose();
 };
}
