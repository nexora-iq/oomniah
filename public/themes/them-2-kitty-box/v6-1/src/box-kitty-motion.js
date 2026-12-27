import {paintGiftPaper} from '/theme-runtime/gift-paper.js';
/* Transparent photo-rendered box; V4 character with world-calibrated rim, hand grip, and floor.
   All paths are deterministic; scene progression is owned by the UI. */
import K from './kitty-rig.js';
const OomniaBoxKittyMotion=(()=>{
'use strict';

const W=432,H=768;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u;
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const tr=(t,keys)=>{if(t<=keys[0][0])return keys[0][1];for(let i=1;i<keys.length;i++){if(t<=keys[i][0]){let a=keys[i-1],b=keys[i],u=smooth((t-a[0])/(b[0]-a[0]));return Array.isArray(a[1])?a[1].map((v,j)=>mix(v,b[1][j],u)):mix(a[1],b[1],u)}}return keys.at(-1)[1]};
const duration={closed:0,untie:1.55,knock:.65,peek:1.02,open:1.48,exit:2.05,done:0};
const labels={closed:'الصندوق المغلق',untie:'فك الشريط',knock:'الطرق من الداخل',peek:'كيتي تطلّ من الصندوق',open:'تفتح الغطاء وتستند على الحافة',exit:'تدفع نفسها وتخرج',done:'استقرار كيتي بجانب الصندوق'};
function background(c,w,h){
 let g=c.createLinearGradient(0,0,w*.7,h);g.addColorStop(0,'#FFF9F7');g.addColorStop(.56,'#FCEBF0');g.addColorStop(1,'#EAC3D0');c.fillStyle=g;c.fillRect(0,0,w,h);
 g=c.createRadialGradient(w*.48,h*.41,0,w*.48,h*.48,Math.max(w,h)*.66);g.addColorStop(0,'rgba(255,255,255,.84)');g.addColorStop(.65,'rgba(255,255,255,.18)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h);
 paintGiftPaper(c,w,h,'box');
}
function softShadow(c,x,y,rx,ry,opacity){
 c.save();c.translate(x,y);c.scale(rx,ry);let g=c.createRadialGradient(0,0,.12,0,0,1);g.addColorStop(0,'rgba(110,54,75,'+opacity+')');g.addColorStop(.56,'rgba(126,65,86,'+(opacity*.55)+')');g.addColorStop(1,'rgba(126,65,86,0)');c.fillStyle=g;c.beginPath();c.ellipse(0,0,1,1,0,0,Math.PI*2);c.fill();c.restore();
}
function rowY(pair,x){return mix(pair[0][1],pair[1][1],(x-pair[0][0])/(pair[1][0]-pair[0][0]))}
function pose(t,p){return {...K.pose('idle',t),y:0,blink:0,expression:'neutral',smile:0,blush:.23,eyeOpen:1.08,tilt:0,...p}}
function cat(c,x,y,k,t,p,sx=1,sy=1){c.save();c.translate(x,y);c.scale(k*sx,k*sy);K.renderPuppet(c,{},pose(t,p),t,'سارة',{x:0,y:0});c.restore()}
function drawBox(c,frame,assets){const a=assets.atlas.frames[frame],im=assets.images[a.image];if(!im)return false;let [tw,th]=a.tile||assets.atlas.tile;let [x,y,w,h]=assets.atlas.crop;c.drawImage(im,a.x,a.y,tw,th,x,y,w,h);return true}
function clipBehindRim(c,geo,frame,withLid){
 const rim=geo.rim;const l=110,r=365;
 let bottomL=rowY(rim,l),bottomR=rowY(rim,r);
 c.beginPath();
 if(withLid){
  let roof=geo.lidFront;let topL=rowY(roof,l),topR=rowY(roof,r);
  c.moveTo(l,topL);c.lineTo(r,topR);
 }else {c.moveTo(l,-150);c.lineTo(r,-150)}
 c.lineTo(r,bottomR);c.lineTo(l,bottomL);c.closePath();c.clip();
}
function paws(c,geo,amount,force=0){
 let u=smooth(amount);
 if(u<=0)return;
 for(const [x,q] of [[182,-1],[289,1]]){
  let yy=rowY(geo.rim,x)+mix(20,-2,u)+force;
  c.save();c.beginPath();c.rect(x-20,rowY(geo.rim,x)-27,40,39);c.clip();K.renderPaw(c,x,yy,q*.08-.18,.41);c.restore();
 }
}
function grabHands(geo,x,y,k){
 const lx=182,rx=289,ly=rowY(geo.rim,lx)-2,ry=rowY(geo.rim,rx)-2;
 return {left:[(lx-x)/k,(ly-y)/k],right:[(rx-x)/k,(ry-y)/k],le:[-103,125],re:[101,125]};
}
function sample(scene,t,drag=0){
 t=Math.max(0,t||0);let frame=0,cam=0,kitty=null;
 if(scene==='untie')frame=Math.round(clamp(drag,0,24));
 else if(scene==='knock'){frame=Math.round(tr(t,[[0,24],[.10,25],[.17,26],[.25,24],[.36,25],[.42,26],[.52,24]]))}
 else if(scene==='peek'){
   frame=Math.round(tr(t,[[0,24],[.23,25],[.53,27],[.86,28],[1.02,28]]));
   kitty={x:244,y:tr(t,[[0,346],[.28,318],[.65,285],[1.02,278]]),k:.53,smile:0,eyeOpen:1.19,gazeX:tr(t,[[0,0],[.7,-2],[.92,3],[1.02,0]]),paws:0,behind:true,lid:true};
 }else if(scene==='open'){
   frame=Math.round(tr(t,[[0,28],[.38,30],[.77,35],[1.22,40],[1.48,40]]));
   kitty={x:244,y:tr(t,[[0,278],[.39,260],[.80,239],[1.12,235],[1.48,240]]),k:.53,smile:tr(t,[[0,0],[.64,0],[.93,.85],[1.48,.92]]),eyeOpen:tr(t,[[0,1.18],[.65,1.07],[1.48,1]]),gazeX:tr(t,[[0,0],[.50,-5],[.80,3],[1.48,0]]),tilt:tr(t,[[0,0],[.75,-.07],[1.48,.025]]),paws:tr(t,[[0,0],[.52,0],[.92,1],[1.48,1]]),behind:true,lid:frame<32};
 }else if(scene==='exit'||scene==='done'){
   let tt=scene==='done'?2.05:t;frame=40;cam=tr(tt,[[0,0],[.29,0],[.66,.45],[1.10,1],[2.05,1]]);
   let x=tr(tt,[[0,244],[.28,244],[.48,235],[.68,211],[.87,133],[1.12,15],[1.31,13],[2.05,13]]);
   let y=tr(tt,[[0,240],[.28,253],[.46,218],[.64,149],[.76,143],[.90,199],[1.14,321],[1.25,327],[1.42,316],[2.05,316]]);
   let k=tr(tt,[[0,.53],[.45,.53],[.9,.62],[1.14,.70],[2.05,.70]]);
   let sx=tr(tt,[[0,1],[.28,1.045],[.56,.975],[.76,.985],[1.14,1.065],[1.25,1.045],[1.42,1],[2.05,1]]);
   let sy=tr(tt,[[0,1],[.28,.93],[.56,1.03],[.76,1.02],[1.14,.93],[1.25,.94],[1.42,1],[2.05,1]]);
   if(tt>=1.08){let ground=432;let settle=tr(tt,[[1.08,0],[1.14,1],[1.25,1],[1.42,0],[2.05,0]]);y=ground-197*k*sy-1.5*settle}
   kitty={x,y,k,sx,sy,smile:tr(tt,[[0,.92],[.28,.19],[.47,.25],[.72,.92],[1.12,.10],[1.43,.96],[2.05,.92]]),tilt:tr(tt,[[0,.025],[.28,-.025],[.58,-.13],[.85,-.10],[1.14,.10],[1.43,-.055],[2.05,.015]]),
    paws:tr(tt,[[0,1],[.34,1],[.46,0],[2.05,0]]),behind:tt<.54,lid:false,grab:tt<.35,
    angle:tr(tt,[[0,0],[.28,-.015],[.60,-.16],[.85,-.12],[1.14,.05],[1.43,0],[2.05,0]]),
    ground:432,left:tr(tt,[[.35,[-68,141]],[.52,[-106,89]],[.75,[-118,66]],[1.10,[-91,106]],[1.40,[-63,141]],[2.05,[-63,141]]]),
    right:tr(tt,[[.35,[66,141]],[.52,[103,89]],[.75,[115,65]],[1.10,[99,108]],[1.40,[108,77]],[1.65,[122,72]],[1.85,[104,79]],[2.05,[104,92]]]),gazeX:tr(tt,[[0,0],[.27,-1],[.62,-5],[1.2,0]])};
 }else if(scene==='unwrapped')frame=24;
 return {frame,cam,kitty};
}
function draw(c,w,h,scene,t,assets,drag=0,idle=0){
 background(c,w,h);
 const base=Math.min(w/W,h/H),bx=(w-W*base)/2,by=(h-H*base)/2;
 const st=sample(scene,t,drag);let g=assets.geo[st.frame],s=mix(1.10,.81,st.cam),ox=mix(-21.6,98,st.cam),oy=mix(102,193,st.cam);
 c.save();c.translate(bx,by);c.scale(base,base);c.translate(ox,oy);c.scale(s,s);
 softShadow(c,218,403,165,33,.25);if(st.frame>12)softShadow(c,219,421,194,18,.11);
 const k=st.kitty;
 if(k&&!k.behind&&k.ground){let f=clamp((k.y+197*k.k*(k.sy||1)-285)/147);softShadow(c,k.x,k.ground,45+15*(1-f),12+6*(1-f),.10+.20*f)}
 if(!drawBox(c,st.frame,assets)){c.restore();return st}
 if(k){
    let live=idle>0?Math.sin(Math.PI*Math.min(1,idle/1.25)):0,
        blink=idle>0?Math.max(0,1-Math.abs(idle-.56)/.13):0,
        sway=Math.sin(idle*5.1)*live;
    let p={expression:k.smile>.6?'happy':'curious',smile:k.smile,blush:k.smile>.6?.69:.29,eyeOpen:k.eyeOpen??1.05,tilt:(k.tilt??0)+.023*sway,gazeX:(k.gazeX??0)+sway*2.7,angle:k.angle??0,blink,headY:-1.8*live,bowMotion:.035*sway,le:[-103,119],re:[103,119],left:k.left||[-63,141],right:k.right||[63,141]};
    if(idle>0&&!k.behind&&scene==='done'){p.right=[(p.right?.[0]||104)+3*sway,(p.right?.[1]||92)-12*live];p.re=[103,119]}
    if((scene==='open'||scene==='exit'&&k.grab)&&k.paws>.05)Object.assign(p,grabHands(g,k.x,k.y,k.k));
    if(k.behind){c.save();clipBehindRim(c,g,st.frame,k.lid);cat(c,k.x,k.y,k.k,t,p,k.sx||1,k.sy||1);c.restore();
      if(k.paws>0){paws(c,g,k.paws,scene==='exit'?tr(t,[[0,0],[.28,1],[.4,-3]]):0)}
    }else cat(c,k.x,k.y,k.k,t,p,k.sx||1,k.sy||1);
 }
 c.restore();return st;
}
return {W,H,duration,labels,draw,sample,background,softShadow};
})();
export default OomniaBoxKittyMotion;
