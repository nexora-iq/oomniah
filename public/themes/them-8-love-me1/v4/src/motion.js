import * as R from './rig.js';
// Full-body pose animation. The hug uses integrated rendered poses with real mutual
// occlusion, rather than assembling separately rotated arms over two standing bodies.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=v=>{v=clamp(v);return v*v*(3-2*v)},arc=v=>Math.sin(Math.PI*clamp(v)),PI=Math.PI;
const POSES=['idle','surprise','inspect','shrug','facepalm','joy','jump','approach','contact','hug','hug-sway','present','jump-honey','jump-cream'];
const im=(p,k)=>p.poses&&p.poses[k],iw=i=>i?.naturalWidth||i?.width||0,ih=i=>i?.naturalHeight||i?.height||0;
// Warp the entire plush silhouette: anchored feet, head leads the lean, soft torso
// compresses at impact. All cloth texture and overlapping paws stay intact.
function body(c,i,x,floor,s,{tilt=0,squash=1,stretch=1,warp=0,alpha=1}={}){
 if(!iw(i))return;
 const w=iw(i)*s*stretch,h=ih(i)*s*squash;
 c.save();c.globalAlpha*=clamp(alpha);c.translate(x,floor);c.rotate(tilt);
 if(Math.abs(warp)<.6)c.drawImage(i,-w/2,-h,w,h);
 else{
  const rows=18,sh=ih(i)/rows,dh=h/rows;
  for(let n=0;n<rows;n++){const q=1-(n+.5)/rows,shift=warp*q*q;c.drawImage(i,0,Math.max(0,n*sh-.45),iw(i),Math.min(sh+.9,ih(i)-Math.max(0,n*sh-.45)),-w/2+shift,-h+n*dh-.4,w,dh+.9)}
 }
 c.restore();
}
function shadow(c,x,y,r,alpha=.17){c.save();c.translate(x,y-1);c.scale(1,.19);const grad=c.createRadialGradient(0,0,0,0,0,r);grad.addColorStop(0,'rgba(92,45,34,'+alpha+')');grad.addColorStop(1,'rgba(92,45,34,0)');c.fillStyle=grad;c.beginPath();c.arc(0,0,r,0,2*PI);c.fill();c.restore()}
function floatingHearts(c,x,y,s,t,large=false){for(let i=0;i<7;i++){let q=(t*.29+i*.151)%1,ang=i*2.4;let xx=x+Math.sin(ang)*(135+45*q)*s,yy=y+Math.cos(ang)*(110+15*q)*s-q*34*s;c.save();c.globalAlpha=(.3+.5*Math.sin(q*PI))*(large?.95:.65);R.heart(c,xx,yy,(13+9*Math.sin(i*3.13)**2)*s,Math.sin(ang)*.24,true);c.restore()}}
function hugBurst(c,x,y,s,t){
 const q=(t-1.43)/.98;if(q<0||q>1)return;
 for(let i=0;i<10;i++){const a=i*2.399,spread=ease(q),r=(25+145*spread)*s,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r-q*55*s;c.save();c.globalAlpha=.82*Math.sin(Math.PI*q);R.heart(c,px,py,(12+7*Math.sin(i*2.4)**2)*s,Math.sin(a)*.45,true);c.restore()}
}
function poseMotion(name,t,n,s){
 const settle=arc(t/.72),wobble=Math.sin(t*13)*Math.exp(-t*3.4),breathe=Math.sin(t*2.1)*.008;
 let dx=0,dy=0,zoom=1,tilt=0,warp=0,squash=1+breathe,stretch=1-breathe*.55;
 if(name==='surprise'){dy=-45*s*arc(t/.62);tilt=wobble*.07;stretch+=settle*.08;squash+=settle*.035}
 if(name==='inspect'){zoom=1+.16*arc(t/1.18);warp=22*s*arc(t/.95);tilt=-.075*arc(t/1.2);dy=-6*s*settle}
 if(name==='shrug'){tilt=wobble*.20;dx=Math.sin(t*11)*15*s*Math.exp(-t*2);squash+=.045*settle}
 if(name==='facepalm'){tilt=-.13*settle;warp=-24*s*settle;squash-=.095*settle;stretch+=.05*settle;dy=3*s*settle}
 if(name==='joy'){dy=-58*s*arc(t/.74);tilt=wobble*.07;stretch+=.05*settle}
 // With a giant button the bear looks comically displaced upward and wobbles.
 if(n>=5){dy-=Math.min(38,(n-4)*6)*s;dx+=Math.sin(n*2.3)*Math.min(25,n*2)*s}
 return{dx,dy,zoom,tilt,warp,squash,stretch}
}
function openPaper(c,x,cy,w,h,q){
 const p=ease(q);if(p<=0)return;
 const sw=w*.72*p,sh=h*.64*p,yy=cy-h*.68*p;
 c.save();c.globalAlpha=clamp(p*1.7);c.translate(x,yy);c.rotate(-.025*(1-p));c.shadowColor='#6d33334a';c.shadowBlur=12;c.shadowOffsetY=4;
 R.round(c,-sw/2,-sh/2,sw,sh,Math.min(10,sw*.13));c.fillStyle='#fff8e9';c.fill();c.shadowColor='transparent';c.strokeStyle='#db9eaa';c.lineWidth=1.6;c.stroke();
 if(p>.27){R.heart(c,0,-sh*.24,Math.min(sw*.16,24),0,true);c.strokeStyle='#d9acaa';c.lineWidth=1.4;for(let i=0;i<3;i++){c.beginPath();c.moveTo(-sw*.29,-sh*.04+i*sh*.17);c.lineTo(sw*.29,-sh*.04+i*sh*.17);c.stroke()}}
 c.restore()
}
function drawStage(c,w,h,P,v={}){
 const phase=v.phase||'question',t=Math.max(0,v.t||0),dock=v.dock??76,avail=Math.max(50,h-dock),x=w/2,n=v.noCount||0;
 // Logical scale uses the atlas's source-pixel geometry; pair sizes shrink naturally as they hug.
 const solo=phase==='question'||phase==='neutral',s=Math.max(.07,Math.min(w/(solo?390:540),avail/(solo?600:550),1.65)),floor=(avail+Math.min(avail*.86,480*s))/2;
 c.clearRect(0,0,w,h);let hit=null;
 if(!P.poses||!iw(im(P,'idle')))return {heart:null};
 if(phase==='question'){
  let key=v.reaction||'idle';if(!iw(im(P,key)))key='idle';const obj=im(P,key);
  let pose=poseMotion(key,t,n,s);
  if(!n){const entry=ease(t/1.05);pose.dy+=(v.variant===1||v.variant===2?0:(1-entry)*avail);pose.dx+=(v.variant===1?-1:v.variant===2?1:0)*(1-entry)*w;pose.dy-=8*s*arc((t-.78)/.6)}
  else {const prev=v.previousReaction||'idle';if(t<.12&&iw(im(P,prev))){const q=ease(t/.12);shadow(c,x,floor,iw(im(P,prev))*s*.47);body(c,im(P,prev),x,floor,s,{squash:1-.12*q,stretch:1+.07*q,tilt:pose.tilt*.3});return {heart:null}}}
  const sine=Math.abs(Math.sin(pose.tilt||0));
  const sw=iw(obj)*pose.stretch+ih(obj)*pose.squash*sine,sh=ih(obj)*pose.squash+iw(obj)*pose.stretch*sine*.5;
  const scale=Math.max(.05,Math.min(s*pose.zoom,(w-14-2*Math.abs(pose.dx)-2*Math.abs(pose.warp))/Math.max(1,sw),(floor+pose.dy-9)/Math.max(1,sh))),px=x+pose.dx,py=floor+pose.dy;
  shadow(c,px,floor,iw(obj)*scale*.47,Math.max(.06,.17+pose.dy*.0015));
  body(c,obj,px,py,scale,pose);
 }else if(phase==='celebrate'){
  floatingHearts(c,x,floor-216*s,s,t,true);hugBurst(c,x,floor-246*s,s,t);
  if(t<.66){
   const A=im(P,'jump-honey'),B=im(P,'jump-cream'),q=ease(t/.66),jump=arc(t/.67);
   const ax=x-mix(80,118,q)*s, bx=mix(w+iw(B)*s*.32,x+120*s,q), ay=floor-73*s*jump,by=floor-21*s*Math.abs(Math.sin(t*19))*Math.sin(q*PI);
   shadow(c,ax,floor,iw(A)*s*.43,.13);shadow(c,bx,floor,iw(B)*s*.43,.13);
   body(c,A,ax,ay,s,{tilt:-.08*jump,squash:1+.065*jump,stretch:1-.035*jump});body(c,B,bx,by,s,{tilt:-.1*(1-q),warp:-11*s*(1-q),squash:1-.04*Math.abs(Math.sin(t*19))});
  }else{
   let name,tilt=0,squash=1,stretch=1,dy=0,dx=0,warp=0;
   if(t<1.10){name='approach';const q=ease((t-.66)/.44);dx=-8*s*(1-q);dy=-15*s*arc(q);tilt=-.02*(1-q)}
   else if(t<1.43){name='contact';const q=arc((t-1.10)/.33);squash=1-.12*q;stretch=1+.045*q;dy=4*s*q}
   else{
    const q=t-1.43,cycle=(q%2.1)/2.1;name=cycle>.38&&cycle<.80?'hug-sway':'hug';tilt=Math.sin(q*PI/1.05)*.055;warp=Math.sin(q*PI/1.05)*7*s;squash=1+.014*Math.sin(q*3);stretch=1-.009*Math.sin(q*3);dx=Math.sin(q*PI/1.05)*9*s;
    if(q<.32){const p=arc(q/.32);squash-=.04*p;stretch+=.025*p}
   }
   const obj=im(P,name),pose={tilt,squash,stretch,warp};
   shadow(c,x+dx,floor,iw(obj)*s*.46,.19);
   // Transition at physical contacts while the body is compressing. Normalized heights
   // and a brief dissolve avoid an instantaneous jump between the complete renderings.
   let prev=null,k=1;
   if(t>=1.10&&t<1.25){prev=im(P,'approach');k=ease((t-1.10)/.15)}
   else if(t>=1.43&&t<1.61){prev=im(P,'contact');k=ease((t-1.43)/.18)}
   else if(t>=1.61){const cyc=((t-1.43)%2.1)/2.1;
    if(cyc>.38&&cyc<.46){prev=im(P,'hug');k=ease((cyc-.38)/.08)}
    else if(cyc>.80&&cyc<.88){prev=im(P,'hug-sway');k=ease((cyc-.80)/.08)}
   }
   if(prev){const targetHeight=mix(ih(prev),ih(obj),k);
    body(c,prev,x+dx,floor+dy,s*targetHeight/ih(prev),{...pose,alpha:1-k});
    body(c,obj,x+dx,floor+dy,s*targetHeight/ih(obj),{...pose,alpha:k});
   }else body(c,obj,x+dx,floor+dy,s,pose)
  }
 }else if(phase==='neutral'){
  const obj=im(P,'idle');shadow(c,x,floor,iw(obj)*s*.42);body(c,obj,x,floor,s,{tilt:Math.sin(t*2)*.017})
 }else{
  const obj=im(P,'present'),q=clamp(v.openProgress||0),breathe=Math.sin(t*2)*.006;
  const ww=iw(obj)*s,hh=ih(obj)*s,py=floor-2*s*Math.sin(t*2);
  shadow(c,x,floor,ww*.45,.16);floatingHearts(c,x,py-hh*.52,s,t,false);
  body(c,obj,x,py,s*(1-.025*arc(q)),{squash:1+breathe,stretch:1-breathe*.5});
  // Normalized area tracks the actual rendered stitched plush heart.
  const cy=py-hh*.37,hw=ww*.52,hhit=hh*.44;hit={x:x-hw*.5,y:cy-hhit*.5,w:hw,h:hhit};
  if(q>0){openPaper(c,x,cy,hw,hhit,q)}
 }
 return {heart:hit,layout:{s,x,y:floor,avail,dock}}
}
export {drawStage,POSES};