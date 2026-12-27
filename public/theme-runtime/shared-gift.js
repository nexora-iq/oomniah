import {createWriter} from './message-runtime.js';

const motion = '(prefers-reduced-motion: reduce)';
const effects = {
 rain:['','', ''], scarf:['','', ''], stars:['✦','⋆','✧'],
 arrow:['','',''], birthday:['','✦',''],
};
const openingScenes={rain:'02',scarf:'02',stars:'entry',arrow:'entry',birthday:'entry'};
const controls={
 rain:'.gold-button',
 scarf:'.gold,.gallery-arrow',
 stars:'.star-action,.save,#replay,#photo-prev,#photo-next,#photo-retry',
 arrow:'.text-action,.continue,.save,#replay,#photo-prev,#photo-next,#photo-retry',
 birthday:'.action,.save,#replay,#photo-previous,#photo-next,#retry-photo',
};
const plainTransitions={rain:['show-sender'],scarf:['reveal-sender','reveal-envelope'],stars:['rise-to-stars','name-next'],arrow:[],birthday:['approach','wish','to-box']};

function visible(node) {
 return node && (node.checkVisibility?.() ?? node.getClientRects().length>0) &&
  !node.closest('[hidden],[inert]') && !node.disabled && getComputedStyle(node).visibility !== 'hidden';
}

