import {bounded,createAudioController} from '/theme-runtime/runtime.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {keepsakeImage,keepsakePng} from '/theme-runtime/keepsake-output.js';
import {copy} from './copy.js';
import {asset,object,loadFonts,makeConfetti,makeMemory,publicMemory} from './art.js';
import {segmentHits,ribbonProgress,photoStep} from './gestures.js';
import {satinTail} from './satin.js';

const neutral={
  '01.surprise':'أكو مفاجأة بانتظارك.', '01.switch':'تشغيل الضو',
  '02.greeting':'كل عام بخير!', '02.approach':'القرب من الكيكة',
  '03.reveal':'وهذا يومك.', '03.wish':'وقت الأمنية',
  '04.wish':'هسه وقت الأمنية...', '04.privacy':'الأمنية تبقى سرّ.', '04.candles':'لمسة على الشموع',
  '05.reveal':'أكو شخص ما نسى هاليوم...', '05.pull':'سحب الشريط',
  '07.swipe':'سحب الصور', '08.cardGreeting':'كل عام بخير',
  '08.cardWish':'أتمنى الأيام الجاية كلها فرح.', '08.save':'حفظ الذكرى',
};
const scenes={lighting:'entry',approaching:'celebration',cake:'cake-scene',dimming:'cake-scene',candles:'cake-scene',relight:'cake-scene',box:'box-scene',opening:'box-scene'};
const clean=(value)=>typeof value==='string'?value.trim():'';
const boxAssets={'.wrapped':'gift_box_wrapped','.bare':'gift_box_bare','.lid':'gift_box_bare','.opening-box':'gift_box_open',
  '.ribbon-strap':'ribbon_assembly','.ribbon-bow':'ribbon_assembly',
  '.loose':'ribbon_loose','.rising-paper':'birthday_letter_blank'};

