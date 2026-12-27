import { mountTypedMessage } from './message-runtime.js';

export function installMessageScenes(theme) {
  document.documentElement.dataset.uxTheme = theme;
  const params = window.__giftParams ?? new URLSearchParams(location.search);
  const records = new Map();
  const raw = fallback => params.has('message') ? params.get('message') : String(fallback ?? '').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'');
  const byId = id => document.getElementById(id);
  function visible(element) {
    if (!window.__giftCanPlay() || document.hidden) return false;
    for (let node=element;node;node=node.parentElement) {
      const style=getComputedStyle(node);
      if(style.display==='none'||style.visibility==='hidden'||node.classList.contains('hidden'))return false;
    }
    return true;
  }
  function start(element, fallback, actions, signature, onComplete) {
    if (!element) return;
    const interval={'them-1-hello-kitty':40,'them-3-mekasa':38,'them-4-kromi':60,'them-5-stars':60,'them-6-happy-birthday':40,'them-8-love-me1':40,'them-9-wenter-wendow-final':70}[theme];
    const record=mountTypedMessage(element,raw(fallback),{interval,actions:actions.filter(Boolean),signature,onComplete,nextLabel:params.get('gender')==='male'?'كمّل القراءة':'كمّلي القراءة'});
    records.set(element,record);
    if(!visible(element))record.pause();
    return record;
  }
  function footer(element) {
    const sender = params.get('sender');
    if (!sender) return;
    const signature = document.createElement('p');
    signature.className = 'ux-sender';
    signature.textContent = 'من: ' + sender;
    element.after(signature);
    return signature;
  }
  const original = new Map();
  let revealTimer;
  function replace(name, callback) { original.set(name,window[name]);window[name]=callback; }
  if(theme==='them-1-hello-kitty') {
    const old=window.typeWriter;
    replace('typeWriter',(element,text,index,done)=>element.id==='dyn-message' ? start(element,text,[byId('card7').querySelector('.btn-reply')],element.parentElement.querySelector('.ux-sender')??footer(element),done) : old(element,text,index,done));
  }
  if(theme==='them-6-happy-birthday') {
    replace('openLetter',()=>{
      window.clearTimeout(revealTimer);
      const modal=byId('letterModal'), paper=byId('letterBorder'), title=byId('dyn-letter-title');
      const element=byId('dyn-message'), action=byId('openMusicBtn');
      modal.style.display='flex';
      title.textContent='إلى '+(params.get('recipient')||'اسم المستلم')+' ..';
      element.textContent='';
      action.style.display='none';
      const signature=element.parentElement.querySelector('.ux-sender')??footer(element);
      if(signature)signature.style.visibility='hidden';
      const show=()=>{
        if(modal.style.display==='none')return;
        paper.classList.add('show');
        if(signature)signature.style.visibility='';
        const fallback='كل عام وانت بألف خير.. \nهذا عرض تجريبي للرسالة، ستظهر رسالتك الحقيقية هنا.';
        start(element,fallback,[action],signature);
      };
      revealTimer=window.setTimeout(show,window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:350);
    });
  }
  if(theme==='them-4-kromi'||theme==='them-5-stars') {
    replace('typeWriterHTML',(text,element)=>{
      const signature = theme==='them-5-stars' ? byId('sender-line') : element.parentElement.querySelector('.ux-sender')??footer(element);
      return start(element,text,[byId(theme==='them-4-kromi'?'btn-read-more':'music-btn')],signature,()=>{
        if(theme==='them-5-stars')signature.style.animation='fadeIn 1s ease forwards';
      });
    });
  }
  if(theme==='them-8-love-me1')replace('typeWriter',(element,text,index,done)=>{
    const signature=byId('senderText');
    signature.textContent='من: '+(params.get('sender')??'');
    return start(element,text,[document.querySelector('#screen2 .btn-next-music')],signature,done);
  });
  if(theme==='them-9-wenter-wendow-final') {
    // Keep the original controls in the same bounded reading flow, not floating over it.
    byId('messageContainer').append(byId('actionButtons'));
    byId('fullMessageContent').textContent=raw(byId('fullMessageContent').textContent);
    replace('playSequentialText',()=>{
      byId('messageContainer').dataset.messageStarted='true';
      const actions=byId('actionButtons');actions.style.display='flex';
      const element=byId('dyn-message');
      start(element,byId('fullMessageContent').textContent, [...actions.querySelectorAll('button')],element.parentElement.querySelector('.ux-sender')??footer(element));
    });
  }
  function sync() {
    if(theme==='them-3-mekasa' && byId('ticker-container').classList.contains('show') && visible(byId('dyn-message')) && !records.has(byId('dyn-message'))) {
      const element=byId('dyn-message');
      start(element,element.textContent,[document.querySelector('.btn-open-music')],footer(element));
    }
    for(const [element,record] of records) {
      if(!element.isConnected){record.dispose();records.delete(element);}
      else if(visible(element))record.resume();else record.pause();
    }
  }
  const observer=new MutationObserver(sync);
  observer.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['class','style','data-theme-opened']});
  const change=()=>sync(); document.addEventListener('visibilitychange',change);
  sync();
  return {dispose(){window.clearTimeout(revealTimer);observer.disconnect();document.removeEventListener('visibilitychange',change);for(const record of records.values())record.dispose();records.clear();for(const [name,fn]of original)window[name]=fn;}};
}
