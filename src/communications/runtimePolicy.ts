import{canShow,remember}from'./displayPolicy.ts';
export type FrequencyCard={id:string;version:number;frequency:'once'|'visit'|'repeat';delay_hours:number;valid_until:string};
export function eligible(c:FrequencyCard,serverNow:number,local?:Storage,session?:Storage){return Number.isFinite(serverNow)&&Date.parse(c.valid_until)>serverNow&&canShow(c,serverNow,new Set(),c.frequency==='visit'?session:local);}
export function rememberPresentation(c:FrequencyCard,serverNow:number,local?:Storage,session?:Storage){if(Number.isFinite(serverNow))remember(c,serverNow,new Set(),c.frequency==='visit'?session:local,c.frequency==='visit');}
export function newVisit(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');}

export function ephemeralStorage():Storage{const data=new Map<string,string>();return{get length(){return data.size;},key:index=>[...data.keys()][index]??null,getItem:key=>data.get(key)??null,setItem:(key,value)=>{data.set(key,String(value));},removeItem:key=>{data.delete(key);},clear:()=>data.clear()};}
