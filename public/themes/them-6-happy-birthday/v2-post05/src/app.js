import {sceneAssets,sceneTransition} from '/theme-runtime/scene-assets.js';
import {mountSharedGift} from '/theme-runtime/shared-gift.js';
import {mountSharedMemory} from '/theme-runtime/shared-memory.js';
import {bounded,createAudioController,giftAudioRecovery} from '/theme-runtime/runtime.js';
import {launchLetterPacing,mountMessagePages} from '/theme-runtime/message-runtime.js';
import {bindPaperPull} from '/theme-runtime/envelope-paper.js';
import {giftSceneCopy} from '/theme-runtime/gift-scene-copy.js';
import {keepsakeImage} from '/theme-runtime/keepsake-output.js';
import {copy} from './copy.js';
import {asset,object,loadFonts,makeConfetti,makeMemory} from './art.js';
import {segmentHits,ribbonProgress,photoStep} from './gestures.js';
import {satinTail} from './satin.js';

const neutral={
  '02.greeting':'بهاليوم إجت للدنيا روح غالية على قلب أحد.',
  '02.subtitle':'ولهذا، أكو شخص قرر يخلي هالعيد مختلف.',
  '04.wish':'غمّض عيونك، وانسَ كلشي للحظة...', '04.privacy':'وفكّر بأمنية من كل قلبك.',
  '05.reveal':'أكو شخص ما نسى هاليوم...', '05.pull':'سحب الشريط',
  '07.swipe':'سحب الصور', '08.cardGreeting':'كل عام بخير',
  '08.cardWish':'أتمنى الأيام الجاية كلها فرح.',
};
const scenes={lighting:'entry',celebration:'cake-scene',wish:'cake-scene',candles:'cake-scene','candles-done':'cake-scene',box:'box-scene',opening:'box-scene',sealed:'gift-envelope',extracting:'gift-envelope',unfolding:'gift-envelope'};
const clean=(value)=>typeof value==='string'?value.trim():'';
const boxAssets={'.wrapped':'gift_box_wrapped','.bare':'gift_box_bare','.lid':'gift_box_bare','.opening-box':'gift_box_open',
  '.ribbon-strap':'ribbon_assembly','.ribbon-bow':'ribbon_assembly',
  '.loose':'ribbon_loose'};
