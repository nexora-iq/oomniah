import {layerGiftPaper} from '/theme-runtime/gift-paper.js';
import {keepsakePhotos,keepsakePng} from '/theme-runtime/keepsake-output.js';
import * as C from './core.js';
import {round,heart} from './rig.js';
import {drawStage,POSES} from './motion.js';
import {selectBrandPhrase} from '/theme-runtime/brand-memory.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {createAudioController,parseAudio,bounded} from '/theme-runtime/runtime.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {mountTouchHearts} from '/theme-runtime/touch-hearts.js';
import {touchProfiles} from '/theme-runtime/touch-profiles.js';
import {nameLayout,paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';

function fitText(c,s,x,y,sz,maxWidth){paintName(c,nameLayout(c,s,maxWidth,110,sz,'normal','Naskh, serif'),x,y,c.fillStyle)}
function wrapText(c,s,w){const words=s.split(/\s+/),out=[];let line='';for(const word of words){const t=line?line+' '+word:word;if(c.measureText(t).width>w&&line){out.push(line);line=word}else line=t}if(line)out.push(line);return out}
export function bearsMemory({cfg,copy,brand,photos,logo,parts,answered}){
  const canvas=document.createElement('canvas'),w=1080,h=1920;canvas.width=w;canvas.height=h;const c=canvas.getContext('2d',{alpha:false});
  const gradient=c.createLinearGradient(0,0,w,h);gradient.addColorStop(0,'#fff9ef');gradient.addColorStop(.48,'#fff2ec');gradient.addColorStop(1,'#fbd9df');c.fillStyle=gradient;c.fillRect(0,0,w,h);
  c.strokeStyle='#e1a4a7';c.lineWidth=3;round(c,39,39,w-78,h-78,32);c.stroke();c.strokeStyle='#efc7c6';c.lineWidth=2;round(c,51,51,w-102,h-102,25);c.stroke();
  c.textAlign='center';c.textBaseline='middle';c.direction='rtl';c.fillStyle='#a35663';c.font='46px Naskh';c.fillText('تحبني لو لا؟',w/2,128);c.fillStyle='#66392e';fitText(c,cfg.recipient,w/2,248,79,930);c.font='32px Naskh';c.fillStyle='#a36b62';c.fillText('من',w/2,318);c.fillStyle='#66392e';fitText(c,cfg.sender,w/2,374,67,930);
  const art=document.createElement('canvas');art.width=1000;art.height=photos.length?450:650;const a=art.getContext('2d');drawStage(a,art.width,art.height,parts,{phase:'memory',dock:0,t:2.1,answered:answered});c.drawImage(art,40,photos.length?410:490);
  if(photos.length){const top=885,bottom=1455,gap=13,pad=77,cols=photos.length<=2?photos.length:photos.length<=4?2:Math.max(3,Math.ceil(Math.sqrt(photos.length*1.2))),rows=Math.ceil(photos.length/cols),cw=(w-pad*2-gap*(cols-1))/cols,ch=(bottom-top-gap*(rows-1))/rows;
   for(let i=0;i<photos.length;i++){const col=i%cols,row=Math.floor(i/cols),n=Math.min(cols,photos.length-row*cols),x=pad+col*(cw+gap)+(cols-n)*(cw+gap)/2,y=top+row*(ch+gap),im=photos[i],s=Math.min((cw-12)/(im.naturalWidth||im.width),(ch-12)/(im.naturalHeight||im.height)),pw=(im.naturalWidth||im.width)*s,ph=(im.naturalHeight||im.height)*s,px=x+(cw-pw)/2,py=y+(ch-ph)/2;c.fillStyle='#e8b8b7';c.fillRect(px-6,py-6,pw+12,ph+12);c.drawImage(im,px,py,pw,ph)}
  }
  c.fillStyle='#78464a';c.font='46px Naskh';const lines=wrapText(c,copy.end,900);lines.forEach((l,i)=>c.fillText(l,w/2,(photos.length?1525:1350)+i*61));
  const logoScale=Math.min(122/logo.naturalWidth,63/logo.naturalHeight);c.drawImage(logo,(w-logo.naturalWidth*logoScale)/2,1630,logo.naturalWidth*logoScale,logo.naturalHeight*logoScale);c.fillStyle='#9b5360';c.font='39px Naskh';wrapText(c,brand.text,875).forEach((l,i)=>c.fillText(l,w/2,1740+i*46));c.font='34px Naskh';c.fillStyle='#a36b62';c.fillText('من أمنية، بكل حب',w/2,1830);
  return keepsakePng(canvas);
}

export function mountGift(tree,input,host={}){
const life=storyLifetime(),on=(node,type,callback,options)=>life.listen(node,type,callback,options);
const $=id=>tree.querySelector('#'+id),asset=name=>new URL('../assets/'+name,import.meta.url).href;
const cfg=C.config(input),copy=C.copyFor(cfg),brand=selectBrandPhrase(cfg,'love-v4-preview');
const R={round,heart,drawStage,POSES};
let authorized=!host.onOpen, authorizing=false, song, pager;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,stage=$('stage'),ctx=stage.getContext('2d'),gift=$('gift'),parts={poses:{}};
let state=C.initial(),run=0,busy=false,ready=false,started=false,startTime=performance.now(),opening=null,raf=0,lastFrame=0,stageW=0,stageH=0,stageDpr=1,stageDock=76,yesPress=null,lastCanceledTap=-1e9,acceptedPointer,photoIndex=0,memoryUrl='',memoryReady=false,memorySerial=0,toastTimer=0,destroyed=false;
const text=(id,s)=>{$(id).textContent=s},hide=(id,v=true)=>{$(id).hidden=v},button=(id,s,icon='')=>{text(id,s+(icon?'  '+icon:''))};
function loadImage(src){
 return bounded(new Promise((resolve,reject)=>{
  const image=new Image();
  if(/^https?:/i.test(src))image.crossOrigin='anonymous';
  image.onload=()=>resolve(image);
  image.onerror=reject;
  image.src=src;
 }),12000,life.signal);
}
const touchHearts=mountTouchHearts(gift,{...touchProfiles.bears,signal:life.signal});
const essentialPoses=host.entry?['idle','approach','contact']:R.POSES;
const loadPose=n=>loadImage(asset('pose-'+n+'.webp')).then(im=>parts.poses[n]=im);
Promise.all([...essentialPoses.map(loadPose),document.fonts.load('36px Naskh')]).then(()=>{if(destroyed)return;ready=true;hide('load-status');startTime=performance.now();renderControls();if(!host.entry)startRig();host.entry?.ready(()=>{
 startTime=performance.now();startRig();
 void Promise.allSettled(R.POSES.filter(n=>!essentialPoses.includes(n)).map(loadPose));
},()=>$('yes').focus({preventScroll:true}));}).catch(()=>{if(host.entry)host.entry.fail();else if(!destroyed)text('load-status','ما گدرنا نحمّل الشخصيات. جرّب فتح الرابط من جديد.')});
text('yes-label',copy.yes);text('no',copy.no);text('letter-to',copy.read);text('message-recipient',cfg.recipient);text('signature','من '+cfg.sender);text('brand-phrase',brand.text);button('save',copy.save,'↓');button('replay',copy.replay,'↻');
function prepareMusic(){
 song?.dispose();
 song=['mp3','youtube'].includes(parseAudio(cfg.music).kind)
  ?createAudioController(cfg.music,cfg.startSecond,()=>{},{youtubeContainer:$('music-player')})
  :null;
 if(song){host.entry?.attachAudio(song);void song.prepare();}
}
function startMusic(){
 if(!authorized||!song)return;
 if(!started||['blocked','ready'].includes(song.state))song.play();
 started=true;
}
function stopMusic(){started=false;prepareMusic()}
function openSession(event,callback){
 if(authorizing||!event?.isTrusted)return;
 if(authorized){startMusic();callback();return}
 authorizing=true;
 void host.onOpen(event).then(()=>{
  if(destroyed)return;
  authorized=true;authorizing=false;startMusic();callback();
 },()=>{if(!destroyed){authorizing=false;toast('جرّب تفتح الهدية مرة ثانية.')}});
}
prepareMusic();
on(tree,'click',event=>{
 if(acceptedPointer&&event.detail>0
   &&performance.now()-acceptedPointer.time<500
   &&Math.hypot(event.clientX-acceptedPointer.x,event.clientY-acceptedPointer.y)<25){
  acceptedPointer=undefined;
  event.preventDefault();event.stopImmediatePropagation();return;
 }
 if(authorized&&event.isTrusted&&!event.target.closest('#replay'))startMusic();
},{capture:true});
on(tree,'pointerdown',()=>{acceptedPointer=undefined},{capture:true,passive:true});
function toast(s){life.cancel(toastTimer);text('toast',s);hide('toast',false);toastTimer=life.later(()=>hide('toast'),3000)}
function fitHeight(id,limit,min=13){const e=$(id);e.style.fontSize='';let fs=parseFloat(getComputedStyle(e).fontSize);while(e.offsetHeight>limit&&fs>min){fs--;e.style.fontSize=fs+'px'}}
function updateChoiceGeometry(){
 if(state.phase!=='question')return;
 const anchor=$('choices').getBoundingClientRect(),outer=gift.getBoundingClientRect();
 if(anchor.width<=1||anchor.height<=1)return;
 const geo=C.confirmGeometry(state.noCount,anchor,outer);const neg=C.noGeometry(state.noCount,anchor);
 const style=$('choices').style;
 style.setProperty('--yes-width',geo.width.toFixed(2)+'px');
 style.setProperty('--yes-height',geo.height.toFixed(2)+'px');
 style.setProperty('--yes-font',geo.font+'px');
 style.setProperty('--yes-label',Math.min(166,Math.max(90,anchor.width*.47))+'px');
 style.setProperty('--no-width',neg.width.toFixed(2)+'px');style.setProperty('--no-height',neg.height.toFixed(2)+'px');style.setProperty('--no-left',neg.left.toFixed(2)+'px');style.setProperty('--no-font',neg.font.toFixed(2)+'px');text('no',neg.compact?'لا':copy.no);

}
function resizeStage(){
 if($('play').hidden)return;
 const rect=$('stage-wrap').getBoundingClientRect(),dock=$('action-dock').getBoundingClientRect();
 const newW=Math.max(1,Math.round(rect.width)),newH=Math.max(1,Math.round(rect.height)),newDpr=Math.min(window.devicePixelRatio||1,1.5);
 stageDock=Math.round(dock.height)||76;
 if(newW!==stageW||newH!==stageH||newDpr!==stageDpr){stageW=newW;stageH=newH;stageDpr=newDpr;stage.width=Math.round(stageW*stageDpr);stage.height=Math.round(stageH*stageDpr);ctx.setTransform(stageDpr,0,0,stageDpr,0,0)}
 updateChoiceGeometry();
}
function stageFrame(now){
 raf=0;if(destroyed||document.hidden||$('play').hidden)return;
 if(now-lastFrame>=30||opening!==null){lastFrame=now;let t=Math.max(0,(now-startTime)/1000);if(reduced)t=3;
 const p=opening===null?0:C.clamp((now-opening)/680);
 const v=R.drawStage(ctx,stageW,stageH,parts,{phase:state.phase,t,dock:stageDock,answered:state.answered,reaction:state.reaction,previousReaction:state.previousReaction,variant:state.variant,noCount:state.noCount,openProgress:reduced&&opening!==null?1:p});
 if(v.heart&&!$('heart-hit').hidden){const b=v.heart,el=$('heart-hit');el.style.left=b.x+'px';el.style.top=b.y+'px';el.style.width=b.w+'px';el.style.height=b.h+'px'}
 if(opening!==null&&(p>=1||reduced)){opening=null;busy=false;dispatch({type:'open'});return}}
 raf=requestAnimationFrame(stageFrame)
}
function startRig(){if(raf||destroyed||!ready||$('play').hidden||document.hidden)return;resizeStage();raf=requestAnimationFrame(stageFrame)}
function stopRig(){if(raf)cancelAnimationFrame(raf);raf=0}
function onVisibility(){if(document.hidden)stopRig();else startRig()}
on(document,'visibilitychange',onVisibility);
function renderControls(){
 let title='',sub='';const p=state.phase;hide('choices',p!=='question');hide('continue',!['celebrate','neutral'].includes(p));hide('heart-hit',p!=='gift');hide('heart-hint',p!=='gift');
 if(p==='question'){title=state.noCount?C.rejection(copy,state.noCount).text:copy.question;sub=state.noCount?'':copy.intro}
 if(p==='celebrate'){title=copy.yesLine;button('continue',copy.take,'←')}
 if(p==='neutral'){title=copy.neutral;button('continue',copy.take,'←')}
 if(p==='gift'){title=copy.gift;button('heart-hint',copy.heart+' ♥');$('heart-hit').setAttribute('aria-label',copy.heart)}
 const changed=$('title').textContent!==title;text('title',title);text('subtitle',sub);if(changed&&!reduced&&$('title').animate)$('title').animate([{opacity:.35,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:230,easing:'ease-out'});hide('subtitle',!sub);fitHeight('title',Math.max(44,innerHeight*.25),13);fitHeight('subtitle',Math.max(25,innerHeight*.12),11);
 const n=p==='question'?state.noCount:0;gift.dataset.big=n>=8?'true':'false';gift.dataset.rejections=String(n);

 
 $('yes').disabled=!ready||busy;$('no').disabled=!ready||busy;$('continue').disabled=busy||!ready;$('heart-hit').disabled=busy||!ready;$('heart-hint').disabled=busy||!ready;
}
layerGiftPaper(gift,'bear');
function showScene(name){if(name!=='reading'){pager?.dispose();pager=undefined;}for(const id of ['play','reading','album','ending'])hide(id,id!==name);gift.dataset.phase=state.phase;gift.dataset.variant=String(state.variant);
 if(name==='play'){renderControls();if(raf)resizeStage();else startRig()}else stopRig();
}
function dispatch(event){const next=C.reduce(state,event);if(next===state)return;state=next;startTime=performance.now();opening=null;
 if(['question','celebrate','neutral','gift'].includes(state.phase)){showScene('play')}
 else if(state.phase==='reading'){showScene('reading');beginReading()}
 else if(state.phase==='album'){showScene('album');photoIndex=0;displayPhoto()}
 else if(state.phase==='ending'){showScene('ending');renderMemory(run)}
}
function answer(type,event){if(busy||!ready||state.phase!=='question')return;openSession(event,()=>applyAnswer(type));}
function applyAnswer(type){
 if(type==='no'){dispatch({type});return} // No stays tappable; the final no preserves the recipient's answer.
 busy=true;dispatch({type});const token=run,revision=state.revision;
 const wait=()=>{if(token!==run||revision!==state.revision)return;busy=false;renderControls()};
 if(reduced){wait();return}
 life.later(wait,state.phase==='celebrate'?3300:900)
}
const yesButton=$('yes');
function clearYesPress(){yesPress=null;}
function yesDown(e){if(!ready||busy||state.phase!=='question'||e.isPrimary===false||(e.pointerType==='mouse'&&e.button!==0))return;
 yesPress={id:e.pointerId,x:e.clientX,y:e.clientY};lastCanceledTap=-1e9;
 try{yesButton.setPointerCapture?.(e.pointerId)}catch{}
}
function yesUp(e){if(!yesPress||yesPress.id!==e.pointerId)return;const valid=C.validTap(yesPress,e);clearYesPress();
 if(valid){e.preventDefault();acceptedPointer={x:e.clientX,y:e.clientY,time:performance.now()};answer('yes',e)}else lastCanceledTap=performance.now();
}
function yesCancel(e){if(yesPress&&yesPress.id===e.pointerId){clearYesPress();lastCanceledTap=performance.now()}}
on(yesButton,'pointerdown',yesDown);
on(yesButton,'pointerup',yesUp);
on(yesButton,'pointercancel',yesCancel);
on(yesButton,'lostpointercapture',yesCancel);
yesButton.onclick=e=>{if(e?.detail>0&&performance.now()-lastCanceledTap<700)return;answer('yes',e)};
$('no').onclick=event=>answer('no',event);$('continue').onclick=()=>{if(!busy)dispatch({type:'continue'})};
function openHeart(){if(busy||!ready||state.phase!=='gift')return;startMusic();busy=true;opening=performance.now();renderControls();startRig();if(reduced){opening=null;busy=false;dispatch({type:'open'})}}
$('heart-hit').onclick=openHeart;$('heart-hint').onclick=openHeart;
function fitReading(){
 fitHeight('message-recipient',Math.max(55,innerHeight*.19),13);
 fitHeight('signature',Math.max(43,innerHeight*.15),12);
}
function beginReading(){
 fitReading();
 const next=$('next');
 button('next',cfg.photos.length?'ذكرياتنا':'خلّيها ذكرى','←');
 pager=mountMessagePages($('typed'),cfg.message,{
  actions:[next],signature:$('signature'),transition:'paper',interval:29,maxDuration:8500,
  nextLabel:copy.next,onStateChange:complete=>{next.disabled=!complete},
 });
}
$('next').onclick=()=>{if(pager&&!pager.typing)dispatch({type:'finish',photos:cfg.photos.length})};
function onResize(){
 if(!$('play').hidden){renderControls();resizeStage();}
 if(state.phase==='reading')fitReading();
}
on(window,'resize',onResize);
if(window.visualViewport)on(window.visualViewport,'resize',onResize);
function displayPhoto(){const count=cfg.photos.length;if(!count)return;const img=$('photo');img.src=cfg.photos[photoIndex];img.alt='ذكرى '+(photoIndex+1);text('photo-counter',(photoIndex+1)+' / '+count);hide('photo-prev',photoIndex===0);button('photo-next',photoIndex===count-1?'خلّيها ذكرى':'بعد صورة','←')}
$('photo-next').onclick=()=>{if(photoIndex<cfg.photos.length-1){photoIndex++;displayPhoto()}else dispatch({type:'finish'})};$('photo-prev').onclick=()=>{if(photoIndex>0){photoIndex--;displayPhoto()}};
$('photo-open').onclick=()=>{$('large-photo').src=cfg.photos[photoIndex];$('photo-modal').showModal()};$('photo-close').onclick=()=>$('photo-modal').close();on($('photo-modal'),'click',e=>{if(e.target===$('photo-modal'))$('photo-modal').close()});
async function renderMemory(token){
 const serial=++memorySerial;memoryReady=false;if(memoryUrl)URL.revokeObjectURL(memoryUrl);memoryUrl='';$('memory').removeAttribute('src');$('save').disabled=true;hide('memory-status',false);text('memory-status','لحظة، دا نجهّز الذكرى...');
 try{
  await document.fonts.ready;const [logo,photos]=await Promise.all([
   loadImage('/brand/v1/wordmark-red.png'),keepsakePhotos(cfg.photos,life.signal),
   Promise.all(R.POSES.filter(n=>!parts.poses[n]).map(loadPose)),
  ]);if(token!==run||state.phase!=='ending'||serial!==memorySerial||destroyed)return;
  const png=await bearsMemory({cfg,copy,brand,photos,logo,parts,answered:state.answered});if(token!==run||state.phase!=='ending'||serial!==memorySerial||life.signal.aborted)return;
  memoryUrl=URL.createObjectURL(png);$('memory').src=memoryUrl;memoryReady=true;$('save').disabled=false;hide('memory-status')
 }catch{if(token!==run||state.phase!=='ending'||serial!==memorySerial)return;hide('memory-status',false);text('memory-status','ما گدرنا نجهّز الذكرى بكل الصور. نعيد المحاولة من زر الحفظ.');$('save').disabled=false}
}
$('save').onclick=()=>{if(!memoryReady){renderMemory(run);return}try{const a=document.createElement('a');a.href=memoryUrl;a.download='OOMNIA-DoYouLoveMe-Memory.png';tree.append(a);a.click();a.remove()}catch{toast('ما تم الحفظ. ممكن نعيد المحاولة.')}};
$('share').onclick=async()=>{const url=cfg.shareUrl;if(!url){toast('رابط المشاركة يتوفر بعد إنشاء الهدية.');return}if(navigator.share){try{await navigator.share({title:'تحبني لو لا؟ | أمنية',url});return}catch(e){if(e.name==='AbortError')return}}try{await navigator.clipboard.writeText(url);toast('تم نسخ الرابط')}catch{const t=document.createElement('textarea');t.value=url;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity=0;tree.append(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch{}t.remove();toast(ok?'تم نسخ الرابط':'ما گدرنا ننسخ الرابط')}};
function replay(){
 run++;memorySerial++;if(memoryUrl)URL.revokeObjectURL(memoryUrl);busy=false;opening=null;clearYesPress();life.clear();touchHearts?.clear();stopRig();stopMusic();
 photoIndex=0;memoryReady=false;if(memoryUrl)URL.revokeObjectURL(memoryUrl);memoryUrl='';$('memory').removeAttribute('src');hide('toast');
 dispatch({type:'replay'});
}
$('replay').onclick=replay;
$('share').hidden=!cfg.shareUrl;
renderControls();
void document.fonts.ready.then(()=>{if(!destroyed)onResize()});
return ()=>{
 destroyed=true;if(memoryUrl)URL.revokeObjectURL(memoryUrl);run++;memorySerial++;stopRig();pager?.dispose();song?.dispose();clearYesPress();
 life.dispose();$('photo-modal').close();
};
}