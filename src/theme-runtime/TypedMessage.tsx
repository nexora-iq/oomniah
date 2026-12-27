import { useEffect, useRef } from 'react';
import { loadPublicModule } from './publicModules';

export default function TypedMessage({text,className = '',onStateChange, transition}: {text:string;className?:string;onStateChange?:(complete:boolean)=>void;transition?:string}) {
  const root=useRef<HTMLDivElement>(null), callback=useRef(onStateChange);callback.current=onStateChange;
  useEffect(()=>{
    let cancelled=false,handle:{dispose():void}|undefined;
    void loadPublicModule('/theme-runtime/message-runtime.js').then(module=>{
      if(!cancelled&&root.current)handle=module.mountMessagePages(root.current,text,{transition,onStateChange:(complete:boolean)=>callback.current?.(complete)});
    }).catch(()=>{if(!cancelled&&root.current){root.current.textContent=text;root.current.dataset.typing='fallback';callback.current?.(true);}});
    return()=>{cancelled=true;handle?.dispose();};
  },[text,transition]);
  return <div className="ux-type-region"><div ref={root} className={`${className} ux-message`} /></div>;
}