const envelopeArt='/themes/them-9-wenter-wendow-final/v5/assets/';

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
  const write=(id,value)=>{$(id).textContent=value;};
  write('surprise',giftSceneCopy('light',gender));
  write('candle-hint',giftSceneCopy('candles',gender));
  write('pull-hint',giftSceneCopy('ribbon',gender));
  write('wish',gender==='male'?'تمنّيت أمنيتي':'تمنيت أمنيتي');
  for(const [id,key] of [['switch','light'],['pull-paper','paper'],['tail','ribbon']])$(id).setAttribute('aria-label',giftSceneCopy(key,gender));
  $('sender').textContent=sender;$('sender').hidden=!sender;
  $('letter-to').textContent=recipient?'إلى '+recipient:'';$('letter-to').hidden=!recipient;
  $('signature').textContent=sender?'من '+sender:'';$('signature').hidden=!sender;
  const ink=$('cake-name').firstElementChild;ink.textContent=recipient;
  ink.toggleAttribute('data-long-name',recipient.length>52);
  $('memory').setAttribute('aria-label',[memoryOptions.greeting,recipient,sender&&'من '+sender,memoryOptions.closing].filter(Boolean).join('، '));

  const assets=sceneAssets(signal);
  const orientation=()=>innerHeight>innerWidth?'portrait':'wide';
  const bg=(name)=>asset('backgrounds/'+name+'_'+orientation()+'.webp');
  const envelopes=Array.from(root.querySelectorAll('.birthday-envelope img:not(#open-seal img)'));
  const envelopeSource=img=>img.matches('.envelope-paper')?object('birthday_letter_blank'):envelopeArt+(img.matches('.envelope-closed')?'envelope_closed':'envelope_open')+'.webp';
  const cakeImages=()=>[bg('02_room_lit'),bg('03_table_close'),object('cake_unlit_blank'),object('gift_box_wrapped')];
  function assign(selector,name){root.querySelectorAll(selector).forEach(img=>img.src=object(name));}
  const audioRecovery=giftAudioRecovery(root,signal);
  const player=createAudioController(config.music,config.startSecond,audioRecovery.update,{youtubeContainer:$('song')});
  audioRecovery.bind(player);
  host.entry?.attachAudio(player);

  let phase='waiting',time=0,last,frame,timer,preparing=false;
  let pager,photoJob,memoryJob,paperMotion;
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
    $('table-props').hidden=!['box','untying','opening','sealed','extracting','unfolding','letter','photos','ending'].includes(next);
    $('table-props').dataset.closed=String(['box','untying','opening'].includes(next));
    $('cake-intro').hidden=next!=='celebration';$('wish-intro').hidden=next!=='wish';
    $('approach').hidden=next!=='celebration';$('wish').hidden=next!=='wish';
    $('candle-hint').hidden=next!=='candles';$('to-box').hidden=next!=='candles-done';
    $('envelope-heading').hidden=next!=='sealed';$('open-seal').hidden=next!=='sealed';
    $('pull-paper').hidden=!['extracting','unfolding'].includes(next);
    $('envelope-instruction').hidden=!['sealed','extracting'].includes(next);
    if(next==='sealed')write('envelope-instruction',gender==='female'?'المسي ختم أمنية وافتحي الظرف.':'المس ختم أمنية وافتح الظرف.');
    if(next==='extracting')write('envelope-instruction',giftSceneCopy('paper',gender));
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
    if(drag?.paint){paintCloth(drag.paint);drag.paint=undefined;}
    if(paperMotion){
      const {from,to,started,duration,done}=paperMotion,t=Math.min(1,(time-started)/duration);
      paper.move(from+(to-from)*(1-(1-t)**3));
      if(t===1){paperMotion=undefined;done?.();}
    }
    if(confetti.draw(time)||actions.length||candleOffAt.size||clothMotion||paperMotion)queue();else last=undefined;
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
      if(ink.offsetHeight>bounds.clientHeight||ink.scrollWidth>ink.clientWidth+1){
        let low=4,high=parseFloat(ink.style.fontSize);
        while(high-low>.25){
          const middle=(high+low)/2;ink.style.fontSize=middle+'px';
          if(ink.offsetHeight<=bounds.clientHeight&&ink.scrollWidth<=ink.clientWidth+1)low=middle;else high=middle;
        }
        ink.style.fontSize=low+'px';
      }
    }
    if(phase==='sealed')fitText($('sender'),gift.clientHeight*.18,7,5);
    if(!$('letter').hidden){
      fitText($('letter-to'),gift.clientHeight*.105,8,2);
      fitText($('signature'),gift.clientHeight*.09,8,2);
    }
  }
  function resize(){
    confetti.resize(gift.clientWidth,gift.clientHeight);
    if(candleStroke){candleStroke.x=undefined;candleStroke.y=undefined;}
    if(drag){
      drag.x=drag.lastX;drag.y=drag.lastY;drag.base=drag.progress;drag.travel=ribbonTravel(drag.lastX);
      drag.width=box.clientWidth;drag.height=box.clientHeight;
    }
    if(swipe){swipe.x=swipe.lastX;swipe.distance=0;album.style.setProperty('--swipe','0px');}
  }
  function begin(){
    actions.length=0;candleOffAt.clear();confetti.reset();candleStroke=undefined;
    pager?.dispose();pager=undefined;photoJob?.abort();memoryJob?.abort();memory.close();
    photoEntrance=photoTurning=false;index=0;drag=swipe=undefined;ribbonReturning=false;clothMotion=paperMotion=undefined;paper.reset();paintCloth({x:0,y:0,p:0,fall:0});
    for(const button of candleButtons){button.dataset.light='lit';button.disabled=false;}
    for(const id of ['switch','approach','wish','to-box','tail','open-seal','replay'])$(id).disabled=false;
    $('pull-paper').disabled=true;
    delete box.dataset.pulling;delete box.dataset.return;box.style.setProperty('--pull','0');
    delete gift.dataset.darkStart;delete album.dataset.dragging;delete album.dataset.entrance;
    album.style.setProperty('--swipe','0px');album.style.setProperty('--turn','0deg');
    $('cake-intro').hidden=false;$('wish-intro').hidden=true;$('candle-hint').hidden=true;$('wish').hidden=true;
    ink.parentElement.classList.remove('reveal');say('');
    show('entry');focus($('switch'));
  }

  function switchOn(){
    if(phase!=='entry')return;
    transition('switch',()=>assets.ready(cakeImages()),()=>{
    assign('.cake-art,.far-cake','cake_unlit_blank');assign('.cake-gift','gift_box_wrapped');
    $('switch').disabled=true;gift.dataset.darkStart='';show('lighting');
    after(230,()=>{delete gift.dataset.darkStart;});
    after(1140,()=>{show('celebration');ink.parentElement.classList.add('reveal');focus($('approach'));particles(24);});
    });
  }
  on($('switch'),'click',switchOn);
  on($('approach'),'click',()=>{
    if(phase!=='celebration')return;
    $('approach').disabled=true;show('wish');focus($('wish'));
  });
  on($('wish'),'click',()=>{
    if(phase!=='wish')return;
    $('wish').disabled=true;show('candles');focus(candleButtons[0]);
  });
  function transition(id,load,commit){
   sceneTransition({control:$(id),signal,load,commit,failed:()=>say('تعذّر تحميل جزء من المشهد. اضغط مجدداً للمحاولة.')});
  }
  const boxImages=()=>[...Object.values(boxAssets),'gift_box_open','ribbon_loose'].map(object);
  on($('to-box'),'click',()=>{
   if(phase!=='candles-done')return;
   transition('to-box',()=>assets.ready([...boxImages(),...envelopes.map(envelopeSource)]),()=>{
    for(const [selector,name] of Object.entries(boxAssets))assign(selector,name);
    assign('.open-box','gift_box_open');assign('.fallen-ribbon','ribbon_loose');
    for(const img of envelopes)img.src=envelopeSource(img);
    $('to-box').disabled=true;show('box');focus($('tail'));
   });
  });

  function extinguish(candle){
    if(phase!=='candles'||candle.dataset.light!=='lit')return;
    candle.dataset.light='extinguishing';candle.tabIndex=-1;
    candleOffAt.set(candle,time+(motion.matches?30:155));queue();
    if(!candleButtons.every(button=>button.dataset.light!=='lit'))return;
    after(550,()=>{if(phase==='candles'){show('candles-done');particles(28);focus($('to-box'));}});
  }
  for(const [i,candle] of candleButtons.entries()){
    on(candle,'click',event=>{
      if(event.detail!==0)return;
      extinguish(candle);
      const next=[...candleButtons.slice(i+1),...candleButtons.slice(0,i)].find(button=>button.dataset.light==='lit');
      if(next)focus(next);
    });
  }
  on($('candles'),'pointerdown',event=>{
    if(phase!=='candles'||event.button!==0||candleStroke)return;
    event.preventDefault();candleStroke={id:event.pointerId,x:event.clientX,y:event.clientY};
    $('candles').setPointerCapture(event.pointerId);
    sweepCandles(event);
  });
  function sweepCandles(event){
    if(phase!=='candles'||event.pointerId!==candleStroke?.id)return;
    const {clientX:x,clientY:y}=event;
    for(const candle of candleButtons){
      const r=candle.getBoundingClientRect(),center=r.left+r.width/2,width=Math.min(22,Math.abs(candleButtons[1].getBoundingClientRect().left-candleButtons[0].getBoundingClientRect().left)*.48);
      if(segmentHits(candleStroke.x??x,candleStroke.y??y,x,y,{left:center-width,right:center+width,top:r.top,bottom:r.bottom}))extinguish(candle);
    }
    candleStroke={id:event.pointerId,x,y};
  }
  on(window,'pointermove',sweepCandles,{capture:true});
  for(const type of ['pointerup','pointercancel'])on(window,type,event=>{
    if(event.pointerId===candleStroke?.id){if(type==='pointerup')sweepCandles(event);candleStroke=undefined;}
  },{capture:true});

  function ribbonTravel(x){
    const remaining=gift.getBoundingClientRect().right-x;
    return Math.max(31,Math.min(box.clientWidth*.24,gift.clientWidth*.2,remaining*.78));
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
      after(1320,()=>{show('sealed');focus($('open-seal'));});
    });
  }
  on(root.querySelector('.birthday-envelope'),'click',event=>{if(!event.target.closest('button')&&!$('open-seal').hidden)$('open-seal').click();});
  on($('open-seal'),'click',()=>{
    if(phase!=='sealed')return;
    $('open-seal').disabled=true;show('extracting');
    after(590,()=>{$('pull-paper').disabled=false;focus($('pull-paper'));});
  });
  function readLetter(){
      show('letter');$('finish-letter').disabled=true;
      pager=mountMessagePages($('message'),config.message,{
        signature:$('signature'),actions:[$('finish-letter')],...launchLetterPacing,interval:36,maxDuration:15000,
        transition:'paper',nextLabel:gender==='female'?'كمّلي القراءة':gender==='male'?'كمّل القراءة':'متابعة القراءة',
        onStateChange(complete){$('finish-letter').disabled=!complete;},
      });
      focus($('message'));
  }
  function settlePaper(complete,from){
    if(complete){$('pull-paper').disabled=true;show('unfolding');}
    paperMotion={from,to:complete?1:0,started:time,duration:motion.matches?25:370,done:complete?readLetter:undefined};queue();
  }
  const paper=bindPaperPull($('pull-paper'),gift,{signal,
    ready:()=>phase==='extracting'&&!$('pull-paper').disabled&&!paperMotion,
    onPull:progress=>paper.move(progress),onRelease:settlePaper,onKeyboard:()=>{paper.measure();settlePaper(true,0);},
  });
  on($('tail'),'pointerdown',event=>{
    if(phase!=='box'||event.button!==0||drag||ribbonReturning)return;
    event.preventDefault();
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,
      width:box.clientWidth,height:box.clientHeight,travel:ribbonTravel(event.clientX),base:0,progress:0};
    box.dataset.pulling='';$('tail').setPointerCapture(event.pointerId);
  });
  function moveRibbon(event){
    if(event.pointerId!==drag?.id)return;
    drag.lastX=event.clientX;drag.lastY=event.clientY;
    if(drag.base){
      const movement=event.clientX-drag.x+Math.max(0,event.clientY-drag.y)*.22;
      drag.progress=Math.max(0,Math.min(1,drag.base+movement/drag.travel));
    }else drag.progress=ribbonProgress(drag.x,drag.y,event.clientX,event.clientY,drag.travel);
    drag.paint={x:Math.min(drag.width*.32,Math.max(-18,event.clientX-drag.x)),y:Math.min(drag.height*.24,Math.max(-drag.height*.26,event.clientY-drag.y)),p:drag.progress,fall:0};
    queue();
  }
  on(window,'pointermove',moveRibbon,{capture:true});
  for(const type of ['pointerup','pointercancel'])on(window,type,event=>{
    if(event.pointerId!==drag?.id)return;
    if(type==='pointerup'){
      const {progress,paint}=drag;moveRibbon(event);
      if(drag.progress<progress&&paint){drag.progress=progress;drag.paint=paint;}
      paintCloth(drag.paint);
    }
    const progress=drag.progress;drag=undefined;
    if(type==='pointerup'&&progress>=.88)openBox();else returnRibbon();
  },{capture:true});
  on(window,'blur',()=>{if(drag){drag=undefined;returnRibbon();}candleStroke=undefined;});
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
    show('ending');focus($('replay'));particles(24);
    memoryJob?.abort();const current=new AbortController();memoryJob=current;
    void makeMemory($('memory'),memoryOptions,AbortSignal.any([signal,current.signal])).catch(()=>{
      if(!current.signal.aborted&&!signal.aborted)say('تعذّر تجهيز الذكرى.');
    });
  }
  const memory=mountSharedMemory(root,config,{signal,edition:'post05',name:'OOMNIA-Birthday',kind:'birthday',
    paint:(canvas,personal,local)=>makeMemory(canvas,{...memoryOptions,personal},local)
  });
  on($('replay'),'click',()=>{if(phase==='ending')begin();});
  on(gift,'click',event=>{if(phase!=='waiting'&&event.isTrusted&&player.state==='blocked')player.play();},{capture:true});
  on(window,'resize',resize,{passive:true});
  const layoutObserver=new ResizeObserver(updateSizes);
  layoutObserver.observe(gift);
  on(document,'visibilitychange',()=>{
    gift.toggleAttribute('data-inactive',document.hidden);
    if(document.hidden){cancelAnimationFrame(frame);frame=undefined;last=undefined;}
    else if(actions.length||candleOffAt.size||clothMotion||paperMotion||confetti.draw(time))queue();
  });

  async function preload(){
    if(preparing)return;
    preparing=true;say('');$('retry').hidden=true;
    try{
      await Promise.all([bounded(loadFonts(),6500,signal),assets.ready([bg('01_entry_dark'),object('brass_switch_off')])]);
      if(signal.aborted)return;
      assign('.switch-art img','brass_switch_off');
      assets.warm([...cakeImages(),...boxImages(),...envelopes.map(envelopeSource)]);
      void assets.ready([object('ribbon_assembly')]).then(([image])=>{if(!signal.aborted){satin.prepare(image);satin.draw();}}).catch(()=>{});
      host.entry?.progress(.81);
      if(host.entry)host.entry.ready(begin);else {void player.prepare();begin();}
    }catch{
      if(signal.aborted)return;
      if(host.entry)host.entry.fail('assets');else {$('retry').hidden=false;say('تعذّر تجهيز الهدية.');}
    }finally{preparing=false;}
  }
  on($('retry'),'click',()=>void preload());
 mountSharedGift(root,$('birthday'),'birthday','.scene header :is(h1,p),#sender,#candle-hint,#pull-hint,#envelope-instruction,#ending-title',signal,{interval:47,maxDuration:9500});
  resize();void preload();
  return ()=>{
    lifetime.abort();layoutObserver.disconnect();photoJob?.abort();memoryJob?.abort();pager?.dispose();player.dispose();
    clearTimeout(timer);cancelAnimationFrame(frame);
  };
}
