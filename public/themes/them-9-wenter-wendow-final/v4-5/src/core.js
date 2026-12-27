'use strict';
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t)},pt=(x,y)=>({x,y}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function cover(sw,sh,w,h,anchor=.46){let s=Math.max(w/sw,h/sh);return{x:(w-sw*s)*anchor,y:(h-sh*s)*.5,w:sw*s,h:sh*s}}
function cubic(a,b,c,d,t){let q=1-t;return{x:q*q*q*a.x+3*q*q*t*b.x+3*q*t*t*c.x+t*t*t*d.x,y:q*q*q*a.y+3*q*q*t*b.y+3*q*t*t*c.y+t*t*t*d.y}}
// Both halves join at the same two coordinate points. Actual pointer geometry is preserved.
const segments=[[pt(0,-.30),pt(-.33,-.82),pt(-.92,-.61),pt(-.83,-.04)],[pt(-.83,-.04),pt(-.76,.38),pt(-.31,.64),pt(0,.87)],[pt(0,.87),pt(.31,.64),pt(.76,.38),pt(.83,-.04)],[pt(.83,-.04),pt(.92,-.61),pt(.33,-.82),pt(0,-.30)]];
function samples(lst,n=55){let a=[];for(let seg of lst)for(let i=0;i<=n;i++)a.push(cubic(...seg,i/n));return a}
const LEFT=samples(segments.slice(0,2)),RIGHT=samples(segments.slice(2));
function layout(w,h){const s=Math.min(w*.42,h*.235,355);return {w,h,s,cx:w*.50,cy:h*.345}}
function point(l,p){return {x:l.cx+p.x*l.s,y:l.cy+p.y*l.s}}
function local(l,p){return {x:(p.x-l.cx)/l.s,y:(p.y-l.cy)/l.s}}
function linePoints(a,b){let n=Math.min(320,Math.max(1,Math.ceil(dist(a,b)/.024)));return Array.from({length:n},(_,i)=>pt(lerp(a.x,b.x,(i+1)/n),lerp(a.y,b.y,(i+1)/n)))}
const JOIN=.079; // centerline tolerance: less than the visible width of the cleared wet stroke
class Trace{
 constructor(){this.strokes=[];this.last=null;this.current=null;this.completed=false;this.count=0;this.travel=0;this.hits=new Uint8Array(RIGHT.length)}
 begin(p){if(this.current)this.end(true);this.last=null;this.current=[];this.strokes.push(this.current);this.push(p);this.last=p;this.completed=false;return false}
 push(p){if(!this.current)return;this.current.push({...p});}
 move(p){if(!this.last)return this.begin(p);for(let q of linePoints(this.last,p)){this.travel+=dist(this.last,q);this.push(q);this.last=q}return false}
 // Completion is decided ONLY on pointer-up. Connected components permit lifting and rejoining.
 test(){
  const strokes=this.strokes.filter(s=>s.length);if(!strokes.length)return false;
  const parent=strokes.map((_,i)=>i),find=i=>parent[i]===i?i:parent[i]=find(parent[i]),join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a};
  const cells=new Map(),key=(x,y)=>x+','+y;
  for(let i=0;i<strokes.length;i++)for(const p of strokes[i]){
   const x=Math.floor(p.x/JOIN),y=Math.floor(p.y/JOIN);
   for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let q of cells.get(key(x+dx,y+dy))||[]){if(q.i!==i&&find(q.i)!==find(i)&&dist(q.p,p)<=JOIN)join(i,q.i)}
   const k=key(x,y);if(!cells.has(k))cells.set(k,[]);cells.get(k).push({p,i})
  }
  const groups=new Map();
  for(let i=0;i<strokes.length;i++){const r=find(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(...strokes[i])}
  for(const pts of groups.values()){
   const top=RIGHT.at(-1),bottom=RIGHT[0];
   if(!pts.some(p=>dist(p,top)<=JOIN)||!pts.some(p=>dist(p,bottom)<=JOIN))continue;
   let hits=RIGHT.map(q=>pts.some(p=>dist(p,q)<=.245));let count=hits.filter(Boolean).length;
   if(count/RIGHT.length>=.70&&pts.some(p=>p.x>.49)){this.count=count;this.hits=Uint8Array.from(hits);return true}
  }return false
 }
 end(cancelled=false){if(cancelled&&this.current){const i=this.strokes.indexOf(this.current);if(i>=0)this.strokes.splice(i,1)}
  this.last=null;this.current=null;this.strokes=this.strokes.filter(a=>a.length>0);this.completed=!cancelled&&this.test();return this.completed}
 reset(){Object.assign(this,new Trace())}
}
function config(c={}){let male=['male','m','ذكر'].includes(String(c.gender||c.recipientGender||'').toLowerCase());return{recipient:String(c.recipient||'سارة').trim(),sender:String(c.sender||'نور').trim(),gender:male?'male':'female',message:String(typeof c.message==='string'?c.message:'كل ما أسمع صوت المطر، أتمنى تكونين يمي.\nمو لأن المطر حلو، لأن كلشي وياج يصير أحلى.\nأحب هاللحظة... وأتمنى تبقى ذكرى إلنا سوه.'),music:typeof c.music==='string'?c.music:'',startSecond:Math.max(0,Number(c.startSecond)||0),photos:Array.isArray(c.photos)?c.photos.filter(s=>typeof s==='string'&&s):[],shareUrl:typeof c.shareUrl==='string'&&/^https?:\/\//i.test(c.shareUrl)?c.shareUrl:''}}
function graphemes(s){if(typeof Intl!=='undefined'&&Intl.Segmenter)return Array.from(new Intl.Segmenter('ar',{granularity:'grapheme'}).segment(s),x=>x.segment);return Array.from(s)}
// Split into measured pages, preserving every grapheme, space and newline.
function paginateText(message,fits){
 const chars=graphemes(String(message)),pages=[];let start=0;
 if(!chars.length)return[{start:0,end:0,text:''}];
 while(start<chars.length){
  const remaining=chars.length-start,part=n=>chars.slice(start,start+n).join('');
  let lo=0,hi=Math.min(remaining,120);
  while(fits(part(hi))){lo=hi;if(hi===remaining)break;hi=Math.min(remaining,hi*2)}
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(fits(part(mid)))lo=mid;else hi=mid-1}
  let end=start+Math.max(1,lo);
  // Prefer a natural word / paragraph break, while not leaving a mostly empty page.
  if(end<chars.length){const lower=start+Math.max(1,Math.floor((end-start)*.65));
   for(let i=end;i>=lower;i--)if(/\s|[.!؟،؛…]/u.test(chars[i-1])){end=i;break}}
  pages.push({start,end,text:chars.slice(start,end).join('')});start=end;
 }
 return pages
}
class TypedMessage{
 constructor(s){this.chars=graphemes(s);this.index=0;this.elapsed=0;this.interval=Math.max(.002,Math.min(.037,28/Math.max(1,this.chars.length)));this.next=this.interval;this.text='';this.done=this.chars.length===0}
 seek(index){this.index=Math.max(0,Math.min(this.chars.length,index));this.text=this.chars.slice(0,this.index).join('');this.elapsed=0;this.next=this.interval;this.done=this.index>=this.chars.length;return this}
 step(dt){if(this.done)return false;this.elapsed+=dt;let changed=false;while(this.elapsed>=this.next&&this.index<this.chars.length){const c=this.chars[this.index++];this.text+=c;changed=true;let pause=/[\n.!؟،…]/.test(c)?Math.min(.13,this.interval*4):0;this.next+=this.interval+pause}this.done=this.index>=this.chars.length;return changed}
}
export {clamp,lerp,ease,cover,layout,point,local,dist,LEFT,RIGHT,Trace,config,graphemes,paginateText,TypedMessage};