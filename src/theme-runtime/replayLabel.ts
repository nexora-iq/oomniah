export const giftReplayLabel='عيش اللحظة من جديد';

/** Relabel replay controls at the viewer boundary, including historical renders. */
export function labelGiftReplay(root:ShadowRoot,signal:AbortSignal){
 const selector='button#replay,button[data-gift-replay]';
 const update=()=>{
  for(const button of root.querySelectorAll<HTMLButtonElement>(selector)){
   const copy=Array.from(button.childNodes).filter(node=>node.nodeType===Node.TEXT_NODE);
   const text=copy.map(node=>node.textContent).join('').trim();
   if(text!==giftReplayLabel){
    const tail=copy.at(-1);
    if(tail){for(const node of copy.slice(0,-1))node.parentNode?.removeChild(node);tail.textContent=giftReplayLabel;}
    else button.prepend(document.createTextNode(giftReplayLabel));
   }
   if(button.getAttribute('aria-label')!==giftReplayLabel)button.setAttribute('aria-label',giftReplayLabel);
  }
 };
 const observer=new MutationObserver(records=>{
  if(records.some(record=>{
   const owner=record.target instanceof Element?record.target:record.target.parentElement;
   return owner?.closest(selector)||Array.from(record.addedNodes).some(node=>node instanceof Element&&(node.matches(selector)||node.querySelector(selector)));
  }))update();
 });
 update();
 observer.observe(root,{childList:true,subtree:true,characterData:true});
 signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
}
