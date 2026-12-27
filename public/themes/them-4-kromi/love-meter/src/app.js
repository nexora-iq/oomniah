import {prepareNaskh} from '/theme-runtime/naskh.js';
import {createAudioController} from '/theme-runtime/runtime.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {selectBrandPhrase} from '/theme-runtime/brand-memory.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {mountTouchHearts} from '/theme-runtime/touch-hearts.js';
import {touchProfiles} from '/theme-runtime/touch-profiles.js';
import {shareGiftLink} from '/theme-runtime/keepsake-output.js';
import {loveMemory} from './memory.js';

const sequence=[
 {time:580,value:'50%',pose:'curious',line:'لحد هسه طبيعي.'},
 {time:1220,value:'100%',pose:'happy',line:'هاا، خوش نتيجة!'},
 {time:1940,value:'500%',pose:'surprised',line:'لحظةة!!'},
 {time:2690,value:'9,999%',pose:'surprised'},
 {time:3500,value:'∞',pose:'comedy',line:'بس عاد! الجهاز خرب!'},
];
const assets=name=>new URL('../assets/'+name+'.webp',import.meta.url).href;
const random=(a,b)=>a+Math.random()*(b-a);

export function mountGift(root,config,host={}){
 const life=storyLifetime(),on=life.listen.bind(life);
 const $=id=>root.getElementById(id),set=(id,text)=>{$(id).textContent=text;};
 const gift=$('kuromi-gift'),device=$('device'),hold=$('hold'),pose=$('pose');
 const scenes=[...root.querySelectorAll('.scene')];
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),photos=config.photos??[];
 const male=config.gender==='male',say=(f,m)=>male?m:f;
 const phrase=selectBrandPhrase({linkId:config.giftId,gender:config.gender},'kuromi-preview').text;
 let phase='intro',step='explain',authorized=!host.onOpen,authorizing=false,pager,song;
 let press,frame,elapsed=0,milestone=-1,photoIndex=0,resultUrl='',exportRequest,toastTimer;
 const feedback=mountTouchHearts(gift,{...touchProfiles.kuromi,signal:life.signal,
  accepts:event=>!event.composedPath().includes(hold),
 });
 const launch=()=>{if(!motion.matches)for(let i=0;i<20;i++){
  const node=document.createElement('i');node.textContent=i%3===0?'✦':'♥';
  node.style.setProperty('--size',random(10,22)+'px');node.style.setProperty('--x',random(-128,128)+'px');
  node.style.setProperty('--y',random(-175,75)+'px');node.style.setProperty('--r',random(-65,65)+'deg');
  $('meter-confetti').append(node);life.later(()=>node.remove(),1250);
 }};
 function sky(){
  const layer=$('night-stars');layer.replaceChildren();
  for(let i=0;i<32;i++){
   const node=document.createElement('i');node.textContent=i%7===0?'♡':i%4===0?'✧':'·';
   Object.assign(node.style,{left:random(2,98)+'%',top:random(2,98)+'%',fontSize:random(11,23)+'px',animationDelay:random(-4,0)+'s'});
   node.style.setProperty('--beat',random(1.7,4.8)+'s');layer.append(node);
  }
 }
 function changeScene(next,focus){
  pager?.dispose();pager=undefined;
  phase=next;gift.dataset.scene=next;
  scenes.forEach(scene=>{scene.hidden=scene.id!==next;});
  fit();focus?.focus({preventScroll:true});
 }
 function fit(){
  for(const node of [...root.querySelectorAll('.fit'),$('greeting'),$('meter-line'),$('secret-copy'),$('envelope-name')]){
   if(!node.getClientRects().length)continue;
   node.style.fontSize='';let size=parseFloat(getComputedStyle(node).fontSize);
   while(node.offsetHeight>Math.min(80,innerHeight*.16)&&size>8){size-=.5;node.style.fontSize=size+'px';}
  }
 }
 function toast(text){
  life.cancel(toastTimer);set('status',text);$('status').hidden=!text;
  if(text)toastTimer=life.later(()=>{$('status').hidden=true;},3000);
 }
 function prepareSong(){
  song?.dispose();
  song=createAudioController(config.music,config.startSecond,undefined,{youtubeContainer:$('song')});
  host.entry?.attachAudio(song);void song.prepare();
 }
 function meterLine(text){set('meter-line',text);fit();}
 function showPose(name,label='كورومي'){pose.src=assets(name);pose.alt=label;}
 function nextButton(text){set('meter-next',text);$('meter-next').hidden=!text;}
 function begin(){
  song.play();changeScene('meter');step='explain';hold.disabled=true;
  meterLine(config.sender+' وصّاني '+say('أقيسلج شكد يحبج...','أقيسلك شكد يحبك...')+' وجبت الجهاز وياي.');
  nextButton('يلا نجرب');$('meter-next').focus({preventScroll:true});
 }
 function start(event){
  if(phase!=='intro'||authorizing||!event.isTrusted)return;
  if(authorized){begin();return;}
  authorizing=true;$('start').disabled=true;
  void host.onOpen(event).then(()=>{
   if(life.signal.aborted)return;
   authorized=true;authorizing=false;begin();
  },()=>{
   if(life.signal.aborted)return;
   authorizing=false;$('start').disabled=false;toast('جرّب تفتح الهدية مرة ثانية.');
  });
 }
 function instruction(){
  meterLine(say('خلي إصبعج عالقلب، خل نشوف شكد يحبج.','خلي إصبعك عالقلب، خل نشوف شكد يحبك.'));
 }
 function stopHold(){
  if(frame!==undefined){cancelAnimationFrame(frame);frame=undefined;}
  const active=press;press=undefined;device.dataset.holding='false';
  if(active?.kind==='pointer'&&hold.hasPointerCapture(active.id))hold.releasePointerCapture(active.id);
 }
 function finish(){
  step='burst';stopHold();gift.dataset.meter='complete';hold.disabled=true;
  launch();nextButton('');
  life.later(()=>{if(step!=='burst')return;step='melody';
   showPose('melody','كورومي وماي ميلودي');
   meterLine(say('تره مو الجهاز خربان... '+config.sender+' يحبها كلش هواي! 🥹','تره مو الجهاز خربان... '+config.sender+' يحبه كلش هواي! 🥹'));
   nextButton('وشنو بعد؟');$('meter-next').focus({preventScroll:true});
  },motion.matches?530:940);
 }
 function tick(now){
  frame=undefined;
  if(!press||step!=='scan'||document.hidden)return;
  elapsed=press.elapsed+Math.max(0,now-press.at);
  device.style.setProperty('--charge',Math.min(1,elapsed/sequence.at(-1).time));
  while(milestone+1<sequence.length&&elapsed>=sequence[milestone+1].time){
   const item=sequence[++milestone];
   set('result',item.value);showPose(item.pose);
   meterLine(item.line??('ولك '+config.sender+' شبيك؟! 😭'));
  }
  if(milestone===sequence.length-1){finish();return;}
  frame=requestAnimationFrame(tick);
 }
 function startHold(kind,id,x,y){
  if(step!=='scan'||press||document.hidden)return;
  press={kind,id,x,y,at:performance.now(),elapsed};device.dataset.holding='true';
  frame=requestAnimationFrame(tick);
 }
 on($('start'),'click',start);
 on(gift,'click',event=>{
  if(phase!=='intro'&&event.isTrusted&&!event.composedPath().includes($('replay'))&&['ready','blocked'].includes(song.state))song.play();
 },{capture:true});
 on($('meter-next'),'click',()=>{
  if(step==='explain'){step='scan';nextButton('');instruction();hold.disabled=false;hold.focus({preventScroll:true});}
  else if(step==='melody')changeScene('letter',$('open-letter'));
 });
 on(hold,'pointerdown',event=>{
  if(!event.isTrusted||!event.isPrimary||event.button!==0||step!=='scan'||press)return;
  startHold('pointer',event.pointerId,event.clientX,event.clientY);
  hold.setPointerCapture(event.pointerId);
 },{passive:true});
 on(hold,'pointermove',event=>{
  if(press?.kind==='pointer'&&press.id===event.pointerId&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>34)stopHold();
 },{passive:true});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])on(hold,name,event=>{
  if(press?.kind==='pointer'&&press.id===event.pointerId)stopHold();
 });
 on(hold,'keydown',event=>{
  if(event.code!=='Space'&&event.code!=='Enter')return;
  event.preventDefault();
  if(!event.repeat&&event.isTrusted)startHold('keyboard',event.code);
 });
 on(hold,'keyup',event=>{
  if(press?.kind==='keyboard'&&press.id===event.code){event.preventDefault();stopHold();}
 });
 on(hold,'click',event=>{
  // Assistive technology invokes click without holding a physical key.
  if(event.isTrusted&&event.detail===0&&!press)startHold('assistive');
 });
 on(hold,'blur',()=>{if(press?.kind==='keyboard')stopHold();});
 on($('open-letter'),'click',()=>{
  if(phase!=='letter')return;
  changeScene('reading');
  pager=mountMessagePages($('message'),config.message,{
   signature:$('signature'),actions:[$('after-reading')],transition:'paper',nextLabel:say('كمّلي القراءة','كمّل القراءة'),
   interval:29,maxDuration:8000,onStateChange:complete=>{$('after-reading').disabled=!complete;},
  });
  $('message').focus({preventScroll:true});
 });
 on($('after-reading'),'click',()=>{
  if(!pager||pager.typing)return;
  if(!photos.length){ending();return;}changeScene('album',$('next-photo'));showPhoto();
 });
 function showPhoto(){
  const {src,alt}=photos[photoIndex];
  $('photo-error').hidden=true;$('photo').src=src;$('photo').alt=alt||'ذكرى '+(photoIndex+1);
  set('photo-count',(photoIndex+1)+' / '+photos.length);$('previous-photo').disabled=photoIndex===0;
  set('next-photo',photoIndex===photos.length-1?'خلّيها ذكرى':'بعد صورة');
 }
 on($('photo'),'error',()=>{$('photo-error').hidden=false;});
 on($('retry'),'click',()=>{$('photo').removeAttribute('src');showPhoto();});
 on($('previous-photo'),'click',()=>{if(phase==='album'&&photoIndex>0){photoIndex--;showPhoto();}});
 on($('next-photo'),'click',()=>{if(phase!=='album')return;if(++photoIndex<photos.length)showPhoto();else ending();});
 function clearMemory(){
  exportRequest?.abort();$('memory-image').removeAttribute('src');
  if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';
 }
 async function makeMemory(){
  clearMemory();
  const request=new AbortController();exportRequest=request;$('save').disabled=true;
  set('memory-state','لحظة، دا نجهّز الذكرى…');
  try{
   const blob=await loveMemory(config,phrase,request.signal);
   if(request.signal.aborted)return;
   resultUrl=URL.createObjectURL(blob);$('memory-image').src=resultUrl;set('memory-state','');set('save',say('احفظي الذكرى','احفظ الذكرى'));
  }catch{
   if(request.signal.aborted)return;
   set('memory-state','تعذّر تجهيز الذكرى بكل الصور.');set('save','إعادة المحاولة');
  }
  $('save').disabled=false;
 }
 function ending(){changeScene('ending',$('replay'));void makeMemory();}
 on($('save'),'click',()=>{
  if(!resultUrl){void makeMemory();return;}
  const link=document.createElement('a');link.href=resultUrl;link.download='OOMNIA-Love-Meter.png';root.append(link);link.click();link.remove();
 });
 on($('share'),'click',async()=>{
  if(!config.viewerUrl)return;
  const outcome=await shareGiftLink(config.viewerUrl,'جهاز قياس الحب | أمنية',gift);
  if(outcome==='copied')toast('تم نسخ الرابط');
  if(outcome==='failed')toast('تعذّر نسخ الرابط.');
 });
 function reset(){
  stopHold();life.clear();feedback?.clear();clearMemory();toast('');
  $('meter-confetti').replaceChildren();$('photo').removeAttribute('src');
  delete gift.dataset.meter;elapsed=0;milestone=-1;photoIndex=0;showPose('curious');set('result','0%');
  device.style.setProperty('--charge',0);prepareSong();sky();changeScene('intro',$('start'));
 }
 on($('replay'),'click',reset);
 on(document,'visibilitychange',()=>{gift.dataset.suspended=String(document.hidden);if(document.hidden)stopHold();});
 on(window,'resize',fit,{passive:true});
 if(window.visualViewport)on(window.visualViewport,'resize',fit,{passive:true});
 set('greeting','هلااوو '+config.recipient+'! عندي سالفة '+say('وياج، بس لا تضحكين','وياك، بس لا تضحك')+' 🙄');
 set('secret-copy',say('زين زين، فهمنا يحبج 🙄... بس عندي شي ثاني وصّاني أنطيج إياه.','زين زين، فهمنا يحبك 🙄... بس عندي شي ثاني وصّاني أنطيك إياه.'));
 set('envelope-name','من '+config.sender);set('open-label',say('افتحي الرسالة','افتح الرسالة'));
 set('letter-name','إلى '+config.recipient);set('signature','من '+config.sender);
 set('after-reading',photos.length?'شوف الصور':'خلّيها ذكرى');set('brand',phrase);$('share').hidden=!config.viewerUrl;
 sequence.forEach(({pose})=>{const preload=new Image();preload.src=assets(pose);});
 prepareSong();sky();fit();void prepareNaskh().then(()=>{if(!life.signal.aborted)fit();});
 if(host.entry)void Promise.all([pose.decode(),prepareNaskh()]).then(()=>{
  if(!life.signal.aborted)host.entry.ready(undefined,()=>$('start').focus({preventScroll:true}));
 },()=>host.entry.fail());
 return ()=>{life.dispose();feedback?.();stopHold();pager?.dispose();song?.dispose();clearMemory();};
}
