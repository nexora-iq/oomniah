import {sceneAssets} from '/theme-runtime/scene-assets.js';
import {mountSharedGift} from '/theme-runtime/shared-gift.js';
import {mountSharedMemory} from '/theme-runtime/shared-memory.js';
import {bounded,createAudioController,giftAudioRecovery} from '/theme-runtime/runtime.js';
import {launchLetterPacing,mountMessagePages} from '/theme-runtime/message-runtime.js';
import {drawContained,keepsakeImage} from '/theme-runtime/keepsake-output.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {bindPaperPull} from '/theme-runtime/envelope-paper.js';
import {giftSceneCopy} from '/theme-runtime/gift-scene-copy.js';
import {nameLayout,paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';
import {copy} from './copy.js';
import {arrowAt,arrowFlight,clamp,drawGesture} from './gesture.js';

const asset=path=>new URL('/themes/them-10-arrow-letter/v2/assets/'+path,import.meta.url).href;
const previewAssets={'.pedestal':'pedestal_ribbon','.closed':'envelope_closed','.flap':'envelope_closed','.opened':'envelope_open','.front':'envelope_open','#bow':'cupid_bow_body','#arrow':'heart_arrow','#extract img':'letter_blank'};
const poses=['walk','stand','curious','wave','jump','happy'];
const object=name=>asset('objects/'+name+'.webp');

export function mountGift(root,config,host={}){
  const life=storyLifetime(),{signal}=life,$=id=>root.getElementById(id);
  const on=life.listen,$root=selector=>root.querySelector(selector),gift=$('arrow-v2'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const recipient=config.recipient?.trim()||'',sender=config.sender?.trim()||'',photos=config.photos??[];
  const female=config.gender==='female',known=female||config.gender==='male';
  const say=(record,key,fallback)=>known?record[key+(female?'Female':'Male')]:fallback;
  const set=(id,value)=>{$(id).textContent=value??'';};
  const focus=id=>$(id).focus({preventScroll:true});
  const audioRecovery=giftAudioRecovery(root,signal);
  const player=createAudioController(config.music,config.startSecond,audioRecovery.update,{youtubeContainer:$('song')});
  audioRecovery.bind(player);
  host.entry?.attachAudio(player);
  const fonts=()=>Promise.all([document.fonts.load('700 36px ArrowNaskh','أمنية'),document.fonts.load('400 24px ArrowNaskh','أمنية')]);
  let state='waiting',shot,drag,paperMotion,albumSwipe,pager,photoJob,saveJob,index=0,preparing=false;
  let frame,clock=0,last,actions=[],particles=[],noticeTimer,catTimer;
  const canvas=$('petals'),context=canvas.getContext('2d');
  const size=()=>({w:gift.clientWidth,h:gift.clientHeight});
  const local=(el,x=.5,y=.5)=>{const a=el.getBoundingClientRect(),b=gift.getBoundingClientRect();return {x:a.left-b.left+a.width*x,y:a.top-b.top+a.height*y};};
  const target=()=>{
    const art=$root('.closed'),box=art.getBoundingClientRect(),center=local(art,.5,.534);
    return {...center,rx:Math.max(14,box.width*.15)+4,ry:Math.max(12,box.height*.16)+4};
  };
  const gripPoint=()=>local($('bow'),.55,.53);
  const nockPoint=(setting)=>{
    const rest=gripPoint(),{w,h}=size(),distance=(setting?.pull??0)*Math.min(94,w*.19);
    return {x:Math.min(w-18,rest.x+distance),
      y:clamp(rest.y+Math.sin(setting?.angle??0)*distance*.64,26,h-26)};
  };
  const cue=value=>{
    set('hint',value);$('hint').hidden=false;
  };
  function header(title,line='',person='',subline=''){
    set('title',title);set('line',line);set('person',person);set('subline',subline);
    $('copy').hidden=!title;$('person').hidden=!person;$('subline').hidden=!subline;$('line').hidden=!line;fitNames();
  }
  function pose(name){$('cat-pose').src=asset('characters/'+name+'.webp');}
  function note(message){
    life.cancel(noticeTimer);set('notice',message);$('notice').hidden=!message;
    if(message)noticeTimer=life.later(()=>{$('notice').hidden=true;},3800);
  }
  function toggle(id,visible){$(id).hidden=!visible;}
  function scene(next){
    state=next;gift.dataset.scene=next;
    const usesBow=['entry','bow','drawing','flying'].includes(next);
    toggle('archery',usesBow);toggle('take',next==='entry');toggle('take-label',next==='entry');toggle('draw',next==='bow'||next==='drawing');
    toggle('envelope-test',next==='entry');toggle('seal',next==='recipient');toggle('extract',next==='sender'||next==='unfolding');
    toggle('letter',next==='reading');toggle('gallery',next==='photos');toggle('photo-nav',next==='photos'&&photos.length>1);toggle('ending',next==='ending');
    toggle('continue',next==='reading'||next==='photos');toggle('hint',false);
    $('continue').disabled=next==='reading';queue();
  }
  function schedule(ms,run){actions.push({when:clock+(reduced.matches?25:ms),run});queue();}
  function queue(){if(frame===undefined&&!document.hidden&&!signal.aborted)frame=requestAnimationFrame(tick);}
  function burst(point,count=14){
    if(reduced.matches)return;
    for(let i=0;i<count;i++)particles.push({x:point.x,y:point.y,born:clock,dx:Math.random()*110-55,dy:Math.random()*100-53,life:500+Math.random()*700});
    queue();
  }
  function tick(now){
    frame=undefined;clock+=last===undefined?0:Math.min(50,now-last);last=now;
    const ready=actions.filter(a=>a.when<=clock);actions=actions.filter(a=>a.when>clock);for(const action of ready)action.run();
    renderBow();
    if(context){
      const {w,h}=size();context.clearRect(0,0,w,h);
      if(!reduced.matches&&state!=='waiting')for(let i=0;i<15;i++){
        const x=(i*173+clock*.021)%w,y=(i*123+clock*(.015+i%3*.008))%h;
        context.fillStyle=i%2?'#e984a4b8':'#ffb4bc9e';context.fillRect(x,y,4,3);context.fillRect(x+2,y-2,3,2);
      }
      particles=particles.filter(p=>clock-p.born<p.life);
      for(const p of particles){const elapsed=clock-p.born,t=elapsed/1000;context.globalAlpha=1-elapsed/p.life;context.fillStyle='#ffcb63';context.fillRect(p.x+t*p.dx,p.y+t*p.dy,4,3);}
      context.globalAlpha=1;
    }
    if(paperMotion){
      const {start,duration,from,to,done}=paperMotion;
      const progress=Math.min(1,(clock-start)/duration);
      paper.move(from+(to-from)*(1-(1-progress)**3));
      if(progress===1){paperMotion=undefined;done?.();}
    }
    if(state!=='waiting'&&(!reduced.matches||actions.length||shot||paperMotion))queue();else last=undefined;
  }
  function fitNames(){
    const {h}=size();
    for(const id of ['person','to','signature']){
      const el=$(id);el.style.fontSize='';
      if(el.hidden||!el.getClientRects().length)continue;
      const current=el.firstChild,full=el.hasAttribute('data-shared-writing')?el.getAttribute('aria-label'):null;
      const partial=full&&current?.nodeType===3?current.data:undefined;
      if(partial!==undefined)current.data=full;
      if(!el.textContent)continue;
      const height=id==='person'?h*.16:h*.102;
      const fits=()=>el.offsetHeight<=height+2&&el.scrollWidth<=el.clientWidth+1;
      const initial=parseFloat(getComputedStyle(el).fontSize);
      if(initial>4&&!fits()){
       let low=4,high=initial;
       while(high-low>.25){const mid=(low+high)/2;el.style.fontSize=mid+'px';if(fits())low=mid;else high=mid;}
       el.style.fontSize=low+'px';
      }
      if(partial!==undefined)current.data=partial;
    }
  }
  function resize(){
    const {w,h}=size(),ratio=Math.min(2,devicePixelRatio||1);canvas.width=w*ratio;canvas.height=h*ratio;context?.setTransform(ratio,0,0,ratio,0,0);
    if(drag)cancelBow();
    if(shot){shot=undefined;actions=[];bowReady();}
    fitNames();
    renderBow();layoutTarget();
  }
  function layoutTarget(){
    const seal=target(),x=seal.x+'px',y=seal.y+'px';
    Object.assign($('seal').style,{left:x,top:y,width:seal.rx*2+'px',height:seal.ry*2+'px'});
  }
  function launch(setting){
    const nock=nockPoint(setting),angle=setting.angle,width=$('arrow').offsetWidth*.955;
    const from={x:nock.x-Math.cos(angle)*width,y:nock.y-Math.sin(angle)*width};
    return arrowFlight(from,setting,target(),size());
  }
  function renderBow(){
    if($('archery').hidden)return;
    const bow=$('bow'),head=local(bow,.91,.16),foot=local(bow,.15,.86);
    const setting=drag?.setting,nock=nockPoint(setting);
    $('string').setAttribute('d',`M${head.x},${head.y} L${nock.x},${nock.y} ${foot.x},${foot.y}`);
    const flight=state==='drawing'&&setting&&!setting.short?launch(setting):undefined;
    const track=flight?Array.from({length:13},(_,i)=>arrowAt(flight,flight.time*i/12)):[];
    $('aim-path').setAttribute('d',track.map((point,i)=>`${i?'L':'M'}${point.x},${point.y}`).join(' '));
    const grip=$('draw');grip.style.left=nock.x+'px';grip.style.top=nock.y+'px';
    const arrow=$('arrow'),length=arrow.offsetWidth*.955;
    let tail=nock,angle=setting?.angle??.1;
    if(shot){
      const progress=clamp((clock-shot.start)/shot.length,0,1);
      const tip=arrowAt(shot.flight,progress*shot.flight.time);angle=tip.angle;
      tail={x:tip.x+Math.cos(angle)*length,y:tip.y+Math.sin(angle)*length};
    }
    arrow.style.transform=`translate(${tail.x}px,${tail.y}px) translate(-95.5%,-50%) rotate(${angle}rad)`;
    bow.style.rotate=(setting?.angle??0)*.11+'rad';
  }
  function begin(){
    drag=shot=albumSwipe=paperMotion=undefined;actions=[];particles=[];pager?.dispose();pager=undefined;
    photoJob?.abort();saveJob?.abort();memory.close();index=0;
    life.cancel(catTimer);delete $('cat').dataset.heart;
    for(const id of ['photo-current','photo-prev-card','photo-next-card'])$(id).replaceChildren();
    for(const key of ['curious','shake'])delete gift.dataset[key];
    paper.reset();$('gallery').style.setProperty('--swipe','0px');
    scene('entry');pose('walk');
    const words=copy['01'];header(words.title,say(words,'body','أكو رسالة خاصة.'),'',words.explanation);
    const action=say(words,'action','خذ القوس');set('take-label',action);
    $('take').disabled=true;
    schedule(520,()=>{if(state!=='entry')return;pose('curious');gift.dataset.curious='';
      schedule(630,()=>{delete gift.dataset.curious;if(state==='entry'){pose('wave');$('take').disabled=false;focus('take');}});
    });
  }
  on($('cat'),'click',()=>{
    if(state==='waiting')return;
    life.cancel(catTimer);$('cat').removeAttribute('data-heart');$('cat').getBoundingClientRect();$('cat').dataset.heart='';
    pose('wave');burst(local($('cat'),.68,.22),8);
    catTimer=life.later(()=>{delete $('cat').dataset.heart;pose(state==='entry'?'stand':'happy');},1450);
  });
  on($('envelope-test'),'click',()=>{
    if(state!=='entry')return;
    delete gift.dataset.shake;gift.getBoundingClientRect();gift.dataset.shake='';burst(target(),5);
  });
  function bowReady(){
    scene('bow');pose('wave');const words=copy['02'],action=say(words,'action','سحب الوتر');
    header(say(words,'title','هسه وقت السهم...'),say(words,'body','خلي العين على القلب.'));
    set('draw-label',action);cue(giftSceneCopy('bow',config.gender));
  }
  function takeBow(){
    if(state!=='entry'||$('take').disabled)return;
    $('take').disabled=true;gift.dataset.pickup='';
    schedule(reduced.matches?0:340,()=>{delete gift.dataset.pickup;$('take').disabled=false;if(state==='entry'){bowReady();focus('draw');}});
  }
  on($('take'),'click',takeBow);
  let pickup;
  on($('take'),'pointerdown',event=>{
    if(event.button!==0||!event.isPrimary)return;
    pickup={id:event.pointerId,x:event.clientX,y:event.clientY};$('take').setPointerCapture(event.pointerId);
  });
  on($('take'),'pointerup',event=>{
    if(pickup?.id===event.pointerId&&Math.hypot(event.clientX-pickup.x,event.clientY-pickup.y)>14)takeBow();
    pickup=undefined;
  });
  on($('take'),'pointercancel',()=>{pickup=undefined;});
  function drawing(){
    scene('drawing');const words=copy['03'];header(words.title,say(words,'body','خلّي السهم يوصل للقلب.'));
    cue(giftSceneCopy('bow',config.gender));
  }
  function cancelBow(){if(state!=='drawing')return;drag=undefined;bowReady();}
  function release(){
    const setting=drag?.setting;drag=undefined;
    if(!setting||setting.short){bowReady();return;}
    const flight=launch(setting),length=reduced.matches?25:flight.time*1000;
    shot={flight,start:clock,length};scene('flying');
    schedule(length,()=>{
      shot=undefined;burst(arrowAt(flight,flight.time),flight.hit?27:12);
      if(flight.hit){
        scene('recipient');pose('jump');const words=copy['04'];
        header(recipient?`هاي ${recipient}، ${female?'طلعتي رامية':'طلعت رامي'} ومندري؟!`:words.title,say(words,'body','هاي الرسالة،'));
        const action=say(words,'action','لمس القلب');set('seal-label',action);cue(action);layoutTarget();focus('seal');
        schedule(400,()=>{if(state==='recipient')pose('wave');});
      }else{
        pose('curious');schedule(370,()=>{bowReady();focus('draw');});
      }
    });
  }
  const travel=()=>Math.min(140,Math.max(58,size().w*.24));
  on($('draw'),'pointerdown',event=>{
    if(state!=='bow'||event.button!==0)return;
    event.preventDefault();
    drag={id:event.pointerId,start:{x:event.clientX,y:event.clientY},travel:travel()};$('draw').setPointerCapture(event.pointerId);drawing();
  });
  on(window,'pointermove',event=>{
    if(event.pointerId!==drag?.id)return;
    drag.setting=drawGesture(drag.start,{x:event.clientX,y:event.clientY},drag.travel);queue();
  },{capture:true});
  for(const key of ['pointerup','pointercancel'])on(window,key,event=>{
    if(event.pointerId!==drag?.id)return;
    if(key==='pointerup'){
      drag.setting=drawGesture(drag.start,{x:event.clientX,y:event.clientY},drag.travel);
      release();
    }else cancelBow();
  },{capture:true});
  on(window,'blur',cancelBow);
  on($('draw'),'keydown',event=>{
    const activate=event.key==='Enter'||event.key===' ';
    if(!activate&&!['ArrowUp','ArrowDown','Escape'].includes(event.key))return;
    if(event.repeat)return;event.preventDefault();
    if(event.key==='Escape'){cancelBow();return;}
    if(state==='bow'&&activate){drag={keyboard:true,y:0};drawing();}
    else if(drag?.keyboard&&activate){release();return;}
    else if(drag?.keyboard)drag.y+=event.key==='ArrowUp'?3:-3;
    if(drag?.keyboard)drag.setting=drawGesture({x:0,y:0},{x:travel()*.64,y:drag.y},travel());
  });
  on($('seal'),'click',()=>{
    if(state!=='recipient')return;
    scene('opening');burst(target(),21);pose('wave');
    schedule(750,()=>{
      scene('sender');const words=copy['05'];
      const description=config.senderGender==='female'&&known?words['bodySenderFemaleRecipient'+(female?'Female':'Male')]:say(words,'body','أكو حچي يريد يوصلك.');
      header(say(words,'title','منو دز هالرسالة؟'),'',sender,description);
      set('extract-label',giftSceneCopy('paper',config.gender));cue($('extract-label').textContent);focus('extract');
    });
  });
  on($root('.envelope'),'click',()=>{if(state==='recipient')$('seal').click();});
  function finishPaper(complete,from){
    if(complete){scene('unfolding');burst(target(),16);}
    paperMotion={start:clock,duration:reduced.matches?25:360,from,to:complete?1:0,done:complete?read:undefined};
    queue();
  }
  function read(){
      scene('reading');header('');set('to',recipient?'إلى '+recipient:'');set('signature',sender?'من '+sender:'');
      toggle('to',!!recipient);toggle('signature',!!sender);fitNames();
      pager=mountMessagePages($('message'),config.message,{signature:$('signature'),actions:[$('continue')],...launchLetterPacing,interval:36,maxDuration:15000,transition:'paper',
        nextLabel:female?'كمّلي القراءة':'كمّل القراءة',onStateChange(complete){$('continue').disabled=!complete;}});
      focus('message');
  }
  const paper=bindPaperPull($('extract'),gift,{signal,
    ready:()=>state==='sender'&&!paperMotion,
    onPull:progress=>paper.move(progress),onRelease:finishPaper,onKeyboard:()=>{paper.measure();finishPaper(true,0);},
  });
  on($('letter'),'click',event=>{if(pager?.typing&&!event.target.closest('button,nav'))pager.finish();});
  on($('continue'),'click',()=>{
    if(state==='photos'){ending();return;}
    if(state!=='reading'||pager?.typing||$('continue').disabled)return;
    pager?.dispose();pager=undefined;
    if(!photos.length){ending();return;}
    scene('photos');header(copy['07'].title,copy['07'].body);set('swipe-label',say(copy['07'],'swipe','سحب الصور'));
    focus('gallery');burst(target(),13);void showPhotos();
  });
  async function showPhotos(){
    photoJob?.abort();const job=new AbortController();photoJob=job;
    $('photo-prev').disabled=index===0;$('photo-next').disabled=index+1===photos.length;$('photo-retry').hidden=true;
    for(const [id,position] of [['photo-current',index],['photo-prev-card',index-1],['photo-next-card',index+1]]){
      const card=$(id),photo=photos[position];if(!photo){card.replaceChildren();continue;}
      void keepsakeImage(photo.src,job.signal).then(img=>{
        if(job.signal.aborted||state!=='photos')return;
        img.alt=id==='photo-current'?(photo.alt||'ذكرى '+(position+1)):'';card.replaceChildren(img);
      }).catch(()=>{if(!job.signal.aborted){card.replaceChildren();if(id==='photo-current')$('photo-retry').hidden=false;}});
    }
  }
  function photoStep(step){if(state==='photos'&&photos[index+step]){index+=step;void showPhotos();}}
  on($('photo-retry'),'click',()=>void showPhotos());on($('photo-prev'),'click',()=>photoStep(-1));on($('photo-next'),'click',()=>photoStep(1));
  on($('gallery'),'keydown',event=>{if(['ArrowRight','ArrowLeft'].includes(event.key)){event.preventDefault();photoStep(event.key==='ArrowRight'?1:-1);}});
  on($('gallery'),'pointerdown',event=>{
    if(event.button!==0||photos.length<2||albumSwipe||event.target.closest('button'))return;
    albumSwipe={id:event.pointerId,x:event.clientX,distance:0};$('gallery').dataset.moving='';$('gallery').setPointerCapture(event.pointerId);
  });
  on($('gallery'),'pointermove',event=>{
    if(event.pointerId!==albumSwipe?.id)return;
    albumSwipe.distance=event.clientX-albumSwipe.x;$('gallery').style.setProperty('--swipe',albumSwipe.distance*.68+'px');
  });
  for(const key of ['pointerup','pointercancel','lostpointercapture'])on($('gallery'),key,event=>{
    if(event.pointerId!==albumSwipe?.id)return;
    const delta=key==='pointerup'?event.clientX-albumSwipe.x:albumSwipe.distance;
    albumSwipe=undefined;delete $('gallery').dataset.moving;$('gallery').style.setProperty('--swipe','0px');
    if(key==='pointerup'&&Math.abs(delta)>=$('photo-current').clientWidth*.22)photoStep(Math.sign(delta));
  });

  function drawMemory(targetCanvas,[base,arrow],personal,brandCaption=true){
    const paint=targetCanvas.getContext('2d');if(!paint)throw Error('canvas');
    paint.fillStyle='#e7a9a8';paint.fillRect(0,0,1080,1920);drawContained(paint,base,0,0,1080,1920);
    paint.save();paint.imageSmoothingEnabled=false;paint.translate(815,1054);paint.rotate(-.43);
    drawContained(paint,arrow,-125,-22,250,44);paint.restore();
    function ink(value,y,w,h,size){if(value)paintName(paint,nameLayout(paint,value,w,h,size,'700','ArrowNaskh'),540,y,'#68151d');}
    if(personal){ink(recipient?'إلى '+recipient:'',355,840,190,118);ink(sender?'من '+sender:'',530,800,125,70);}
    ink(copy['08'].cardPhrase,1702,864,86,66);
    if(brandCaption)ink(copy['08'].brandPhrase,1812,795,71,55);
  }
  let memoryArt;
  function baseArt(){
    return memoryArt??=Promise.all([keepsakeImage(asset('keepsake/keepsake_base.webp'),signal),keepsakeImage(object('heart_arrow'),signal),fonts()])
      .catch(error=>{memoryArt=undefined;throw error;});
  }
  function ending(){
    photoJob?.abort();scene('ending');header(copy['08'].title);
    $('memory').setAttribute('aria-label',[recipient,sender,copy['08'].cardPhrase].filter(Boolean).join('، '));
    burst(target(),25);focus('replay');
    saveJob?.abort();const current=new AbortController();saveJob=current;
    void baseArt().then(base=>{if(!current.signal.aborted&&!signal.aborted)return drawMemory($('memory'),base,true);})
      .catch(()=>{if(!current.signal.aborted&&!signal.aborted)note('تعذّر تجهيز الذكرى.');});
  }
  const memory=mountSharedMemory(root,config,{signal,edition:'post05',name:'OOMNIA-Arrow',kind:'arrow',async paint(canvas,personal,local){
    const base=await baseArt();if(!local.aborted)await drawMemory(canvas,base,personal,false);
  }});
  on($('replay'),'click',()=>{if(state==='ending')begin();});
  on(gift,'click',event=>{if(state!=='waiting'&&event.isTrusted&&player.state==='blocked')player.play();},{capture:true});
  on(document,'visibilitychange',()=>{gift.toggleAttribute('data-paused',document.hidden);if(document.hidden){cancelAnimationFrame(frame);frame=last=undefined;}else queue();});
  const layout=new ResizeObserver(resize);layout.observe(gift);
  const fittedName=$('person');
  const nameLayoutObserver=new ResizeObserver(()=>{
    if(!fittedName.hidden&&fittedName.offsetHeight>size().h*.16+2)fitNames();
  });
  nameLayoutObserver.observe(fittedName);

  const assets=sceneAssets(signal);
  async function preload(){
    if(preparing)return;preparing=true;$('retry').hidden=true;note('');
    try{
      const backdrop=innerHeight>innerWidth?'garden_portrait.webp':'garden_wide.webp';
      await Promise.all([bounded(fonts(),6500,signal),assets.ready([
       asset('backgrounds/'+backdrop),...poses.map(name=>asset('characters/'+name+'.webp')),
       ...Object.values(previewAssets).map(object),
      ])]);
      if(signal.aborted)return;
      for(const [selector,name] of Object.entries(previewAssets))$root(selector).src=object(name);
      if(photos.length)assets.warm([object('photo_frame')]);
      host.entry?.progress(.82);if(host.entry)host.entry.ready(begin);else {void player.prepare();begin();}
    }catch{if(!signal.aborted){if(host.entry)host.entry.fail('assets');else {$('retry').hidden=false;note('تعذّر تجهيز الهدية.');}}}
    finally{preparing=false;}
  }
 mountSharedGift(root,$('arrow-v2'),'arrow','#copy :is(h1,p),#person',signal,{interval:47,maxDuration:9500});
  on($('retry'),'click',()=>void preload());void preload();
  return ()=>{life.dispose();layout.disconnect();nameLayoutObserver.disconnect();cancelAnimationFrame(frame);photoJob?.abort();saveJob?.abort();pager?.dispose();player.dispose();};
}
