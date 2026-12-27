import {keepsakePhotos,keepsakePng,keepsakeBrand,drawKeepsakeBrand} from '/theme-runtime/keepsake-output.js';
import {mountTouchHearts} from '/theme-runtime/touch-hearts.js';
import {touchProfiles} from '/theme-runtime/touch-profiles.js';
import * as Q from './core.js';
import * as V from './render.js';
import {createAudioController, parseAudio, bounded} from '/theme-runtime/runtime.js';
import {selectBrandPhrase} from '/theme-runtime/brand-memory.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';

export async function rainKeepsake(make,renderer,poster,content,signal){
 const [pictures,official]=await Promise.all([keepsakePhotos(content.photos,signal),keepsakeBrand(signal)]);
 const surface=V.souvenir(make,renderer,poster,content,pictures);
 drawKeepsakeBrand(surface.getContext('2d'),official,836,115);
 return keepsakePng(surface);
}
export function mountGift(tree, input, host={}) {
const life=storyLifetime(),downloadUrls=new Set();
const on=(node,type,callback,options)=>life.listen(node,type,callback,options);
const $=id=>tree.querySelector('#'+id),root=$('stage'),canvas=$('glass'),ctx=canvas.getContext('2d'),video=$('rain');
const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const asset=name=>new URL('../assets/'+name,import.meta.url).href;
const assets={fog:asset('condensation.webp'),drop:asset('droplet.webp'),poster:asset('rain-poster.webp')};
const C=Q.config({...input,photos:input.photos.map(photo=>photo.src)}),shareUrl=input.viewerUrl;
const brand=selectBrandPhrase({linkId:input.giftId,gender:C.gender},'rain-v45-preview');
let authorized=!host.onOpen, opening=false, photoLoading;
const female=C.gender!=='male',say=(f,m)=>female?f:m;
const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false;
let R,poster,phase='intro',clock=0,ready=false,dead=false,raf=0,last=0,lastDraw=-1,T=new Q.Trace(),left=0,name=0,cinema=0,down=null,typed=null,photos=[],photoErrors=0,photoIndex=0,started=false,music=null,saving=false,volume=.76,lastRenderedPhase='',souvenirBlob=null,souvenirURL='',zoomStart=null,photoStart=null,suppressZoomUntil=0,pages=[],pageIndex=0,readUntil=0,messageLayoutKey='',endGeneration=0;
function show(id,visible){$(id).hidden=!visible}
function label(id,s){let e=$(id);e.textContent=s||'';e.hidden=!s}
function image(url,retry=false){
 return bounded(new Promise((ok,no)=>{
  const i=new Image();if(!/^(data:|blob:|file:)/i.test(url)&&/^https?:/i.test(url))i.crossOrigin='anonymous';
  i.onload=()=>ok(i);i.onerror=no;
  if(retry===true){
   fetch(url,{cache:'reload',signal:life.signal}).then(response=>{
    if(!response.ok)throw Error('asset');
    return response.blob();
   }).then(blob=>{
    const address=URL.createObjectURL(blob);
    i.onload=()=>{URL.revokeObjectURL(address);ok(i);};
    i.onerror=error=>{URL.revokeObjectURL(address);no(error);};
    i.src=address;
   }).catch(no);
  }else i.src=url;
 }),12000,life.signal);
}
async function loadPhotos(){const results=await Promise.allSettled(C.photos.map(image));photos=results.filter(x=>x.status==='fulfilled').map(x=>x.value);photoErrors=results.length-photos.length;return photoErrors===0}
function source(){return !reduced&&video.readyState>=2?video:poster}
function updateUI(){
 root.dataset.stage=phase;show('intro',phase==='intro');show('message',phase==='message');show('album',phase==='photos');show('end',phase==='end');
 let line='',hint='',primary='';
 if(phase==='trace'){line=say('رسمت نصّه... كمّلي نصّج.','رسمت نصّه... كمّل نصّك.')}
 else if(phase==='heart'){line='هسّه صار قلبنا.';primary=say('عندي حچي إلج','عندي حچي إلك')}
 else if(phase==='message'){if(typed?.done)primary=pageIndex<pages.length-1?say('كمّلي القراءة','كمّل القراءة'):C.photos.length?say('بعد أكو شي إلج...','بعد أكو شي إلك...'):'خلّيها ذكرى'}
 else if(phase==='photos'){primary=photoIndex<photos.length-1?'بعد صورة':'خلّيها ذكرى';if(photoErrors)hint='بعض الصور ما تحمّلت'}
 else if(phase==='end'){$('end-line').textContent=brand.text;$('end-save').textContent=say('احفظي الذكرى','احفظ الذكرى')}
 label('line',line);label('hint',hint);label('primary',primary);show('copy',!!(line||hint));show('replay',phase==='end');show('share',!!shareUrl&&phase==='end');show('message-nav',phase==='message'&&pages.length>1);$('message-prev').disabled=pageIndex===0;$('message-count').textContent=pages.length>1?(pageIndex+1)+' / '+pages.length:'';$('status').textContent=[line,hint].filter(Boolean).join(' ');
}
function setPhase(p){phase=p;clock=0;down=null;updateUI();if(p==='intro')fitNames()}
function prepareSong(){
 music?.dispose();
 music=['mp3','youtube'].includes(parseAudio(C.music).kind)
  ?createAudioController(C.music,C.startSecond,()=>{},{youtubeContainer:$('music-player')})
  :null;
 if(music)host.entry?.attachAudio(music);
 return music?.prepare();
}
function setMix(dt=1){
 const goal=phase==='message'?63.75:85;
 volume+=Math.min(1,Math.max(0,dt*2.8))*(goal-volume);
 if(music)music.setVolume(volume);
 try{video.volume=music?.state==='playing'?.62:1}catch{}
}
function playMedia(){
 video.muted=!started;video.defaultMuted=video.muted;video.play().catch(()=>{});
 if(started)music?.play();
}
function begin(){
 started=true;if(host.entry&&!raf)raf=life.frame(tick);try{video.currentTime=0}catch{}
 playMedia();setPhase('left');
 if(reduced){left=1;R.setHeart(left,[],0);setPhase('trace');render(true)}
}
function start(event){
 if(!ready||phase!=='intro'||opening||!event.isTrusted)return;
 if(authorized){begin();return}
 opening=true;
 void host.onOpen(event).then(()=>{
  if(dead)return;
  authorized=true;opening=false;begin();
 },()=>{
  if(dead)return;
  opening=false;$('start-label').textContent='دوس على القلب مرة ثانية';
 });
}function finish(){if(phase!=='trace'||!T.completed)return;left=1;name=0;R.setHeart(1,T.strokes,0);setPhase('complete');if(reduced){name=1;R.setHeart(1,T.strokes,1);setPhase('heart');render(true)}}
function toMessage(){if(phase!=='heart')return;setPhase('toMessage');if(reduced){cinema=1;beginMessage();render(true)}}
// Names keep their full text. Size adjusts to available space rather than scrolling.
function fitName(el,maxHeight){
 if(!window.getComputedStyle||!el)return;el.style.fontSize='';let size=parseFloat(window.getComputedStyle(el).fontSize);
 if(!Number.isFinite(size))return;
 const fits=()=>{const b=el.getBoundingClientRect();return b.height<=maxHeight+1&&el.scrollWidth<=el.clientWidth+1};
 for(let i=0;i<80&&!fits()&&size>12;i++){size=Math.max(12,size-.75);el.style.fontSize=size+'px'}
}
function fitNames(){
 const h=$('center').getBoundingClientRect().height;
 if(!h)return;
 if(phase==='intro'){fitName($('intro-name'),Math.max(40,Math.min(152,h*.28)));fitName($('intro-sender'),Math.max(32,Math.min(105,h*.19)))}
 if(phase==='message'){fitName($('recipient'),Math.max(33,Math.min(78,h*.14)));fitName($('signature'),Math.max(25,Math.min(60,h*.10)))}
}
function measuredPages(){
 const viewport=$('message-page'),probe=$('message-measure');let available=viewport.clientHeight||viewport.getBoundingClientRect().height;
 // Hidden measurement uses the actual loaded Naskh font, wrapping and current viewport width.
 // A deterministic fallback is only needed by a non-layout test harness.
 const layout=typeof window.getComputedStyle==='function'&&available>0;
 if(!layout)return Q.paginateText(C.message,s=>Q.graphemes(s).length<=260);
 const result=Q.paginateText(C.message,s=>{
  probe.textContent=/[\r\n]$/.test(s)?s+'\u200b':s;
  return probe.getBoundingClientRect().height<=available-4;
 });
 probe.textContent='';return result
}
function signatureState(){
 $('typed').dataset.typing=typed?.done?'complete':'writing';
 const visible=pageIndex===pages.length-1&&!!typed?.done;
 $('signature').classList[visible?'add':'remove']('visible');$('signature').setAttribute('aria-hidden',String(!visible));
}
function openMessagePage(index,{animate=true}={}){
 pageIndex=Math.max(0,Math.min(pages.length-1,index));let page=pages[pageIndex];if(!page)return;
 typed=new Q.TypedMessage(page.text).seek(Math.max(0,Math.min(page.end-page.start,readUntil-page.start)));
 $('typed').textContent=typed.text;show('cursor',!typed.done);signatureState();
 if(animate){let el=$('message-copy');el.classList.remove('reveal');void el.offsetWidth;el.classList.add('reveal')}
 updateUI()
}
function reflowMessage(){
 if(phase!=='message')return;
 const old=pages[pageIndex],offset=typed?.index||0,anchor=(old?.start||0)+Math.max(0,offset-1);
 fitNames();const v=$('message-page').getBoundingClientRect(),key=v.width+'x'+v.height;if(messageLayoutKey===key)return;messageLayoutKey=key;pages=measuredPages();let i=pages.findIndex(p=>anchor<p.end);openMessagePage(i<0?pages.length-1:i,{animate:false});
}
function beginMessage(){
 pages=[];pageIndex=0;readUntil=0;typed=null;
 $('recipient').textContent=C.recipient+'...';$('signature').textContent=C.sender;$('typed').textContent='';$('signature').classList.remove('visible');
 setPhase('message');fitNames();const v=$('message-page').getBoundingClientRect();messageLayoutKey=v.width+'x'+v.height;pages=measuredPages();openMessagePage(0)
}
function renderTyped(dt){
 if(reduced&&typed&&!typed.done)dt=100000;
 if(!typed||typed.done)return;
 if(typed.step(dt)){$('typed').textContent=typed.text;readUntil=Math.max(readUntil,pages[pageIndex].start+typed.index)}
 if(typed.done){signatureState();show('cursor',false);updateUI()}
}
function previousMessagePage(){if(phase==='message'&&pageIndex>0)openMessagePage(pageIndex-1)}
function nextMessagePage(){if(phase!=='message'||!typed?.done)return;if(pageIndex<pages.length-1)openMessagePage(pageIndex+1);else if(C.photos.length)void beginPhotos();else goEnd()}
function fitPhoto(){if(phase!=='photos'||!photos[photoIndex])return;const im=photos[photoIndex],bb=$('center').getBoundingClientRect(),stack=$('photo-button').parentElement?.getBoundingClientRect(),w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;if(!w||!h)return;const availableW=Math.max(80,Math.min(bb.width*.93,490)-20),availableH=Math.max(52,(stack?.height||bb.height-150)-40),s=Math.min(availableW/w,availableH/h);$('photo-button').style.width=Math.round(w*s+20)+'px';$('photo-button').style.height=Math.round(h*s+32)+'px'}
function showPhoto(){if(!photos.length){goEnd();return}let button=$('photo-button'),im=$('photo');im.src=photos[photoIndex].src;im.alt='صورة '+(photoIndex+1)+' من ذكريات الهدية';$('photo-count').textContent=(photoIndex+1)+' / '+photos.length;show('photo-count',photos.length>1);show('photo-prev',photos.length>1);show('photo-next',photos.length>1);$('photo-prev').disabled=photoIndex===0;$('photo-next').disabled=photoIndex===photos.length-1;button.classList.remove('change');void button.offsetWidth;button.classList.add('change');updateUI();life.frame(fitPhoto)}
async function beginPhotos(){if(opening)return;opening=true;await (photoLoading??=loadPhotos());opening=false;if(dead||phase!=='message')return;if(photos.length){photoIndex=0;setPhase('photos');showPhoto()}else goEnd()}
function slidePhoto(delta){if(phase!=='photos')return;let j=Math.max(0,Math.min(photos.length-1,photoIndex+delta));if(j===photoIndex)return;photoIndex=j;showPhoto();if(!$('photo-modal').hidden)$('zoomed-photo').src=photos[photoIndex].src}
function nextPhoto(){if(phase!=='photos')return;if(photoIndex<photos.length-1)slidePhoto(1);else goEnd()}
function openPhoto(){if(phase!=='photos')return;$('zoomed-photo').src=photos[photoIndex].src;show('photo-modal',true);$('close-photo').focus?.()}
function closePhoto(){show('photo-modal',false);$('photo-button').focus?.()}
async function buildSouvenir(token){
 const png=await rainKeepsake(make,R,poster,{...C,brandPhrase:brand.text},life.signal);
 if(dead||phase!=='end'||token!==endGeneration)return;
 if(souvenirURL)URL.revokeObjectURL(souvenirURL);
 souvenirBlob=png;souvenirURL=URL.createObjectURL(png);$('souvenir-preview').src=souvenirURL;show('end-status',false);
 return png;
}
function enterEnd(){
 if(phase==='end')return;cinema=1;const token=++endGeneration;
 setPhase('end');$('end-save').disabled=true;label('end-status','دنجمع ذكرياتكم...');label('end-hint','');render(true);
 void buildSouvenir(token).catch(()=>{
  if(phase==='end'&&token===endGeneration)label('end-status','ما تحمّلت الذكرى. جرّب الحفظ مرة ثانية.');
 }).finally(()=>{if(phase==='end'&&token===endGeneration)$('end-save').disabled=false;});
}
function goEnd(){setPhase('return');if(reduced)enterEnd()}
function replay(){feedback?.clear();endGeneration++;$('end-save').disabled=false;label('end-hint','');label('end-status','');T=new Q.Trace();R.reset();left=name=cinema=0;typed=null;pages=[];pageIndex=0;readUntil=0;photoIndex=0;started=false;souvenirBlob=null;$('souvenir-preview').removeAttribute('src');try{video.muted=true;video.defaultMuted=true;video.currentTime=0;prepareSong()}catch{};setPhase('intro');if(host.entry)begin();else playMedia();render(true)}
async function save(){if(saving||!ready||!T.completed)return;saving=true;const button=$('end-save');button.disabled=true;label('end-hint','');try{
 const blob=souvenirBlob||await buildSouvenir(endGeneration);if(!blob)return;const file=new File([blob],'OOMNIA-Rain-Memory.png',{type:'image/png'});
 if(navigator.canShare?.({files:[file]})&&navigator.share){try{await navigator.share({files:[file],title:'ذكرى تحت المطر'});return}catch(e){if(e.name==='AbortError')return}}
 const url=URL.createObjectURL(blob),a=document.createElement('a');downloadUrls.add(url);a.href=url;a.download=file.name;tree.append(a);a.click();a.remove();life.later(()=>{downloadUrls.delete(url);URL.revokeObjectURL(url)},4500)
 }catch(e){$('status').textContent=e.message==='PHOTOS'?'تعذّر تحميل بعض الصور.':'تعذّر حفظ الذكرى.';label('end-hint',e.message==='PHOTOS'?'ما اكتملت كل الصور، حاول مرة ثانية.':'ما انحفظ الذكرى، حاول مرة ثانية.')}finally{saving=false;button.disabled=false;if(phase==='end')button.textContent=say('احفظي الذكرى','احفظ الذكرى')}}
on($('start'),'click',start);
on($('primary'),'click',()=>{if(phase==='heart')toMessage();else if(phase==='message'&&typed?.done)nextMessagePage();else if(phase==='photos')nextPhoto()});
on($('end-save'),'click',save);on($('replay'),'click',replay);on($('souvenir-preview'),'error',()=>{if(phase==='end'){label('end-status','ما تحمّل الذكرى، جرّب الحفظ مرة ثانية.');$('end-save').disabled=false}});on($('message-prev'),'click',previousMessagePage);on($('photo-prev'),'click',()=>slidePhoto(-1));on($('photo-next'),'click',()=>slidePhoto(1));
on($('photo-button'),'click',()=>{if(Date.now()>suppressZoomUntil)openPhoto()});on($('close-photo'),'click',closePhoto);
on(tree,'keydown',e=>{if(!$('photo-modal').hidden){if(e.key==='Escape')closePhoto();if(e.key==='ArrowLeft')slidePhoto(-1);if(e.key==='ArrowRight')slidePhoto(1)}});
on($('photo-button'),'pointerdown',e=>photoStart={x:e.clientX,y:e.clientY});
on($('photo-button'),'pointerup',e=>{if(photoStart&&Math.abs(e.clientX-photoStart.x)>42&&Math.abs(e.clientY-photoStart.y)<60){suppressZoomUntil=Date.now()+350;slidePhoto(e.clientX<photoStart.x?1:-1);e.preventDefault()}photoStart=null});
on($('zoomed-photo'),'pointerdown',e=>zoomStart=e.clientX);
on($('zoomed-photo'),'pointerup',e=>{if(zoomStart!==null&&Math.abs(e.clientX-zoomStart)>45)slidePhoto(e.clientX<zoomStart?1:-1);zoomStart=null});
on($('share'),'click',async()=>{if(!shareUrl)return;try{if(navigator.share){await navigator.share({title:'تحت المطر | أمنية',url:shareUrl});return}await navigator.clipboard.writeText(shareUrl);$('share').textContent='تم نسخ الرابط'}catch(e){if(e.name!=='AbortError')$('status').textContent='تعذّرت المشاركة.'}});
function coords(e){const b=canvas.getBoundingClientRect();return{x:(e.clientX-b.left)*canvas.width/b.width,y:(e.clientY-b.top)*canvas.height/b.height}}
function press(e){if(!ready||down||e.button>0||!['trace','heart'].includes(phase))return;e.preventDefault();const p=coords(e);down={id:e.pointerId,p};try{canvas.setPointerCapture(e.pointerId)}catch{};if(phase==='trace'){T.begin(Q.local(R.l,p));R.setHeart(1,T.strokes,0)}else R.addFree(p,p);if(reduced)render(true)}
function move(e){if(!down||down.id!==e.pointerId)return;e.preventDefault();const p=coords(e);if(phase==='trace'){T.move(Q.local(R.l,p));R.setHeart(1,T.strokes,0);}else if(phase==='heart')R.addFree(down.p,p);if(down)down.p=p;if(reduced)render(true)}
function release(e){if(down?.id!==e.pointerId)return;const cancelled=e.type==='pointercancel';if(phase==='trace'){if(!cancelled){const p=coords(e);T.move(Q.local(R.l,p))}T.end(cancelled);R.setHeart(1,T.strokes,0);down=null;if(T.completed)finish()}else down=null;if(reduced)render(true)}
on(canvas,'pointerdown',press,{passive:false});on(canvas,'pointermove',move,{passive:false});on(canvas,'pointerup',release);on(canvas,'pointercancel',release);
const feedback=mountTouchHearts(root,{...touchProfiles.rain,signal:life.signal,accepts:()=>ready});
on(root,'pointerdown',e=>{if(e.isPrimary&&e.button===0&&started&&['blocked','ready'].includes(music?.state))music.play();},{capture:true,passive:true});
function advance(dt){clock+=dt;R.step(dt);if(started)setMix(dt);
 if(phase==='left'){left=Q.ease(Q.clamp((clock-.38)/1.47));R.setHeart(left,[],0);if(clock>=1.85){left=1;setPhase('trace')}}
 else if(phase==='complete'){name=Q.ease(Math.min(1,clock/1.2));R.setHeart(1,T.strokes,name);if(clock>=1.2){name=1;setPhase('heart')}}
 else if(phase==='toMessage'){cinema=Q.ease(Math.min(1,clock/.88));if(clock>=.88){cinema=1;beginMessage()}}
 else if(phase==='message')renderTyped(dt);
 else if(phase==='return'){if(clock>=.45)enterEnd()}
}
function render(force=false){if(!ready||dead)return;const im=source();if(cinema>=.999)R.cinema(ctx,im,1);else R.render(ctx,im,{intro:phase==='intro',cinema,force,fogAmount:phase==='left'?Q.ease(Q.clamp(clock/.60)):1});lastRenderedPhase=phase}
function resize(){if(!R)return;const r=root.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,1.65,Math.sqrt(850000/Math.max(1,r.width*r.height)));canvas.width=Math.max(1,Math.round(r.width*d));canvas.height=Math.max(1,Math.round(r.height*d));R.resize(canvas.width,canvas.height);fitPhoto();if(phase==='message')reflowMessage();else fitNames();render(true)}
function tick(t){if(dead||document.hidden)return;raf=life.frame(tick);if(lastDraw>=0&&t-lastDraw<38)return;const dt=last?Math.min(.12,(t-last)/1000):0;last=t;lastDraw=t;advance(dt);if(!reduced||lastRenderedPhase!==phase)render()}
function visibility(){if(document.hidden){cancelAnimationFrame(raf);raf=0;video.pause();last=0;lastDraw=-1}else if(!dead&&ready&&(!host.entry||started)){playMedia();if(!raf)raf=life.frame(tick);render(true)}}
on(window,'resize',resize,{passive:true});on(document,'visibilitychange',visibility);
function destroy(){if(dead)return;dead=true;cancelAnimationFrame(raf);video.pause();music?.dispose();life.dispose();for(const url of downloadUrls)URL.revokeObjectURL(url);downloadUrls.clear();video.removeAttribute('src');video.querySelector('source')?.remove();video.load();if(souvenirURL)URL.revokeObjectURL(souvenirURL);window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);feedback?.()}

