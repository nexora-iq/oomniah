import {sceneAssets} from '/theme-runtime/scene-assets.js';
import {mountSharedGift} from '/theme-runtime/shared-gift.js';
import {mountSharedMemory} from '/theme-runtime/shared-memory.js';
import {createAudioController,giftAudioRecovery} from '/theme-runtime/runtime.js';
import {launchLetterPacing,mountMessagePages} from '/theme-runtime/message-runtime.js';
import {keepsakeImage} from '/theme-runtime/keepsake-output.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {envelopePaper} from '/theme-runtime/envelope-paper.js';
import {giftSceneCopy} from '/theme-runtime/gift-scene-copy.js';
import {asset,clamp,heartSamples,heartTrace,movingRain,nameParticles,paintFog} from './glass.js';
import {windowGlass} from './heart-gesture.js';
import {satinCloth} from './cloth.js';
import {drawMemory,loadMemory} from './memory.js';

const panels={'02':'drawing','03':'revealed','04':'sender-scene','05':'untying','06':'letter','07':'album','08':'ending'};
const props={
  'envelope-back':'envelope_open','envelope-flap':'envelope_open','envelope-front':'envelope_open','envelope-closed':'envelope_closed',
  'wrapped':'ribbon_full','paper-prop':'letter_blank','loose':'ribbon_loose','memory-base':'keepsake_base',
};
const label=(name,prefix)=>name?prefix+name:'';
const usable=value=>typeof value==='string'?value.trim():'';

