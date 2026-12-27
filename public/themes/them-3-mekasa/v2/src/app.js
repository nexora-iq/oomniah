import {keepsakePhotos,keepsakePng,keepsakeBrand,drawKeepsakeBrand} from '/theme-runtime/keepsake-output.js';
import {mountTouchHearts} from '/theme-runtime/touch-hearts.js';
import {touchProfiles} from '/theme-runtime/touch-profiles.js';
import * as C from './core.js';
import {Fabric} from './scarf.js';
import {createAudioController, parseAudio, bounded} from '/theme-runtime/runtime.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {nameLayout, paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';

function drawCover(ctx,im,x,y,w,h){let s=Math.max(w/im.naturalWidth,h/im.naturalHeight),iw=im.naturalWidth*s,ih=im.naturalHeight*s;ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(im,x+(w-iw)/2,y+(h-ih)/2,iw,ih);ctx.restore()}
function drawContain(ctx,im,x,y,w,h){let s=Math.min(w/im.naturalWidth,h/im.naturalHeight),iw=im.naturalWidth*s,ih=im.naturalHeight*s;ctx.drawImage(im,x+(w-iw)/2,y+(h-ih)/2,iw,ih)}
function fitText(ctx,s,x,y,sz,maxWidth){paintName(ctx,nameLayout(ctx,s,maxWidth,112,sz,'normal','Naskh, serif'),x,y,ctx.fillStyle)}
function wrapText(ctx,s,w){const words=s.split(/\s+/),out=[];let line='';for(const word of words){const t=line?line+' '+word:word;if(ctx.measureText(t).width>w&&line){out.push(line);line=word}else line=t}if(line)out.push(line);return out}
export function scarfMemory({cfg,copy,brand,photos,official,bg,sc}){
  const canvas=document.createElement('canvas'),w=1080,h=1920;canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{alpha:false});
  drawCover(ctx,bg,0,0,w,h);const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#201214ad');grad.addColorStop(.4,'#2c14133b');grad.addColorStop(1,'#170b10ed');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);ctx.strokeStyle='#d7a57780';ctx.lineWidth=3;ctx.strokeRect(36,36,w-72,h-72);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.direction='rtl';ctx.fillStyle='#f8e4c8';ctx.font='43px Naskh';ctx.fillText('السكارف الأحمر',w/2,120);
  ctx.fillStyle='#fff1dc';fitText(ctx,cfg.recipient,w/2,239,74,920);ctx.fillStyle='#e9c89e';ctx.font='28px Naskh';ctx.fillText('من',w/2,304);ctx.fillStyle='#fff1dc';fitText(ctx,cfg.sender,w/2,355,61,920);
  const imgY=photos.length?557:740,sz=photos.length?270:640;
  ctx.save();ctx.shadowColor='#170709aa';ctx.shadowBlur=24;ctx.shadowOffsetY=12;drawContain(ctx,sc,(w-sz)/2,imgY-sz/2,sz,sz);ctx.restore();
  if(photos.length){const top=720,bottom=1410,gap=15,pad=74,cols=photos.length<=2?1:photos.length<=4?2:Math.max(3,Math.ceil(Math.sqrt(photos.length*1.08))),rows=Math.ceil(photos.length/cols),cw=(w-pad*2-gap*(cols-1))/cols,ch=(bottom-top-gap*(rows-1))/rows;
   for(let i=0;i<photos.length;i++){const col=i%cols,row=Math.floor(i/cols),nLast=Math.min(cols,photos.length-row*cols),x=pad+col*(cw+gap)+(cols-nLast)*(cw+gap)/2,y=top+row*(ch+gap);const im=photos[i],ratio=Math.min((cw-14)/(im.naturalWidth||im.width),(ch-14)/(im.naturalHeight||im.height)),pw=(im.naturalWidth||im.width)*ratio,ph=(im.naturalHeight||im.height)*ratio,px=x+(cw-pw)/2,py=y+(ch-ph)/2;ctx.fillStyle='#e4c6a0';ctx.fillRect(px-7,py-7,pw+14,ph+14);ctx.drawImage(im,px,py,pw,ph)}
  }
  ctx.fillStyle='#f7e2c7';ctx.font='48px Naskh';const lines=wrapText(ctx,copy.end,photos.length?880:890);const base=photos.length?1485:1310;lines.forEach((l,i)=>ctx.fillText(l,w/2,base+i*65));
  ctx.strokeStyle='#d9b18470';ctx.beginPath();ctx.moveTo(390,1655);ctx.lineTo(690,1655);ctx.stroke();ctx.font='37px Naskh';ctx.fillStyle='#f0d6b7';const brandLines=wrapText(ctx,brand.text,880);brandLines.forEach((line,i)=>ctx.fillText(line,w/2,1717+i*47));ctx.font='33px Naskh';ctx.fillStyle='#e1bb91';ctx.fillText('من أمنية، بكل حب',w/2,1830);
  drawKeepsakeBrand(ctx,official);return keepsakePng(canvas);
}

