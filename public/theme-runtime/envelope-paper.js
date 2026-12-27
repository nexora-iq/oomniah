// Each envelope keeps its own art and shares the measured extraction and fold.
export function envelopePaper(handle,stage){
 let room=0;
 return {
  measure(){
   const safeTop=stage.getBoundingClientRect().top+Math.max(14,stage.clientHeight*.045);
   const restingTop=handle.getBoundingClientRect().top+Number(handle.dataset.rise??0);
   room=Math.max(0,Math.min(restingTop-safeTop,handle.offsetHeight*.69));
  },
  move(progress){
   const rise=room*progress;
   handle.dataset.rise=String(rise);
   handle.style.setProperty('--paper-rise',rise+'px');
   handle.style.setProperty('--paper-reveal',Math.min(100,24+progress*76)+'%');
  },
  reset(){
   delete handle.dataset.rise;
   handle.style.removeProperty('--paper-rise');
   handle.style.removeProperty('--paper-reveal');
  },
 };
}

export function bindPaperPull(handle,stage,{signal,ready,onPull,onRelease,onKeyboard}){
 const paper=envelopePaper(handle,stage),win=handle.ownerDocument.defaultView;
 let drag,frame;
 const listen=(target,type,listener,options)=>target.addEventListener(type,listener,{...options,signal});
 function update(event){
  if(event.pointerId!==drag?.id)return;
  drag.progress=Math.max(0,Math.min(1,(drag.y-event.clientY)/drag.distance));
  if(frame===undefined)frame=win.requestAnimationFrame(()=>{
   frame=undefined;if(drag)onPull(drag.progress);
  });
 }
 function finish(event){
  if(!drag||event&&event.pointerId!==drag.id)return;
  if(event?.type==='pointerup')update(event);
  win.cancelAnimationFrame(frame);frame=undefined;
  const {id,progress}=drag;drag=undefined;
  if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
  onPull(progress);onRelease(event?.type==='pointerup'&&progress>=.88,progress);
 }
 listen(handle,'pointerdown',event=>{
  if(event.button!==0||drag||!ready())return;
  event.preventDefault();paper.measure();
  const distance=Math.max(40,Math.min(145,handle.offsetHeight*.57,event.clientY*.67));
  drag={id:event.pointerId,y:event.clientY,distance,progress:0};
  handle.setPointerCapture(event.pointerId);
 });
 listen(win,'pointermove',update,{capture:true});
 listen(win,'pointerup',finish,{capture:true});
 listen(win,'pointercancel',finish,{capture:true});
 listen(win,'blur',()=>finish());
 listen(win,'resize',()=>{if(drag)finish();if(ready())paper.measure();});
 listen(handle,'click',event=>{if(event.detail===0&&ready())onKeyboard();});
 signal.addEventListener('abort',()=>{win.cancelAnimationFrame(frame);drag=undefined;},{once:true});
 return paper;
}
