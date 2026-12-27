
import Core from './theme-core.js';
import Render from './theme-render.js';
import Rig from './kitty-rig.js';
import {keepsakePhotos,keepsakePng} from '/theme-runtime/keepsake-output.js';
import {selectBrandPhrase} from '/theme-runtime/brand-memory.js';
import {loadBrandWordmark} from '/theme-runtime/brand.js';
import {createAudioController,parseAudio,bounded} from '/theme-runtime/runtime.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {createLetterReader} from '/theme-runtime/letter-experience.js';
import {mountTouchHearts} from '/theme-runtime/touch-hearts.js';
import {touchProfiles} from '/theme-runtime/touch-profiles.js';

const letterTransitionMs=650;

const base=new URL('../assets/',import.meta.url);
const props=['rose-pink-bud','heart-pink','envelope-open','rose-purple-open','rose-pink-open','envelope-closed','album-open','rose-bouquet','album-closed','rose-purple-bud','rose-red-farewell','petal-pink','petal-purple'];
export const kittyArtwork={
 props:Object.fromEntries(props.map(name=>[name,new URL('props/'+name+'.png',base).href])),
};

function sheet(w,h){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;}
export async function kittyKeepsake(data,flowers,images,signal){
 const [pics,logo]=await Promise.all([
  keepsakePhotos(data.photos,signal),bounded(loadBrandWordmark(),5000,signal),
 ]);
 const canvas=sheet(1080,1920),ctx=canvas.getContext('2d');
 Render.keepsake(ctx,canvas.width,canvas.height,data,flowers,images,pics,sheet,logo);
 return keepsakePng(canvas);
}
export function mountKittyV4(root, input, host={}){
const lifetime=new AbortController(),{signal}=lifetime;
const shareUrls=new Map();
const on=(node,event,handler)=>node?.addEventListener(event,handler,{signal});
const data=Core.config(input);
const fontSet=document.fonts;
const loadFonts=()=>Promise.all(['Arabic','Latin'].flatMap(script=>['Regular','Bold'].map(weight=>{
 const family='Oomnia'+script, source=new URL('fonts/'+script+'-'+weight+'.ttf',base);
 const options={weight:weight==='Bold'?'700':'400'};
 for(const font of fontSet)if(font.family===family&&font.weight===options.weight)return font.loaded;
 const font=new FontFace(family,'url('+source.href+')',options);
 fontSet.add(font);
 return font.load().catch(error=>{fontSet.delete(font);throw error;});
})));
const fonts=loadFonts().then(()=>true,()=>false);
const $=id=>root.querySelector('#'+id),canvas=$('stage'),ctx=canvas.getContext('2d'),bubble=$('bubble'),prop=$('prop'),hint=$('hint'),actions=$('actions');
$('theme').style.setProperty('--letter-transition',letterTransitionMs+'ms');
mountTouchHearts($('theme'),{...touchProfiles.helloKitty,signal});
const letterText=$('letter-text'),letterCard=$('letter-card');
const reader=createLetterReader($('reader-dialog'),$('reader-text'),$('close-reader'),signal);
let letterWriter;
const images={},stateMedia=window.matchMedia('(prefers-reduced-motion: reduce)');
let state=Core.initial(data),entered=performance.now(),fromClip=null,fromTime=0,w=0,h=0,dpr=1,pointer=null,drag=null,lastInput=0,ready=false,lastFrame=null,fx=[],toastTimer=0,souvenirBlob=null,souvenirURL=null,exportThread=0,started=false,waitingForAudio=false,opening=false,authorized=!host.onOpen,loop=0,volumeFrame=0,volume=100,loaded=false,exportBusy=false;
const now=()=>performance.now(),age=()=>Math.max(0,(now()-entered)/1000),makeCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function loadImage(src){return new Promise((resolve,reject)=>{let a=new Image();if(!/^(data:|blob:|file:)/i.test(src))a.crossOrigin='anonymous';a.referrerPolicy='no-referrer';a.onload=()=>resolve(a);a.onerror=()=>reject(new Error('image unavailable'));a.src=src})}
function toast(message){let el=$('toast');el.textContent=message;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3000)}
function createButton(text,cls,fn){let b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls;on(b,'click',fn);return b}
function resize(){w=canvas.clientWidth||innerWidth;h=canvas.clientHeight||innerHeight;dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
data.brandPhrase=selectBrandPhrase({linkId:input.giftId,gender:data.male?'male':'female'},'hello-kitty-v4-preview').text;
$('closing-message').textContent=data.brandPhrase;
const audioSource=parseAudio(data.music);
const music=audioSource.kind==='none'||audioSource.kind==='invalid'?null:createAudioController(data.music,data.startSecond,updateMusic,{youtubeContainer:$('music-player')});
function updateMusic(status){
 if(!music||signal.aborted)return;
 

 if(status==='playing')music.setVolume(volume);
 if(status==='ready'&&waitingForAudio&&authorized){waitingForAudio=false;music.play();}
}
function duck(isLetter){
 if(!music)return;
 cancelAnimationFrame(volumeFrame);
 const goal=isLetter?75:100,from=volume,begin=now();
 const step=time=>{
  const t=Math.min(1,(time-begin)/letterTransitionMs);
  volume=from+(goal-from)*t*t*(3-2*t);
  music.setVolume(volume);
  if(t<1&&!signal.aborted)volumeFrame=requestAnimationFrame(step);
 };
 volumeFrame=requestAnimationFrame(step);
}
function unlockAudio(){
 if(started){if(authorized&&['blocked','ready'].includes(music?.state))music.play();return;}
 started=true;
 if(music){
  if(music.state==='preparing')waitingForAudio=true;
  else music.play();
 }
}
if(music){host.entry?.attachAudio(music);void music.prepare();}
const minReady={greeting:.48,wait:.68,identity:.53,found:1.05,doubt:.5,paper:.45,inspect:3.64,pink:.70,purple:.70,pinkBloom:1.05,purpleBloom:1.05,bouquet:1.10,stop:.55,surprise:.55,heart:.64,envelope:.64,letter:.70,album:.65,albumOpen:.55,farewell:.75,goodbye:1.05,keepsake:0};
const isReady=()=>stateMedia.matches||age()>=(minReady[state.id]||0);
function closeDialog(d){if(d.open){try{d.close()}catch{d.removeAttribute('open')}}}
function showDialog(d){if(!d.open){try{d.showModal()}catch{d.setAttribute('open','')}}}

function dispatch(event,{guard=true,gesture}={}){
 if(signal.aborted||opening||$('reader-dialog').open||(guard&&(!loaded||!isReady()||(now()-lastInput<160))))return false;
 const previous=state,next=Core.go(state,event,data);
 if(next===previous)return false;
 if(!authorized){
  if(!gesture?.isTrusted)return false;
  opening=true;
  void Promise.resolve().then(()=>host.onOpen(gesture)).then(()=>{
   if(signal.aborted)return;
   authorized=true;
   opening=false;
   unlockAudio();
   updateMusic(music?.state);
   commit(event,previous,next);
  },()=>{
   if(signal.aborted)return;
   opening=false;
   toast('تعذّر فتح الهدية. حاول مرة ثانية.');
  });
  return true;
 }
 unlockAudio();
 commit(event,previous,next);
 return true;
}
function commit(event,old,next){
 const oldView=Core.view(old,data);
 lastInput=now();
 state=next;
 if(next.revision!==old.revision||next.id!==old.id){
  fromClip=oldView.clip==='enter'?'surprise':oldView.clip;fromTime=age();entered=now();ready=false;
  if(next.id==='greeting'){fx=[];fromClip=null;pointer=null;music?.seek(data.startSecond);}
  if((old.id==='letter')!==(next.id==='letter'))duck(next.id==='letter');
  mountUI();
 }else{
  if(state.id==='albumOpen'){
   if(event.type==='page')renderAlbum();
   if(event.type==='photo')openPhoto(state.photoIndex);
   if(event.type==='closePhoto')closeDialog($('photo-dialog'));
  }
 }
}
function swipe(path){let v=Core.view(state,data);if(v.action!=='petals'||!isReady())return;const indices=Core.pickPetals(state,path,w,h);if(!indices.length)return;
 const color=state.id==='purpleBloom'?'petal-purple':'petal-pink',last=path?.at(-1),first=path?.[0],dx=(last&&first?last.x-first.x:80),dy=(last&&first?last.y-first.y:-50),len=Math.max(1,Math.hypot(dx,dy));
 if(dispatch({type:'petals',indices}))for(const i of indices){const p=Core.PETAL_TARGETS[i];fx.push({id:color,x:p[0]*w,y:p[1]*h,dx:dx/len*w*.65,dy:dy/len*h*.45,at:now(),i})}
}
function stopLetter(){
 letterWriter?.dispose();
 letterWriter=undefined;
}
on(letterCard,'animationend',event=>{
 if(event.target===letterCard&&event.animationName==='letterin')letterWriter?.start();
});
on(stateMedia,'change',()=>{if(stateMedia.matches)letterWriter?.start();});
function mountUI(){
 const v=Core.view(state,data);
 $('theme').dataset.scene=state.id;
 $('theme').dataset.direction=state.direction;
 closeDialog($('photo-dialog'));reader.closeNow();
 $('letter-view').hidden=v.panel!=='letter';$('album-view').hidden=v.panel!=='album';$('keepsake-view').hidden=v.panel!=='keepsake';
 bubble.textContent=v.text;bubble.hidden=!v.text||!!v.panel&&v.panel!=='album';bubble.classList.toggle('static',v.action!=='tap');bubble.tabIndex=v.action==='tap'?0:-1;bubble.setAttribute('aria-disabled',String(v.action!=='tap'));bubble.classList.toggle('tail-up',state.id==='greeting'&&state.direction==='top');bubble.classList.toggle('no-tail',state.id==='inspect'||v.panel==='album');
 prop.hidden=v.action!=='object';prop.setAttribute('aria-label',v.hint||'الهدية');actions.replaceChildren();actions.classList.remove('two-short','panel-corner');if(v.panel==='letter'||v.panel==='album')actions.classList.add('panel-corner');
 if(v.action==='choice'){
 actions.classList.toggle('two-short',v.choices.every(x=>x[1].length<15));
 for(const [id,label] of v.choices)actions.append(createButton(label,'choice',()=>dispatch({type:'choice',value:id})))
 }else if(v.action==='petals'){
 let note=document.createElement('div');note.id='petal-note';note.textContent=v.sub;actions.append(note);
 let b=createButton(data.male?'وخّر الأوراق باللمس':'وخرّي الأوراق باللمس','secondary',()=>swipe(null));b.id='petals-cta';actions.append(b)
 }else if(v.action==='continue'){actions.append(createButton(state.id==='goodbye'?(data.male?'خلّيها ذكرى ♡':'خلّيها ذكرى ♡'):(data.male?'كمّل ♡':'كمّلي ♡'),'primary',()=>dispatch({type:'continue'})))}
 actions.hidden=!actions.children.length;
 hint.textContent=v.hint||'';hint.hidden=true;hint.classList.toggle('top',state.id==='greeting'&&state.direction==='bottom');
 $('live').textContent=[v.text,v.sub,v.hint].filter(Boolean).join(' ');
 stopLetter();
 if(v.panel==='letter'){
 $('letter-sender').textContent=data.sender;$('letter-recipient').textContent=data.recipient;
 const continuation=actions.querySelector('button');
 $('letter-signature').hidden=!data.sender;
 $('read-all').hidden=!data.message;
 letterWriter=mountMessagePages(letterText,data.message,{
  wait:!!data.message&&!stateMedia.matches, interval:42,maxDuration:18000,
  actions:[continuation],signature:$('letter-signature'),transition:'paper',
  nextLabel:data.male?'كمّل القراءة':'كمّلي القراءة',
 });
 const flap=$('letter-flap');flap.src=assets.props['envelope-open'];flap.style.animation='none';void flap.offsetWidth;flap.style.animation='';
 }
 if(v.panel==='album')renderAlbum();
 if(v.panel==='keepsake'){$('keepsake-view').querySelector('h1').textContent=v.text;prepareSouvenir();}
 else if(souvenirURL){URL.revokeObjectURL(souvenirURL);souvenirURL=null;}
}
function renderAlbum(){
 const book=$('book'),count=data.photos.length,pages=Math.ceil(count/2),start=state.albumPage*2,visible=data.photos.slice(start,start+2);
 book.replaceChildren();book.classList.toggle('single',count===1);book.classList.toggle('book-double',count!==1);
 for(let i=0;i<(count===1?1:2);i++){
 let page=document.createElement('div');page.className='page';
 if(visible[i]){const b=document.createElement('button');b.className='photo';b.setAttribute('aria-label','تكبير الصورة '+(start+i+1));let img=document.createElement('img');img.alt=visible[i].alt||'صورة من الذكريات';img.referrerPolicy='no-referrer';img.src=visible[i].src;b.append(img);b.addEventListener('click',()=>dispatch({type:'photo',value:start+i}));page.append(b)}else{page.classList.add('empty');let s=document.createElement('span');s.textContent='♡';page.append(s)}
 book.append(page)
 }
 $('album-nav').hidden=pages<=1;$('page-counter').textContent=(state.albumPage+1)+' / '+pages;$('prev-page').disabled=state.albumPage===0;$('next-page').disabled=state.albumPage===pages-1;
}
function openPhoto(index){const p=data.photos[index];if(!p)return;const img=$('large-photo');img.referrerPolicy='no-referrer';img.src=p.src;img.alt=p.alt||'صورة من الذكريات';showDialog($('photo-dialog'))}
on($('prev-page'),'click',()=>dispatch({type:'page',value:-1}));on($('next-page'),'click',()=>dispatch({type:'page',value:1}));
on($('close-photo'),'click',()=>dispatch({type:'closePhoto'},{guard:false}));
on($('photo-dialog'),'close',()=>{if(state.id==='albumOpen'&&state.photoIndex!==null)dispatch({type:'closePhoto'},{guard:false})});
on($('read-all'),'click',()=>{reader.open(data.message,letterWriter,data.sender,data.male?'كمّل القراءة':'كمّلي القراءة');});
async function prepareSouvenir(){
 let thread=++exportThread;const progress=$('souvenir-progress'),save=$('save-souvenir');
 progress.hidden=false;progress.textContent='دقيقة، دنجمع ذكرياتج ♡';save.disabled=true;save.textContent=data.male?'احفظ الذكرى':'احفظي الذكرى';souvenirBlob=null;$('souvenir-image').removeAttribute('src');
 try{
  if(!await fonts&&host.entry)throw Error('font');
  const missing=Object.entries(kittyArtwork.props).filter(([key])=>!images[key]);
  await Promise.all(missing.map(async([key,src])=>{images[key]=await bounded(loadImage(src),10000,signal);}));
  const blob=await kittyKeepsake(data,state.flowers,images,signal);
  if(signal.aborted||thread!==exportThread||state.id!=='keepsake')return;
  if(souvenirURL)URL.revokeObjectURL(souvenirURL);souvenirBlob=blob;souvenirURL=URL.createObjectURL(blob);$('souvenir-image').src=souvenirURL;progress.hidden=true;save.disabled=false;
 }catch{if(signal.aborted||thread!==exportThread||state.id!=='keepsake')return;progress.textContent='تعذّر تجهيز كل الصور. حاولي مرة ثانية.';save.textContent='إعادة تجهيز الذكرى';save.disabled=false;}
}
on($('save-souvenir'),'click',()=>{if(!souvenirBlob){prepareSouvenir();return}const a=document.createElement('a');a.href=souvenirURL;a.download='OOMNIA-Memory.png';root.append(a);a.click();a.remove()});
on($('souvenir-image'),'click',()=>{if(souvenirURL){$('large-photo').src=souvenirURL;$('large-photo').alt='ذكرى أمنية';showDialog($('photo-dialog'))}});
on($('replay'),'click',()=>{++exportThread;dispatch({type:'replay'},{guard:false})});

async function copyLink(url){
 try{await navigator.clipboard.writeText(url);toast('تم نسخ رابط الهدية');closeDialog($('link-dialog'));}
 catch{$('link-value').focus();$('link-value').select();}
}
let shareLink=false;
function openLink(share){
 if(!data.viewerUrl)return;
 shareLink=share;
 $('link-value').value=data.viewerUrl;
 $('confirm-link').textContent=share?'مشاركة الرابط':'نسخ الرابط';
 showDialog($('link-dialog'));
}
$('share').hidden=$('copy').hidden=!data.viewerUrl;
on($('copy'),'click',()=>openLink(false));
on($('share'),'click',()=>openLink(true));
on($('cancel-link'),'click',()=>closeDialog($('link-dialog')));
on($('confirm-link'),'click',async()=>{
 if(!shareLink||!navigator.share){await copyLink(data.viewerUrl);return;}
 try{await navigator.share({title:'هدية من أمنية',url:data.viewerUrl});closeDialog($('link-dialog'));}
 catch(error){if(error.name!=='AbortError')toast('تعذّرت المشاركة. جرّب نسخ الرابط.');}
});
on($('share-image'),'click',async()=>{
 if(exportBusy)return;
 exportBusy=true;
 $('share-image').disabled=true;
 try{
  const logo=await bounded(loadBrandWordmark(),5000,signal).catch(()=>null);
  if(signal.aborted||state.id!=='keepsake')return;
  const canvas=makeCanvas(1080,1920);
  Render.keepsake(canvas.getContext('2d'),canvas.width,canvas.height,{recipient:'',sender:'',male:data.male,brandPhrase:data.brandPhrase,privateShare:true},state.flowers,images,[],makeCanvas,logo);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob||signal.aborted)return;
  const file=new File([blob],'OOMNIA-Story.png',{type:'image/png'});
  if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return;}
  const url=URL.createObjectURL(blob);
  try{const a=document.createElement('a');a.href=url;a.download=file.name;root.append(a);a.click();a.remove();}
  finally{shareUrls.set(url,window.setTimeout(()=>{URL.revokeObjectURL(url);shareUrls.delete(url);},1000));}
 }catch(error){if(error.name!=='AbortError')toast('تعذّرت مشاركة الصورة.');}
 finally{exportBusy=false;if(!signal.aborted)$('share-image').disabled=false;}
});
on(bubble,'click',event=>{if(Core.view(state,data).action==='tap')dispatch({type:'tap'},{gesture:event});});
on(prop,'click',event=>{const v=Core.view(state,data);if(v.action==='object')dispatch({type:'object',value:v.object},{gesture:event});});
function xy(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
on(canvas,'pointerdown',e=>{drag={start:xy(e),path:[xy(e)]};pointer=xy(e);try{canvas.setPointerCapture(e.pointerId)}catch{}});
on(canvas,'pointermove',e=>{pointer=xy(e);if(drag){drag.path.push(pointer);if(drag.path.length>90)drag.path.splice(1,1)}});
on(canvas,'pointerleave',()=>pointer=null);on(canvas,'pointercancel',()=>{drag=null;pointer=null});
on(canvas,'pointerup',e=>{if(!drag)return;const p=xy(e),path=drag.path.concat(p),distance=path.reduce((n,q,i)=>i?n+Math.hypot(q.x-path[i-1].x,q.y-path[i-1].y):0,0),v=Core.view(state,data);drag=null;
 if(v.action==='petals'&&distance>36){swipe(path);return}if(distance>28)return;
 if(v.action==='tap'&&Rig.hit(p.x,p.y,w,h,{clip:v.clip,direction:state.direction},age()))dispatch({type:'tap'},{gesture:e});
 if(v.action==='object'&&lastFrame?.target){const t=lastFrame.target;if(p.x>=t.x&&p.x<=t.x+t.w&&p.y>=t.y&&p.y<=t.y+t.h)dispatch({type:'object',value:v.object})}
});
on(canvas,'keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();const v=Core.view(state,data);if(v.action==='tap')dispatch({type:'tap'},{gesture:e});else if(v.action==='object')dispatch({type:'object',value:v.object});else if(v.action==='petals')swipe(null)}});
function frame(){
 if(signal.aborted)return;
 ctx.setTransform(dpr,0,0,dpr,0,0);lastFrame=Render.stage(ctx,w,h,state,data,images,age(),{pointer,fromClip,fromTime,reduced:stateMedia.matches});
 const v=lastFrame.v,can=isReady();
 bubble.disabled=v.action==='tap'&&!can;if(can!==ready){ready=can;for(const b of actions.querySelectorAll('button'))b.disabled=!ready}
 if(!ready)for(const b of actions.querySelectorAll('button'))b.disabled=true;
 if(v.text&&(!v.panel||v.panel==='album')&&lastFrame.bubble&&lastFrame.headVisible){bubble.hidden=false;const bw=bubble.offsetWidth||100,bh=bubble.offsetHeight||50;const [x,y]=lastFrame.bubble;let top=Math.max(bh/2+14,Math.min(h-bh/2-15,y));if(state.id==='inspect')top=Math.min(h-bh/2-38,top);bubble.style.left=Math.max(bw/2+10,Math.min(w-bw/2-10,x))+'px';bubble.style.top=top+'px'}else bubble.hidden=true;
 if(v.action==='object'&&lastFrame.target){const r=lastFrame.target;prop.hidden=false;prop.disabled=!ready;prop.style.left=r.x+'px';prop.style.top=r.y+'px';prop.style.width=r.w+'px';prop.style.height=r.h+'px'}else prop.hidden=true;
 hint.hidden=!(v.hint&&ready&&!v.panel);
 if(fx.length){let time=now();fx=fx.filter(f=>time-f.at<520);for(const f of fx){let u=(time-f.at)/520;ctx.save();ctx.globalAlpha=1-u;ctx.translate(f.x+f.dx*u,f.y+f.dy*u);ctx.rotate(f.i+u*2.8);const k=w*.11*(1-.35*u);Render.img(ctx,images[f.id],-k/2,-k/2,k,k);ctx.restore()}}
 loop=requestAnimationFrame(frame)
}
on($('close-photo'),'click',()=>{if(state.id==='keepsake')closeDialog($('photo-dialog'))});

on(window,'resize',resize);
on(window.visualViewport,'resize',resize);
const observer=new ResizeObserver(resize);
observer.observe($('theme'));
resize();mountUI();

function prepare(){
 const loader=$('loading');
 loader.replaceChildren(document.createTextNode('♡'));
 const needed=host.entry?['heart-pink']:props;
 const propsReady=Promise.all(Object.entries(kittyArtwork.props).filter(([key])=>needed.includes(key)).map(async([key,src])=>{
  images[key]=await bounded(loadImage(src),10000,signal);
 }));
 void Promise.all([propsReady,fonts]).then(([,fontsReady])=>{
  if(signal.aborted)return;
  if(!fontsReady&&host.entry){host.entry.fail('fonts');return;}
  loaded=true;entered=now();loader.hidden=true;
  if(!host.entry)loop=requestAnimationFrame(frame);
  host.entry?.ready(()=>{
   entered=now();ready=false;loop=requestAnimationFrame(frame);
   const rest=Object.entries(kittyArtwork.props).filter(([key])=>!needed.includes(key));
   void (async()=>{for(const [key,src] of rest){
    if(signal.aborted)return;
    try{images[key]=await bounded(loadImage(src),10000,signal);}catch{/* The souvenir retries missing required props. */}
   }})();
  },()=>canvas.focus({preventScroll:true}));
 },()=>{
  if(signal.aborted)return;
  if(host.entry){host.entry.fail();return;}
  const button=createButton('إعادة المحاولة','secondary',prepare);
  loader.replaceChildren(button);
 });
}
prepare();
return ()=>{
 lifetime.abort();
 stopLetter();
 observer.disconnect();
 cancelAnimationFrame(loop);
 cancelAnimationFrame(volumeFrame);
 clearTimeout(toastTimer);
 music?.dispose();
 for(const [url,timer] of shareUrls){clearTimeout(timer);URL.revokeObjectURL(url);}
 shareUrls.clear();
 if(souvenirURL)URL.revokeObjectURL(souvenirURL);
 for(const dialog of root.querySelectorAll('dialog'))closeDialog(dialog);
};
}
