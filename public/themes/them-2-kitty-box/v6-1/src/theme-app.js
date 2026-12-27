import C from './theme-core.js';
import R from './theme-render.js';
import sources from './assets-config.js';
import {keepsakePhotos,keepsakePng} from '/theme-runtime/keepsake-output.js';
import {selectBrandPhrase} from '/theme-runtime/brand-memory.js';
import {loadBrandWordmark} from '/theme-runtime/brand.js';
import {bounded,createAudioController,parseAudio} from '/theme-runtime/runtime.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {createLetterReader} from '/theme-runtime/letter-experience.js';
import {mountTouchHearts} from '/theme-runtime/touch-hearts.js';
import {touchProfiles} from '/theme-runtime/touch-profiles.js';

export async function boxKeepsake(data,art,signal){
 const [photos,logo]=await Promise.all([
  keepsakePhotos(data.photos,signal),bounded(loadBrandWordmark(),5000,signal),
 ]);
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
 const ctx=canvas.getContext('2d');
 R.souvenir(ctx,canvas.width,canvas.height,data,art,photos,logo);
 return keepsakePng(canvas);
}
export function mountGift(scope, config, host={}){
const $=id=>scope.getElementById(id);
const data=C.normalize(config);
if(!['mp3','youtube'].includes(parseAudio(data.music).kind))data.music='';
const assetBase=new URL('../',import.meta.url);
const lifetime=new AbortController(),{signal}=lifetime,shareDownloads=new Map();
const reader=createLetterReader($('reader-dialog'),$('reader-text'),$('close-reader'),signal);
const caption=selectBrandPhrase({linkId:config.giftId,gender:data.male?'male':'female'},'kitty-box-v6-1-preview').text;
data.brandPhrase=caption;
const A={atlas:sources.atlas,geo:sources.geo,tag:sources.tag,contentsGeo:sources.contentsGeo,propsMeta:sources.propsMeta,images:{},props:{}};
const canvas=$('stage'),ctx=canvas.getContext('2d',{alpha:false}),root=$('gift');
mountTouchHearts(root,{...touchProfiles.kittyBox,signal});
let destroyed=false,authorized=!host.onOpen,opening=false,writer,revealLink=false,ignoreAlbumClickUntil=0,lastActionAt=-Infinity;
let state=C.initial(data),ready=false,busy=true,serial=0,raf=0,dragRaf=0,lastT=0,lastKey='',pointer=null,drag=0,wind=0,requested=0,toastTimer=0,exportSerial=0,exportURL='',exportBlob=null,exporting=false,pageSwipe=null;
const inFlight={box:{},props:{}};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const names={letter:'الرسالة',album:'الألبوم',music:'صندوق الموسيقى'};
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const letterTransition=650;
root.style.setProperty('--letter-transition',letterTransition+'ms');
function elem(tag,cls='',text=''){let e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e}
function button(text,cls,fn){let b=elem('button',cls,text);b.type='button';b.addEventListener('click',fn);return b}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2300)}
function load(kind,key){
 const dst=kind==='box'?A.images:A.props,path=sources[kind][key];
 if(destroyed)return Promise.reject(new Error('Viewer unmounted'));
 if(dst[key])return Promise.resolve(dst[key]);
 if(inFlight[kind][key])return inFlight[kind][key];
 if(!path)return Promise.reject(new Error('Missing theme asset'));
 const im=new Image();
 const pending=new Promise((resolve,reject)=>{
  im.decoding='async';
  im.onload=()=>{if(!destroyed)resolve(im);};
  im.onerror=reject;
  im.src=new URL(path,assetBase).href;
 });
 return inFlight[kind][key]=bounded(pending,12000,signal)
  .then(image=>dst[key]=image)
  .catch(error=>{im.removeAttribute('src');throw error;})
  .finally(()=>{im.onload=im.onerror=null;delete inFlight[kind][key];});
}
function release(kind,keys){const dst=kind==='box'?A.images:A.props;for(const k of keys){if(dst[k]){dst[k].src='';delete dst[k]}}}
async function loadList(kind,keys){for(let i=0;i<keys.length;i+=4)await Promise.all(keys.slice(i,i+4).map(k=>load(kind,k)))}
const ribbon=()=>sources.atlas.groups.ribbon,lid=()=>sources.atlas.groups.lid,drawer=()=>sources.propsMeta.drawer.individual.map(x=>x.image).filter(k=>k!=='drawer-open'&&k!=='drawer-closed');
const contentKey=()=> 'contents-'+R.contentsMask(data,state);
async function prepare(id){
 if(id==='intro'||id==='voice')await loadList('box',['closed','unwrapped']);
 if(id==='ribbon')await loadList('box',ribbon());
 if(id==='lid'||id==='peek'||id==='grip'){release('box',ribbon());await loadList('box',[...lid(),'opened'])}
 if(['out','gift','sender','choose','letterIntro','letterRead','albumIntro','albumRead','musicIntro','musicDance','search','drawer','pendant','ending','keepsake'].includes(id)){await load('box','opened');release('box',[...ribbon(),...lid()])}
 if(id==='choose'){
   await load('box',contentKey());release('box',Object.keys(A.images).filter(k=>k.startsWith('contents-')&&k!==contentKey()));
 }
 if(id==='letterIntro')await load('props','letter-closed');
 if(id==='letterRead')await loadList('props',['letter','letter-open','letter-closed']);
 if(id==='albumIntro')await load('props','album-closed');
 if(id==='albumRead')await loadList('props',['album','album-open','album-closed']);
 if(id==='musicIntro'||id==='musicDance')await loadList('props',['music','music-closed','music-open']);
 if(id==='drawer')await loadList('props',['drawer-closed',...drawer(),'drawer-open','pendant-closed']);
 if(['pendant','ending','keepsake'].includes(id))await loadList('props',['drawer-open','pendant-closed']);
 if(id==='keepsake')await loadList('props',C.items(data).map(x=>x+'-open'));
 if(id==='search')await load('props','drawer-closed');
}
function afterAssets(id){
 if(id==='grip')release('box',lid());
 if(id==='letterRead')release('props',['letter']);
 if(id==='albumRead')release('props',['album']);
 if(id==='musicDance')release('props',['music']);
 if(id==='drawer')release('props',['drawer-closed',...drawer()]);
}
let started=false,waitingForAudio=false,volume=100,volumeFrame,music;
function prepareMusic(){
 music?.dispose();
 music=data.music?createAudioController(data.music,data.startSecond,updateSound,{youtubeContainer:$('music-player')}):null;
 updateSound();
 if(music){host.entry?.attachAudio(music);void music.prepare();}
}
function updateSound(status){
 if(status==='playing')music.setVolume(volume);
 if(status==='ready'&&waitingForAudio&&started){waitingForAudio=false;music.play();}
}function duck(on){
 if(!music)return;
 cancelAnimationFrame(volumeFrame);
 const from=volume,goal=on?75:100,begin=performance.now();
 if(from===goal)return;
 const step=time=>{
  if(destroyed)return;
  const progress=clamp((time-begin)/letterTransition);
  volume=from+(goal-from)*smooth(progress);
  music.setVolume(volume);
  if(progress<1)volumeFrame=requestAnimationFrame(step);
 };
 volumeFrame=requestAnimationFrame(step);
}
function unlock(){
 if(started){if(['blocked','ready'].includes(music?.state))music.play();return;}
 started=true;
 if(!music)return;
 if(music.state==='preparing')waitingForAudio=true;
 else {music.seek(data.startSecond);music.play();}
}
prepareMusic();
function resetAudio(){
 cancelAnimationFrame(volumeFrame);
 started=false;waitingForAudio=false;volume=100;prepareMusic();
}
let transition=null;
function render(t=lastT,interaction={},force=false){
 let key=state.id+'|'+Math.round(t*1000/40)+'|'+(interaction.motion||'')+'|'+Math.round(interaction.drag||0)+'|'+Math.round((interaction.wind||0)*8);
 if(!force&&key===lastKey)return;R.draw(ctx,canvas.width,canvas.height,state,data,A,t,interaction);if(transition){const alpha=1-smooth(t/.3);if(alpha>0){ctx.save?.();ctx.globalAlpha=alpha;ctx.drawImage(transition,0,0,canvas.width,canvas.height);ctx.globalAlpha=1;ctx.restore?.()}else transition=null}lastKey=key;lastT=t
}
let idleTimer=0,idleToken=0;
const idleScenes=new Set(['intro','voice','ribbon','lid','peek','grip','out','gift','sender','choose','letterIntro','albumIntro','musicIntro','musicDance','search','drawer','pendant','ending']);
function canIdle(){return !destroyed&&ready&&!busy&&!pointer&&!reducedMotion.matches&&!document.hidden&&idleScenes.has(state.id)}
function stopIdle(){idleToken++;if(idleTimer)clearTimeout(idleTimer);idleTimer=0}
function scheduleIdle(delay=350){
 stopIdle();if(!canIdle())return;const token=idleToken,scene=state.id;
 idleTimer=setTimeout(()=>{
  idleTimer=0;if(token!==idleToken||!canIdle()||state.id!==scene)return;
  const start=performance.now(),base=lastT,continuous=scene==='musicDance';
  const tick=()=>{
   if(token!==idleToken||!canIdle()||state.id!==scene){return}
   const elapsed=(performance.now()-start)/1000;
   if(!continuous&&elapsed>=1.25){render(base,{},true);scheduleIdle(scene==='intro'?1250:2200);return}
   render(base,continuous?{idle:(elapsed%3.9)<1.25?elapsed%3.9:0,danceClock:base+elapsed}:{idle:Math.max(.001,elapsed)},true);
   idleTimer=setTimeout(tick,continuous?77:100);
  };tick();
 },delay);
}
function onVisibility(){if(document.hidden||reducedMotion.matches)stopIdle();else scheduleIdle(250)}
document.addEventListener('visibilitychange',onVisibility,{signal});
reducedMotion.addEventListener('change',onVisibility,{signal});
function resize(){
 const r=root.getBoundingClientRect(),rw=Math.max(1,r.width),rh=Math.max(1,r.height);
 const density=Math.min(2.5,window.devicePixelRatio||1,Math.sqrt(1900000/(rw*rh)));
 const w=Math.max(1,Math.round(rw*density)),h=Math.max(1,Math.round(rh*density));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';lastKey='';if(ready)render(lastT,state.id==='ribbon'&&pointer?{motion:'untie',drag}:state.id==='musicIntro'?{wind}: {},true)}
 if(state.id==='choose'&&!busy)mountItems();
}
window.addEventListener('resize',resize,{passive:true,signal});resize();
const observer=new ResizeObserver(resize);observer.observe(root);
function stopMotion(){stopIdle();serial++;transition=null;if(raf)cancelAnimationFrame(raf);if(dragRaf)cancelAnimationFrame(dragRaf);raf=dragRaf=0;pointer=null;lastKey=''}
function setBusy(on){if(on)stopIdle();busy=on;$('controls').hidden=on;$('dialogue').hidden=on;$('hint').hidden=on;$('items').hidden=on;if(on)$('panel').hidden=true}
function run(duration,draw,finish,token=serial){
 const span=reducedMotion.matches?Math.min(duration,.12):duration,start=performance.now();let old=-Infinity;
 function tick(now){if(token!==serial)return;let u=span?clamp((now-start)/(span*1000)):1;if(now-old>=38||u===1){draw(u);old=now}if(u<1)raf=requestAnimationFrame(tick);else{raf=0;finish()}}
 if(span===0){draw(1);finish()}else raf=requestAnimationFrame(tick)
}
async function enter(next){
 const previous=state.id;stopMotion();const token=serial;
 reader.closeNow();
 writer?.dispose();writer=undefined;root.classList.remove('reading');
 if(!reducedMotion.matches&&ready&&['choose','letterIntro','albumIntro','musicIntro','search','pendant'].includes(next.id)&&previous!==next.id){try{transition=document.createElement('canvas');transition.width=canvas.width;transition.height=canvas.height;transition.getContext('2d').drawImage(canvas,0,0)}catch{transition=null}}
 state=next;root.dataset.scene=state.id;drag=wind=0;lastT=0;setBusy(true);updateSound(music?.state);
 if(previous==='letterRead')duck(false);
 let loaded=false;const wait=setTimeout(()=>{if(token===serial&&!loaded)$('loading').hidden=false},180);
 try{await prepare(state.id)}catch{
  clearTimeout(wait);
  if(token!==serial)return;
  const loading=$('loading');
  loading.hidden=false;
  const retry=button('إعادة المحاولة','secondary',()=>{
   retry.disabled=true;loading.textContent='لحظات…';void enter(next);
  });
  loading.replaceChildren(retry);
  return;
 }
 loaded=true;clearTimeout(wait);if(token!==serial)return;$('loading').hidden=true;
 let dur=R.durations[state.id]||0;if(state.id==='choose'&&state.visited.length)dur=.32;
 run(dur,u=>render(dur*u,{}),()=>{if(token!==serial)return;afterAssets(state.id);busy=false;mountUI()},token)
}
async function event(e,gesture){
 if(destroyed||!ready||busy||opening||$('reader-dialog').open||(!started&&state.id==='intro'&&!gesture?.isTrusted))return;
 if(performance.now()-lastActionAt<180)return;
 let n=C.reduce(state,e,data);
 if(n===state)return;
 lastActionAt=performance.now();
 if(!authorized){
  opening=true;
  try{await host.onOpen(gesture);if(destroyed)return;authorized=true;}
  catch{if(!destroyed)toast('تعذّر فتح الهدية. حاول مرة ثانية.');return;}
  finally{opening=false;}
 }
 unlock();
 if(n.id===state.id){state=n;if(e.type==='page'||e.type==='zoom'||e.type==='closeZoom')mountPanel();return}
 enter(n)
}
function unwrap(start=0){
 if(state.id!=='ribbon'||busy)return;unlock();stopMotion();const token=serial;setBusy(true);
 lastActionAt=performance.now();
 run(Math.max(.17,(24-start)/24*1.5),u=>render(0,{motion:'untie',drag:start+(24-start)*smooth(u)}),()=>{if(token!==serial)return;enter(C.reduce(state,{type:'unwrap'},data))},token)
}
function windKey(start=0){
 if(state.id!=='musicIntro'||busy)return;unlock();stopMotion();const token=serial;setBusy(true);
 lastActionAt=performance.now();
 run(Math.max(.19,(1-start)*1.10),u=>render(R.durations.musicIntro,{wind:start+(1-start)*smooth(u)}),()=>{if(token!==serial)return;enter(C.reduce(state,{type:'wind'},data))},token)
}
function primary(gesture){const v=C.view(state,data);if(v.action==='unwrap')unwrap();else if(v.action==='wind')windKey();else if(v.action==='back')event({type:'back'});else if(v.action==='next')event({type:'next'},gesture)}
function mountItems(){
 const el=$('items');el.replaceChildren();el.hidden=state.id!=='choose'||busy;if(el.hidden)return;
 const s=Math.min(canvas.width/R.W,canvas.height/R.H),offX=(canvas.width-R.W*s)/2,offY=(canvas.height-R.H*s)/2;
 for(let a of R.iconLayout(data,state,A)){let b=button(names[a.id],'item',()=>event({type:'item',value:a.id}));
  const text=b.textContent;b.textContent='';b.append(elem('span','sr-only',text));b.setAttribute('aria-label','فتح '+names[a.id]);
  const x=a.x-a.w/2,y=a.y-a.h/2;
  b.style.left=((offX+x*s)/canvas.width*100)+'%';b.style.top=((offY+y*s)/canvas.height*100)+'%';b.style.width=(a.w*s/canvas.width*100)+'%';b.style.height=(a.h*s/canvas.height*100)+'%';
  if(a.poly)b.style.clipPath='polygon('+a.poly.map(p=> ((p[0]-x)/a.w*100)+'% '+((p[1]-y)/a.h*100)+'%').join(',')+')';
  el.append(b)
 }
}
function mountUI(){
 if(busy)return;const v=C.view(state,data),panel=!!v.panel;
 $('bubble').textContent=v.text||'';$('dialogue').hidden=panel||!v.text;
 $('hint').textContent=v.hint||'';$('hint').hidden=panel||!v.hint;
 $('controls').replaceChildren();$('controls').hidden=panel||v.action==='choose'||!v.button;
 if(v.button&&!panel&&v.action!=='choose')$('controls').append(button(v.button,'primary',primary));
 // Keep the choice bubble above the bottom edge, with the actual items directly tappable.
 mountItems();
 if(panel){stopIdle();mountPanel()}else{$('panel').hidden=true;$('zoom').hidden=true;scheduleIdle(state.id==='intro'?140:state.id==='musicDance'?0:350)}
}
reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches&&state.id==='letterRead')writer?.start();},{signal});
function mountPanel(){
 const panel=$('panel'),id=state.id;panel.replaceChildren();panel.hidden=false;
 if(id==='letterRead'){
  const card=elem('article','panel-card letter-card'),heading=elem('h1','panel-head','إلى '),byline=elem('div','letter-about','من '),message=elem('div','letter-message');
  const recipient=elem('bdi','',data.recipient),sender=elem('bdi','',data.sender);
  heading.append(recipient);byline.append(sender);
  const openReader=button('عرض الرسالة كاملة','subtle',()=>reader.open(data.message,writer,data.sender,data.male?'كمّل القراءة':'كمّلي القراءة'));
  const back=button(C.view(state,data).button,'primary',()=>event({type:'back'}));
  openReader.hidden=!data.message;
  byline.hidden=!data.sender;
  const footer=elem('div','letter-actions');
  footer.append(openReader,back);
  card.append(heading,message,byline,footer);
  panel.append(card);
  writer=mountMessagePages(message,data.message,{
   wait:!!data.message&&!reducedMotion.matches,interval:42,maxDuration:18000,
   actions:[back],signature:byline,transition:'paper',
   nextLabel:data.male?'كمّل القراءة':'كمّلي القراءة',
  });
  card.addEventListener('animationend',event=>{
   if(event.target===card&&event.animationName==='letter-paper')writer?.start();
  });

  root.classList.add('reading');duck(true);
 }else if(id==='albumRead'){
  let card=elem('article','panel-card album-card'),book=elem('div','album-book'),photo=button('','album-photo',e=>{if(e.detail===0||performance.now()>=ignoreAlbumClickUntil)event({type:'zoom',value:state.photoIndex});}),im=elem('img');const p=data.photos[state.photoIndex];im.src=p.src;im.alt=p.alt||'صورة من الذكريات';im.draggable=false;photo.append(im);photo.classList.add('changing');book.append(photo);
  book.addEventListener('pointerdown',e=>{if(e.isPrimary)pageSwipe={id:e.pointerId,x:e.clientX,y:e.clientY};});
  book.addEventListener('pointercancel',()=>{pageSwipe=null;});
  book.addEventListener('pointerup',e=>{
   if(pageSwipe?.id!==e.pointerId)return;
   const dx=e.clientX-pageSwipe.x,dy=e.clientY-pageSwipe.y;
   pageSwipe=null;
   if(Math.hypot(dx,dy)>25)ignoreAlbumClickUntil=performance.now()+350;
   if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)){
    event({type:'page',value:dx>0?1:-1});
   }
  });
  let bar=elem('div','pagebar'),prev=button('‹','',()=>event({type:'page',value:-1})),next=button('›','',()=>event({type:'page',value:1}));prev.disabled=state.photoIndex===0;next.disabled=state.photoIndex===data.photos.length-1;prev.setAttribute('aria-label','الصفحة السابقة');next.setAttribute('aria-label','الصفحة التالية');bar.append(prev,elem('span','',(state.photoIndex+1)+' / '+data.photos.length),next);
  card.append(elem('h1','panel-head','ألبوم الذكريات'),book,bar,elem('p','photo-hint',data.male?'دوس على الصورة حتى تكبّرها':'دوسي على الصورة حتى تكبّرينها'),button(C.view(state,data).button,'primary',()=>event({type:'back'})));panel.append(card);
  const zoom=$('zoom');zoom.replaceChildren();zoom.hidden=state.zoom===null;if(state.zoom!==null){let z=elem('img','zoom-photo');z.src=data.photos[state.zoom].src;z.alt=data.photos[state.zoom].alt||'ذكرى';zoom.append(button('×','zoom-close',()=>event({type:'closeZoom'})),z)}
 }else if(id==='keepsake'){
  let card=elem('article','panel-card keep-card'),preview=elem('div','keepsake-image'),img=elem('img');img.id='souvenir-preview';img.alt='ذكرى تجربة الصندوق';if(exportURL)img.src=exportURL;else img.hidden=true;preview.append(img);
  const readyText=data.male?'احتفظ بتفاصيل هديتك كاملة':'احتفظي بتفاصيل هديتج كاملة';
  let msg=elem('p','keep-status',exportBlob?readyText:'دا نجهّز الذكرى…');msg.id='save-status';
  let actions=elem('div','keep-actions'),save=button(data.male?'احفظ الذكرى':'احفظي الذكرى','primary',saveImage);save.id='save-image';save.disabled=!exportBlob;
  const replayControl=button('إعادة التجربة','secondary',replay);replayControl.dataset.giftReplay='';
  actions.append(save,replayControl);
  if(data.viewerUrl){let sr=elem('div','share-row');sr.append(button('مشاركة رابط الهدية','subtle',()=>openLink(true)),button('نسخ الرابط','subtle',()=>openLink(false)));actions.append(sr)}
  actions.append(button('مشاركة صورة الذكرى بخصوصية','subtle',shareImage));
  const brand=elem('div','closing-brand'),logo=elem('img');
  logo.src='/brand/v1/wordmark-red.png';logo.alt='أمنية';logo.width=48;logo.height=36;
  brand.append(logo,elem('p','closing-caption',caption),elem('p','closing-caption','من أمنية، بكل حب'));
  card.append(elem('h1','panel-head',C.view(state,data).text),preview,msg,actions,brand);panel.append(card);if(!exportBlob&&!exporting)prepareSouvenir();
 }
}
async function prepareSouvenir(){
 exporting=true;let token=++exportSerial;
 try{const results=await fontReady;
  if(host.entry&&results.some(result=>result.status==='rejected'))throw Error('font');
  const blob=await boxKeepsake(data,A,signal);if(token!==exportSerial||destroyed)return;
  if(exportURL)URL.revokeObjectURL(exportURL);exportURL=URL.createObjectURL(blob);exportBlob=blob;exporting=false;
  if(state.id==='keepsake'){let img=$('souvenir-preview');img.src=exportURL;img.hidden=false;$('save-image').disabled=false;$('save-status').textContent=data.male?'احتفظ بتفاصيل هديتك كاملة':'احتفظي بتفاصيل هديتج كاملة';}
 }catch{if(token!==exportSerial)return;exporting=false;if(state.id==='keepsake'){let msg=$('save-status');msg.textContent='ما كدرنا نجهّز كل الصور. جرّبي مرة ثانية.';let b=$('save-image');b.disabled=false;b.textContent='إعادة تجهيز الصورة';}}
}
function download(url,name){
 const anchor=elem('a');anchor.href=url;anchor.download=name;scope.append(anchor);anchor.click();anchor.remove();
}
function saveImage(){
 if(exportBlob){download(exportURL,'OOMNIA_Kitty_Box_Memory.png');return;}
 if(exporting)return;
 $('save-image').disabled=true;$('save-image').textContent=data.male?'احفظ الذكرى':'احفظي الذكرى';$('save-status').textContent='دا نجهّز الذكرى…';void prepareSouvenir();
}
async function shareImage(){
 try{
  const logo=await bounded(loadBrandWordmark(),5000,signal).catch(()=>null);
  if(destroyed||state.id!=='keepsake')return;
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
  R.souvenir(canvas.getContext('2d'),canvas.width,canvas.height,{...data,privateShare:true},A,[],logo);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob||destroyed||state.id!=='keepsake')return;
  const file=new File([blob],'OOMNIA_Kitty_Box_Story.png',{type:'image/png'});
  if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'ذكرى أمنية'});return;}
  const url=URL.createObjectURL(blob);download(url,file.name);
  shareDownloads.set(url,setTimeout(()=>{URL.revokeObjectURL(url);shareDownloads.delete(url);},1200));
 }catch(e){if(!destroyed&&e.name!=='AbortError')toast('تعذّرت مشاركة الصورة.');}
}
function openLink(share){
 if(!data.viewerUrl)return;
 revealLink=share;$('link-value').value=data.viewerUrl;
 $('confirm-link').textContent=share?'مشاركة الرابط':'نسخ الرابط';
 $('link-dialog').showModal();
}
async function shareOrCopyLink(){
 try{
  if(revealLink&&navigator.share)await navigator.share({title:'هدية من أمنية',url:data.viewerUrl});
  else {await navigator.clipboard.writeText(data.viewerUrl);toast('تم نسخ الرابط');}
  $('link-dialog').close();
 }catch(e){if(e.name!=='AbortError'){$('link-value').focus();$('link-value').select();}}
}
$('confirm-link').addEventListener('click',shareOrCopyLink,{signal});
$('cancel-link').addEventListener('click',()=>$('link-dialog').close(),{signal});
function replay(){
 exportSerial++;exporting=false;exportBlob=null;if(exportURL){URL.revokeObjectURL(exportURL);exportURL=''}resetAudio();$('panel').hidden=true;$('zoom').hidden=true;release('box',[...ribbon(),...lid(),...Object.keys(A.images).filter(x=>x.startsWith('contents-'))]);release('props',['letter','album','music',...drawer()]);const replay=C.reduce(state,{type:'replay'},data);if(host.entry)unlock();enter(host.entry?C.reduce(replay,{type:'next'},data):replay)
}
function logical(e){let r=canvas.getBoundingClientRect(),a=e.clientX-r.left,b=e.clientY-r.top,s=Math.min(canvas.width/R.W,canvas.height/R.H);return {x:(a/r.width*canvas.width-(canvas.width-R.W*s)/2)/s,y:(b/r.height*canvas.height-(canvas.height-R.H*s)/2)/s,rawX:e.clientX,rawY:e.clientY}}
canvas.addEventListener('pointerdown',e=>{
 if(destroyed||!ready||busy)return;let p=logical(e);
 if(state.id==='ribbon'&&p.x>50&&p.x<406&&p.y>290&&p.y<610){stopIdle();pointer={id:e.pointerId,kind:'ribbon',x:e.clientX,y:e.clientY};drag=0;requested=0;canvas.setPointerCapture(e.pointerId);e.preventDefault()}
 else if(state.id==='musicIntro'&&p.x>175&&p.y>365&&p.y<650){stopIdle();pointer={id:e.pointerId,kind:'music',x:e.clientX,y:e.clientY,angle:Math.atan2(p.y-515,p.x-385),accum:0};wind=0;requested=0;canvas.setPointerCapture(e.pointerId);e.preventDefault()}
});
canvas.addEventListener('pointermove',e=>{
 if(!pointer||e.pointerId!==pointer.id||busy)return;
 const p=logical(e),rect=canvas.getBoundingClientRect();
 const sceneWidth=Math.min(rect.width,rect.height*R.W/R.H);
 if(pointer.kind==='ribbon')requested=Math.round(clamp((Math.abs(e.clientX-pointer.x)+Math.max(0,e.clientY-pointer.y)*.65)/(sceneWidth*.48))*24);
 else{let a=Math.atan2(p.y-515,p.x-385),diff=a-pointer.angle;while(diff>Math.PI)diff-=2*Math.PI;while(diff<-Math.PI)diff+=2*Math.PI;pointer.angle=a;pointer.accum+=Math.abs(diff);requested=clamp(Math.max(pointer.accum/(Math.PI*1.45),Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)/(sceneWidth*.46)))}
 if(!dragRaf)dragRaf=requestAnimationFrame(()=>{dragRaf=0;if(!pointer)return;if(pointer.kind==='ribbon'){drag=requested;render(0,{motion:'untie',drag})}else{wind=requested;render(R.durations.musicIntro,{wind})}})
});
canvas.addEventListener('pointerup',e=>{
 if(!ready||busy)return;
 if(pointer&&pointer.id===e.pointerId){let q=pointer,dist=Math.hypot(e.clientX-q.x,e.clientY-q.y);pointer=null;if(dragRaf){cancelAnimationFrame(dragRaf);dragRaf=0}if(q.kind==='ribbon'){drag=requested;if(drag>=12||dist<5)unwrap(drag);else{drag=0;render(0,{},true);scheduleIdle()}}else{wind=requested;if(wind>=.48||dist<5)windKey(wind);else{wind=0;render(R.durations.musicIntro,{wind:0},true);scheduleIdle()}}return}
 const p=logical(e);if(!C.view(state,data).panel&&C.view(state,data).action!=='choose'&&state.id!=='ribbon'&&state.id!=='musicIntro'&&p.x>28&&p.x<404&&p.y>140&&p.y<650)primary(e)
});
canvas.addEventListener('pointercancel',()=>{pointer=null;if(dragRaf)cancelAnimationFrame(dragRaf);dragRaf=0;drag=wind=0;if(!busy){render(lastT,{},true);scheduleIdle()}});
function onKey(e){if(e.key==='Escape'&&state.zoom!==null)event({type:'closeZoom'})}
scope.addEventListener('keydown',onKey,{signal});
function destroy(){
 if(destroyed)return;
 destroyed=true;ready=false;stopMotion();lifetime.abort();writer?.dispose();
 observer.disconnect();clearTimeout(toastTimer);clearTimeout(warmup);
 exportSerial++;cancelAnimationFrame(volumeFrame);music?.dispose();
 if(exportURL)URL.revokeObjectURL(exportURL);
 for(const [url,timer] of shareDownloads){clearTimeout(timer);URL.revokeObjectURL(url);}
 shareDownloads.clear();exportURL='';exportBlob=null;
 release('box',Object.keys(A.images));release('props',Object.keys(A.props));
}
let warmup;
const boxFont='KittyBoxArabic';
const fontReady=Promise.allSettled(['Regular','Bold'].map(style=>{
 const weight=style==='Bold'?'700':'400';
 for(const face of document.fonts)if(face.family===boxFont&&face.weight===weight)return face.loaded;
 const fontUrl=new URL('assets/fonts/Arabic-'+style+'.ttf',assetBase).href;
 const face=new FontFace(boxFont,'url('+fontUrl+')',{weight});
 document.fonts.add(face);return face.load().catch(error=>{document.fonts.delete(face);throw error;});
}));
async function boot(){
 try{
  const [,fontResults]=await Promise.all([prepare('intro'),fontReady]);
  if(destroyed)return;
  if(host.entry&&fontResults.some(result=>result.status==='rejected')){host.entry.fail('fonts');return;}
  ready=true;busy=false;$('loading').hidden=true;root.dataset.scene=state.id;
  resize();render(0,{},true);mountUI();
  host.entry?.ready(()=>{const first=C.reduce(state,{type:'next'},data);if(first!==state)return enter(first);});
  warmup=setTimeout(()=>{if(state.id==='intro'||state.id==='voice')void loadList('box',ribbon()).catch(()=>{});},120);
 }catch{
  if(host.entry){host.entry.fail();return;}
  if(!destroyed)$('loading').replaceChildren(button('إعادة المحاولة','secondary',()=>{
   $('loading').textContent='لحظات…';void boot();
  }));
 }
}
void boot();
return destroy;
}