export function mountGift(root,config,host={}){
  const lifetime=new AbortController(),{signal}=lifetime;
  const $=(id)=>root.getElementById(id);
  const on=(element,name,handler,options)=>element.addEventListener(name,handler,{...options,signal});
  const gift=$('birthday'),box=$('box'),album=$('album');
  const satin=satinTail($('satin'));
  const panels=[...root.querySelectorAll('.scene')],motion=matchMedia('(prefers-reduced-motion: reduce)');
  const confetti=makeConfetti($('particles'));
  const recipient=clean(config.recipient),sender=clean(config.sender),photos=config.photos??[];
  const gender=['female','male'].includes(config.gender)?config.gender:'neutral';
  function text(key){
    const [stage,field]=key.split('.'),value=copy[stage][field];
    return gender==='neutral'&&neutral[key]?neutral[key]:value[gender==='neutral'?'male':gender];
  }
  const memoryOptions={recipient,sender,greeting:text('08.cardGreeting'),closing:text('08.cardWish'),personal:true};
  root.querySelectorAll('[data-copy]').forEach(node=>{node.textContent=text(node.dataset.copy);});
  $('sender').textContent=sender;$('sender').hidden=!sender;
  $('letter-to').textContent=recipient?'إلى '+recipient:'';$('letter-to').hidden=!recipient;
  $('signature').textContent=sender?'من '+sender:'';$('signature').hidden=!sender;
  const ink=$('cake-name').firstElementChild;ink.textContent=recipient;
  $('memory').setAttribute('aria-label',[memoryOptions.greeting,recipient,sender&&'من '+sender,memoryOptions.closing].filter(Boolean).join('، '));

  function assign(selector,name){root.querySelectorAll(selector).forEach(img=>img.src=object(name));}
  const player=createAudioController(config.music,config.startSecond,undefined,{youtubeContainer:$('song')});
  host.entry?.attachAudio(player);

  let phase='waiting',time=0,last,frame,timer,preparing=false;
  let pager,photoJob,memoryJob,ownPng,safePng;
  let candleStroke,drag,swipe,index=0,photoEntrance=false,ribbonReturning=false;
  let cloth={x:0,y:0,p:0,fall:0},clothMotion;
  let photoTurning=false;
  const candleButtons=Array.from({length:5},(_,i)=>{
    const button=document.createElement('button');button.type='button';button.className='candle';button.style.setProperty('--i',i);
    button.setAttribute('aria-label','إطفاء الشمعة '+(i+1));button.innerHTML='<i class="stem" aria-hidden="true"></i><span class="wick" aria-hidden="true"><i class="flame"></i><i class="smoke"></i></span>';
    $('candles').append(button);return button;
  });
  const candleOffAt=new Map();
  const actions=[];

  function focus(element){element?.focus({preventScroll:true});}
  function say(message){
    clearTimeout(timer);$('status').textContent=message;$('status').hidden=!message;
    if(message)timer=setTimeout(()=>{$('status').hidden=true;},4500);
  }
  function show(next){
    phase=next;gift.dataset.scene=next;
    const visible=next==='untying'?'box-scene':scenes[next]??next;
    panels.forEach(panel=>{panel.hidden=panel.id!==visible;});
    $('table-props').hidden=!['box','untying','opening','letter','photos','ending'].includes(next);
    $('table-props').dataset.closed=String(['box','untying','opening'].includes(next));
    const canExtinguish=next==='candles';
    for(const candle of candleButtons)candle.tabIndex=canExtinguish&&candle.dataset.light==='lit'?0:-1;
    updateSizes();
  }
  function queue(){
    if(frame===undefined&&!document.hidden&&!signal.aborted)frame=requestAnimationFrame(tick);
  }
  function after(delay,callback){
    actions.push({at:time+(motion.matches?30:delay),callback});queue();
  }
  function particles(count){
    if(!motion.matches){confetti.burst(time,gift.clientWidth*.5,gift.clientHeight*.31,count);queue();}
  }
  function tick(now){
    frame=undefined;
    time+=last===undefined?0:Math.min(50,now-last);last=now;
    for(let i=actions.length-1;i>=0;i--){
      if(actions[i].at>time)continue;
      const {callback}=actions.splice(i,1)[0];callback();
    }
    for(const [candle,at] of candleOffAt){
      if(time>=at){candle.dataset.light='off';candleOffAt.delete(candle);}
    }
    if(clothMotion){
      const {from,to,started,duration}=clothMotion,t=Math.min(1,(time-started)/duration),ease=1-(1-t)**3;
      paintCloth(Object.fromEntries(Object.keys(from).map(key=>[key,from[key]+(to[key]-from[key])*ease])));
      if(t===1)clothMotion=undefined;
    }
    if(confetti.draw(time)||actions.length||candleOffAt.size||clothMotion)queue();else last=undefined;
  }

  function fitText(node,limit,min,maxLines){
    node.style.fontSize='';
    const preferred=parseFloat(getComputedStyle(node).fontSize);
    if(!node.isConnected||!node.offsetWidth||!Number.isFinite(preferred)||!node.textContent)return;
    const fits=()=>{
      const line=parseFloat(getComputedStyle(node).lineHeight);
      return node.scrollHeight<=Math.min(limit,line*maxLines+2)&&node.scrollWidth<=node.clientWidth+1;
    };
    if(fits())return;
    let low=min,high=preferred;
    while(high-low>.25){
      const middle=(low+high)/2;node.style.fontSize=middle+'px';
      if(fits())low=middle;else high=middle;
    }
    node.style.fontSize=low+'px';
  }
  function updateSizes(){
    if(box.clientWidth){satin.resize(box.clientWidth,box.clientHeight);satin.draw(cloth.x,cloth.y,cloth.p,cloth.fall);}
    if(!$('cake-scene').hidden){
      ink.style.fontSize=Math.min(gift.clientHeight*.115,gift.clientWidth*.19)+'px';
      const bounds=$('cake-name');
      let size=parseFloat(ink.style.fontSize);
      while(size>7&&(ink.offsetHeight>bounds.clientHeight||ink.scrollWidth>ink.clientWidth+1)){
        size-=1;ink.style.fontSize=size+'px';
      }
    }
    if(!$('box-scene').hidden)fitText($('sender'),gift.clientHeight*.18,13,3);
    if(!$('letter').hidden){
      fitText($('letter-to'),gift.clientHeight*.105,8,2);
      fitText($('signature'),gift.clientHeight*.09,8,2);
    }
  }
  function resize(){
    confetti.resize(gift.clientWidth,gift.clientHeight);
    if(candleStroke){candleStroke.x=undefined;candleStroke.y=undefined;}
    if(drag){drag.x=drag.lastX;drag.y=drag.lastY;drag.base=drag.progress;drag.travel=ribbonTravel(drag.lastX);}
    if(swipe){swipe.x=swipe.lastX;swipe.distance=0;album.style.setProperty('--swipe','0px');}
  }
  function begin(){
    actions.length=0;candleOffAt.clear();confetti.reset();candleStroke=undefined;
    pager?.dispose();pager=undefined;photoJob?.abort();memoryJob?.abort();ownPng=safePng=undefined;
    photoEntrance=photoTurning=false;index=0;drag=swipe=undefined;ribbonReturning=false;clothMotion=undefined;paintCloth({x:0,y:0,p:0,fall:0});
    for(const button of candleButtons){button.dataset.light='lit';button.disabled=false;}
    for(const id of ['switch','approach','wish','tail','replay'])$(id).disabled=false;
    delete box.dataset.pulling;delete box.dataset.return;box.style.setProperty('--pull','0');
    delete gift.dataset.darkStart;delete album.dataset.dragging;delete album.dataset.entrance;
    album.style.setProperty('--swipe','0px');album.style.setProperty('--turn','0deg');
    $('share-options').hidden=true;$('personal').checked=false;
    $('cake-intro').hidden=false;$('wish-intro').hidden=true;$('candle-hint').hidden=true;$('wish').hidden=true;
    ink.parentElement.classList.remove('reveal');say('');
    show('entry');focus($('switch'));
  }

  on($('switch'),'click',()=>{
    if(phase!=='entry')return;
    $('switch').disabled=true;gift.dataset.darkStart='';show('lighting');
    after(230,()=>{delete gift.dataset.darkStart;});
    after(1140,()=>{show('celebration');focus($('approach'));particles(34);});
  });
  on($('approach'),'click',()=>{
    if(phase!=='celebration')return;
    $('approach').disabled=true;show('approaching');
    after(975,()=>{
      show('cake');ink.parentElement.classList.add('reveal');
      after(1240,()=>{$('wish').hidden=false;focus($('wish'));});
    });
  });
  on($('wish'),'click',()=>{
    if(phase!=='cake'||$('wish').hidden)return;
    $('wish').hidden=true;$('cake-intro').hidden=true;$('wish-intro').hidden=false;$('candle-hint').hidden=false;
    show('dimming');after(650,()=>{show('candles');focus(candleButtons[0]);});
  });

  function extinguish(candle){
    if(phase!=='candles'||candle.dataset.light!=='lit')return;
    candle.dataset.light='extinguishing';candle.tabIndex=-1;
    candleOffAt.set(candle,time+(motion.matches?30:155));queue();
    if(!candleButtons.every(button=>button.dataset.light!=='lit'))return;
    phase='relight-pending';
    after(550,()=>{
      show('relight');particles(28);
      after(770,()=>{show('box');focus($('tail'));});
    });
  }
  for(const [i,candle] of candleButtons.entries()){
    on(candle,'click',event=>{
      if(event.detail!==0)return;
      extinguish(candle);
      const next=[...candleButtons.slice(i+1),...candleButtons.slice(0,i)].find(button=>button.dataset.light==='lit');
      if(next)focus(next);
    });
    on(candle,'pointerdown',event=>{
      if(phase!=='candles'||event.button!==0||candleStroke)return;
      candleStroke={id:event.pointerId,x:event.clientX,y:event.clientY};
      $('candles').setPointerCapture(event.pointerId);
      const closest=candleButtons.reduce((best,item)=>Math.abs(event.clientX-item.getBoundingClientRect().left-22)<Math.abs(event.clientX-best.getBoundingClientRect().left-22)?item:best);
      extinguish(closest);
    });
  }
  on($('candles'),'pointermove',event=>{
    if(phase!=='candles'||event.pointerId!==candleStroke?.id)return;
    const {clientX:x,clientY:y}=event;
    for(const candle of candleButtons){
      const r=candle.getBoundingClientRect(),width=Math.min(19,Math.abs(candleButtons[1].getBoundingClientRect().left-candleButtons[0].getBoundingClientRect().left)*.44);
      if(segmentHits(candleStroke.x??x,candleStroke.y??y,x,y,{left:r.left+22-width,right:r.left+22+width,top:r.top,bottom:r.bottom}))extinguish(candle);
    }
    candleStroke={id:event.pointerId,x,y};
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on($('candles'),type,event=>{
    if(event.pointerId===candleStroke?.id)candleStroke=undefined;
  });

  function ribbonTravel(x){
    const remaining=gift.getBoundingClientRect().right-x;
    return Math.max(44,Math.min(box.clientWidth*.29,gift.clientWidth*.245,remaining*.89));
  }
  function paintCloth(next){cloth=next;box.style.setProperty('--pull',String(next.p));satin.draw(next.x,next.y,next.p,next.fall);}
  function animateCloth(to,duration){clothMotion={from:cloth,to,started:time,duration:motion.matches?25:duration};queue();}
  function returnRibbon(){
    ribbonReturning=true;box.dataset.return='';animateCloth({x:0,y:0,p:0,fall:0},310);
    after(315,()=>{delete box.dataset.pulling;delete box.dataset.return;ribbonReturning=false;});
  }
  function openBox(){
    if(phase!=='box')return;
    $('tail').disabled=true;show('untying');
    animateCloth({x:cloth.x+box.clientWidth*.14,y:cloth.y+22,p:1,fall:1},490);
    after(500,()=>{
      show('opening');
      after(1500,()=>{
      show('letter');
      pager=mountMessagePages($('message'),config.message,{
        signature:$('signature'),actions:[$('finish-letter')],reveal:'word',interval:145,maxDuration:18000,
        transition:'paper',nextLabel:gender==='female'?'كمّلي القراءة':gender==='male'?'كمّل القراءة':'متابعة القراءة',
        onStateChange(complete){$('finish-letter').disabled=!complete;},
      });
      focus($('message'));
      });
    });
  }
  on($('tail'),'pointerdown',event=>{
    if(phase!=='box'||event.button!==0||drag||ribbonReturning)return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,travel:ribbonTravel(event.clientX),base:0,progress:0};
    box.dataset.pulling='';$('tail').setPointerCapture(event.pointerId);
  });
  on($('tail'),'pointermove',event=>{
    if(event.pointerId!==drag?.id)return;
    drag.lastX=event.clientX;drag.lastY=event.clientY;
    if(drag.base){
      const movement=event.clientX-drag.x+Math.max(0,event.clientY-drag.y)*.22;
      drag.progress=Math.max(0,Math.min(1,drag.base+movement/drag.travel));
    }else drag.progress=ribbonProgress(drag.x,drag.y,event.clientX,event.clientY,drag.travel);
    paintCloth({x:Math.min(box.clientWidth*.32,Math.max(-18,event.clientX-drag.x)),y:Math.min(box.clientHeight*.24,Math.max(-box.clientHeight*.26,event.clientY-drag.y)),p:drag.progress,fall:0});
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on($('tail'),type,event=>{
    if(event.pointerId!==drag?.id)return;
    const progress=drag.progress;drag=undefined;
    if(type==='pointerup'&&progress>=.88)openBox();else returnRibbon();
  });
  on($('tail'),'click',event=>{
    if(event.detail!==0||phase!=='box'||ribbonReturning||drag)return;
    ribbonReturning=true;box.dataset.pulling='';box.dataset.return='';animateCloth({x:box.clientWidth*.24,y:12,p:1,fall:0},320);
    after(325,()=>{ribbonReturning=false;delete box.dataset.return;openBox();});
  });

  on($('paper'),'click',event=>{
    if(phase==='letter'&&pager?.typing&&!event.target.closest('button,nav'))pager.finish();
  });
  on($('finish-letter'),'click',()=>{
    if(phase!=='letter'||!pager||pager.typing||$('finish-letter').disabled)return;
    pager.dispose();pager=undefined;
    if(!photos.length){ending();return;}
    show('photos');focus(album);album.dataset.entrance='';photoEntrance=true;
    after(890,()=>{photoEntrance=false;delete album.dataset.entrance;});void showPhotos();
  });

  async function showPhotos(){
    photoJob?.abort();const job=new AbortController();photoJob=job;
    $('photo-nav').hidden=photos.length===1;
    $('photo-previous').disabled=index===0;$('photo-next').disabled=index===photos.length-1;
    $('retry-photo').hidden=true;
    const slots=[['photo-current',index],['photo-previous-card',index-1],['photo-next-card',index+1]];
    await Promise.all(slots.map(async([target,at])=>{
      const card=$(target),photo=photos[at];
      if(!photo){card.replaceChildren();return;}
      try{
        const source=new URL(photo.src,location.origin).href;
        const existing=card.firstElementChild;
        const image=existing instanceof HTMLImageElement&&existing.src===source?existing:await keepsakeImage(source,job.signal);
        if(job.signal.aborted||signal.aborted||phase!=='photos')return;
        image.alt=target==='photo-current'?(photo.alt||'ذكرى '+(at+1)):'';
        card.replaceChildren(image);
      }catch{
        if(job.signal.aborted||signal.aborted||phase!=='photos')return;
        card.replaceChildren();if(target==='photo-current')$('retry-photo').hidden=false;
      }
    }));
  }
  function movePhoto(step){
    if(phase!=='photos'||photoTurning||index+step<0||index+step>=photos.length)return;
    photoTurning=true;
    const body=$('photo-current'),adjacent=$(step>0?'photo-next-card':'photo-previous-card');
    const previous=body.firstElementChild,next=adjacent.firstElementChild;
    album.style.setProperty('--swipe',step*body.clientWidth*.44+'px');
    album.style.setProperty('--turn',step*8+'deg');
    after(150,()=>{
      photoTurning=false;
      if(phase!=='photos')return;
      for(const id of ['photo-current','photo-previous-card','photo-next-card'])$(id).replaceChildren();
      if(next)body.append(next);
      if(previous)$(step>0?'photo-previous-card':'photo-next-card').append(previous);
      index+=step;
      album.style.setProperty('--swipe','0px');album.style.setProperty('--turn','0deg');
      void showPhotos();
    });
  }
  on($('photo-previous'),'click',()=>movePhoto(-1));on($('photo-next'),'click',()=>movePhoto(1));
  on($('retry-photo'),'click',()=>void showPhotos());
  on(album,'keydown',event=>{
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    event.preventDefault();movePhoto(event.key==='ArrowRight'?1:-1);
  });
  on(album,'pointerdown',event=>{
    if(phase!=='photos'||event.button!==0||photos.length<2||event.target.closest('button')||swipe||photoEntrance||photoTurning)return;
    swipe={id:event.pointerId,x:event.clientX,lastX:event.clientX,distance:0};album.dataset.dragging='';album.setPointerCapture(event.pointerId);
  });
  on(album,'pointermove',event=>{
    if(event.pointerId!==swipe?.id)return;
    swipe.lastX=event.clientX;swipe.distance=event.clientX-swipe.x;
    const atEdge=(swipe.distance>0&&index===photos.length-1)||(swipe.distance<0&&index===0);
    const scale=atEdge ? .19 : .67;
    album.style.setProperty('--swipe',swipe.distance*scale+'px');album.style.setProperty('--turn',swipe.distance*.037+'deg');
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(album,type,event=>{
    if(event.pointerId!==swipe?.id)return;
    const step=photoStep(swipe.distance,$('photo-current').clientWidth);
    swipe=undefined;delete album.dataset.dragging;
    if(type==='pointerup'&&step&&index+step>=0&&index+step<photos.length)movePhoto(step);
    else {album.style.setProperty('--swipe','0px');album.style.setProperty('--turn','0deg');}
  });
  on($('finish-photos'),'click',()=>{if(phase==='photos')ending();});

  function ending(){
    photoJob?.abort();for(const id of ['photo-current','photo-previous-card','photo-next-card'])$(id).replaceChildren();
    show('ending');focus($('replay'));particles(24);void prepareMemory();
  }
  async function prepareMemory(){
    memoryJob?.abort();const job=new AbortController();memoryJob=job;
    $('save').disabled=true;$('share').disabled=true;
    try{
      await makeMemory($('memory'),memoryOptions,job.signal);
      const [personal,safe]=await Promise.all([keepsakePng($('memory')),publicMemory(memoryOptions,job.signal)]);
      if(!job.signal.aborted){ownPng=personal;safePng=safe;}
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
    try{if(ownPng)download(ownPng,'OOMNIA-Birthday.png');else void prepareMemory();}
    catch{say('تعذّر حفظ الذكرى. أعد المحاولة.');}
  });
  const hideShare=()=>{$('share-options').hidden=true;focus($('share'));};
  on($('share'),'click',()=>{$('personal').checked=false;$('share-options').hidden=false;focus($('personal'));});
  on($('close-share'),'click',hideShare);
  on($('share-options'),'keydown',event=>{if(event.key==='Escape'){event.stopPropagation();hideShare();}});
  on($('share-image'),'click',async()=>{
    if(phase!=='ending')return;
    const blob=$('personal').checked?ownPng:safePng;
    if(!blob){void prepareMemory();return;}
    const job=memoryJob;$('share-image').disabled=true;
    try{
      const file=new File([blob],'OOMNIA-Birthday-Share.png',{type:'image/png'});
      if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});
      else download(blob,file.name);
      if(!job.signal.aborted)hideShare();
    }catch(error){if(error.name!=='AbortError'&&!job.signal.aborted)say('تعذّرت مشاركة الذكرى. أعد المحاولة.');}
    finally{$('share-image').disabled=false;}
  });
  on($('replay'),'click',()=>{if(phase==='ending')begin();});
  on(gift,'click',event=>{if(phase!=='waiting'&&event.isTrusted&&player.state==='blocked')player.play();},{capture:true});
  on(window,'resize',resize,{passive:true});
  const layoutObserver=new ResizeObserver(updateSizes);
  layoutObserver.observe(gift);
  on(document,'visibilitychange',()=>{
    gift.toggleAttribute('data-inactive',document.hidden);
    if(document.hidden){cancelAnimationFrame(frame);frame=undefined;last=undefined;}
    else if(actions.length||candleOffAt.size||confetti.draw(time))queue();
  });

  async function preload(){
    if(preparing)return;
    preparing=true;say('');$('retry').hidden=true;
    try{
      const orientation=innerHeight>innerWidth?'portrait':'wide';
      await Promise.all([bounded(loadFonts(),6500,signal),keepsakeImage(asset('backgrounds/01_entry_dark_'+orientation+'.webp'),signal),keepsakeImage(object('brass_switch_off'),signal)]);
      if(signal.aborted)return;
      assign('.switch-art img','brass_switch_off');
      assign('.cake-art,.far-cake','cake_unlit_blank');assign('.cake-gift','gift_box_wrapped');
      for(const [selector,name] of Object.entries(boxAssets))assign(selector,name);
      assign('.open-box','gift_box_open');assign('.fallen-ribbon','ribbon_loose');
      void keepsakeImage(object('ribbon_assembly'),signal).then(image=>{if(!signal.aborted){satin.prepare(image);satin.draw();}}).catch(()=>{});
      void Promise.allSettled(['backgrounds/02_room_lit_'+orientation+'.webp','backgrounds/03_table_close_'+orientation+'.webp','keepsake/birthday_keepsake_base.webp'].map(file=>keepsakeImage(asset(file),signal)));
      host.entry?.progress(.81);
      if(host.entry)host.entry.ready(begin);else {void player.prepare();begin();}
    }catch{
      if(signal.aborted)return;
      if(host.entry)host.entry.fail('assets');else {$('retry').hidden=false;say('تعذّر تجهيز الهدية.');}
    }finally{preparing=false;}
  }
  on($('retry'),'click',()=>void preload());
  resize();void preload();
  return ()=>{
    lifetime.abort();layoutObserver.disconnect();photoJob?.abort();memoryJob?.abort();pager?.dispose();player.dispose();
    clearTimeout(timer);cancelAnimationFrame(frame);
  };
}
