import {createAudioController,bounded} from '/theme-runtime/runtime.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {keepsakeImage,keepsakePng} from '/theme-runtime/keepsake-output.js';
import {copy} from './copy.js';
import {loadFonts,makeSky,makeMemory,exportMemory} from './art.js';

const layout = [[.2,.46],[.45,.49],[.74,.44],[.12,.69],[.55,.76],[.87,.67]];
const portraitLayout = [[.24,.47],[.64,.45],[.76,.58],[.18,.69],[.46,.79],[.81,.76]];
const rings = [[.16,.22],[.80,.18],[.88,.60],[.72,.87],[.19,.81]];
const asset=(file)=>new URL('../assets/'+file,import.meta.url).href;
const clean=(value)=>typeof value==='string'?value.trim():'';

export function chooseRound(previous,random=Math.random){
 const slot=Math.floor(random()*(previous===undefined?6:5));
 return previous!==undefined&&slot>=previous?slot+1:slot;
}

export function mountGift(root,config,host={}){
 const life=new AbortController(), {signal}=life, $=id=>root.getElementById(id);
 const on=(element,name,handler,options)=>element.addEventListener(name,handler,{...options,signal});
 const gift=$('stars'), sky=makeSky($('effects')), media=matchMedia('(prefers-reduced-motion: reduce)');
 const scenes=[...root.querySelectorAll('.scene')];
 const gender=['female','male'].includes(config.gender)?config.gender:'neutral';
 const t=(value)=>typeof value==='string'?value:value[gender];
 const put=(id,value)=>{$(id).textContent=value;};
 const action=(id,value)=>{$(id).querySelector('span').textContent=value;};
 const recipient=clean(config.recipient), sender=clean(config.sender), photos=config.photos??[];
 const phrase=t(copy['07_keepsake'].inside_final_phrase);
 const player=createAudioController(config.music,config.startSecond,undefined,{youtubeContainer:$('song')});
 host.entry?.attachAudio(player);
 let phase='waiting', elapsed=0, time=0, last, frame, selection, selected={x:.5,y:.53}, points=[];
 let pager, activeImage, memoryJob, timer, personalBlob, publicBlob, orbitPage=0, photoIndex=-1, preparing=false;

 put('intro-first',copy['01_entry'].line1);put('intro-second',t(copy['01_entry'].line2));
 put('search-title',t(copy['02_search'].title));put('search-subtitle',copy['02_search'].subtitle);
 put('recipient',recipient);action('name-next',t(copy['03_recipient_name'].next));
 put('sender-intro',t(copy['04_sender_envelope'].intro));put('sender-name',sender);
 put('open-label',t(copy['04_sender_envelope'].open));
 put('letter-heading',recipient?'إلى '+recipient:'');put('signature',sender?'من '+sender:'');
 action('remember',copy['05_letter'].next);
 put('photos-title',copy['06_optional_photos'].title);put('photos-subtitle',copy['06_optional_photos'].subtitle);
 action('photos-done',copy['06_optional_photos'].next);
 put('ending-heading',t(copy['07_keepsake'].outside_title));action('save',t(copy['07_keepsake'].save));
 put('replay',copy['07_keepsake'].replay);
 $('memory').setAttribute('aria-label',[recipient,sender&&'من '+sender,phrase].filter(Boolean).join('، '));
 $('sender-name').hidden=!sender;$('letter-heading').hidden=!recipient;
 $('name-space').parentElement.setAttribute('aria-label',recipient||t(copy['03_recipient_name'].next));

 function focus(element){element?.focus({preventScroll:true});}
 function say(message){
  clearTimeout(timer);
  put('status',message);$('status').hidden=!message;
  if(message)timer=setTimeout(()=>{$('status').hidden=true;},4000);
 }
 function show(next){
  phase=next;gift.dataset.scene=next;elapsed=0;
  const visible={rise:'entry',approach:'search',opening:'sender'}[next]??next;
  for(const scene of scenes)scene.hidden=scene.id!==visible;
  queue();
 }
 function queue(){
  if(frame===undefined&&!document.hidden&&!signal.aborted&&phase!=='waiting')frame=requestAnimationFrame(tick);
 }
 function tick(now){
  frame=undefined;
  const delta=last===undefined?0:Math.min(50,now-last);
  last=now;time+=delta;elapsed+=delta;
  advance();
  sky.draw(phase,elapsed,time,media.matches);
  if(!media.matches||['entry','rise','approach','opening'].includes(phase))queue();
 }
 function advance(){
  const short=media.matches;
  if(phase==='entry'&&elapsed>=4000)show('rise');
  else if(phase==='rise'&&elapsed>=(short?25:1000)){
   show('search');focus(points[0]);
  }else if(phase==='approach'&&elapsed>=(short?25:930)){
   show('name');drawName();
   if(short||!recipient)unlockName();
  }else if(phase==='name'&&elapsed>=2080)unlockName();
  else if(phase==='opening'&&elapsed>=(short?25:1690))reading();
 }
 function unlockName(){
  if(!$('name-next').hidden)return;
  $('name-next').hidden=false;focus($('name-next'));
 }
 function bounds(element){
  const elementBox=element.getBoundingClientRect(), main=gift.getBoundingClientRect();
  return {x:elementBox.left-main.left,y:elementBox.top-main.top,width:elementBox.width,height:elementBox.height};
 }
 function drawName(){
  if(!recipient)return;
  const box=bounds($('name-space'));
  const tall=innerHeight>innerWidth;
  const height=Math.min(box.height,tall?320:410);
  try{
   if(sky.form(recipient,{...box,y:box.y+(box.height-height)/2,width:box.width,height},selected))gift.dataset.particles='';
  }catch{delete gift.dataset.particles;}
 }
 function resize(){
  sky.resize(gift.clientWidth,gift.clientHeight);
  placeSearch(); fitSender();
  if(phase==='name')drawName();
  if(phase==='letter')fitPaperNames();
  if(phase!=='waiting')sky.draw(phase,elapsed,time,media.matches);
 }
 function fitSender(){
  const name=$('sender-name');
  name.style.fontSize='';
  if(name.offsetHeight===0)return;
  let size=parseFloat(getComputedStyle(name).fontSize);
  while(name.getBoundingClientRect().height>gift.clientHeight*.19&&size>15){
   size-=2;name.style.fontSize=size+'px';
  }
 }
 function makeStar(x,y,label){
  const button=document.createElement('button'),light=document.createElement('i');
  button.type='button';button.className='target';button.setAttribute('aria-label',label);
  button.style.setProperty('--x',x*100+'%');button.style.setProperty('--y',y*100+'%');
  light.className='light';light.setAttribute('aria-hidden','true');button.append(light);return button;
 }
 function placeSearch(){
  const arrangement=innerHeight>innerWidth?portraitLayout:layout;
  points.forEach((star,i)=>{
   star.style.setProperty('--x',arrangement[i][0]*100+'%');
   star.style.setProperty('--y',arrangement[i][1]*100+'%');
  });
 }
 function begin(){
  selection=chooseRound(selection);selected={x:.5,y:.53};
  sky.reset();delete gift.dataset.particles;
  $('name-next').hidden=true;$('open-letter').disabled=false;
  $('sharing').hidden=true;$('personal').checked=false;
  memoryJob?.abort();personalBlob=publicBlob=undefined;activeImage?.abort();
  $('picture').replaceChildren();photoIndex=-1;orbitPage=0;
  const existing=$('targets');
  points=layout.map(([x,y],i)=>{
   const bright=i===selection, star=makeStar(x,y,bright?'النجمة اللامعة':'نجمة '+(i+1));
   if(bright)star.dataset.bright='';
   return star;
  });
  existing.replaceChildren(...points);
  placeSearch();show('entry');
 }
 on($('targets'),'click',event=>{
  const star=event.target.closest('button');
  const index=points.indexOf(star);
  if(phase!=='search'||index<0)return;
  const b=bounds(star), x=b.x+b.width/2,y=b.y+b.height/2;
  if(index!==selection){sky.burst(x,y,time);if(media.matches)star.animate([{opacity:.55},{opacity:1}],{duration:420});return;}
  selected={x:x/gift.clientWidth,y:y/gift.clientHeight};
  gift.style.setProperty('--move-x',(gift.clientWidth/2-x)*.28+'px');
  gift.style.setProperty('--move-y',(gift.clientHeight/2-y)*.26+'px');
  sky.burst(x,y,time,true);show('approach');
 });
 on($('name-next'),'click',()=>{
  if(phase!=='name'||$('name-next').hidden)return;
  show('sender');fitSender();focus($('open-letter'));
 });
 on($('open-letter'),'click',()=>{
  if(phase!=='sender')return;
  $('open-letter').disabled=true;show('opening');
 });
 function fitPaperNames(){
  for(const id of ['letter-heading','signature']){
   const name=$(id);
   name.style.fontSize='';
   let size=parseFloat(getComputedStyle(name).fontSize);
   while(name.getBoundingClientRect().height>gift.clientHeight*.085&&size>13){
    size-=1;name.style.fontSize=size+'px';
   }
  }
 }
 function reading(){
  show('letter');
  fitPaperNames();
  pager=mountMessagePages($('message'),config.message,{
   signature:$('signature'),actions:[$('remember')],reveal:'word',interval:145,maxDuration:18000,
   transition:'paper',nextLabel:gender==='female'?'كمّلي القراءة':gender==='male'?'كمّل القراءة':'متابعة القراءة',
   onStateChange(complete){$('remember').disabled=!complete;},
  });
  focus($('message'));
 }
 on($('paper'),'click',event=>{
  if(phase==='letter'&&pager?.typing&&!event.target.closest('button,nav'))pager.finish();
 });
 on($('remember'),'click',()=>{
  if(phase!=='letter'||!pager||pager.typing||$('remember').disabled)return;
  pager.dispose();pager=undefined;
  if(photos.length){show('photos');renderOrbit();void selectPhoto(0);focus($('photo-stars').firstElementChild);}
  else ending();
 });

 function renderOrbit(){
  const group=photos.slice(orbitPage*5,orbitPage*5+5);
  const local=(group.length===1?[[.78,.24]]:rings).slice(0,group.length);
  $('photo-stars').replaceChildren(...local.map(([x,y],i)=>{
   const index=orbitPage*5+i,button=makeStar(x,y,'عرض ذكرى '+(index+1));
   button.dataset.index=String(index);button.setAttribute('aria-pressed',String(index===photoIndex));return button;
  }));
  const pages=Math.ceil(photos.length/5);
  $('photo-nav').hidden=pages===1;
  $('photo-prev').disabled=orbitPage===0;$('photo-next').disabled=orbitPage===pages-1;
  put('photo-count',(orbitPage+1)+' / '+pages);
 }
 function illuminate(){
  const key=photoIndex%5,[x,y]=photos.slice(orbitPage*5,orbitPage*5+5).length===1?[.78,.24]:rings[key];
  const path=$('photo-trail-path');
  path.setAttribute('d','M'+(x*100)+','+(y*100)+' Q'+(x*84)+','+(y*77-13)+' 50,50');
  path.classList.remove('travels');path.getBoundingClientRect();path.classList.add('travels');
 }
 async function selectPhoto(index){
  if(phase!=='photos'||!photos[index])return;
  activeImage?.abort();const job=new AbortController();activeImage=job;
  photoIndex=index;
  for(const button of $('photo-stars').children)button.setAttribute('aria-pressed',String(Number(button.dataset.index)===index));
  $('photo-retry').hidden=true;illuminate();
  try{
   const photo=await keepsakeImage(photos[index].src,job.signal);
   if(job.signal.aborted||signal.aborted||phase!=='photos')return;
   photo.alt='ذكرى '+(index+1);
   $('picture').replaceChildren(photo);
  }catch{
   if(!job.signal.aborted&&!signal.aborted&&phase==='photos'){$('picture').replaceChildren();$('photo-retry').hidden=false;}
  }
 }
 on($('photo-stars'),'click',event=>{
  const button=event.target.closest('button[data-index]');
  if(button)void selectPhoto(Number(button.dataset.index));
 });
 on($('photo-retry'),'click',()=>void selectPhoto(photoIndex));
 function moveOrbit(offset){
  orbitPage+=offset;renderOrbit();void selectPhoto(orbitPage*5);focus($('photo-stars').firstElementChild);
 }
 on($('photo-prev'),'click',()=>moveOrbit(-1));on($('photo-next'),'click',()=>moveOrbit(1));
 on($('photos-done'),'click',()=>{if(phase==='photos')ending();});

 const memoryOptions=(personal)=>({personal,recipient,sender,phrase,selected});
 function ending(){
  activeImage?.abort();$('picture').replaceChildren();show('ending');
  $('save').disabled=true;$('share').disabled=true;void prepareMemory();focus($('replay'));
 }
 async function prepareMemory(){
  memoryJob?.abort();const job=new AbortController();memoryJob=job;
  try{
   await makeMemory(memoryOptions(true),job.signal,$('memory'));
   const [own, safe]=await Promise.all([keepsakePng($('memory')),exportMemory(memoryOptions(false),job.signal)]);
   if(!job.signal.aborted){personalBlob=own;publicBlob=safe;}
  }catch{if(!job.signal.aborted)say('تعذّر تجهيز الذكرى. أعد المحاولة.');}
  finally{if(!job.signal.aborted){$('save').disabled=false;$('share').disabled=false;}}
 }
 function download(blob,name){
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 on($('save'),'click',()=>{
  if(phase!=='ending')return;
  if(!personalBlob){$('save').disabled=true;void prepareMemory();return;}
  try{download(personalBlob,'OOMNIA-Stars.png');}catch{say('تعذّر حفظ الذكرى. أعد المحاولة.');}
 });
 on($('share'),'click',()=>{$('personal').checked=false;$('sharing').hidden=false;focus($('personal'));});
 on($('close-share'),'click',()=>{$('sharing').hidden=true;focus($('share'));});
 on($('confirm-share'),'click',async()=>{
  if(phase!=='ending')return;
  $('confirm-share').disabled=true;
  const job=memoryJob;
  try{
   const blob=$('personal').checked?personalBlob:publicBlob;
   if(!blob){void prepareMemory();return;}
   if(job.signal.aborted||signal.aborted||phase!=='ending')return;
   const file=new File([blob],'OOMNIA-Stars-Share.png',{type:'image/png'});
   if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});
   else download(blob,file.name);
   $('sharing').hidden=true;focus($('share'));
  }catch(error){if(error.name!=='AbortError'&&!job?.signal.aborted)say('تعذّرت مشاركة الذكرى. أعد المحاولة.');}
  finally{$('confirm-share').disabled=false;}
 });
 on($('replay'),'click',()=>{if(phase==='ending')begin();});
 on(gift,'pointermove',event=>{
  if(media.matches||event.pointerType!=='mouse'||!['entry','search','name','sender'].includes(phase))return;
  gift.style.setProperty('--mx',((event.clientX/gift.clientWidth)-.5)*9+'px');
  gift.style.setProperty('--my',((event.clientY/gift.clientHeight)-.5)*6+'px');
 },{passive:true});
 on(gift,'pointerdown',event=>{
  if(phase!=='waiting'&&!media.matches&&!event.target.closest('button'))sky.burst(event.clientX,event.clientY,time);
 },{passive:true});
 on(gift,'click',event=>{
  if(phase!=='waiting'&&event.isTrusted&&player.state==='blocked')player.play();
 },{capture:true});
 on(document,'visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(frame);frame=undefined;last=undefined;}
  else queue();
 });
 on(window,'resize',resize,{passive:true});
 on(media,'change',()=>{if(media.matches&&phase==='name')unlockName();last=undefined;queue();});

 async function preload(){
  if(preparing)return;
  preparing=true;$('retry').hidden=true;say('');
  try{
   const portrait=innerHeight>innerWidth;
   await Promise.all([bounded(loadFonts(),6000,signal),bounded(Promise.all([document.fonts.load('400 24px StarsNaskh','بين النجوم'),document.fonts.load('700 26px StarsNaskh','بين النجوم')]),6000,signal),keepsakeImage(asset('backgrounds/01_mountain_'+(portrait?'portrait':'night')+'.webp'),signal)]);
   if(signal.aborted)return;
   host.entry?.progress(.79);
   void Promise.allSettled(['backgrounds/02_search_sky.webp','backgrounds/02_deep_sky.webp','backgrounds/03_deep_sky_portrait.webp','objects/closed_envelope.webp','objects/open_envelope.webp','objects/blank_letter.webp']
    .map(file=>keepsakeImage(asset(file),signal)));
   if(host.entry)host.entry.ready(begin);
   else {void player.prepare();begin();}
  }catch{
   if(signal.aborted)return;
   if(host.entry)host.entry.fail('assets');else {$('retry').hidden=false;say('تعذّر تجهيز الهدية.');}
  }finally{preparing=false;}
 }
 on($('retry'),'click',()=>void preload());
 resize();void preload();
 return ()=>{
  life.abort();activeImage?.abort();memoryJob?.abort();clearTimeout(timer);cancelAnimationFrame(frame);
  pager?.dispose();player.dispose();
 };
}
