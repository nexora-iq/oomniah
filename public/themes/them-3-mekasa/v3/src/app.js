import {bounded,createAudioController} from '/theme-runtime/runtime.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {keepsakeImage} from '/theme-runtime/keepsake-output.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {giftReplayLabel} from '/theme-runtime/replay-label.js';
import {asset,artPack,drawMemory,embroidery,exportMemory,senderInk} from './art.js';
import {clamp,ease,hangingCloth,pullProgress} from './cloth.js';

const panels={'01':'intro','02':'pull','03':'recipient','04':'sender','05':'envelope-scene','06':'reading','07':'album','08':'ending'};
const props={bench:'03-bench',folded:'scarf-bench','packet-back':'envelope-open','packet-front':'envelope-open','packet-flap':'envelope-open',
 'packet-closed':'envelope-closed','lifting-letter':'letter-blank',wax:'wax-seal-blank','tag-art':'sender-tag-blank'};
const text=value=>typeof value==='string'?value.trim():'';

export function mountGift(root,input,host={}){
 const life=storyLifetime(),{signal}=life,on=life.listen,$=id=>root.getElementById(id);
 const story=$('scarf-story'),grip=$('grip'),hanging=$('hanging'),packet=$('envelope'),gallery=$('gallery');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),portrait=matchMedia('(orientation:portrait)');
 const names={recipient:text(input.recipient),sender:text(input.sender)};
 const photos=input.photos??[],female=input.gender==='female';
 const say=(woman,man)=>female?woman:man;
 const set=(node,value)=>{$(node).textContent=value;};
 const focus=id=>$(id).focus({preventScroll:true});
 const player=createAudioController(input.music,input.startSecond,undefined,{youtubeContainer:$('song')});
 host.entry?.attachAudio(player);
 const cloth=hangingCloth($('cloth'),grip);
 let state='waiting',time=0,last,frame,motion,resourceJob,sceneArt,memoryArt,lastClothPaint=-Infinity;
 let drag,keyboardProgress=0,clothState={p:0,offsetX:0,offsetY:0,fall:0},ink,inkProgress=0;
 let backImage,backgroundSequence=0,renderedWidth=0,renderedHeight=0,stageBusy=false,reader;
 let currentPhoto=0,photoJob,records=[],swipe;
 let saveRevision=0,previewUrl,exportBlob,exportPending=false;
 const downloadUrls=new Set();

 set('approach',say('اقتربي','اقترب'));
 set('pull-title',say('اسحبي السكارف...','اسحب السكارف...'));
 set('pull-line',say('أكو شي مخبّيه إلج.','أكو شي مخبّيه إلك.'));
 set('recipient-copy',say('حتى بأبسط تفاصيله... إنتِ موجودة.','حتى بأبسط تفاصيله... إنتَ موجود.'));
 set('reveal-sender',say('تدرين منو دزّه إلج؟','تدري منو دزّه إلك؟'));
 set('reveal-envelope',say('افتحي الرسالة','افتح الرسالة'));
 set('envelope-line',say('وبقى شي لازم تعرفيه.','وبقى شي لازم تعرفه.'));
 set('seal-hint',say('المسي الختم','المس الختم'));$('seal').setAttribute('aria-label',$('seal-hint').textContent);
 grip.setAttribute('aria-label',say('اسحبي السكارف أو اضغطي السهم للأسفل','اسحب السكارف أو اضغط السهم للأسفل'));
 set('to',names.recipient?'إلى '+names.recipient:'');
 set('signature',names.sender?'من '+names.sender:'');
 $('embroidery').setAttribute('aria-label',names.recipient);
 $('tag-text').setAttribute('aria-label',names.sender?'من '+names.sender:'');
 set('save',say('احفظي الذكرى','احفظ الذكرى'));set('replay',giftReplayLabel);

 function loop(){if(frame===undefined&&!document.hidden&&!signal.aborted)frame=requestAnimationFrame(tick);}
 function tick(now){
  frame=undefined;time+=last===undefined?0:Math.min(50,now-last);last=now;
  if(motion){
   const active=motion,p=clamp((time-active.start)/active.duration);
   active.update(p);
   if(p===1){motion=undefined;active.end?.();}
  }
  if(!hanging.hidden&&time-lastClothPaint>=(drag||motion?22:34)){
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
  hanging.hidden=!['01','02'].includes(next);grip.hidden=next!=='02';
  $('table').hidden=!['03','04','05','opening','06','07','08'].includes(next);
  $('embroidery').hidden=!names.recipient||!['03','04','05'].includes(next);
  $('folded').hidden=next==='08';
  $('tag').hidden=next!=='04'||!names.sender;
  packet.hidden=!['04','05','opening','06'].includes(next);
  $('seal').disabled=next!=='05';
  $('seal-hint').hidden=next!=='05';
  if(next==='01'||next==='02')layoutCloth();
  if(next==='03'||next==='04'||next==='05')layoutInk();
  loop();
 }
 function layoutCloth(){
  const w=story.clientWidth,h=story.clientHeight;if(!w||!h||!backImage)return;
  const tall=portrait.matches,zoom=tall?(state==='02'?1.035:1):(state==='02'?1.08:1);
  const scale=Math.max(w/backImage.width,h/backImage.height),sw=backImage.width*scale,sh=backImage.height*scale;
  const x=(w-sw)/2+sw*(tall?.72:.799),y=(h-sh)/2+sh*(tall?.212:.136);
  const height=Math.min(h*(state==='02'?.54:.49),w*(tall?1.12:.45));
  const width=height*(tall?.73:state==='02'?.76:.84);
  cloth.resize({width:w,height:h,anchorX:(x-w/2)*zoom+w/2+(state==='02'&&!tall?-w*.016:0),
   anchorY:(y-h/2)*zoom+h/2+(state==='02'?h*.018:0),clothWidth:width,clothHeight:height});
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
  reader?.dispose();reader=undefined;disposePhotos();closeSave();
  packet.dataset.step='closed';show('01');focusNext('approach');
 }
 function start(){if(state==='waiting')reset();}
 on($('approach'),'click',event=>{
  if(state!=='01')return;
  if(!host.entry&&event.isTrusted)player.play();
  show('02');focusNext('grip');
 });
 function startPull(event){
  if(state!=='02'||stageBusy||drag||event.button!==0)return;
  event.preventDefault();
  const free=story.clientHeight-event.clientY;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,travel:clamp(free*.65,46,170)};
  hanging.dataset.dragging='';hanging.setPointerCapture(drag.id);
 }
 function movePull(event){
  if(event.pointerId!==drag?.id)return;
  const x=event.clientX-drag.x,y=event.clientY-drag.y;
  const p=pullProgress(x,y,drag.travel);
  clothState={p,offsetX:clamp(x,-story.clientWidth*.17,story.clientWidth*.17)*(.22+.78*p),
   offsetY:p>0?clamp(y,0,drag.travel*1.14):Math.max(-15,y*.12),fall:0};
  if(reduced.matches)cloth.paint({...clothState,time,reduced:true});
 }
 function settle(){
  stageBusy=true;hanging.dataset.returning='';
  moveCloth({p:0,offsetX:0,offsetY:0,fall:0},510,()=>{
   stageBusy=false;delete hanging.dataset.dragging;delete hanging.dataset.returning;
  });
 }
 function land(){
  stageBusy=true;hanging.dataset.dragging='';
  void sceneArt.then(()=>{if(signal.aborted)return;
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
 on(hanging,'lostpointercapture',releasePull);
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
  timeline(1090,()=>{},()=>{
   show('06');fitLetter();
   reader=mountMessagePages($('message'),input.message,{
    signature:$('signature'),actions:[$('finish-letter')],wait:true,reveal:'word',interval:170,maxDuration:21000,transition:'paper',
    nextLabel:say('كمّلي القراءة','كمّل القراءة'),onStateChange(complete){$('finish-letter').disabled=!complete;},
   });
   $('pages').append(root.querySelector('.gift-message-nav'));
   timeline(590,()=>{},()=>{reader?.start();stageBusy=false;focusNext('message');});
  });
 });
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
  const {delta,card}=swipe;swipe=undefined;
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
   const [pack,backdrop]=await memoryArt;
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
 function clearPreview(){
  if(previewUrl)URL.revokeObjectURL(previewUrl);
  previewUrl=undefined;$('save-preview').removeAttribute('src');
 }
 function closeSave(){
  saveRevision++;exportBlob=undefined;exportPending=false;clearPreview();
  if($('save-dialog').open)$('save-dialog').close();
 }
 function note(message){set('save-status',message);$('save-status').hidden=!message;}
 async function prepareExport(){
  const sequence=++saveRevision,personal=$('personal').checked;
  exportPending=true;exportBlob=undefined;$('download').disabled=$('share').disabled=true;clearPreview();note('');
  try{
   const [pack,backdrop]=await memoryArt,blob=await exportMemory(pack,backdrop,personal?names:undefined);
   if(signal.aborted||sequence!==saveRevision)return;
   exportBlob=blob;previewUrl=URL.createObjectURL(blob);$('save-preview').src=previewUrl;
  }catch{if(sequence===saveRevision)note('تعذّر تجهيز الصورة. حاول مرة ثانية.');}
  finally{if(sequence===saveRevision){exportPending=false;$('download').disabled=$('share').disabled=false;}}
 }
 function download(){
  if(!exportBlob){if(!exportPending)void prepareExport();return;}
  try{
   const url=URL.createObjectURL(exportBlob),a=document.createElement('a');downloadUrls.add(url);
   a.href=url;a.download=$('personal').checked?'OOMNIA-Scarf-V3.png':'OOMNIA-Scarf-V3-Share.png';
   document.body.append(a);a.click();a.remove();
   life.later(()=>{URL.revokeObjectURL(url);downloadUrls.delete(url);},2500);
  }catch{note('تعذّر حفظ الصورة. حاول مرة ثانية.');}
 }
 async function share(){
  if(!exportBlob){if(!exportPending)void prepareExport();return;}
  const files=[new File([exportBlob],'OOMNIA-Scarf-V3.png',{type:'image/png'})];
  if(!navigator.canShare?.({files})){download();return;}
  $('share').disabled=true;
  try{await navigator.share({files});}
  catch(error){if(error.name!=='AbortError')note('تعذّرت مشاركة الصورة. حاول مرة ثانية.');}
  finally{$('share').disabled=false;}
 }
 on($('save'),'click',()=>{
  if(state!=='08'||$('save-dialog').open)return;
  $('personal').checked=false;$('personal-label').hidden=!names.sender&&!names.recipient;
  $('save-dialog').showModal();void prepareExport();
 });
 on($('personal'),'change',()=>void prepareExport());on($('download'),'click',download);on($('share'),'click',()=>void share());
 on($('close-save'),'click',closeSave);on($('save-dialog'),'cancel',event=>{event.preventDefault();closeSave();});
 on($('save-dialog'),'click',event=>{if(event.target===$('save-dialog'))closeSave();});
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
  if(drag&&hanging.hasPointerCapture(drag.id))hanging.releasePointerCapture(drag.id);
  if(!hanging.hidden)layoutCloth();
  layoutInk();fitLetter();
 });
 resize.observe(story);
 on(portrait,'change',()=>void loadBackdrop().catch(()=>{}));
 on(reduced,'change',loop);
 on(document,'visibilitychange',()=>{
  story.toggleAttribute('data-inactive',document.hidden);
  if(document.hidden){cancelAnimationFrame(frame);frame=last=undefined;}else loop();
 });
 function prepareScenes(){
  for(const [id,name] of Object.entries(props))$(id).src=asset(name);
  sceneArt=Promise.all([...new Set(Object.values(props))].map(name=>keepsakeImage(asset(name),signal)));
  sceneArt.catch(()=>{});
  memoryArt=Promise.all([artPack(signal),keepsakeImage(asset('02-environment-mobile'),signal)]);
  memoryArt.catch(()=>{});
 }
 async function prepare(){
  if(resourceJob)return;
  $('retry').hidden=true;
  resourceJob=Promise.all([loadBackdrop(),keepsakeImage(asset('scarf-hanging'),signal),keepsakeImage(asset('scarf-flat'),signal),
   bounded(Promise.all([document.fonts.load('400 24px ScarfNaskh','أمنية'),document.fonts.load('700 36px ScarfNaskh','أمنية')]),6500,signal)]);
  try{
   const [,base,flat]=await resourceJob;if(signal.aborted)return;
   cloth.prepare([base,flat]);prepareScenes();
   if(host.entry){host.entry.progress(.84);host.entry.ready(start,()=>focus('approach'));}
   else{void player.prepare();start();}
  }catch{if(!signal.aborted){if(host.entry)host.entry.fail('assets');else $('retry').hidden=false;}}
  finally{resourceJob=undefined;}
 }
 on($('retry-assets'),'click',()=>{
  $('retry').hidden=true;
  if(state==='waiting')void prepare();
  else{
   prepareScenes();
   if(['06','07'].includes(state))void ending();else void sceneArt.catch(()=>{$('retry').hidden=false;});
  }
 });
 void prepare();
 return ()=>{
  life.dispose();resize.disconnect();cancelAnimationFrame(frame);reader?.dispose();disposePhotos();closeSave();player.dispose();
  for(const url of downloadUrls)URL.revokeObjectURL(url);
 };
}
