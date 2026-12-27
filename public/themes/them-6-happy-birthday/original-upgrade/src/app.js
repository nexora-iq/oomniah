import {layerGiftPaper} from '/theme-runtime/gift-paper.js';
import {createAudioController} from '/theme-runtime/runtime.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {keepsakeImage} from '/theme-runtime/keepsake-output.js';
import {selectBrandPhrase} from '/theme-runtime/brand-memory.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {mountTouchHearts} from '/theme-runtime/touch-hearts.js';
import {touchProfiles} from '/theme-runtime/touch-profiles.js';
import {birthdayMemory} from './memory.js';

const wishes=[
 ['سنة كلها ضحك!','سنة كلها ضحك!'],
 ['كل أحلامج تتحقق','كل أحلامك تتحقق'],
 ['ضحكتج ما تفارگج','ضحكتك ما تفارگك'],
 ['كل عام وانتي أحلى','كل عام وانت أحلى'],
 ['يا رب أيام حلوة إلج','يا رب أيام حلوة إلك'],
 ['عقبال مية سنة فرح','عقبال مية سنة فرح'],
];
const palettes=[['#ec517a','#f38a9f','#d63471','#ffb44a'],['#8060b1','#bf78bf','#d35486','#f492a5']];
const random=(min,max)=>min+Math.random()*(max-min);
const sample=values=>values[Math.floor(Math.random()*values.length)];
let fonts;

function prepareFonts(){
 // Shadow-root font-face resolution varies by browser. Canvas and the scene use the same document faces.
 fonts??=Promise.allSettled([
  ['Titan One',new URL('../TitanOne-Regular.ttf',import.meta.url).href,'400'],
  ['Birthday Naskh','/themes/them-3-mekasa/v2/assets/Naskh-Regular.ttf','400'],
  ['Birthday Arabic','/themes/them-1-hello-kitty/v4/assets/fonts/Arabic-Bold.ttf','700'],
 ].map(async ([family,url,weight])=>{
  const font=new FontFace(family,'url('+JSON.stringify(url)+')',{weight,display:'swap'});
  document.fonts.add(font);
  await font.load();
 }));
 return fonts;
}

