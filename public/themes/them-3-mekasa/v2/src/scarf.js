import {clamp, dragProgress} from './core.js';

const ease=t=>1-Math.pow(1-clamp(t),3);
class Fabric {
 constructor(canvas,img,{interactive=false,folded=false,onReveal=()=>{}}={}){
  this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true});this.img=img;this.interactive=interactive;this.folded=folded;this.dirty=true;this.onReveal=onReveal;this.active=false;this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;this.dx=0;this.dy=0;this.progress=0;this.pointer=null;this.finished=false;this.sweep=false;this.tail=[];this.t=0;this.last=0;
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas);
  if(interactive)this.bind();
 }
 resize(){const r=this.canvas.getBoundingClientRect();if(!r.width||!r.height)return;this.w=r.width;this.h=r.height;this.dpr=Math.min(1.6,devicePixelRatio||1);this.canvas.width=Math.round(r.width*this.dpr);this.canvas.height=Math.round(r.height*this.dpr);this.draw(this.t)}
 start(){if(this.active)return;this.active=true;this.finished=false;this.last=0;this.resize();this.frame=requestAnimationFrame(this.tick)}
 destroy(){this.stop();this.observer.disconnect()}
 stop(){this.active=false;cancelAnimationFrame(this.frame);this.reset()}
 reset(){this.dirty=true;this.dx=this.dy=this.progress=0;this.pointer=null;this.finished=false;this.sweep=false;this.anim=null;this.canvas.parentElement.classList.remove('dragging')}
 tick=(ms)=>{if(!this.active)return;const dt=this.last?Math.min(.05,(ms-this.last)/1000):0;this.last=ms;this.t+=this.reduced?0:dt;
  if(this.anim){this.anim.age+=dt;const q=ease(this.anim.age/this.anim.duration),a=this.anim;this.dx=a.x0+(a.x1-a.x0)*q;this.dy=a.y0+(a.y1-a.y0)*q;this.progress=a.p0+(a.p1-a.p0)*q;if(q>=1){this.anim=null;this.dirty=true;if(a.done)a.done()}}
  if(this.folded){if(this.dirty||((this.pointer||this.anim)&&(!this.drawAt||ms-this.drawAt>=30))){this.draw(this.t);this.drawAt=ms;this.dirty=!this.img.naturalWidth}}else if(!this.drawAt||ms-this.drawAt>=31||this.pointer||this.anim){this.drawAt=ms;this.draw(this.t)}if(this.active)this.frame=requestAnimationFrame(this.tick)
 }
 curve(u,t){const w=this.w,h=this.h,base=Math.min(w*.85,660),amp=Math.min(h*.22,70),wind=this.reduced?0:t;const p=this.progress,c=(u-.5)*2;
  // A long textile plane maps onto a flowing, variable-curvature centerline. Pulling the right or left end straightens it while the rest follows.
  let x=w/2+(u-.5)*base*(1+.18*p), y=h*.5+amp*(Math.sin(u*Math.PI*2.1-.8+wind*.74)*.72+Math.sin(u*Math.PI*4.1+wind*1.3)*.17)*(1-.72*p)+c*amp*.32;
  const f=this.pointer?.side==='left'?1-u:u,follow=this.sweep?1:Math.pow(.18+.82*f,1.3);
  x+=this.dx*follow;y+=this.dy*follow;
  return {x,y}
 }
 draw(t){if(!this.w||!this.h||!this.img.complete||!this.img.naturalWidth)return;
  if(this.folded){this.drawFolded();return}
  const ctx=this.ctx,w=this.w,h=this.h,d=this.dpr;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
  const strips=32,iw=this.img.naturalWidth,ih=this.img.naturalHeight,clothH=Math.min(Math.max(w*.157,35),100,h*.36),ts=this.reduced?0:t;
  const pts=Array.from({length:strips+1},(_,i)=>this.curve(i/strips,ts));this.tail=[pts[0],pts[strips]];
  // Shared vertices eliminate the jagged seams from independently rotated strips.
  const edges=pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(strips,i+1)],l=Math.hypot(b.x-a.x,b.y-a.y)||1,nx=-(b.y-a.y)/l,ny=(b.x-a.x)/l,u=i/strips,half=clothH*(.89+.14*Math.sin(u*7+ts*.8))*(1-.04*this.progress)/2;return [{x:p.x-nx*half,y:p.y-ny*half},{x:p.x+nx*half,y:p.y+ny*half}]});
  const tri=(s0,s1,s2,d0,d1,d2)=>{
   const sx=s1.x-s0.x,sy=s1.y-s0.y,tx=s2.x-s0.x,ty=s2.y-s0.y,den=sx*ty-sy*tx,dx=d1.x-d0.x,dy=d1.y-d0.y,ex=d2.x-d0.x,ey=d2.y-d0.y;
   const A=(dx*ty-ex*sy)/den,B=(dy*ty-ey*sy)/den,C=(ex*sx-dx*tx)/den,D=(ey*sx-dy*tx)/den,E=d0.x-A*s0.x-C*s0.y,F=d0.y-B*s0.x-D*s0.y;
   const center={x:(d0.x+d1.x+d2.x)/3,y:(d0.y+d1.y+d2.y)/3};ctx.save();ctx.beginPath();[d0,d1,d2].forEach((p,i)=>{const len=Math.hypot(p.x-center.x,p.y-center.y)||1,x=p.x+(p.x-center.x)/len*.43,y=p.y+(p.y-center.y)/len*.43;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.closePath();ctx.clip();ctx.transform(A,B,C,D,E,F);ctx.drawImage(this.img,0,0);ctx.restore();
  };
  for(let i=0;i<strips;i++){const x=iw*i/strips,n=iw*(i+1)/strips,[a,b]=edges[i],[c,e]=edges[i+1],s0={x,y:0},s1={x:n,y:0},s2={x,y:ih},s3={x:n,y:ih};tri(s0,s1,s2,a,c,b);tri(s1,s3,s2,c,e,b)}

 } 
 foldedBox(){const w=this.w,h=this.h,size=Math.min(w*.94,h*.93,440),r=this.img.naturalWidth/this.img.naturalHeight,W=r>=1?size:size*r,H=r>=1?size/r:size;const pressed=this.pointer? .985:1;return {x:w/2-W*pressed/2,y:h/2-H*pressed/2-3,w:W*pressed,h:H*pressed}}
 drawFolded(){
  const ctx=this.ctx,w=this.w,h=this.h,d=this.dpr,im=this.img;
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
  const b=this.foldedBox(),iw=im.naturalWidth,ih=im.naturalHeight;
  const dragging=this.pointer||this.anim||this.finished||Math.abs(this.dx)+Math.abs(this.dy)>.1;
  const side=this.pointer?.side||this.dragSide||'right',sweepBlend=this.sweep?clamp((this.anim?.age??.25)/.22):0;
  const vtx=(u,v)=>{
   // Upper folds stay comparatively anchored; the held fringe follows the hand.
   // A little overall translation avoids pinching or inverted fabric triangles on longer drags.
   const tailSide=side==='left'?1-u:u,tailWeight=Math.pow(Math.max(0,v-.15)/.85,1.75)*(.25+.75*Math.pow(tailSide,1.3)),local=.19+.81*tailWeight,q=local+(1-local)*sweepBlend,dx=this.dx,dy=this.dy;
   const stretch=(1-sweepBlend)*Math.min(10,Math.hypot(dx,dy)*.055)*Math.sin(Math.PI*u)*v;
   return {x:b.x+u*b.w+dx*q,y:b.y+v*b.h+dy*q+stretch};
  };
  this.tail=[vtx(.18,.78),vtx(.75,.89)];this.hitBox=b;
  if(!dragging){ctx.drawImage(im,b.x,b.y,b.w,b.h);return}
  if(this.sweep&&sweepBlend>=1){ctx.drawImage(im,b.x+this.dx,b.y+this.dy,b.w,b.h);return}
  const nx=6,ny=7;
  const tri=(s0,s1,s2,d0,d1,d2)=>{
   const sx=s1.x-s0.x,sy=s1.y-s0.y,tx=s2.x-s0.x,ty=s2.y-s0.y,den=sx*ty-sy*tx,dx=d1.x-d0.x,dy=d1.y-d0.y,ex=d2.x-d0.x,ey=d2.y-d0.y;
   const A=(dx*ty-ex*sy)/den,B=(dy*ty-ey*sy)/den,C=(ex*sx-dx*tx)/den,D=(ey*sx-dy*tx)/den,E=d0.x-A*s0.x-C*s0.y,F=d0.y-B*s0.x-D*s0.y;
   const center={x:(d0.x+d1.x+d2.x)/3,y:(d0.y+d1.y+d2.y)/3};
   ctx.save();ctx.beginPath();[d0,d1,d2].forEach((p,i)=>{const len=Math.hypot(p.x-center.x,p.y-center.y)||1,x=p.x+(p.x-center.x)/len*.38,y=p.y+(p.y-center.y)/len*.38;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.closePath();ctx.clip();ctx.transform(A,B,C,D,E,F);const left=Math.max(0,Math.min(s0.x,s1.x,s2.x)-2),top=Math.max(0,Math.min(s0.y,s1.y,s2.y)-2),right=Math.min(iw,Math.max(s0.x,s1.x,s2.x)+2),bottom=Math.min(ih,Math.max(s0.y,s1.y,s2.y)+2);ctx.drawImage(im,left,top,right-left,bottom-top,left,top,right-left,bottom-top);ctx.restore();
  };
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const u=x/nx,v=y/ny,U=(x+1)/nx,V=(y+1)/ny,a=vtx(u,v),b=vtx(U,v),c=vtx(u,V),d=vtx(U,V),s0={x:u*iw,y:v*ih},s1={x:U*iw,y:v*ih},s2={x:u*iw,y:V*ih},s3={x:U*iw,y:V*ih};tri(s0,s1,s2,a,b,c);tri(s1,s3,s2,b,d,c)}
 }

 bind(){const c=this.canvas;const rel=e=>{const r=c.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
  c.addEventListener('pointerdown',e=>{if(!this.active||this.finished||this.anim||!this.tail.length)return;const p=rel(e),dl=Math.hypot(p.x-this.tail[0].x,p.y-this.tail[0].y),dr=Math.hypot(p.x-this.tail[1].x,p.y-this.tail[1].y),radius=Math.max(58,this.w*.19);const hb=this.hitBox,inside=this.folded&&hb&&p.x>=hb.x-10&&p.x<=hb.x+hb.w+10&&p.y>=hb.y-10&&p.y<=hb.y+hb.h+10;if(Math.min(dl,dr)>radius&&!inside)return;e.preventDefault();this.pointer={id:e.pointerId,x:e.clientX,y:e.clientY,side:dl<dr?'left':'right'};this.dragSide=this.pointer.side;this.dirty=true;c.setPointerCapture?.(e.pointerId);c.parentElement.classList.add('dragging')});
  c.addEventListener('pointermove',e=>{if(!this.pointer||e.pointerId!==this.pointer.id)return;this.dx=e.clientX-this.pointer.x;this.dy=e.clientY-this.pointer.y;this.progress=dragProgress(this.dx,this.dy,this.w)});
  const end=(e,cancel)=>{if(!this.pointer||e.pointerId!==this.pointer.id)return;const complete=!cancel&&this.progress>=.82,side=this.pointer.side;c.parentElement.classList.remove('dragging');if(complete)this.reveal(side);else{this.animate(0,0,0,.36,()=>{this.pointer=null});this.pointer=null}};
  c.addEventListener('pointerup',e=>end(e,false));c.addEventListener('pointercancel',e=>end(e,true));c.addEventListener('lostpointercapture',e=>{if(this.pointer&&!this.finished)end(e,true)})
 }
 animate(x,y,p,duration,done){this.anim={x0:this.dx,y0:this.dy,p0:this.progress,x1:x,y1:y,p1:p,age:0,duration:this.reduced?.075:duration,done}}
 reveal(side='right'){if(this.finished)return;this.finished=true;this.pointer=null;this.sweep=true;const mag=Math.hypot(this.dx,this.dy);const sign=side==='left'?-1:1,ux=mag>10?this.dx/mag:sign,uy=mag>10?this.dy/mag:-.1;const distance=Math.max(this.w,this.h)*1.7;this.animate(ux*distance,uy*distance,1,.58,()=>this.onReveal())}
}
Fabric.paintFrame=(canvas,img,t=.5)=>{const f=Object.create(Fabric.prototype);Object.assign(f,{canvas,ctx:canvas.getContext('2d'),img,w:canvas.width,h:canvas.height,dpr:1,reduced:false,dx:0,dy:0,progress:0,pointer:null,sweep:false});f.draw(t);return canvas};
export {Fabric};