export function mountSharedGift(root, stage, kind, textSelector, signal, pacing={interval:33,maxDuration:5500}) {
 const doc=stage.ownerDocument;
 const reduced=matchMedia(motion);
 const make=(tag,css)=>{
  const el=doc.createElement(tag);el.className=css;el.setAttribute('aria-hidden','true');
  stage.append(el);return el;
 };
 stage.dataset.sharedGift=kind;
 if(pacing.interval!==33)stage.dataset.storyEdition='post05';
 const mark=make('img','shared-gift-mark');
 mark.src='/brand/v1/mark-white.svg';mark.alt='';
 const name=make('span','shared-gift-name');name.textContent='OOMNIA | أمنية';name.dir='ltr';
 const particles=make('div','shared-gift-particles');
 const writing=new Map(),pressTimers=new Map();
 let painted=new WeakMap();
 let frame,scene;
 const actionSelector=controls[kind]+',.gift-message-nav button,.photo-retry';
 function updateControls(){stage.toggleAttribute('data-narrating',writing.size>0);}
 function startNext(){
  if([...writing.values()].some(record=>record.started))return;
  const next=writing.entries().next().value;
  if(!next){updateControls();return;}
  const [node,record]=next;record.started=true;
  record.writer=createWriter(record.text,record.value,{...pacing,onComplete(){
   node.removeAttribute('data-shared-writing');writing.delete(node);record.writer?.dispose();startNext();
  }});
  if(!record.writer.typing)record.writer.dispose();
 }
 function finish(){
  for(const [node,record] of writing){record.writer?.dispose();record.text.textContent=record.value;node.removeAttribute('data-shared-writing');}
  writing.clear();updateControls();
 }
 function sync() {
  frame=undefined;
  if(signal.aborted||root.host.inert)return;
  const phase=stage.dataset.scene;
  if(scene!==phase){
   if(phase===openingScenes[kind])painted=new WeakMap();
   scene=phase;finish();
   stage.querySelectorAll('[data-pressed]').forEach(node=>node.removeAttribute('data-pressed'));
  }
  for(const node of stage.querySelectorAll(actionSelector)){
   const label=node.getAttribute('aria-label');
   if(['الصورة السابقة','الصورة التالية','المدار السابق','المدار التالي'].includes(label)&&node.textContent!==label)node.textContent=label;
   node.setAttribute('data-gift-action','');
   if(plainTransitions[kind].includes(node.id)){
    node.setAttribute('data-scene-next','');
    const text=node.textContent.trim();
    if(text&&text!==node.getAttribute('aria-label'))node.setAttribute('aria-label',text);
    if(text){
     const existing=node.previousElementSibling?.matches('[data-scene-next-label]')?node.previousElementSibling:undefined;
     const caption=existing??doc.createElement('span');
     if(!existing){caption.dataset.sceneNextLabel='';caption.setAttribute('aria-hidden','true');node.before(caption);}
     if(caption.textContent!==text)caption.textContent=text;
    }
   }
  }
  for(const [node,record] of writing)if(!visible(node)||!node.contains(record.text)){
   record.writer?.dispose();writing.delete(node);
  }
  for(const node of stage.querySelectorAll(textSelector)){
   const value=node.textContent;
   if(!value.trim()||node.childElementCount||!visible(node)||writing.has(node)||painted.get(node)===value)continue;
   painted.set(node,value);
   if(reduced.matches)continue;
   node.setAttribute('aria-label',value);
   if(!node.hasAttribute('tabindex'))node.tabIndex=0;
   const wrap=doc.createElement('span'),reserve=doc.createElement('span'),text=doc.createElement('span');
   wrap.className='shared-gift-text';
   reserve.className='shared-gift-text-reserve';reserve.setAttribute('aria-hidden','true');reserve.textContent=value;
   text.className='shared-gift-text-visible';text.setAttribute('aria-hidden','true');
   wrap.append(reserve,text);node.replaceChildren(wrap);node.setAttribute('data-shared-writing','');writing.set(node,{text,value});
  }
  updateControls();startNext();
 }
 const queue=()=>{if(frame===undefined)frame=requestAnimationFrame(sync);};
 const observer=new MutationObserver(queue);
 observer.observe(stage,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','disabled','inert','data-scene','data-typing']});
 observer.observe(root.host,{attributes:true,attributeFilter:['inert']});
 stage.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0||event.target.closest('dialog,input'))return;
  if(reduced.matches||particles.childElementCount>15)return;
  const bounds=stage.getBoundingClientRect();
  for(let i=0;i<3;i++){
   const item=doc.createElement('i');item.textContent=effects[kind][i];
   item.style.left=(event.clientX-bounds.left)+'px';item.style.top=(event.clientY-bounds.top)+'px';
   const dx=(i-1)*23+Math.random()*12;
   const dy=(kind==='rain'?1:-1)*(25+Math.random()*26);
   particles.append(item);
   const sweep=item.animate([{opacity:.95,transform:'scale(.7)'},{opacity:0,transform:`translate(${dx}px,${dy}px) rotate(36deg) scale(1.15)`}],
    {duration:520+i*70,easing:'ease-out'});
   sweep.onfinish=()=>item.remove();
  }
 },{signal,passive:true});
 stage.addEventListener('click',event=>{
  const action=event.target.closest('[data-gift-action]');
  if(writing.size&&action?.matches('[data-scene-next]')){event.preventDefault();event.stopImmediatePropagation();finish();return;}
  if(action){
   clearTimeout(pressTimers.get(action));
   action.setAttribute('data-pressed','');
   pressTimers.set(action,setTimeout(()=>{action.removeAttribute('data-pressed');pressTimers.delete(action);},520));
  }
  if(event.target.closest('button,a,input,dialog,.gift-message-text,[data-no-skip]'))return;
  if(writing.size){finish();return;}
  const next=[...stage.querySelectorAll('[data-scene-next]')].find(visible);
  if(next)next.click();
 },{signal,capture:true});
 stage.addEventListener('keydown',event=>{
  if(event.key==='Tab')return;
  if((event.key==='Enter'||event.key===' ')&&event.target.matches('[data-shared-writing]')){
   event.preventDefault();finish();
  }
 },{signal});
 signal.addEventListener('abort',()=>{
  observer.disconnect();cancelAnimationFrame(frame);
  pressTimers.forEach(timer=>clearTimeout(timer));pressTimers.clear();
  writing.forEach(({writer})=>writer?.dispose());writing.clear();
 },{once:true});
 queue();
}