export function mountGift(tree,config,host={}){
 const lifetime=storyLifetime(),sceneWork=storyLifetime();
 const on=lifetime.listen.bind(lifetime);
 const $=id=>tree.getElementById(id);
 const set=(id,value)=>{$(id).textContent=value;};
 const gift=$('birthday-gift'),party=$('party'),balloons=[...$('balloons').querySelectorAll('button')];
 const wishLabels=[...party.querySelectorAll('.wishes span')];
 const layer=$('particles'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const male=config.gender==='male',say=(female,maleText)=>male?maleText:female;
 const phrase=selectBrandPhrase({linkId:config.giftId,gender:config.gender},'birthday-preview').text;
 const photos=config.photos??[];
 const scenes={start:'party',party:'party',envelope:'envelope',reading:'reading',album:'album',ending:'ending'};
 let phase='start',authorized=!host.onOpen,opening=false,song,pager;
 let photoIndex=0,rewarded=false,lastWish=-1,memoryUrl='',exportRequest,toastTimer;
 let readyAt=0;
 const effects=new Set();
 const feedback=mountTouchHearts(gift,{...touchProfiles.birthday,signal:lifetime.signal,
  accepts:event=>!event.composedPath().some(node=>node instanceof Element&&node.classList.contains('balloon')),
 });

 function animate(node,frames,timing,onFinish){
  if(motion.matches||document.hidden){onFinish?.();return;}
  const animation=node.animate(frames,timing);
  effects.add(animation);
  animation.onfinish=()=>{effects.delete(animation);animation.cancel();onFinish?.();};
  animation.oncancel=()=>{effects.delete(animation);};
  return animation;
 }
 function stopEffects(){
  for(const animation of effects)animation.cancel();
  effects.clear();
  layer.replaceChildren();
  wishLabels.forEach(label=>{label.textContent='';});
  set('wish-announcement','');
 }
 function bringFocus(element){element?.focus({preventScroll:true});}
 function scene(next,focus){
  if(phase==='party'){
   stopEffects();sceneWork.clear();
  }
  if(phase==='reading'){pager?.dispose();pager=undefined;}
  phase=next;
  gift.dataset.phase=phase;
  for(const id of new Set(Object.values(scenes)))$(id).hidden=id!==scenes[next];
  bringFocus(focus);
 }
 function toast(text){
  lifetime.cancel(toastTimer);set('status',text);$('status').hidden=!text;
  if(text)toastTimer=lifetime.later(()=>{$('status').hidden=true;},3200);
 }
 function prepareSong(){
  song?.dispose();
  song=createAudioController(config.music,config.startSecond,undefined,{youtubeContainer:$('birthday-song')});
  host.entry?.attachAudio(song);void song.prepare();
 }
 function start(event){
  if(phase!=='start'||opening||!event.isTrusted)return;
  if(authorized){song.play();beginParty();return;}
  opening=true;$('start').disabled=true;
  void host.onOpen(event).then(()=>{
   if(lifetime.signal.aborted)return;
   authorized=true;opening=false;song.play();beginParty();
  },()=>{
   if(lifetime.signal.aborted)return;
   opening=false;$('start').disabled=false;toast('جرّب تفتح الهدية مرة ثانية.');
  });
 }

 let letterIndex=0;
 for(const [selector,word] of [['.happy','Happy'],['.birthday','Birthday']]){
  const row=tree.querySelector(selector);
  for(const letter of word){
   const node=document.createElement('b');
   node.textContent=letter;node.style.setProperty('--letter-delay',(320+letterIndex++*112)+'ms');
   row.append(node);
  }
 }
 set('party-name',config.recipient);
 set('invitation',config.recipient+'، أكو شخص حب يكون جزء من '+say('فرحتج','فرحتك')+' اليوم...');
 set('envelope-sender','من '+config.sender);
 set('open-label',say('افتحي الرسالة','افتح الرسالة'));
 set('letter-name','إلى '+config.recipient);
 set('signature','من '+config.sender);
 set('after-reading',photos.length?'شوف الصور':'خلّيها ذكرى');
 set('farewell',say('كل عام وانتي بخير، ','كل عام وانت بخير، ')+config.recipient+' ♥');
 set('brand-phrase',phrase);
 set('save',say('احفظي الذكرى','احفظ الذكرى'));
 $('share').hidden=!config.viewerUrl;

 function fitNames(){
  const max=innerHeight<460?46:62;
  for(const node of tree.querySelectorAll('.fit-name')){
   if(!node.getClientRects().length)continue;
   node.style.fontSize='';
   let size=Number.parseFloat(getComputedStyle(node).fontSize);
   while(node.offsetHeight>max&&size>5){size-=.5;node.style.fontSize=size+'px';}
  }
 }
 on(window,'resize',fitNames,{passive:true});
 if(window.visualViewport)on(window.visualViewport,'resize',fitNames,{passive:true});
 void prepareFonts().then(()=>{if(!lifetime.signal.aborted)fitNames();});

 function origin(element){
  const point=element.getBoundingClientRect(),stage=gift.getBoundingClientRect();
  return {x:point.x+point.width/2-stage.x,y:point.y+point.height/2-stage.y};
 }
 function scatter({x,y},count,colors,spread){
  if(motion.matches||document.hidden)return;
  for(let i=0;i<count;i++){
   if(layer.childElementCount>=50){
    layer.firstChild.getAnimations().forEach(effect=>{effect.cancel();effects.delete(effect);});
    layer.firstChild.remove();
   }
   const piece=document.createElement('i');
   piece.className='particle';piece.dataset.shape=i%3===0?'heart':'paper';
   if(piece.dataset.shape==='heart')piece.textContent='♥';
   const scale=random(5,12),angle=random(0,2*Math.PI),distance=random(spread/3,spread);
   Object.assign(piece.style,{left:x+'px',top:y+'px'});
   piece.style.setProperty('--piece-size',scale+'px');
   piece.style.setProperty('--piece-color',sample(colors));
   layer.append(piece);
   animate(piece,[
    {opacity:1,transform:'translate(0,0) rotate(0deg) scale(.5)'},
    {opacity:.95,offset:.24,transform:'translate('+Math.cos(angle)*distance*.55+'px,'+Math.sin(angle)*distance*.65+'px) rotate(40deg)'},
    {opacity:0,transform:'translate('+Math.cos(angle)*distance+'px,'+(Math.sin(angle)*distance+28)+'px) rotate('+random(-135,160)+'deg)'}
   ],{duration:random(460,860),easing:'ease-out'},()=>piece.remove());
  }
 }
 function float(balloon){
  if(phase!=='party'||balloon.dataset.state!=='live'||document.hidden||motion.matches)return;
  const turn=random(7,11),rise=random(8,16);
  animate(balloon,[
   {transform:'translateY(0px) rotate(0deg)'},
   {transform:'translateY(-'+rise+'px) rotate('+turn+'deg)'},
   {transform:'translateY(0px) rotate(0deg)'},
   {transform:'translateY(-'+rise*.7+'px) rotate(-'+turn+'deg)'},
   {transform:'translateY(0px) rotate(0deg)'}
  ],{duration:random(2600,3900),easing:'ease-in-out',iterations:Infinity});
 }
 function releaseBalloons(){
  balloons.forEach((balloon,index)=>{
   if(balloon.dataset.state==='live'||balloon.dataset.state==='popping')return;
   balloon.hidden=false;balloon.disabled=true;balloon.dataset.state='entering';
   const delay=motion.matches?0:index*140+random(0,110);
   const arrived=()=>{
    if(phase!=='party')return;
    balloon.dataset.state='live';balloon.disabled=false;float(balloon);
   };
   animate(balloon,[
    {opacity:0,transform:'translateY(105dvh) rotate(-13deg)'},
    {opacity:1,offset:.79,transform:'translateY(-12px) rotate(5deg)'},
    {opacity:1,transform:'translateY(0) rotate(0)'},
   ],{duration:930,delay,fill:'both',easing:'cubic-bezier(.17,.65,.27,1)'},arrived);
  });
 }
 function readyButton(){
  if(phase==='party')$('surprise').hidden=false;
 }
 layerGiftPaper(gift,'party');
 function beginParty(){
  scene('party');
  $('start').hidden=true;
  rewarded=false;lastWish=-1;
  releaseBalloons();
  if(motion.matches){readyButton();return;}
  const entranceDuration=2110;
  readyAt=performance.now()+entranceDuration;
  sceneWork.later(()=>{
   if(phase!=='party')return;
   scatter(origin(party.querySelector('.party-title')),14,palettes.flat(),90);
   readyButton();
  },entranceDuration);
 }
 function pop(balloon,index){
  if(phase!=='party'||balloon.dataset.state!=='live')return;
  const point=origin(balloon);
  balloon.dataset.state='popping';balloon.disabled=true;
  balloon.getAnimations().forEach(effect=>{effect.cancel();effects.delete(effect);});
  const popped=()=>{
   if(phase!=='party'||balloon.dataset.state!=='popping')return;
   balloon.hidden=true;balloon.dataset.state='popped';
   scatter(point,Math.floor(random(8,15)),palettes[index],110);
   const label=wishLabels[index];
   let choice=Math.floor(Math.random()*wishes.length);
   if(choice===lastWish)choice=(choice+1)%wishes.length;
   lastWish=choice;label.textContent=wishes[choice][male?1:0];
   set('wish-announcement',label.textContent);
   label.getAnimations().forEach(effect=>{effect.cancel();effects.delete(effect);});
   if(motion.matches){label.style.opacity='1';sceneWork.later(()=>{label.style.opacity='';label.textContent='';},1300);}
   else animate(label,[{opacity:0,translate:'0 4px'},{opacity:1,offset:.13,translate:'0 0'},{opacity:1,offset:.77},{opacity:0,translate:'0 -7px'}],{duration:1400},()=>{label.textContent='';});
   if(balloons.every(node=>node.dataset.state==='popped')){
    if(!rewarded){rewarded=true;scatter(origin(party.querySelector('.party-title')),25,palettes.flat(),150);}
    sceneWork.later(()=>{if(phase==='party'&&!document.hidden)releaseBalloons();},3000);
   }
  };
  animate(balloon,[{transform:'scale(1)'},{transform:'scale(.83)'},{transform:'scale(1.22)'}],{duration:180,easing:'ease-out'},popped);
 }
 balloons.forEach((balloon,index)=>on(balloon,'click',()=>pop(balloon,index)));

 function enterReading(){
  scene('reading',$('message'));
  fitNames();
  pager=mountMessagePages($('message'),config.message,{
   signature:$('signature'),actions:[$('after-reading')],transition:'paper',
   nextLabel:say('كمّلي القراءة','كمّل القراءة'),interval:28,maxDuration:8200,
   onStateChange:complete=>{$('after-reading').disabled=!complete;},
  });
  bringFocus($('message'));
 }
 on($('start'),'click',start);
 on(gift,'click',event=>{
  if(phase!=='start'&&event.isTrusted&&!event.composedPath().includes($('replay'))&&['ready','blocked'].includes(song.state))song.play();
 },{capture:true});
 on($('surprise'),'click',()=>{if(phase==='party'){scene('envelope',$('open-letter'));fitNames();}});
 on($('open-letter'),'click',()=>{
  const button=$('open-letter');
  if(phase!=='envelope'||button.disabled)return;
  button.disabled=true;button.dataset.opening='';
  if(motion.matches)enterReading();else sceneWork.later(enterReading,515);
 });
 on($('after-reading'),'click',()=>{
  if(phase!=='reading'||pager.typing)return;
  if(!photos.length){enterEnding();return;}
  scene('album',$('next-photo'));displayPhoto();
 });
 function displayPhoto(){
  const {src,alt}=photos[photoIndex],photo=$('photo');
  photo.alt=alt||'صورة '+(photoIndex+1);
  $('photo-error').hidden=true;photo.src=src;
  set('photo-count',(photoIndex+1)+' / '+photos.length);
  $('previous-photo').disabled=photoIndex===0;
  set('next-photo',photoIndex===photos.length-1?'خلّيها ذكرى':'بعد صورة');
 }
 on($('photo'),'error',()=>{$('photo-error').hidden=false;});
 on($('retry-photo'),'click',displayPhoto);
 on($('next-photo'),'click',()=>{
  if(phase!=='album')return;
  if(photoIndex<photos.length-1){photoIndex++;displayPhoto();}else enterEnding();
 });
 on($('previous-photo'),'click',()=>{if(phase==='album'&&photoIndex>0){photoIndex--;displayPhoto();}});

 function revokeMemory(){
  exportRequest?.abort();exportRequest=undefined;
  $('memory-image').removeAttribute('src');
  if(memoryUrl)URL.revokeObjectURL(memoryUrl);
  memoryUrl='';
 }
 async function renderMemory(){
  revokeMemory();
  const request=new AbortController();exportRequest=request;
  $('save').disabled=true;set('memory-status','لحظة، دا نجهّز الذكرى…');
  try{
   await prepareFonts();
   if(request.signal.aborted)return;
   const blob=await birthdayMemory({...config,photos,phrase},request.signal);
   if(request.signal.aborted||phase!=='ending')return;
   memoryUrl=URL.createObjectURL(blob);
   $('memory-image').src=memoryUrl;set('memory-status','');
   set('save',say('احفظي الذكرى','احفظ الذكرى'));
  }catch{
   if(request.signal.aborted)return;
   set('memory-status','تعذّر تجهيز الذكرى بكل الصور.');
   set('save','إعادة المحاولة');
  }
  if(!request.signal.aborted)$('save').disabled=false;
 }
 function enterEnding(){scene('ending',$('replay'));fitNames();void renderMemory();}
 on($('save'),'click',()=>{
  if(!memoryUrl){void renderMemory();return;}
  const anchor=document.createElement('a');
  anchor.href=memoryUrl;anchor.download='OOMNIA-Birthday.png';
  tree.append(anchor);anchor.click();anchor.remove();
 });
 on($('share'),'click',async()=>{
  if(!config.viewerUrl)return;
  try{
   if(navigator.share){await navigator.share({title:'عيد الميلاد | أمنية',url:config.viewerUrl});return;}
  }catch(error){if(error.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(config.viewerUrl);toast('تم نسخ الرابط');}
  catch{
   const field=document.createElement('textarea');
   field.value=config.viewerUrl;field.readOnly=true;
   Object.assign(field.style,{position:'fixed',opacity:'0'});
   gift.append(field);field.select();
   let copied=false;
   try{copied=document.execCommand('copy');}catch{/* Clipboard unavailable. */}
   field.remove();bringFocus($('share'));toast(copied?'تم نسخ الرابط':'تعذّر نسخ الرابط.');
  }
 });
 on($('replay'),'click',()=>{
  if(phase!=='ending')return;
  revokeMemory();sceneWork.clear();photoIndex=0;$('photo').removeAttribute('src');
  $('open-letter').disabled=false;delete $('open-letter').dataset.opening;
  balloons.forEach(node=>{delete node.dataset.state;node.disabled=true;node.hidden=false;});
  $('surprise').hidden=true;$('start').hidden=false;$('start').disabled=false;
  feedback?.clear();toast('');prepareSong();if(host.entry){song.play();beginParty();}else scene('start',$('start'));fitNames();
 });
 on(document,'visibilitychange',()=>{
  gift.dataset.suspended=String(document.hidden);
  if(phase!=='party')return;
  if(document.hidden){stopEffects();return;}
  balloons.forEach(node=>{
   if(node.dataset.state==='popping'){node.dataset.state='popped';node.hidden=true;}
   if(node.dataset.state==='live')float(node);
  });
  if(balloons.every(node=>node.dataset.state==='popped'))sceneWork.later(releaseBalloons,1000);
  else releaseBalloons();
  if(performance.now()>=readyAt)readyButton();
 });
 on(motion,'change',()=>{
  if(phase!=='party')return;
  stopEffects();
  balloons.forEach(node=>{if(node.dataset.state==='popping'){node.dataset.state='popped';node.hidden=true;}});
  releaseBalloons();
  if(!motion.matches)balloons.filter(node=>node.dataset.state==='live'&&!node.getAnimations().length).forEach(float);
  readyButton();
 });

 prepareSong();
 fitNames();
 if(host.entry)void Promise.all([
  prepareFonts(),...Array.from(new Set([...$('party').querySelectorAll('img')].map(img=>img.src))).map(src=>keepsakeImage(src,lifetime.signal)),
 ]).then(()=>{if(!lifetime.signal.aborted)host.entry.ready(beginParty);},()=>host.entry.fail());
 return ()=>{
  lifetime.dispose();sceneWork.dispose();feedback?.();stopEffects();pager?.dispose();song?.dispose();revokeMemory();
 };
}
