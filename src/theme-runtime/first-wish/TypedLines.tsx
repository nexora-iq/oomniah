import {useEffect,useState} from 'react';

const letters=new Intl.Segmenter('ar',{granularity:'grapheme'});
const interval=43,lineRest=290;

export default function TypedLines({lines,onComplete,skip=false,className=''}:{
 lines:readonly string[];onComplete?:()=>void;skip?:boolean;className?:string;
}){
 const [visible,setVisible]=useState<string[]>([]);
 const [done,setDone]=useState(false);
 const source=JSON.stringify(lines);
 useEffect(()=>{
  const input:string[]=JSON.parse(source);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(skip||reduced){setVisible(input);setDone(true);return;}
  setVisible([]);setDone(false);
  const parts=input.map(line=>Array.from(letters.segment(line),unit=>unit.segment));
  let line=0,letter=0,timer:number;
  function write(){
   if(line>=parts.length){setDone(true);return;}
   const units=parts[line];
   if(letter<units.length)letter++;
   setVisible([...input.slice(0,line),units.slice(0,letter).join('')]);
   if(letter>=units.length){letter=0;line++;timer=window.setTimeout(write,lineRest);}
   else timer=window.setTimeout(write,interval);
  }
  timer=window.setTimeout(write,interval);
  return()=>clearTimeout(timer);
 },[source,skip]);
 useEffect(()=>{if(done)onComplete?.();},[done,onComplete]);
 return <div className={'fw-type '+className} dir="rtl">
  <div aria-hidden="true">{lines.map((_,index)=><p key={index}>{visible[index]??'\u00a0'}</p>)}</div>
  {done&&<span className="fw-sr" role="status">{lines.join(' ')}</span>}
 </div>;
}