export function mountGift(root,config,host={}){
  const life=storyLifetime(),{signal}=life,on=life.listen,$=id=>root.getElementById(id);
  const story=$('rain-story'),glass=$('heart-glass'),envelope=$('envelope'),gallery=$('gallery');
  const motion=matchMedia('(prefers-reduced-motion: reduce)'),portrait=matchMedia('(orientation: portrait)');
  const rain=movingRain($('rain')),cloth=satinCloth($('cloth'),$('pull-ribbon'));
  const outline=heartSamples(root.querySelector('#heart-guide path'));
  let samples=outline;
  const paper=envelopePaper($('pull-paper'),story);
  const sender=usable(config.sender),recipient=usable(config.recipient),names={sender,recipient};
  const photos=config.photos??[];
  const female=config.gender==='female',speakerFemale=config.senderGender==='female';
  const say=(femaleText,maleText)=>female?femaleText:maleText;
  const set=(id,value)=>{$(id).textContent=value;};
  const focus=id=>$(id).focus({preventScroll:true});
  const audioRecovery=giftAudioRecovery(root,signal);
  const player=createAudioController(config.music,config.startSecond,audioRecovery.update,{youtubeContainer:$('song')});
  audioRecovery.bind(player);
  host.entry?.attachAudio(player);
  let scene='waiting',step='ribbon',trace=heartTrace(samples,outline),drawing,keyboardIndex=0,highlight=0,fogDirty=false;
  let drawnHeart;
  let frame,last,clock=0,animation,ink,readPane,propsReady,memoryReady,dragPaint;
  let drag,clothState={p:0,x:0,y:0},pull=0,changing=false,preparing=false,roomImage;
  let photoIndex=0,swipe,loadedPhotos=[],photoLife;

  set('intro-title',say('تدرين؟ مرات المطر يرجّع ببالنا أشخاص...','تدري؟ مرات المطر يرجّع ببالنا أشخاص...'));
  set('intro-subtitle',say('واليوم، أكو شخص تذكّرج.','واليوم، أكو شخص تذكّرك.'));
  set('draw-title',giftSceneCopy('fog',config.gender));
  set('recipient-line',say('لأنج مو مجرد شخص عابر بالذاكرة.','لأنك مو مجرد شخص عابر بالذاكرة.'));
  set('show-sender',say('تدرين منو تذكّرج؟','تدري منو تذكّرك؟'));
  set('sender-line',(speakerFemale?'عندها':'عنده')+' حجي يمكن المطر يعرفه أكثر '+say('منج.','منك.'));
  set('go-to-ribbon',say('افتحي الرسالة','افتح الرسالة'));
  set('ribbon-line',speakerFemale?'فخلّته رسالة.':'فخلّاه رسالة.');
  set('letter-to',label(recipient,'إلى '));set('signature',label(sender,'من '));
  $('letter-to').hidden=!recipient;$('signature').hidden=!sender;
  $('recipient').setAttribute('aria-label',recipient);$('sender').setAttribute('aria-label',sender);
  $('draw').setAttribute('aria-label',giftSceneCopy('fog',config.gender));
  set('swipe-label',say('اسحبي الصور','اسحب الصور'));set('ending-line',say('كل ما اشتقتي، ارجعي لهنا.','كل ما اشتقت، ارجع لهنا.'));
  set('save','احفظ الذكرى');

  function queue(){
    if(frame===undefined&&!document.hidden&&!signal.aborted)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=undefined;
    clock+=last===undefined?0:Math.min(50,now-last);last=now;
    dragPaint?.();
    dragPaint=undefined;
    if(fogDirty){fogDirty=false;redrawHeart();}
    if(animation){
      const current=animation,p=clamp((clock-current.start)/current.duration);
      current.paint(p);
      if(p===1){animation=undefined;current.done?.();}
    }
    if(ink){
      const p=clamp((clock-ink.start)/ink.duration);ink.paint(p);
      if(p===1)ink=undefined;
    }
    rain.paint(clock,motion.matches,scene==='06'?.58:1);
    if(scene!=='waiting'&&(!motion.matches||animation||ink))queue();else last=undefined;
  }
  function animate(duration,paint,done){
    const time=motion.matches?20:duration;
    animation={start:clock,duration:time,paint,done};queue();
  }
  function ease(t){return 1-(1-t)**3;}
  function focusNext(id){
    if(story.matches(':focus-within'))focus(id);
  }
  function recalcName(target,animateName=false){
    if(target==='recipient'){
      const style=$('recipient').style;
      if(drawnHeart){style.left=(glass.offsetLeft+(drawnHeart.left+drawnHeart.width/2)*glass.clientWidth)+'px';style.top=(glass.offsetTop+(drawnHeart.top+drawnHeart.height*.52)*glass.clientHeight)+'px';style.width=Math.min(story.clientWidth*.68,drawnHeart.width*glass.clientWidth*.65)+'px';style.height=Math.max(34,drawnHeart.height*glass.clientHeight*.28)+'px';style.translate='-50% -50%';}
      else for(const key of ['left','top','width','height','translate'])style.removeProperty(key);
    }
    const text=target==='recipient'?recipient:sender;
    const paint=nameParticles($(target),text);
    if(!paint)return;
    if(animateName){
      ink={paint,start:clock,duration:motion.matches?20:1110};queue();
    }else paint(1);
  }
  function change(next){
    ink=undefined;scene=next;story.dataset.scene=next;
    for(const [code,id] of Object.entries(panels))$(id).hidden=code!==next;
    glass.hidden=!['02','03','04'].includes(next);$('draw').hidden=next!=='02'||changing;
    $('recipient').hidden=next!=='03'||!recipient;
    envelope.hidden=!['04','05','06'].includes(next);$('loose').hidden=!['06','07'].includes(next);
    $('pull-ribbon').hidden=next!=='05'||step!=='ribbon';
    $('pull-paper').hidden=next!=='05'||!['open','paper'].includes(step);
    if(next==='02'){drawnHeart=undefined;$('drawing-fallback').hidden=true;layoutGlass();}else redrawHeart();
    if(next==='03')recalcName('recipient',true);
    if(next==='04')recalcName('sender',true);
    if(next==='03'||next==='04')prepareEnvelope();
    queue();
  }
  function start(){if(scene==='waiting')change('02');}
  function beginReplay(){
    if(scene!=='08')return;
    memory.close();trace=heartTrace(samples,outline);keyboardIndex=0;highlight=0;changing=false;drag=drawing=swipe=undefined;
    step='ribbon';envelope.dataset.step=step;pull=0;clothState={p:0,x:0,y:0};paintCloth(clothState);
    paper.reset();
    $('wrapped').hidden=false;$('cloth').hidden=true;$('recipient').getContext('2d').clearRect(0,0,$('recipient').width,$('recipient').height);
    photoIndex=0;$('photos').replaceChildren();releasePhotos();change('02');focusNext('draw');
  }
  function layoutGlass(){
    if(!roomImage)return;
    const w=story.clientWidth,h=story.clientHeight,zoom=1.065;
    const box=windowGlass(w,h,roomImage.naturalWidth,roomImage.naturalHeight,portrait.matches);
    const x=Math.max(0,(box.x-w/2)*zoom+w/2),y=Math.max(0,(box.y-h/2)*zoom+h/2);
    const right=Math.min(w,(box.x+box.width-w/2)*zoom+w/2),bottom=Math.min(h,(box.y+box.height-h/2)*zoom+h/2);
    const width=Math.max(1,right-x),height=Math.max(1,bottom-y);
    Object.assign(glass.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
    const guideWidth=Math.min(width*.69,height*.65,445),guideHeight=guideWidth*.85;
    samples=outline.map(({x,y})=>({x:.5+(x-.5)*guideWidth/width,y:.62+(y-.5)*guideHeight/height}));
    trace.setGuide(samples,width,height);
    redrawHeart();
  }
  function redrawHeart(){if(!glass.hidden)paintFog($('heart'),trace,samples,false,highlight);}
  on($('clear-drawing'),'click',()=>{
    if(scene!=='02'||changing||drawing!==undefined)return;
    changing=true;const fog=$('heart');
    animate(240,p=>{fog.style.opacity=String(1-p);},()=>{
      trace=heartTrace(samples,outline);keyboardIndex=0;$('drawing-fallback').hidden=true;redrawHeart();
      animate(420,p=>{fog.style.opacity=String(p);},()=>{fog.style.opacity='';changing=false;focusNext('draw');});
    });
  });
  function markPoint(event,rect){
    trace.add({x:clamp((event.clientX-rect.left)/rect.width),y:clamp((event.clientY-rect.top)/rect.height)},rect.width,rect.height);
  }
  function doneHeart(fallback=false){
    if(changing||scene!=='02')return;
    if(!fallback&&!trace.finished(glass.clientWidth,glass.clientHeight)){
      if(trace.strokes.reduce((total,stroke)=>total+stroke.length,0)>=12)$('drawing-fallback').hidden=false;
      return;
    }
    drawnHeart=fallback?undefined:trace.match(glass.clientWidth,glass.clientHeight);
    changing=true;
    animate(590,p=>{highlight=Math.sin(p*Math.PI)*.82;redrawHeart();},()=>{
      highlight=.22;changing=false;change('03');focusNext('show-sender');
    });
  }
  on($('drawing-fallback'),'click',()=>{if(!$('drawing-fallback').hidden)doneHeart(true);});
  function stopDrawing(event){
    if(drawing!==event.pointerId)return;
    if(event.type==='pointerup'){
      const rect=$('draw').getBoundingClientRect();markPoint(event,rect);redrawHeart();
    }
    drawing=undefined;trace.release();
    if(event.type==='pointerup')doneHeart();
  }
  on($('draw'),'pointerdown',event=>{
    if(drawing!==undefined||changing||event.button!==0)return;
    event.preventDefault();drawing=event.pointerId;trace.begin();
    $('draw').setPointerCapture(drawing);markPoint(event,$('draw').getBoundingClientRect());redrawHeart();
  });
  on(window,'pointermove',event=>{
    if(event.pointerId!==drawing)return;
    const rect=$('draw').getBoundingClientRect(),steps=event.getCoalescedEvents?.();
    for(const point of steps?.length?steps:[event])markPoint(point,rect);
    fogDirty=true;queue();
  },{capture:true});
  for(const name of ['pointerup','pointercancel'])on(window,name,stopDrawing,{capture:true});
  on(window,'blur',()=>{if(drawing!==undefined)stopDrawing({pointerId:drawing,type:'pointercancel'});});
  on($('draw'),'keydown',event=>{
    if(scene!=='02'||changing||drawing!==undefined||!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Enter',' '].includes(event.key))return;
    event.preventDefault();
    const direction=['ArrowLeft','ArrowUp'].includes(event.key)?-1:1,rect=$('draw').getBoundingClientRect();
    trace.begin();
    for(let i=0;i<14;i++){
      trace.add(samples[keyboardIndex],rect.width,rect.height);
      keyboardIndex=(keyboardIndex+direction+samples.length)%samples.length;
    }
    trace.release();redrawHeart();doneHeart();
  });

  function paintCloth(value){
    clothState=value;envelope.dataset.pulling=String(value.p);
    cloth.paint(value.p,value.x,value.y);
    const amount=clamp(value.p*14);
    $('wrapped').style.opacity=String(1-amount);$('cloth').style.opacity=String(amount);
  }
  function animateCloth(target,duration,done){
    const from=clothState;
    animate(duration,p=>{
      const t=ease(p);
      paintCloth({p:from.p+(target.p-from.p)*t,x:from.x+(target.x-from.x)*t,y:from.y+(target.y-from.y)*t});
    },done);
  }
  function setStep(next){
    envelope.dataset.step=step=next;
    $('ribbon-heading').hidden=next!=='ribbon';
    $('pull-paper').disabled=next!=='paper';
    $('pull-ribbon').hidden=next!=='ribbon';
    $('pull-paper').hidden=!['open','paper'].includes(next);
    const target=next==='paper'?'pull-paper':'pull-ribbon';
    const text=giftSceneCopy(next==='paper'?'paper':'ribbon',config.gender);
    $('gesture-cue').hidden=!['ribbon','paper'].includes(next);set('gesture-label',text);
    $(target).setAttribute('aria-label',text);
  }
  function startRibbon(){
    if(scene!=='04'||changing)return;
    changing=true;
    void prepareEnvelope().then(()=>{if(signal.aborted)return;changing=false;setStep('ribbon');change('05');focusNext('pull-ribbon');},()=>{
      if(!signal.aborted){changing=false;$('retry').hidden=false;}
    });
  }
  function finishRibbon(){
    changing=true;
    animateCloth({p:1,x:clothState.x+21,y:clothState.y+10},495,()=>{
      $('cloth').hidden=true;$('wrapped').hidden=true;
      $('loose').hidden=false;setStep('open');
      animate(810,()=>{},()=>{
        changing=false;setStep('paper');paper.measure();focusNext('pull-paper');
      });
    });
  }
  function paintPaper(value){
    pull=value;paper.move(value);
  }
  function finishPaper(){
    changing=true;const initial=pull;
    if(!photos.length)prepareMemory();
    animate(500,p=>paintPaper(initial+(1-initial)*ease(p)),()=>{
      changing=false;setStep('finished');change('06');
      fitLetterNames();
      readPane=mountMessagePages($('message'),config.message,{
        signature:$('signature'),actions:[$('finish-letter')],...launchLetterPacing,interval:36,maxDuration:15000,wait:true,
        transition:'paper',nextLabel:say('كمّلي القراءة','كمّل القراءة'),
        onStateChange(complete){$('finish-letter').disabled=!complete;},
      });
      $('pages').append(root.querySelector('.gift-message-nav'));
      animate(720,()=>{},()=>{readPane?.start();focusNext('message');});
    });
  }
  function travel(event,kind){
    if(kind==='paper')return clamp(Math.min(envelope.clientHeight*.51,event.clientY*.65),44,175);
    const right=story.clientWidth-event.clientX;
    return clamp(Math.min(envelope.clientWidth*.19,Math.max(0,right-8)*.72),28,155);
  }
  function startDrag(event,kind){
    if(scene!=='05'||step!==kind||changing||drag||event.button!==0)return;
    event.preventDefault();
    if(kind==='paper')paper.measure();
    drag={id:event.pointerId,kind,x:event.clientX,y:event.clientY,length:travel(event,kind),p:0};
    envelope.setPointerCapture(event.pointerId);
  }
  function moveDrag(event,immediate=false){
    if(drag?.id!==event.pointerId)return;
    const x=event.clientX-drag.x,y=event.clientY-drag.y;
    const kind=drag.kind,p=clamp((kind==='paper'?-y:Math.max(0,x)+Math.max(0,y)*.72)/drag.length);
    drag.p=p;
    dragPaint=kind==='paper'?()=>paintPaper(p):()=>paintCloth({p:Math.min(.94,p),x,y});
    if(immediate){dragPaint();dragPaint=undefined;}else queue();
  }
  function releaseDrag(event){
    if(drag?.id!==event.pointerId)return;
    if(event.type==='pointerup'){
      const progress=drag.p,previousPaint=dragPaint,previous=clothState,previousPull=pull;
      moveDrag(event,true);
      if(drag.p<progress){
        drag.p=progress;
        if(previousPaint)previousPaint();
        else if(drag.kind==='paper')paintPaper(previousPull);else paintCloth(previous);
      }
    }
    dragPaint=undefined;
    const {kind,p}=drag;drag=undefined;
    if(event.type==='pointerup'&&p>=.92){if(kind==='paper')finishPaper();else finishRibbon();return;}
    changing=true;
    envelope.dataset.returning='';
    const restored=()=>{changing=false;delete envelope.dataset.returning;};
    if(kind==='paper')animate(465,t=>paintPaper(p*(1-ease(t))),restored);
    else animateCloth({p:0,x:0,y:0},520,restored);
  }
  for(const [id,kind] of [['pull-ribbon','ribbon'],['pull-paper','paper']]){
    const node=$(id);
    on(node,'pointerdown',event=>startDrag(event,kind));
    on(node,'click',event=>{
      if(event.detail||scene!=='05'||step!==kind||changing||drag)return;
      if(kind==='paper')finishPaper();else finishRibbon();
    });
  }
  on(window,'pointermove',moveDrag,{capture:true});
  for(const type of ['pointerup','pointercancel'])on(window,type,releaseDrag,{capture:true});
  on(window,'blur',()=>{if(drag)releaseDrag({pointerId:drag.id,type:'pointercancel'});});

  function fitLetterNames(){
    if(scene!=='06')return;
    for(const id of ['letter-to','signature']){
      const element=$(id);if(element.hidden)continue;
      const cap=element.parentElement.clientHeight;
      element.style.fontSize='';
      let size=parseFloat(getComputedStyle(element).fontSize);
      while(size>8&&(element.offsetHeight>cap||element.scrollWidth>element.clientWidth+1)){
        size-=.65;element.style.fontSize=size+'px';
      }
    }
  }
  function releasePhotos(){
    photoLife?.abort();photoLife=undefined;
    loadedPhotos.forEach(({image})=>image?.removeAttribute('src'));loadedPhotos=[];
  }
  const framePhoto=()=>asset('photo_frame');
  function newPhoto(index){
    const slot=document.createElement('figure');slot.className='photo';
    const art=document.createElement('div');art.className='photo-art';
    const frame=document.createElement('img');frame.alt='';frame.className='photo-frame';frame.src=framePhoto();
    const status=document.createElement('div');status.className='photo-loading';status.textContent='جارٍ تحميل الصورة…';
    const retry=document.createElement('button');retry.type='button';retry.className='photo-retry';retry.textContent='إعادة تحميل الصورة';retry.hidden=true;
    art.append(status,frame,retry);slot.append(art);
    slot.style.setProperty('--index',index);
    const record={slot,art,status,retry,loading:false,image:undefined};
    retry.addEventListener('click',()=>void loadPhoto(index),{signal:photoLife.signal});
    return record;
  }
  async function loadPhoto(index){
    const photo=loadedPhotos[index],abort=photoLife;
    if(!photo||photo.image||photo.loading)return;
    photo.loading=true;photo.retry.hidden=true;photo.status.hidden=false;
    try{
      const image=await keepsakeImage(photos[index].src,abort.signal);
      if(abort.signal.aborted)return;
      image.className='photo-image';image.alt=photos[index].alt||'صورة الهدية '+(index+1);
      photo.image=image;photo.art.prepend(image);photo.status.hidden=true;
    }catch{if(!abort.signal.aborted){photo.retry.hidden=false;photo.status.hidden=true;}}
    finally{photo.loading=false;}
  }
  function alignPhotos(){
    const dots=$('dots');
    if(photos.length>9){dots.textContent=(photoIndex+1)+' / '+photos.length;dots.classList.add('photo-count');}
    else for(const [i,dot] of [...dots.children].entries())dot.setAttribute('aria-current',String(i===photoIndex));
    for(const [i,{slot}] of loadedPhotos.entries()){
      const d=i-photoIndex;slot.style.setProperty('--offset',clamp(d,-2,2));
      slot.style.setProperty('--photo-scale',d?.83:1);
      slot.style.setProperty('--photo-angle',clamp(d,-1,1)*-9+'deg');
      slot.style.zIndex=d===0?'2':'1';slot.style.opacity=Math.abs(d)>1?'0':'1';slot.inert=d!==0;
      slot.setAttribute('aria-hidden',String(d!==0));
      if(Math.abs(d)<=1)void loadPhoto(i);
    }
  }
  function toAlbum(){
    photoLife=new AbortController();const p=$('photos'),dots=$('dots');p.replaceChildren();dots.replaceChildren();
    loadedPhotos=photos.map((_,index)=>newPhoto(index));p.append(...loadedPhotos.map(item=>item.slot));
    dots.classList.remove('photo-count');
    if(photos.length>1&&photos.length<=9)photos.forEach((_,i)=>{
      const dot=document.createElement('button');dot.type='button';dot.setAttribute('aria-label','الصورة '+(i+1));
      dot.addEventListener('click',()=>{photoIndex=i;alignPhotos();},{signal:photoLife.signal});dots.append(dot);
    });
    photoIndex=photos.length>2?1:0;$('album-tools').hidden=photos.length===1;
    change('07');alignPhotos();focusNext('gallery');
  }
  function stepPhoto(direction){photoIndex=clamp(photoIndex+direction,0,photos.length-1);alignPhotos();}
  on(gallery,'pointerdown',event=>{
    if(scene!=='07'||photos.length<2||event.button!==0||event.target.closest('button'))return;
    swipe={id:event.pointerId,x:event.clientX,delta:0};gallery.setPointerCapture(event.pointerId);
    gallery.dataset.dragging='';
  });
  on(gallery,'pointermove',event=>{
    if(swipe?.id!==event.pointerId)return;
    swipe.delta=event.clientX-swipe.x;
    const max=gallery.clientWidth*.43;
    $('photos').style.setProperty('--drag',clamp(swipe.delta,-max,max)+'px');
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(gallery,type,event=>{
    if(swipe?.id!==event.pointerId)return;
    const delta=type==='pointerup'?event.clientX-swipe.x:swipe.delta;
    swipe=undefined;delete gallery.dataset.dragging;
    $('photos').style.removeProperty('--drag');
    if(type==='pointerup'&&Math.abs(delta)>clamp(gallery.clientWidth*.13,40,120))stepPhoto(-Math.sign(delta));
  });
  on(gallery,'keydown',event=>{
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    event.preventDefault();stepPhoto(event.key==='ArrowRight'?1:-1);
  });

  async function ending(){
    if(!['06','07'].includes(scene)||changing)return;
    changing=true;
    try{
      const assets=await prepareMemory();
      if(signal.aborted)return;
      readPane?.dispose();readPane=undefined;releasePhotos();
      $('memory').setAttribute('aria-label',[recipient,label(sender,'من '),'من أمنية إلى ذكرى'].filter(Boolean).join('، '));
      drawMemory($('memory'),assets,trace.strokes,names,false);
      change('08');focusNext('save');
    }catch{if(!signal.aborted)$('retry').hidden=false;}
    finally{changing=false;}
  }
  const memory=mountSharedMemory(root,config,{signal,edition:'post05',name:'OOMNIA-Rain',kind:'rain',async paint(canvas,personal){
    drawMemory(canvas,await prepareMemory(),trace.strokes,personal?names:undefined,true);
  }});
  on($('replay'),'click',beginReplay);
  on($('show-sender'),'click',()=>{if(scene==='03'){change('04');focusNext('go-to-ribbon');}});
  $('sender-envelope-image').src=asset('envelope_closed');
  on($('sender-envelope'),'click',startRibbon);
  on($('go-to-ribbon'),'click',startRibbon);
  on(envelope,'click',event=>{if(scene==='04'&&!event.target.closest('button'))startRibbon();});
  on($('finish-letter'),'click',()=>{
    if(scene!=='06'||$('finish-letter').disabled)return;
    if(photos.length){readPane?.dispose();readPane=undefined;toAlbum();}else void ending();
  });
  on($('finish-album'),'click',()=>void ending());
  on(story,'click',event=>{if(scene!=='waiting'&&event.isTrusted&&player.state==='blocked')player.play();},{capture:true});

  const backgroundName=()=>portrait.matches?'window_portrait':'window_wide';
  let backgroundRequest=0;
  async function backdrop(){
    const request=++backgroundRequest,key=backgroundName();
    const image=await keepsakeImage(asset(key),signal);
    if(signal.aborted||backgroundRequest!==request)return;
    roomImage=image;$('window').src=image.src;rain.resize(image,key==='window_portrait');layoutGlass();queue();
  }
  function backdropChanging(){
    void backdrop().catch(()=>{if(!signal.aborted&&!roomImage)$('retry').hidden=false;});
  }
  on(portrait,'change',backdropChanging);
  let measuredWidth=0,measuredHeight=0;
  const resize=new ResizeObserver(()=>{
    const width=story.clientWidth,height=story.clientHeight;
    if(width===measuredWidth&&height===measuredHeight)return;
    measuredWidth=width;measuredHeight=height;
    if(roomImage)rain.resize(roomImage,roomImage.src.includes('portrait'));
    if(drag)releaseDrag({pointerId:drag.id,type:'pointercancel'});
    if(drawing!==undefined)stopDrawing({pointerId:drawing,type:'pointercancel'});
    layoutGlass();
    if(scene==='03'||scene==='04'){
      const target=scene==='03'?'recipient':'sender';
      if(ink){
        const paint=nameParticles($(target),target==='recipient'?recipient:sender);
        if(paint)ink.paint=paint;
      }else recalcName(target);
    }
    if(step==='paper'&&scene==='05'){paper.measure();paintPaper(pull);}
    if(step==='ribbon'&&scene==='05')paintCloth(clothState);
    fitLetterNames();queue();
  });
  resize.observe(story);
  on(document,'visibilitychange',()=>{
    story.toggleAttribute('data-inactive',document.hidden);
    if(document.hidden){cancelAnimationFrame(frame);frame=last=undefined;}else queue();
  });
  on(motion,'change',queue);
  const assets=sceneAssets(signal);
  function prepareEnvelope(){
    if(propsReady)return propsReady;
    for(const [id,name] of Object.entries(props))$(id).src=asset(name);
    const ribbon=$('wrapped');
    propsReady=assets.decode(Object.keys(props).map($))
      .then(()=>{if(!signal.aborted)cloth.prepare(ribbon);}).catch(error=>{propsReady=undefined;throw error;});
    propsReady.catch(()=>{});
    return propsReady;
  }
  function prepareMemory(){
    if(!memoryReady){memoryReady=loadMemory(signal);memoryReady.catch(()=>{});}
    return memoryReady;
  }
  async function preload(){
    if(preparing)return;preparing=true;$('retry').hidden=true;
    try{
      await Promise.all([backdrop(),...['400 24px RainNaskh','700 26px RainNaskh'].map(font=>document.fonts.load(font,'أمنية'))]);
      void prepareEnvelope().catch(()=>{});
      assets.warm([asset('letter_blank'),framePhoto()]);
      if(signal.aborted)return;
      void keepsakeImage(asset('droplet_atlas'),signal).then(atlas=>{if(!signal.aborted){rain.prepare(atlas);queue();}}).catch(()=>{});
      if(host.entry){host.entry.progress(.84);host.entry.ready(start,()=>focus('draw'));}
      else {void player.prepare();start();}
    }catch{
      if(!signal.aborted){if(host.entry)host.entry.fail('assets');else $('retry').hidden=false;}
    }finally{preparing=false;}
  }
  on($('retry-assets'),'click',()=>{
    $('retry').hidden=true;
    if(scene==='waiting')void preload();
    else if(scene==='04'){propsReady=undefined;startRibbon();}
    else if(['06','07'].includes(scene)){memoryReady=undefined;void ending();}
  });
 mountSharedGift(root,$('rain-story'),'rain','#ribbon-heading span,.scene :is(h1,p):not(#message)',signal,{interval:47,maxDuration:9500});
  void preload();
  return ()=>{
    life.dispose();resize.disconnect();cancelAnimationFrame(frame);memory.close();releasePhotos();readPane?.dispose();player.dispose();
  };
}