export function mountGift(tree,input,host={}) {
const life=storyLifetime();
const on=(node,type,callback,options)=>life.listen(node,type,callback,options);
const $=id=>tree.querySelector('#'+id);
const asset=name=>new URL('../assets/'+name,import.meta.url).href;
const cfg=C.config({...input,photos:input.photos.map(photo=>photo.src),shareUrl:input.viewerUrl,linkId:input.giftId});
const copy=C.copyFor(cfg.gender),brand=C.selectBrandPhrase(cfg,'scarf-v2-preview');
let music, authorized=!host.onOpen, opening=false, pager;
const prepareMusic=()=>{
 music?.dispose();
 music=['mp3','youtube'].includes(parseAudio(cfg.music).kind)
  ? createAudioController(cfg.music,cfg.startSecond,()=>{},{youtubeContainer:$('music-player')})
  : null;
 if(music){host.entry?.attachAudio(music);void music.prepare();}
};
let phase='intro',branch='',busy=false,run=0,filmDone=false,lastCue=-1,started=false,photoIndex=0,memoryUrl='',memoryReady=false,toastTimer=0;
const gift=$('gift'),video=$('film-video'),scarfImage=new Image();scarfImage.src=asset('scarf-folded.webp');video.muted=true;video.volume=0;video.loop=false;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const hero=new Fabric($('hero-scarf'),scarfImage,{folded:true}),pull=new Fabric($('pull-scarf'),scarfImage,{folded:true,interactive:true,onReveal:()=>show('letter',true)});
function text(id,s){$(id).textContent=s}
function button(id,s,icon){const e=$(id);e.textContent=s;if(icon){const z=document.createElement('span');z.textContent=icon;z.setAttribute('aria-hidden','true');e.append(z)}}
function hide(id,v=true){$(id).hidden=v}
function updateCopy(){
 text('intro-name',cfg.recipient);text('question',copy.question);button('play-film',copy.play,'←');button('film-next',copy.receive,'←');text('present-title',copy.present);text('present-sub',copy.presentSub);text('drag-hint',copy.drag);button('pull-keyboard',copy.dragAlt,'↔');$('pull-scarf').setAttribute('aria-label',copy.drag);text('letter-title',copy.letter);text('letter-sub',copy.letterSub);text('envelope-sender',cfg.sender);text('letter-hint',copy.open);$('open-letter').setAttribute('aria-label',copy.open);text('message-recipient',cfg.recipient);button('next',copy.next);text('signature','من '+cfg.sender);text('end-title',copy.end);text('brand-phrase',brand.text);button('save',copy.save,'↓');button('replay',copy.replay,'↻')
}
updateCopy();
function startMusic(){if(!started){started=true;music?.play()}else if(['blocked','ready'].includes(music?.state))music.play()}
function stopMusic(){started=false;prepareMusic()}
function toast(s){life.cancel(toastTimer);text('toast',s);hide('toast',false);toastTimer=life.later(()=>hide('toast'),3000)}
function show(next,sweep=false){
 if(busy&&next!=='intro')return;const token=run;busy=true;
 const change=()=>{
  if(token!==run)return;
  if(phase==='intro')hero.stop();if(phase==='present')pull.stop();
  if(phase==='film')video.pause();if(phase==='reading'){pager?.dispose();pager=undefined;}
  tree.querySelectorAll('.scene').forEach(e=>{e.hidden=e.id!==next;e.classList.toggle('active',e.id===next)});
  phase=next;gift.dataset.phase=next;busy=false;
  if(next==='intro'){fitName();hero.start()}
  if(next==='film')beginFilm();
  if(next==='present'){pull.reset();pull.start()}
  if(next==='letter'){$('open-letter').classList.remove('opening');$('open-letter').disabled=false;}
  if(next==='letter')fitHeight('envelope-sender',Math.min(60,innerHeight*.15),11);
  if(next==='reading')beginReading();
  if(next==='album'){photoIndex=0;displayPhoto()}
  if(next==='ending')renderMemory(token)
 };
 if(sweep&&!reduce){const el=$('sweep');el.classList.remove('running');void el.offsetWidth;el.classList.add('running');life.later(change,240);life.later(()=>el.classList.remove('running'),680)}else change();
}
function fitHeight(id,limit,min=16){const e=$(id);e.style.fontSize='';let fs=parseFloat(getComputedStyle(e).fontSize);while(e.offsetHeight>limit&&fs>min){fs--;e.style.fontSize=fs+'px'}}
function fitName(){fitHeight('intro-name',Math.min(innerHeight*.20,120),18)}
function answer(which,event){
 if(branch||busy||opening)return;
 const begin=()=>{
  if(life.signal.aborted)return;
  authorized=true;opening=false;startMusic();branch=which;
  text('branch-copy',copy[which]);button('play-film',which==='no'?copy.next:copy.play,'←');
  hide('intro-actions');hide('branch-actions',false);
 };
 if(authorized){begin();return}
 opening=true;
 void host.onOpen(event).then(begin,()=>{opening=false;toast('حاول تفتح الهدية مرة ثانية.')});
}
$('yes').onclick=event=>{if(event.isTrusted)answer('yes',event)};$('no').onclick=event=>{if(event.isTrusted)answer('no',event)};
$('play-film').onclick=()=>{startMusic();show('film',true)};
const filmCue=[0,4.25,9.05];
function syncFilm(){let i=0;for(let k=1;k<filmCue.length;k++)if(video.currentTime>=filmCue[k])i=k;if(i!==lastCue){lastCue=i;const line=$('film-line');line.classList.remove('changed');text('film-line',copy.film[i]);void line.offsetWidth;line.classList.add('changed')}}
function endFilm(){if(phase!=='film')return;filmDone=true;lastCue=-1;text('film-line',copy.film[2]);hide('film-next',false)}
function beginFilm(){filmDone=false;lastCue=-1;hide('film-next');video.muted=true;try{video.currentTime=0}catch{}syncFilm();video.play().catch(()=>{endFilm()})}
on(video,'timeupdate',()=>{if(phase==='film'&&!filmDone)syncFilm()});
on(video,'ended',endFilm);on(video,'error',endFilm);
$('film-next').onclick=()=>{if(filmDone)show('present',true)};
$('pull-keyboard').onclick=()=>{if(phase==='present')pull.reveal('right')};
$('open-letter').onclick=()=>{if(busy||phase!=='letter')return;const btn=$('open-letter');btn.classList.add('opening');btn.disabled=true;if(reduce){show('reading');return}busy=true;const token=run;life.later(()=>{if(token!==run)return;busy=false;show('reading',true)},410)};
function fitReadingNames(){
 fitHeight('message-recipient',Math.min(105,innerHeight*.24),12);
 fitHeight('signature',Math.min(90,innerHeight*.23),12);
}
function beginReading(){
 fitReadingNames();
 const next=$('next');
 button('next',cfg.photos.length?'ذكرياتنا':'خلّيها ذكرى','←');
 pager=mountMessagePages($('typed'),cfg.message,{
  actions:[next],signature:$('signature'),transition:'paper',interval:30,maxDuration:9500,
  nextLabel:cfg.gender==='male'?'كمّل القراءة':'كمّلي القراءة',
 });
}
$('next').onclick=()=>{if(!pager?.typing)show(cfg.photos.length?'album':'ending',true)};
function onResize(){
 if(phase==='intro')fitName();
 if(phase==='letter')fitHeight('envelope-sender',Math.min(84,innerHeight*.24),12);
 if(phase==='reading')fitReadingNames();
}
on(window,'resize',onResize);
if(window.visualViewport)on(window.visualViewport,'resize',onResize);
function displayPhoto(){const count=cfg.photos.length;if(!count)return;const img=$('photo');img.classList.remove('photo-changing');void img.offsetWidth;img.classList.add('photo-changing');img.src=cfg.photos[photoIndex];img.alt='ذكرى '+(photoIndex+1);text('photo-counter',(photoIndex+1)+' / '+count);hide('photo-prev',photoIndex===0);button('photo-next',photoIndex===count-1?'خلّيها ذكرى':'بعد صورة','←')}
$('photo-next').onclick=()=>{if(photoIndex<cfg.photos.length-1){photoIndex++;displayPhoto()}else show('ending',true)};
$('photo-prev').onclick=()=>{if(photoIndex>0){photoIndex--;displayPhoto()}};
$('photo-open').onclick=()=>{$('large-photo').src=cfg.photos[photoIndex];$('photo-modal').showModal()};
$('photo-close').onclick=()=>$('photo-modal').close();
on($('photo-modal'),'click',e=>{if(e.target===$('photo-modal'))$('photo-modal').close()});
function loadImage(src){return bounded(new Promise((res,rej)=>{const im=new Image();if(/^https?:/i.test(src))im.crossOrigin='anonymous';im.onload=()=>res(im);im.onerror=rej;im.src=src}),12000,life.signal)}
async function renderMemory(token){
 const renderToken=++memorySerial;memoryReady=false;if(memoryUrl)URL.revokeObjectURL(memoryUrl);memoryUrl='';$('memory').removeAttribute('src');$('save').disabled=true;hide('memory-status',false);text('memory-status','لحظة، دا نجهز ذكراكم...');
 try{
  await document.fonts.ready;const [bg,sc,photos,official]=await Promise.all([loadImage(asset('sunset.webp')),loadImage(asset('scarf-folded.webp')),keepsakePhotos(cfg.photos,life.signal),keepsakeBrand(life.signal)]);
  if(token!==run||phase!=='ending'||renderToken!==memorySerial)return;
  const png=await scarfMemory({cfg,copy,brand,photos,official,bg,sc});if(token!==run||phase!=='ending'||renderToken!==memorySerial||life.signal.aborted)return;
  memoryUrl=URL.createObjectURL(png);$('memory').src=memoryUrl;memoryReady=true;$('save').disabled=false;hide('memory-status')
 }catch{if(token!==run||phase!=='ending'||renderToken!==memorySerial)return;hide('memory-status',false);text('memory-status','ما گدرنا نجهّز الذكرى بكل الصور. نعيد المحاولة من زر الحفظ.');$('save').disabled=false}
}
let memorySerial=0;
$('save').onclick=async()=>{if(!memoryReady){renderMemory(run);return}try{const a=document.createElement('a');a.href=memoryUrl;a.download='OOMNIA-Red-Scarf-Memory.png';tree.append(a);a.click();a.remove()}catch{toast('ما تم الحفظ. ممكن نعيد المحاولة.')}};
$('share').onclick=async()=>{const url=cfg.shareUrl;if(!url){toast('رابط المشاركة يتوفر بعد إنشاء الهدية.');return}if(navigator.share){try{await navigator.share({title:'السكارف الأحمر | أمنية',url});return}catch(e){if(e.name==='AbortError')return}}try{await navigator.clipboard.writeText(url);toast('تم نسخ الرابط')}catch{const t=document.createElement('textarea');t.value=url;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity=0;tree.append(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch{}t.remove();toast(ok?'تم نسخ الرابط':'ما گدرنا ننسخ الرابط')}};
$('replay').onclick=()=>{run++;memorySerial++;if(memoryUrl)URL.revokeObjectURL(memoryUrl);busy=false;releaseButton(true);life.clear();stopMusic();video.pause();try{video.currentTime=0}catch{}hero.stop();pull.stop();branch='';filmDone=false;lastCue=-1;photoIndex=0;memoryReady=false;if(memoryUrl)URL.revokeObjectURL(memoryUrl);memoryUrl='';$('memory').removeAttribute('src');hide('intro-actions',false);hide('branch-actions');text('branch-copy','');feedback?.clear();show('intro')};
const feedback=mountTouchHearts(gift,{...touchProfiles.scarf,signal:life.signal});
on(tree,'pointerdown',e=>{if(e.isPrimary&&e.button===0&&authorized&&started&&['blocked','ready'].includes(music?.state))music.play()});
let pressedButton=null;
function releaseButton(cancelled=false){if(!pressedButton)return;const btn=pressedButton;pressedButton=null;btn.classList.remove('is-pressed');if(cancelled||reduce)return;btn.classList.remove('is-releasing');void btn.offsetWidth;btn.classList.add('is-releasing');life.later(()=>btn.classList.remove('is-releasing'),360)}
on(tree,'pointerdown',e=>{const b=e.target.closest('button:not(:disabled)');if(!b)return;releaseButton(true);pressedButton=b;b.classList.remove('is-releasing');b.classList.add('is-pressed')});
on(tree,'pointerup',()=>releaseButton());on(tree,'pointercancel',()=>releaseButton(true));
hide('share',!cfg.shareUrl);
prepareMusic();
void document.fonts.ready.then(()=>{if(!life.signal.aborted)fitName()});
hero.start();
if(host.entry)void Promise.all([loadImage(asset('sunset.webp')),document.fonts.load('36px Naskh')]).then(()=>{
 if(!life.signal.aborted)host.entry.ready(undefined,()=>$('yes').focus({preventScroll:true}));
},()=>host.entry.fail());
return ()=>{
 run++; memorySerial++;
 if(memoryUrl)URL.revokeObjectURL(memoryUrl);
 pager?.dispose();
 life.dispose();feedback?.();
 hero.destroy();pull.destroy();
 video.pause();video.removeAttribute('src');video.load();music?.dispose();
 $('photo-modal').close();
};
}