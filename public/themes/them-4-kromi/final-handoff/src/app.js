import {layerGiftPaper} from '/theme-runtime/gift-paper.js';
import {prepareNaskh} from '/theme-runtime/naskh.js';
import {createAudioController} from '/theme-runtime/runtime.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {mountGiftMedia} from '/theme-runtime/gift-media.js';
import {selectBrandPhrase} from '/theme-runtime/brand-memory.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {mountTouchHearts} from '/theme-runtime/touch-hearts.js';
import {touchProfiles} from '/theme-runtime/touch-profiles.js';
import {shareGiftLink} from '/theme-runtime/keepsake-output.js';
import {chooseOutcome,dialogue,duration,meterSnapshot} from './meter.js';
import {createCast} from './cast.js';
import {addFingerprint} from './fingerprint.js';
import {loveMemory} from './memory.js';

const reactions=[
 ['لحد هسه طبيعي.','scan'],['لحد هسه طبيعي.','scan'],['هاا، خوش نتيجة!','talk'],
 ['لحظةة!!','scan'],['شنو هالحب كله؟ 😭💗','surprise'],
];
const random=(a,b)=>a+Math.random()*(b-a);

export function mountGift(root,config,host={}){
 const life=storyLifetime(),on=life.listen.bind(life);
 const $=id=>root.getElementById(id),set=(id,text)=>{$(id).textContent=text;};
 const gift=$('kuromi-gift'),device=$('device'),hold=$('hold'),meter=$('meter');
 const scenes=[...root.querySelectorAll('.scene')],bars=[...$('bars').children];
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),cast=createCast(life,motion);
 const photos=config.photos??[];
 const copy=dialogue(config);
 const phrase=selectBrandPhrase({linkId:config.giftId,gender:config.gender},'kuromi-final-preview').text;
 let phase='welcome',step='scan',authorized=!host.onOpen,authorizing=false,pager,song,gallery;
 let press,frame,elapsed=0,milestone=-1,outcome,resultUrl='',exportRequest,toastTimer,layoutFrame;
 const sharing=config.viewerUrl||config.reviewShareUrl;
 const feedback=mountTouchHearts(gift,{
  ...touchProfiles.kuromi,colors:['#d9559c','#9661cb','#c94389','#a96fce'],
  size:[10,15],distance:[24,52],duration:1080,pressFeedback:true,signal:life.signal,
 });
 addFingerprint(hold);

 function fit(){
  for(const node of root.querySelectorAll('.fit')){
   if(!node.getClientRects().length)continue;
   node.style.fontSize='';
   let size=parseFloat(getComputedStyle(node).fontSize);
   const height=node.closest('.paper')?Math.min(59,innerHeight*.12):Math.min(82,innerHeight*.21);
   while(node.offsetHeight>height&&size>9){size-=.5;node.style.fontSize=size+'px';}
  }
 }
 function changeScene(next,focus){
  if(phase==='reading'){pager?.dispose();pager=undefined;}
  if(phase==='album'){gallery?.dispose();gallery=undefined;}
  for(const scene of scenes){
   if(scene.id===next){scene.hidden=false;continue;}
   if(!scene.hidden){const target=scene.querySelector('[data-cast]');if(target)cast.clear(target);}
   scene.hidden=true;
  }
  phase=next;gift.dataset.scene=next;fit();
  focus?.focus({preventScroll:true});
 }
 function fitPaper(){
  if(phase!=='reading')return;
  const scene=$('reading'),message=$('message');
  const probe=document.createElement('div');
  probe.className='paper-probe';
  probe.style.width=message.clientWidth+'px';
  probe.dir=message.dir;
  probe.textContent=/[\r\n]$/u.test(config.message)?config.message+'\u200b':config.message;
  scene.append(probe);
  const content=probe.getBoundingClientRect().height;
  const paper=root.querySelector('.paper'),style=getComputedStyle(paper);
  const paperSpacing=['paddingTop','paddingBottom','borderTopWidth','borderBottomWidth']
   .reduce((total,key)=>total+parseFloat(style[key]),0);
  const reserved=$('letter-name').offsetHeight+$('signature').offsetHeight+paperSpacing+20;
  const desired=Math.ceil(Math.max(content,36)+reserved);
  const available=scene.clientHeight-$('after-reading').offsetHeight-15;
  const compact=message.clientWidth>0&&content<=184&&desired<=available;
  probe.remove();
  scene.toggleAttribute('data-compact',compact);
  if(compact)scene.style.setProperty('--paper-height',desired+'px');
  else scene.style.removeProperty('--paper-height');
 }
 function measureLayout(){
  fit();
  if(phase==='reading'&&layoutFrame===undefined)layoutFrame=requestAnimationFrame(()=>{
   layoutFrame=undefined;fitPaper();
  });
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
 function decorate(){
  const layer=$('sky-stars');layer.replaceChildren();
  gift.style.setProperty('--enter-from',Math.random()<.5?'-44px':'44px');
  const edges=[[9,19],[78,21],[88,36],[15,51],[89,66],[5,72],[67,9]];
  for(const [left,top] of edges){
   const star=document.createElement('i');star.textContent='✦';
   Object.assign(star.style,{left:(left+random(-2,2))+'%',top:(top+random(-3,3))+'%',animationDelay:random(-2,0)+'s'});
   star.style.setProperty('--size',random(11,19)+'px');star.style.setProperty('--beat',random(2.4,4.8)+'s');
   layer.append(star);
  }
 }
 layerGiftPaper(root.querySelector('.sky'),'meter');
 async function intro(){
  song.play();if(!outcome)outcome=chooseOutcome();
  const target=$('intro-cast');
  await cast.show(target,'talk');
  if(life.signal.aborted||phase!=='welcome')return;
  const introCopy=root.querySelector('.intro-copy');
  introCopy.hidden=true;
  changeScene('intro');
  life.later(()=>{
   if(phase!=='intro')return;
   introCopy.hidden=false;fit();$('show-meter').focus({preventScroll:true});
  },motion.matches?75:365);
 }
 function open(event){
  if(phase!=='welcome'||authorizing||!event.isTrusted)return;
  authorizing=true;
  $('start').disabled=true;$('start-heart').disabled=true;
  if(authorized){void intro();return;}
  void host.onOpen(event).then(()=>{
   if(life.signal.aborted)return;
   authorized=true;void intro();
  },()=>{
   if(life.signal.aborted)return;
   authorizing=false;$('start').disabled=false;$('start-heart').disabled=false;toast('جرّب تفتح الهدية مرة ثانية.');
  });
 }

 function setStep(next){step=next;meter.dataset.step=next;}
 function line(text,pose){
  set('meter-line',text);fit();
  if(pose)void cast.show($('meter-cast'),pose);
 }
 function explanation(){
  setStep('scan');meter.dataset.arriving='';
  set('meter-hint',copy.hold);$('meter-next').hidden=true;hold.disabled=false;
  changeScene('meter',hold);
  line(copy.explanation,'talk');
  life.later(()=>delete meter.dataset.arriving,880);
  for(const pose of ['scan','surprise','joy'])void cast.prepare(pose);
 }
 function paint(snapshot){
  if($('digits').textContent!==snapshot.label)set('digits',snapshot.label);
  $('digits').toggleAttribute('data-wide',snapshot.label.length>=5);
  $('digits').toggleAttribute('data-infinity',snapshot.label==='∞');
  bars.forEach((node,index)=>node.toggleAttribute('data-active',index<snapshot.bars));
  device.style.setProperty('--charge',snapshot.progress);
 }
 function update(){
  const snapshot=meterSnapshot(elapsed,outcome);
  paint(snapshot);
  if(snapshot.stage===milestone)return;
  milestone=snapshot.stage;
  meter.dataset.reaction=String(snapshot.stage);
  if(snapshot.stage<=4&&snapshot.progress>0){
   const [text,pose]=reactions[snapshot.stage];
   line(text,pose);
  }
 }
 function advance(now){
  frame=undefined;
  if(!press||document.hidden||step!=='scan')return;
  elapsed=Math.min(duration,press.saved+Math.max(0,now-press.at));
  update();
  if(elapsed>=duration){
   setStep('released-wait');
   set('meter-hint',press.kind==='pointer'?copy.release:'');
   line(outcome.kuromi,'joy');
   if(press.kind!=='pointer'){stopHold(false);celebrate();}
   return;
  }
  frame=requestAnimationFrame(advance);
 }
 function startHold(kind,id){
  if(step!=='scan'||press||document.hidden)return;
  press={kind,id,saved:elapsed,at:performance.now()};
  set('meter-hint',copy.hold);
  device.dataset.holding='true';hold.setAttribute('aria-pressed','true');
  if(elapsed===0){
   milestone=0;
   line('لحد هسه طبيعي.','scan');
  }
  frame=requestAnimationFrame(advance);
  if(!elapsed)void cast.prepare('duo');
 }
 function stopHold(cancelled){
  if(frame!==undefined){cancelAnimationFrame(frame);frame=undefined;}
  const active=press;press=undefined;
  device.dataset.holding='false';hold.setAttribute('aria-pressed','false');
  if(active?.kind==='pointer'&&hold.hasPointerCapture(active.id))hold.releasePointerCapture(active.id);
  if(cancelled&&step==='released-wait')set('meter-hint',copy.release);
  else if(active&&step==='scan'&&elapsed>0)set('meter-hint',copy.resume);
 }
 function release(event,completed){
  if(press?.kind!=='pointer'||event.pointerId!==press.id)return;
  stopHold(!completed);
  if(completed&&step==='released-wait')celebrate();
 }
 function toggleAccessible(event){
  if(!event.isTrusted||event.detail!==0)return;
  if(step==='released-wait'){stopHold(false);celebrate();return;}
  if(press?.kind==='accessible')stopHold(false);
  else startHold('accessible');
 }
 function burst(rare){
  if(motion.matches)return;
  const colors=['#ee7cad','#ba86d9','#f0a7cb','#fff1cd'];
  const count=rare?30:15,layer=$('celebration');
  layer.replaceChildren();
  for(let i=0;i<count;i++){
   const element=document.createElement('i'),a=(i/count)*Math.PI*2+random(-.22,.22);
   const distance=random(rare?53:32,rare?160:103);
   element.textContent=i%4===0?'✦':'♥';
   element.style.setProperty('--size',random(9,rare?20:16)+'px');
   element.style.setProperty('--x',Math.cos(a)*distance+'px');element.style.setProperty('--y',Math.sin(a)*distance+'px');
   element.style.setProperty('--r',random(-70,70)+'deg');element.style.setProperty('--color',colors[i%colors.length]);
   layer.append(element);
  }
  life.later(()=>layer.replaceChildren(),1280);
 }
 function celebrate(){
  if(step!=='released-wait')return;
  setStep('celebrate');hold.disabled=true;set('meter-hint','');
  device.dataset.celebrate='true';
  if(outcome.id==='infinity')device.dataset.rare='true';
  burst(outcome.id==='infinity');
  life.later(async()=>{
   if(phase!=='meter'||step!=='celebrate')return;
   await cast.show($('meter-cast'),'duo');
   if(life.signal.aborted||phase!=='meter'||step!=='celebrate')return;
   setStep('duo');line(outcome.melody);
   life.later(()=>{
    if(phase!=='meter'||step!=='duo')return;
    setStep('aside');line(copy.aside);
    $('meter-next').hidden=false;$('meter-next').focus({preventScroll:true});
   },2650);
  },outcome.id==='infinity'?2380:1920);
 }

 function letter(){
  changeScene('letter',$('open-letter'));
  void cast.show($('letter-cast'),'farewell');
 }
 function reading(){
  if(phase!=='letter')return;
  changeScene('reading');
  fitPaper();
  pager=mountMessagePages($('message'),config.message,{
   actions:[$('after-reading')],signature:$('signature'),transition:'paper',
   nextLabel:copy.nextPage,interval:29,maxDuration:8000,
   onStateChange:complete=>{$('after-reading').disabled=!complete;},
  });
  $('message').focus({preventScroll:true});
  void prepareNaskh().then(()=>{if(!life.signal.aborted)measureLayout();});
 }
 function album(){
  if(!photos.length){ending();return;}
  changeScene('album');
  const images=photos.map(({src,alt},order)=>({url:src,alt,id:'gift-photo-'+order,order}));
  gallery=mountGiftMedia($('gallery'),{images},{
   autoAdvance:false,
   onImageChange:(index,length)=>{$('finish-album').hidden=index!==length-1;},
   theme:{accent:'#bb6b9f',background:'#fff4fa',foreground:'#652d56',radius:'16px'},
  });
 }
 function clearMemory(){
  exportRequest?.abort();$('memory-image').removeAttribute('src');
  if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';
 }
 async function makeMemory(){
  clearMemory();
  const request=new AbortController();exportRequest=request;
  $('save').disabled=true;set('memory-state','لحظة، دا نجهّز الذكرى…');
  try{
   const blob=await loveMemory(config,outcome,phrase,request.signal);
   if(request.signal.aborted||phase!=='ending')return;
   resultUrl=URL.createObjectURL(blob);$('memory-image').src=resultUrl;set('memory-state','');set('save',copy.save);
  }catch{
   if(request.signal.aborted)return;
   set('memory-state','تعذّر تجهيز الذكرى بكل الصور.');set('save','إعادة المحاولة');
  }
  $('save').disabled=false;
 }
 function ending(){
  $('memory-image').alt='معاينة الذكرى · '+outcome.label;
  changeScene('ending',$('replay'));
  void makeMemory();
 }
 function replay(){
  stopHold(true);life.clear();feedback?.clear();cast.reset();clearMemory();toast('');
  elapsed=0;milestone=-1;outcome=chooseOutcome();
  paint(meterSnapshot(0,outcome));delete device.dataset.rare;delete device.dataset.celebrate;
  $('celebration').replaceChildren();$('open-letter').disabled=false;delete $('open-letter').dataset.opening;
  delete meter.dataset.reaction;delete meter.dataset.arriving;
  authorizing=false;$('start').disabled=false;$('start-heart').disabled=false;
  prepareSong();decorate();changeScene('welcome',host.entry?undefined:$('start'));if(host.entry){authorizing=true;void intro();}
 }

 on($('start'),'click',open);
 on($('start-heart'),'click',open);
 on(gift,'click',event=>{
  if(phase!=='welcome'&&event.isTrusted&&!event.composedPath().includes($('replay'))&&['ready','blocked'].includes(song.state))song.play();
 },{capture:true});
 on($('show-meter'),'click',()=>{if(phase==='intro')explanation();});
 on($('meter-next'),'click',()=>{
  if(phase!=='meter')return;
  if(step!=='aside')return;
  setStep('departure');
  life.later(()=>{if(phase==='meter'&&step==='departure')letter();},motion.matches?0:270);
 });
 on(hold,'pointerdown',event=>{
  if(!event.isTrusted||!event.isPrimary||event.button!==0||press||!['scan','released-wait'].includes(step))return;
  if(step==='released-wait')press={kind:'pointer',id:event.pointerId};
  else startHold('pointer',event.pointerId);
  hold.setPointerCapture(event.pointerId);
 });
 on(hold,'pointerup',event=>release(event,true));
 on(hold,'pointercancel',event=>release(event,false));
 on(hold,'lostpointercapture',event=>release(event,false));
 on(hold,'click',toggleAccessible);
 on(hold,'contextmenu',event=>event.preventDefault());
 on(hold,'dragstart',event=>event.preventDefault());
 on($('open-letter'),'click',()=>{
  if(phase!=='letter'||$('open-letter').disabled)return;
  $('open-letter').disabled=true;$('open-letter').dataset.opening='';
  life.later(reading,motion.matches?0:560);
 });
 on($('after-reading'),'click',()=>{if(phase==='reading'&&pager&&!pager.typing)album();});
 on($('finish-album'),'click',()=>{if(phase==='album')ending();});
 on($('save'),'click',()=>{
  if(!resultUrl){void makeMemory();return;}
  const link=document.createElement('a');link.href=resultUrl;link.download='OOMNIA-Kuromi-Love-Meter.png';
  root.append(link);link.click();link.remove();
 });
 on($('share'),'click',async()=>{
  if(!sharing)return;
  const result=await shareGiftLink(sharing,'جهاز قياس الحب | أمنية',gift);
  if(result==='copied')toast('تم نسخ الرابط');
  if(result==='failed')toast('تعذّر نسخ الرابط.');
 });
 on($('replay'),'click',replay);
 on(document,'visibilitychange',()=>{
  gift.dataset.suspended=String(document.hidden);
  if(document.hidden&&press)stopHold(true);
 });
 on(window,'pagehide',()=>stopHold(true));
 on(window,'resize',measureLayout,{passive:true});
 if(window.visualViewport)on(window.visualViewport,'resize',measureLayout,{passive:true});

 set('welcome-line',config.recipient+copy.welcome);
 set('greeting',copy.intro+config.recipient+'! '+copy.greeting);
 set('secret',copy.secret);set('envelope-name','من '+config.sender);set('open-label',copy.open);
 set('letter-name','إلى '+config.recipient);set('signature','من '+config.sender);
 set('after-reading',photos.length?copy.album:'خلّيها ذكرى');set('brand',phrase);
 $('share').hidden=!sharing;
 decorate();prepareSong();
 const firstPose=cast.prepare('talk');
 if(host.entry)void Promise.all([firstPose,prepareNaskh()]).then(([portrait])=>{
  if(life.signal.aborted)return;
  if(!portrait){host.entry.fail();return;}
  host.entry.ready(()=>{authorizing=true;return intro();});
 },()=>host.entry.fail());
 else void cast.prepare('farewell');
 void prepareNaskh().then(()=>{if(!life.signal.aborted)fit();});
 return ()=>{
  if(layoutFrame!==undefined)cancelAnimationFrame(layoutFrame);
  stopHold(true);life.dispose();feedback?.();cast.reset();pager?.dispose();
  song?.dispose();gallery?.dispose();clearMemory();
 };
}
