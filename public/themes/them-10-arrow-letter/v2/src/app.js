import {bounded,createAudioController} from '/theme-runtime/runtime.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {drawContained,keepsakeImage,keepsakePng} from '/theme-runtime/keepsake-output.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {nameLayout,paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';
import {copy} from './copy.js';
import {arc,clamp,drawGesture} from './gesture.js';

const asset=path=>new URL('../assets/'+path,import.meta.url).href;
const previewAssets={'.pedestal':'pedestal_ribbon','.closed':'envelope_closed','.flap':'envelope_closed','.opened':'envelope_open','.front':'envelope_open','.seal-art':'heart_seal','#bow':'cupid_bow_body','#arrow':'heart_arrow','#extract img':'letter_blank'};
const critical=['pedestal_ribbon','envelope_closed','cupid_bow_body','heart_arrow'];
const object=name=>asset('objects/'+name+'.webp');

export function mountGift(root,config,host={}){
  const life=storyLifetime(),{signal}=life,$=id=>root.getElementById(id);
  const on=life.listen,$root=selector=>root.querySelector(selector),gift=$('arrow-v2'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const recipient=config.recipient?.trim()||'',sender=config.sender?.trim()||'',photos=config.photos??[];
  const female=config.gender==='female',known=female||config.gender==='male';
  const say=(record,key,fallback)=>known?record[key+(female?'Female':'Male')]:fallback;
  const set=(id,value)=>{$(id).textContent=value??'';};
  const focus=id=>$(id).focus({preventScroll:true});
  const player=createAudioController(config.music,config.startSecond,undefined,{youtubeContainer:$('song')});
  host.entry?.attachAudio(player);
  const fonts=()=>Promise.all([document.fonts.load('700 36px ArrowNaskh','أمنية'),document.fonts.load('400 24px ArrowNaskh','أمنية')]);
  let state='waiting',attempts=0,shot,drag,paper,albumSwipe,pager,photoJob,saveJob,personalFile,publicFile,index=0,preparing=false;
  let frame,clock=0,last,actions=[],particles=[],noticeTimer,catTimer;
  const canvas=$('petals'),context=canvas.getContext('2d');
  const size=()=>({w:gift.clientWidth,h:gift.clientHeight});
  const local=(el,x=.5,y=.5)=>{const a=el.getBoundingClientRect(),b=gift.getBoundingClientRect();return {x:a.left-b.left+a.width*x,y:a.top-b.top+a.height*y};};
  const target=()=>local($root('.envelope'),.5,.57);
  const cue=(value,sign='↑')=>{
    const mark=document.createElement('i');mark.setAttribute('aria-hidden','true');mark.textContent=sign;
    $('hint').replaceChildren(mark,document.createTextNode(' '+value));$('hint').hidden=false;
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
    toggle('archery',usesBow);toggle('take',next==='entry');toggle('draw',next==='bow'||next==='drawing');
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
    if(state!=='waiting'&&(!reduced.matches||actions.length||shot))queue();else last=undefined;
  }
  function fitNames(){
    const {h}=size();
    for(const id of ['person','to','signature']){
      const el=$(id);el.style.fontSize='';
      if(!el.getClientRects().length||!el.textContent)continue;
      const height=id==='person'?h*.16:h*.102;
      const fits=()=>el.scrollHeight<=Math.min(height,parseFloat(getComputedStyle(el).lineHeight)*2+2)&&el.scrollWidth<=el.clientWidth+1;
      const initial=parseFloat(getComputedStyle(el).fontSize);
      if(fits())continue;
      let low=7,high=initial;
      while(high-low>.25){const mid=(low+high)/2;el.style.fontSize=mid+'px';if(fits())low=mid;else high=mid;}
      el.style.fontSize=low+'px';
    }
  }
  function resize(){
    const {w,h}=size(),ratio=Math.min(2,devicePixelRatio||1);canvas.width=w*ratio;canvas.height=h*ratio;context?.setTransform(ratio,0,0,ratio,0,0);
    if(drag?.id!==undefined)cancelBow();if(paper)cancelPaper();fitNames();renderBow();
  }
  function renderBow(){
    if($('archery').hidden)return;
    const bow=$('bow'),head=local(bow,.84,.13),foot=local(bow,.18,.89),middle=local(bow,.54,.49),aim=target();
    const pull=drag?.setting?.pull??0,lean=drag?.setting?.lean??0,game=state!=='entry';
    const nock={x:middle.x+pull*53,y:middle.y+lean*30};
    $('string').setAttribute('d',`M${head.x},${head.y} L${nock.x},${nock.y} ${foot.x},${foot.y}`);
    const grip=$('draw');grip.style.left=middle.x+'px';grip.style.top=middle.y+'px';
    const point={x:nock.x-(game?71:36),y:nock.y+(game?6:34)};
    const end=drag?.setting?.end??aim;
    let position=point;
    if(shot){position=arc(shot.from,shot.to,clamp((clock-shot.start)/shot.length,0,1));}
    const degree=game?Math.atan2(position.y-end.y,position.x-end.x)*180/Math.PI:-12;
    $('arrow').style.transform=`translate(${position.x}px,${position.y}px) translate(-12%,-50%) rotate(${degree}deg)`;
    $('trail').setAttribute('d',state==='drawing'||state==='flying'?`M${point.x},${point.y} Q${(point.x+end.x)/2},${Math.min(point.y,end.y)-49} ${end.x},${end.y}`:'');
  }
  function begin(){
    attempts=0;drag=paper=shot=albumSwipe=undefined;actions=[];particles=[];pager?.dispose();pager=undefined;
    photoJob?.abort();saveJob?.abort();personalFile=publicFile=undefined;index=0;
    life.cancel(catTimer);delete $('cat').dataset.heart;
    for(const id of ['photo-current','photo-prev-card','photo-next-card'])$(id).replaceChildren();
    for(const key of ['curious','shake'])delete gift.dataset[key];
    $('extract').style.setProperty('--pull','0');$('sharing').hidden=true;$('gallery').style.setProperty('--swipe','0px');
    scene('entry');pose('walk');
    const words=copy['01'];header(words.title,say(words,'body','أكو رسالة خاصة...'),'',words.explanation);
    const action=say(words,'action','خذ القوس');set('take-label',action);cue(action,'↗');
    $('take').disabled=true;
    schedule(960,()=>{if(state!=='entry')return;pose('curious');gift.dataset.curious='';
      schedule(490,()=>{delete gift.dataset.curious;if(state==='entry'){pose('stand');$('take').disabled=false;focus('take');}});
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
    set('draw-label',action);cue(action,'↗');
  }
  on($('take'),'click',()=>{if(state!=='entry')return;bowReady();focus('draw');});
  function drawing(){
    scene('drawing');const words=copy['03'];header(words.title,say(words,'body','خلّي السهم يوصل للقلب.'));
    cue(say(words,'action','تحرير الوتر'),'✦');
  }
  function cancelBow(){if(state!=='drawing')return;drag=undefined;bowReady();}
  function release(){
    const setting=drag?.setting;drag=undefined;
    if(!setting||setting.short){bowReady();return;}
    const point=local($('bow'),.54,.49);const from={x:point.x+setting.pull*53-71,y:point.y+setting.lean*30+6};
    const length=reduced.matches?25:655;shot={from,to:setting.end,start:clock,length};scene('flying');
    schedule(length,()=>{
      shot=undefined;burst(setting.end,setting.hit?27:12);
      if(setting.hit){
        scene('recipient');pose('jump');const words=copy['04'];header(words.title,say(words,'body','هاي الرسالة،'),recipient);
        const action=say(words,'action','لمس القلب');set('seal-label',action);cue(action);focus('seal');
        schedule(400,()=>{if(state==='recipient')pose('wave');});
      }else{
        attempts++;pose('curious');schedule(490,()=>{bowReady();focus('draw');});
      }
    });
  }
  const travel=()=>Math.min(140,Math.max(58,size().w*.24));
  on($('draw'),'pointerdown',event=>{
    if(state!=='bow'||event.button!==0)return;
    drag={id:event.pointerId,start:{x:event.clientX,y:event.clientY}};$('draw').setPointerCapture(event.pointerId);drawing();
  });
  on($('draw'),'pointermove',event=>{
    if(event.pointerId!==drag?.id)return;
    drag.setting=drawGesture(drag.start,{x:event.clientX,y:event.clientY},travel(),target(),attempts);renderBow();
  });
  for(const key of ['pointerup','pointercancel','lostpointercapture'])on($('draw'),key,event=>{
    if(event.pointerId!==drag?.id)return;
    if(key==='pointerup')release();else cancelBow();
  });
  on($('draw'),'keydown',event=>{
    const activate=event.key==='Enter'||event.key===' ';
    if(!activate&&!['ArrowUp','ArrowDown','Escape'].includes(event.key))return;
    if(event.repeat)return;event.preventDefault();
    if(event.key==='Escape'){cancelBow();return;}
    if(state==='bow'&&activate){drag={keyboard:true,y:0};drawing();}
    else if(drag?.keyboard&&activate){release();return;}
    else if(drag?.keyboard)drag.y+=event.key==='ArrowUp'?-8:8;
    if(drag?.keyboard)drag.setting=drawGesture({x:0,y:0},{x:travel()*.58,y:drag.y},travel(),target(),attempts);
  });
  on($('seal'),'click',()=>{
    if(state!=='recipient')return;
    scene('opening');burst(target(),21);pose('wave');
    schedule(750,()=>{
      scene('sender');const words=copy['05'];
      const description=config.senderGender==='female'&&known?words['bodySenderFemaleRecipient'+(female?'Female':'Male')]:say(words,'body','أكو حچي يريد يوصلك.');
      header(say(words,'title','منو دز هالرسالة؟'),'',sender,description);
      const action=say(words,'action','سحب الرسالة');set('extract-label',action);cue(action);focus('extract');
    });
  });
  function cancelPaper(){paper=undefined;$('extract').dataset.return='';$('extract').style.setProperty('--pull','0');schedule(315,()=>{delete $('extract').dataset.return;});}
  function read(){
    if(state!=='sender')return;
    scene('unfolding');burst(target(),16);
    schedule(710,()=>{
      scene('reading');header('');set('to',recipient?'إلى '+recipient:'');set('signature',sender?'من '+sender:'');
      toggle('to',!!recipient);toggle('signature',!!sender);fitNames();
      pager=mountMessagePages($('message'),config.message,{signature:$('signature'),actions:[$('continue')],reveal:'word',interval:145,maxDuration:18000,transition:'paper',
        nextLabel:female?'كمّلي القراءة':'كمّل القراءة',onStateChange(complete){$('continue').disabled=!complete;}});
      focus('message');
    });
  }
  on($('extract'),'pointerdown',event=>{
    if(state!=='sender'||event.button!==0||paper||$('extract').hasAttribute('data-return'))return;
    paper={id:event.pointerId,y:event.clientY,pull:0};$('extract').setPointerCapture(event.pointerId);
  });
  on($('extract'),'pointermove',event=>{
    if(event.pointerId!==paper?.id)return;
    paper.pull=clamp(paper.y-event.clientY,0,size().h*.18);$('extract').style.setProperty('--pull',paper.pull);
  });
  for(const key of ['pointerup','pointercancel','lostpointercapture'])on($('extract'),key,event=>{
    if(event.pointerId!==paper?.id)return;
    const complete=paper.pull>=size().h*.15;paper=undefined;
    if(key==='pointerup'&&complete)read();else cancelPaper();
  });
  on($('extract'),'click',event=>{if(event.detail===0)read();});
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
    const delta=albumSwipe.distance;albumSwipe=undefined;delete $('gallery').dataset.moving;$('gallery').style.setProperty('--swipe','0px');
    if(key==='pointerup'&&Math.abs(delta)>=$('photo-current').clientWidth*.22)photoStep(Math.sign(delta));
  });

  async function drawMemory(targetCanvas,base,personal){
    const paint=targetCanvas.getContext('2d');if(!paint)throw Error('canvas');
    paint.fillStyle='#e7a9a8';paint.fillRect(0,0,1080,1920);drawContained(paint,base,0,0,1080,1920);
    function ink(value,y,w,h,size){if(value)paintName(paint,nameLayout(paint,value,w,h,size,'700','ArrowNaskh'),540,y,'#68151d');}
    if(personal){ink(recipient?'إلى '+recipient:'',355,840,190,118);ink(sender?'من '+sender:'',530,800,125,70);}
    ink(copy['08'].cardPhrase,1702,864,86,66);ink(copy['08'].brandPhrase,1812,795,71,55);
  }
  async function makeMemory(){
    saveJob?.abort();const job=new AbortController();saveJob=job;$('save').disabled=true;$('share').disabled=true;
    try{
      const [base]=await Promise.all([keepsakeImage(asset('keepsake/keepsake_base.webp'),job.signal),fonts()]);
      if(job.signal.aborted)return;
      const publicCanvas=document.createElement('canvas');publicCanvas.width=1080;publicCanvas.height=1920;
      await Promise.all([drawMemory($('memory'),base,true),drawMemory(publicCanvas,base,false)]);
      const files=await Promise.all([keepsakePng($('memory')),keepsakePng(publicCanvas)]);
      if(!job.signal.aborted)[personalFile,publicFile]=files;
    }catch{if(!job.signal.aborted)note('تعذّر تجهيز الذكرى. أعد المحاولة.');}
    finally{if(!job.signal.aborted){$('save').disabled=false;$('share').disabled=false;}}
  }
  function ending(){
    photoJob?.abort();scene('ending');header(copy['08'].title);set('save',say(copy['08'],'save','حفظ الذكرى'));
    $('memory').setAttribute('aria-label',[recipient,sender,copy['08'].cardPhrase].filter(Boolean).join('، '));
    burst(target(),25);focus('replay');void makeMemory();
  }
  function download(blob,name){
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  on($('save'),'click',()=>{
    try{if(personalFile)download(personalFile,'OOMNIA-Arrow-V2.png');else void makeMemory();}catch{note('تعذّر حفظ الذكرى. أعد المحاولة.');}
  });
  on($('share'),'click',()=>{$('personal').checked=false;$('sharing').hidden=false;focus('personal');});
  const hideShare=()=>{$('sharing').hidden=true;focus('share');};
  on($('cancel'),'click',hideShare);on($('sharing'),'keydown',event=>{if(event.key==='Escape')hideShare();});
  on($('confirm'),'click',async()=>{
    const blob=$('personal').checked?personalFile:publicFile;if(!blob){void makeMemory();return;}
    const job=saveJob;$('confirm').disabled=true;
    try{const file=new File([blob],'OOMNIA-Arrow-V2-Share.png',{type:'image/png'});if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});else download(blob,file.name);if(!job.signal.aborted)hideShare();}
    catch(error){if(error.name!=='AbortError'&&!job.signal.aborted)note('تعذّرت مشاركة الذكرى. أعد المحاولة.');}
    finally{$('confirm').disabled=false;}
  });
  on($('replay'),'click',()=>{if(state==='ending')begin();});
  on(gift,'click',event=>{if(state!=='waiting'&&event.isTrusted&&player.state==='blocked')player.play();},{capture:true});
  on(document,'visibilitychange',()=>{gift.toggleAttribute('data-paused',document.hidden);if(document.hidden){cancelAnimationFrame(frame);frame=last=undefined;}else queue();});
  const layout=new ResizeObserver(resize);layout.observe(gift);

  async function preload(){
    if(preparing)return;preparing=true;$('retry').hidden=true;note('');
    try{
      const backdrop=innerHeight>innerWidth?'garden_portrait.webp':'garden_wide.webp';
      await Promise.all([bounded(fonts(),6500,signal),keepsakeImage(asset('backgrounds/'+backdrop),signal),keepsakeImage(asset('characters/walk.webp'),signal),...critical.map(name=>keepsakeImage(object(name),signal))]);
      if(signal.aborted)return;
      for(const [selector,name] of Object.entries(previewAssets))$root(selector).src=object(name);
      void Promise.allSettled(['stand','curious','wave','jump','happy'].map(name=>keepsakeImage(asset('characters/'+name+'.webp'),signal)));
      host.entry?.progress(.82);if(host.entry)host.entry.ready(begin);else {void player.prepare();begin();}
    }catch{if(!signal.aborted){if(host.entry)host.entry.fail('assets');else {$('retry').hidden=false;note('تعذّر تجهيز الهدية.');}}}
    finally{preparing=false;}
  }
  on($('retry'),'click',()=>void preload());void preload();
  return ()=>{life.dispose();layout.disconnect();cancelAnimationFrame(frame);photoJob?.abort();saveJob?.abort();pager?.dispose();player.dispose();};
}