async function firstVideoFrame(video,signal){
 if(video.readyState>=2)return;
 const listeners=new AbortController();
 try{
  await bounded(new Promise((resolve,reject)=>{
   video.addEventListener('loadeddata',resolve,{once:true,signal:listeners.signal});
   video.addEventListener('error',reject,{once:true,signal:listeners.signal});
   video.preload='auto';video.load();
  }),13500,signal);
 }finally{listeners.abort();}
}
async function boot(retry=false){try{video.muted=true;video.defaultMuted=true;video.playsInline=true;const [fog,drop,p]=await Promise.all([image(assets.fog,retry),image(assets.drop,retry),image(assets.poster,retry),document.fonts?.load?.('16px RainCalligraphy'),document.fonts?.load?.('16px RainNaskh'),host.entry?firstVideoFrame(video,life.signal):undefined]);if(dead)return;poster=p;R=new V.Renderer(make,{fog,drop},Math.floor(Math.random()*0xffffffff));R.setNames(C.recipient,C.sender);$('intro-name').textContent=C.recipient+'...';$('intro-sender').textContent='من '+C.sender;$('start-label').textContent=say('دوسي عالقلب','دوس عالقلب');void prepareSong();if(!host.entry)photoLoading=loadPhotos();if(dead)return;ready=true;updateUI();resize();show('load',false);if(!host.entry){playMedia();raf=life.frame(tick);}render(true);host.entry?.ready(begin)}catch{if(host.entry)host.entry.fail('assets',()=>boot(true));else $('load').textContent='تعذّر تحميل التجربة. أعد فتحها.';}}
void boot();
return destroy;
}