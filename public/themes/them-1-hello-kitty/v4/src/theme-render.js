import {paintGiftPaper} from '/theme-runtime/gift-paper.js';
/* Canvas renderer used by browser, saves and headless visual review. */
import Rig from './kitty-rig.js';
import Core from './theme-core.js';
import {nameLayout,paintName} from './name-layout.js';
const OomniaKittyThemeRender=(()=>{
'use strict';
const R=Rig,C=Core;
const PALETTES={warm:['#FFF7FA','#F9DCE8','#FCEEF5'],rose:['#FFF4F8','#F6CCDE','#FFE6F0'],purple:['#FCF7FF','#E8D6F8','#F6E8FC'],heart:['#FFF5FA','#F6C2D9','#FCE2ED'],letter:['#745269','#483042','#83657A']};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));const ease=x=>1-Math.pow(1-clamp(x,0,1),3);
function rounded(c,x,y,w,h,r,fill,stroke,line=1){c.beginPath();c.roundRect(x,y,w,h,Math.min(r,w/2,h/2));if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}}
function heart(c,x,y,k,color,alpha=1){c.save();c.translate(x,y);c.scale(k,k);c.globalAlpha=alpha;c.beginPath();c.moveTo(0,8);c.bezierCurveTo(-17,-2,-10,-13,0,-7);c.bezierCurveTo(10,-13,17,-2,0,8);c.closePath();c.fillStyle=color;c.fill();c.restore()}
function bow(c,x,y,k,ang,alpha){c.save();c.translate(x,y);c.scale(k,k);c.rotate(ang);c.globalAlpha=alpha;c.strokeStyle='#DC6D9A';c.lineWidth=1.7;c.lineJoin='round';c.beginPath();c.moveTo(-3,-2);c.bezierCurveTo(-14,-17,-23,-10,-19,3);c.bezierCurveTo(-16,13,-5,8,-3,3);c.moveTo(3,-2);c.bezierCurveTo(14,-17,23,-10,19,3);c.bezierCurveTo(16,13,5,8,3,3);c.stroke();c.beginPath();c.arc(0,0,4.8,0,Math.PI*2);c.stroke();c.restore()}
function background(c,w,h,t,palette,seed=0){const colors=PALETTES[palette]||PALETTES.warm;let g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,colors[0]);g.addColorStop(.58,colors[2]);g.addColorStop(1,colors[1]);c.fillStyle=g;c.fillRect(0,0,w,h);
 if(palette==='letter')return;
 let rad=c.createRadialGradient(w*.5,h*.32,0,w*.5,h*.32,Math.max(w,h)*.65);rad.addColorStop(0,'rgba(255,255,255,0.84)');rad.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=rad;c.fillRect(0,0,w,h);
 const s=clamp(Math.min(w,h)/420,.68,1.3),phi=(seed%17)*.17;
 for(let i=0;i<9;i++){let x=[.07,.90,.13,.87,.06,.94,.13,.81,.91][i],y=[.09,.13,.29,.38,.59,.57,.82,.86,.95][i];heart(c,w*x,h*y+Math.sin(t*.44+i+phi)*6,s*(.39+.12*(i%3)),'#DC6D9A',.11+.025*(i%3))}
 for(const [x,y,a] of [[.093,.06,-.22],[.91,.93,.27]])bow(c,w*x,h*y,s*(.8+.04*Math.sin(t*.6+phi)),a,.2);
}
function img(c,a,x,y,w,h,mode='contain',r=0){if(!a||!a.width||!a.height)return;const sw=a.width,sh=a.height;let q=(mode==='cover'?Math.max:Math.min)(w/sw,h/sh),dw=sw*q,dh=sh*q;c.save();if(r>0){c.beginPath();c.roundRect(x,y,w,h,r);c.clip()}c.drawImage(a,x+(w-dw)/2,y+(h-dh)/2,dw,dh);c.restore()}
function propTarget(clip,t,w,h,images){const p=R.pose(clip,t),q=p.prop;if(!q||!images[q.id])return null;const a=images[q.id],height=q.w*a.height/a.width;
 const k=Math.min(w/360,h/620)*1.025*1.02*p.k;let px=q.x,py=q.y+(0.5-(q.anchor??.5))*height;
 let xx=px*Math.cos(p.angle)-py*Math.sin(p.angle),yy=px*Math.sin(p.angle)+py*Math.cos(p.angle)+p.y;
 const cx=w*(.5+p.x)+xx*k*p.sx,cy=h*(.42+p.stageY)+yy*k*p.sy;
 const ww=q.w*k*1.12,hh=height*k*1.10;
 const x=clamp(cx-ww/2,4,w-48),y=clamp(cy-hh/2,4,h-48);return {x,y,w:Math.min(w-x-4,Math.max(44,ww)),h:Math.min(h-y-4,Math.max(44,hh)),cx,cy};
}
function stage(c,w,h,state,data,images,t,{pointer=null,fromClip=null,fromTime=0,reduced=false}={}){
 const v=C.view(state,data),reading=v.panel==='letter';
 const time=reduced?({peek:2,enter:2,suspect:4.1,'bloom-pink':3,'bloom-purple':3}[v.clip]||3):reading?t*.24:t;
 const palette=v.palette||R.pose(v.clip,time).palette||'warm';
 background(c,w,h,reduced?0:t,palette,state.seed);
 if(palette!=='letter')paintGiftPaper(c,w,h,'kitty');
 if(v.panel==='keepsake')return {v,bubble:[w/2,h*.12],headVisible:true,target:null};
 let layout=v.panel==='letter'||v.panel==='album'?{characterScale:.33,centerX:.80,centerY:.81}:{};
 // Original V4 shape and performance; only letter/album composition shifts to the corner.
 let r=R.draw(c,w,h,{clip:v.clip,direction:state.direction,name:data.recipient,images,pointer:reading?null:pointer,clearedPetals:state.cleared,transparent:true,...layout,...((!layout.characterScale&&fromClip&&!['peek','enter'].includes(v.clip)&&state.id!=='inspect')?{fromClip,fromTime,transitionSeconds:.38}:{})},time);
 if(state.id==='heart'&&!reduced&&t<1.5){
  const target=propTarget(v.clip,time,w,h,images);if(target){for(let i=0;i<10;i++){let a=i*Math.PI*2/10,u=ease((t-i*.035)/1.05),rr=Math.min(w,h)*.39*(1-u);heart(c,target.cx+Math.cos(a)*rr,target.cy+Math.sin(a)*rr,.65+.13*(i%3),'#E86096',Math.max(0,.55*(1-u)))}}
 }
 let bubble=r.bubble||[w/2,h*.13];if(state.id==='inspect')bubble=[w/2,h*.87];if(v.panel==='album')bubble=[w/2,h*.075];if(v.action==='choice'&&['pinkChoice','purpleChoice'].includes(state.id))bubble=null;
 return {...r,v,bubble,target:v.action==='object'?propTarget(v.clip,time,w,h,images):null};
}
function fit(c,s,size,min,width,weight='bold'){let f=size;do{c.font=weight+' '+f+'px OomniaArabic, OomniaLatin, DejaVu Sans, Noto Color Emoji, Apple Color Emoji, sans-serif';if(c.measureText(String(s)).width<=width||f<=min)return f;f-=2}while(f>0);return min}
function text(c,s,x,y,size,color='#87415F',maxWidth=900,weight='bold'){c.save();c.direction='rtl';c.textAlign='center';c.textBaseline='middle';fit(c,s,size,Math.max(10,size*.45),maxWidth,weight);c.fillStyle=color;c.fillText(String(s),x,y,maxWidth);c.restore()}
function keepsake(c,w,h,data,flowers,images,photos,makeCanvas,logo){
 // Shared export coordinates: 1080 × 1920.
 c.save();c.scale(w/1080,h/1920);background(c,1080,1920,0,'rose',22);
 rounded(c,30,30,1020,1860,48,'#FFF8FB','#E8A7BE',3);
 if(logo)img(c,logo,425,79,230,62);
 else text(c,'أمنية | OOMNIA',540,110,34,'#B16B85',900,'normal');
 text(c,data.male?'ذكرى صُنعت لأجلك':'ذكرى صُنعت لأجلج',540,230,59,'#9B3F64',960);
 if(!data.privateShare){
  paintName(c,nameLayout(c,data.recipient,940,142,105),540,353,'#B74472');
  text(c,'بكل الحب، من',540,444,30,'#A56A81',940,'normal');
  paintName(c,nameLayout(c,data.sender,940,65,40,'normal'),540,493,'#A56A81');
 }
 const n=photos.length,topPhoto=1080;
 const size=n?480:680,hero=makeCanvas(360,640),hc=hero.getContext('2d');
 R.draw(hc,360,640,{clip:'affection',transparent:true,images},2.35);
 // Crop to the real character region, not the viewport or dialogue.
 c.drawImage(hero,0,100,360,400,540-size/2,n?535:600,size,size*400/360);
 const map={pink:'rose-pink-open',purple:'rose-purple-open',bouquet:'rose-bouquet',red:'rose-red-farewell'};
 const slots=flowers.length===2?[[205,n?765:925],[875,n?765:925]]:flowers.length===3?[[185,n?710:840],[895,n?710:840],[540,n?972:1330]]:flowers.length>=4?[[182,n?700:815],[898,n?700:815],[193,n?958:1130],[887,n?958:1130]]:[[540,n?1005:1340]];
 for(let i=0;i<flowers.length;i++){const [x,y]=slots[i]||[540,1000],sz=flowers[i]==='bouquet'?215:185;img(c,images[map[flowers[i]]],x-sz/2,y-sz/2,sz,sz)}
 if(n){
  let cols=n===1?1:n<=4?2:n<=8?3:Math.max(3,Math.ceil(Math.sqrt(n*1.5)));
  let rows=Math.ceil(n/cols),usable=n===1?760:890,gap=Math.min(22,210/Math.max(1,rows,cols)),cellW=(usable-gap*(cols-1))/cols,cellH=Math.min(cellW*.78,(575-gap*(rows-1))/rows),gridH=rows*cellH+(rows-1)*gap,gridY=topPhoto+(575-gridH)/2;
  for(let i=0;i<n;i++){let row=Math.floor(i/cols),inRow=Math.min(cols,n-row*cols),col=i%cols;let rowW=inRow*cellW+(inRow-1)*gap;let x=540-rowW/2+col*(cellW+gap),y=gridY+row*(cellH+gap);
   rounded(c,x,y,cellW,cellH,13,'#FFFCFD','#E7B1C5',2.4);img(c,photos[i],x+8,y+8,cellW-16,cellH-16,'contain',9);}
 }
 if(data.brandPhrase)paintName(c,nameLayout(c,data.brandPhrase,895,94,40,'normal'),540,n?1732:1640,'#9B3F64');
 text(c,'من أمنية، بكل حب',540,n?1814:1740,32,'#9B3F64',940);
 bow(c,540,1854,1.7,0,.9);c.restore();
}
return {stage,background,propTarget,keepsake,img,text,rounded,heart};
})();
export default OomniaKittyThemeRender;
