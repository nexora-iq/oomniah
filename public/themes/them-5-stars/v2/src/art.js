import {nameLayout,paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';
import {keepsakeImage,keepsakePng,drawContained} from '/theme-runtime/keepsake-output.js';

const font = 'StarsCanvas, "Times New Roman", serif';
const random = (seed) => {
 let value = seed;
 return () => {value = (Math.imul(value,1664525) + 1013904223) >>> 0;return value/4294967296;};
};
let fonts;
export function loadFonts(){
 return fonts ??= Promise.all(['Regular','Bold'].map(async name=>{
  const url = new URL('../assets/fonts/NotoNaskhArabic-'+name+'.ttf',import.meta.url);
  const instance = new FontFace('StarsCanvas','url('+url.href+')',{weight:name==='Bold'?'700':'400'});
  await instance.load();document.fonts.add(instance);
 })).catch(error=>{fonts=undefined;throw error;});
}
function canvas(w,h){
 const result=document.createElement('canvas');
 result.width=Math.max(1,Math.ceil(w));result.height=Math.max(1,Math.ceil(h));return result;
}
const circle = Math.PI*2;
function sparkleSprite(color){
 const result=canvas(72,72),ctx=result.getContext('2d');
 const glow=ctx.createRadialGradient(36,36,0,36,36,36);
 glow.addColorStop(0,'#fffaf0');glow.addColorStop(.07,'#fff6d8');glow.addColorStop(.17,color+'bd');
 glow.addColorStop(.38,color+'45');glow.addColorStop(1,color+'00');
 ctx.fillStyle=glow;ctx.fillRect(0,0,72,72);
 ctx.fillStyle='#ffefd2';ctx.beginPath();
 ctx.moveTo(36,7);ctx.lineTo(38,33);ctx.lineTo(65,36);ctx.lineTo(38,39);ctx.lineTo(36,66);ctx.lineTo(33,39);ctx.lineTo(7,36);ctx.lineTo(33,33);ctx.closePath();ctx.fill();
 return result;
}
let sprite;
function star(ctx,x,y,r){
 sprite??=sparkleSprite('#edb060');
 ctx.drawImage(sprite,x-r,y-r,r*2,r*2);
}

function sampleGlyphs(name,width,height,maxSize){
 const mask=canvas(width,height),ctx=mask.getContext('2d',{willReadFrequently:true});
 const layout=nameLayout(ctx,name,width*.96,height*.91,maxSize,'700',font);
 paintName(ctx,layout,width/2,height/2,'#ffeaca');
 const pixels=ctx.getImageData(0,0,mask.width,mask.height).data;
 const rng=random(80391),points=[],stride=width>800?4:3;
 for(let y=1;y<mask.height;y+=stride){
  for(let x=1;x<mask.width;x+=stride){
   let best=0,px,py;
   for(let j=y-1;j<Math.min(mask.height,y+stride-1);j++){
    for(let i=x-1;i<Math.min(mask.width,x+stride-1);i++){
     const a=pixels[(j*mask.width+i)*4+3];
     if(a>best){best=a;px=i;py=j;}
    }
   }
   if(best<70)continue;
   const jitter=rng(),glow=rng()<.042, r=glow?4+rng()*12:.38+rng()*1.18;
   points.push({x:px+(jitter-.5)*stride,y:py+(rng()-.5)*stride,glow,r,luma:.24+rng()*.76,seed:rng()});
  }
 }
 return {mask,points};
}
function drawPoint(ctx,point,x,y,alpha){
 ctx.globalAlpha=point.luma*alpha;
 if(point.glow){star(ctx,x,y,point.r);return;}
 ctx.fillStyle=point.seed<.42?'#ffc068':point.seed<.68?'#ffe0a6':'#fff7dd';
 ctx.beginPath();ctx.arc(x,y,point.r,0,circle);ctx.fill();
}
function dustCurve(ctx,w,h,scene,time){
 const rng=random(78431),n=w<600?530:740;
 for(let i=0;i<n;i++){
  const t=rng(),width=w*(scene==='name'?.94:1.04),spread=(rng()-.5)*(3+12*Math.sin(Math.PI*t));
  const x=w*.5+(t-.5)*width;
  const y=h*(.52+.22*Math.sin((t-.72)*Math.PI*2)) + spread;
  ctx.globalAlpha=(rng()*.73+.12)*(.86+.14*Math.sin(i+time*.0012));
  ctx.fillStyle=i%4===0?'#fff5ce':'#ffce87';
  const size=i%19===0?1.9:.44+rng()*.86;
  ctx.fillRect(x,y,size,size);
  if(i%127===0)star(ctx,x,y,8+rng()*10);
 }
 ctx.globalAlpha=1;
}
export function makeSky(surface){
 const ctx=surface.getContext('2d');
 if(!ctx)return {resize(){},form(){return 0;},burst(){},draw(){},reset(){}};
 let w=1,h=1,shape,pointList=[],origin,area,background=[],sparks=[];
 function resize(width,height){
  w=width;h=height;
  const ratio=Math.min(devicePixelRatio,2);
  surface.width=Math.round(width*ratio);surface.height=Math.round(height*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  const rng=random(5531);
  background=Array.from({length:Math.min(138,Math.round(w*h/3700))},()=>({x:rng()*w,y:rng()*h,phase:rng()*circle,r:.35+rng()*.75}));
 }
 function form(text,bounds,selected){
  area=bounds;origin=selected;
  const factor=Math.min(1,bounds.width>930?930/bounds.width:1);
  shape=sampleGlyphs(text,bounds.width*factor,bounds.height*factor,Math.min(bounds.width*.56,bounds.height*.87)*factor);
  const rng=random(126787);
  pointList=shape.points.map(p=>({...p,x:p.x/factor,y:p.y/factor,fromX:rng()<.4?origin.x*w:rng()*w,fromY:rng()<.38?origin.y*h:rng()*h,
    bend:(rng()-.5)*h*.38,delay:rng()*.32}));
  const settled=canvas(bounds.width,bounds.height),sc=settled.getContext('2d');
  // A soft translucent core keeps the isolated dots of Arabic letters readable.
  sc.globalAlpha=.23;
  sc.shadowBlur=11;sc.shadowColor='#ffad52';sc.drawImage(shape.mask,0,0,bounds.width,bounds.height);
  sc.shadowBlur=0;pointList.forEach(p=>drawPoint(sc,p,p.x,p.y,1));sc.globalAlpha=1;
  shape.settled=settled;
  return pointList.length;
 }
 function burst(x,y,now,strong=false){
  const count=strong?55:15;
  for(let i=0;i<count;i++){
   const angle=Math.random()*circle, speed=8+Math.random()*(strong?165:48);
   sparks.push({x,y,dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed,age:now,duration:strong?950:560,r:Math.random()*1.6+.5});
  }
  if(sparks.length>180)sparks=sparks.slice(-180);
 }
 function draw(scene,elapsed,globalTime,reduced){
  ctx.clearRect(0,0,w,h);
  if(!reduced){
   for(const p of background){
    ctx.globalAlpha=.11+.32*(1+Math.sin(globalTime*.00105+p.phase))*.5;
    ctx.fillStyle='#e2edff';ctx.fillRect(p.x,p.y,p.r,p.r);
   }
   if(scene!=='waiting'&&globalTime%23000>19250&&globalTime%23000<19800){
    const t=(globalTime%23000-19250)/550,x=w*(.82-.24*t),y=h*(.12+.18*t);
    ctx.globalAlpha=Math.sin(t*Math.PI)*.65;ctx.strokeStyle='#e0edff';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+38,y-17);ctx.stroke();
   }
   ctx.globalAlpha=1;
  }
  if(['name','sender','opening','letter','ending'].includes(scene))dustCurve(ctx,w,h,scene,reduced?0:globalTime);
  if(scene==='name'&&shape?.settled){
   const progress=reduced?1:Math.min(1,elapsed/2000);
   if(progress===1)ctx.drawImage(shape.settled,area.x,area.y);
   else {
    for(const p of pointList){
     const t=Math.max(0,Math.min(1,(progress-p.delay)/(1-p.delay))),ease=t*t*(3-2*t);
     const x=p.fromX+(area.x+p.x-p.fromX)*ease;
     const y=p.fromY+(area.y+p.y-p.fromY)*ease+Math.sin(t*Math.PI)*p.bend;
     if(t>0)drawPoint(ctx,p,x,y,Math.min(1,t*3));
    }
   }
  }
  if(scene==='sender'&&shape&&!reduced&&elapsed<1080){
   const progress=Math.min(1,elapsed/1080);
   for(let i=0;i<pointList.length;i+=3){
    const p=pointList[i],endX=p.seed*w,endY=h*(.54+.17*Math.sin((p.seed-.28)*circle));
    drawPoint(ctx,p,area.x+p.x+(endX-area.x-p.x)*progress,area.y+p.y+(endY-area.y-p.y)*progress+Math.sin(progress*Math.PI)*p.bend,1-progress);
   }
  }
  if(scene==='ending'&&!reduced&&elapsed<1100){
   const rng=random(1297),progress=elapsed/1100,count=w<600?65:100;
   const spread=Math.min(w*.23,h*.185);
   for(let i=0;i<count;i++){
    const side=rng()<.5?-1:1,angle=rng()*circle;
    const startX=w*.5+side*spread*(.94+rng()*.4);
    const startY=h*(.24+rng()*.53),speed=8+rng()*38;
    const x=startX+Math.cos(angle)*speed*progress;
    const y=startY+Math.sin(angle)*speed*progress;
    ctx.globalAlpha=Math.sin(progress*Math.PI)*(.23+rng()*.7);
    ctx.fillStyle=i%3?'#ffc87a':'#fff4d2';
    const size=.6+rng()*1.75;
    if(i%13===0)star(ctx,x,y,size*6);else ctx.fillRect(x,y,size,size);
   }
  }
  sparks=sparks.filter(p=>globalTime-p.age<p.duration);
  for(const p of sparks){
   const t=Math.min(1,(globalTime-p.age)/p.duration);
   ctx.globalAlpha=(1-t)*.9;star(ctx,p.x+p.dx*t,p.y+p.dy*t,p.r*4);
  }
  ctx.globalAlpha=1;
 }
 return {resize,form,burst,draw,reset(){shape=undefined;sparks=[];}};
}
function cover(ctx,image,w,h){
 const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight);
 const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
 ctx.drawImage(image,(w-width)/2,(h-height)/2,width,height);
}
export async function makeMemory({personal,recipient,sender,phrase,selected},signal,screen=canvas(1080,1920)){
 const [sky,logo]=await Promise.all([
  keepsakeImage(new URL('../assets/backgrounds/03_deep_sky_portrait.webp',import.meta.url).href,signal),
  keepsakeImage('/brand/v1/mark-white.svg',signal),loadFonts(),
 ]);
 if(signal.aborted)throw Error('cancelled');
 const ctx=screen.getContext('2d',{alpha:false}),w=1080,h=1920;
 cover(ctx,sky,w,h);
 const shade=ctx.createLinearGradient(0,0,0,h);
 shade.addColorStop(0,'#060b15a0');shade.addColorStop(.58,'#060b1510');shade.addColorStop(1,'#060b15ad');
 ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
 ctx.strokeStyle='#f6d29a';ctx.lineWidth=3;ctx.shadowColor='#ffbd60';ctx.shadowBlur=22;
 ctx.strokeRect(43,46,994,1828);ctx.shadowBlur=0;
 ctx.strokeStyle='#f4cb7777';ctx.lineWidth=1;ctx.strokeRect(55,58,970,1804);
 [[43,46],[1037,46],[43,1874],[1037,1874]].forEach(([x,y])=>star(ctx,x,y,37));
 if(personal&&recipient){
  const shaped=sampleGlyphs(recipient,890,380,215);
  ctx.globalAlpha=.2;ctx.drawImage(shaped.mask,95,124);ctx.globalAlpha=1;
  shaped.points.forEach(p=>drawPoint(ctx,p,p.x+95,p.y+124,1));ctx.globalAlpha=1;
 }
 if(personal&&sender)paintName(ctx,nameLayout(ctx,'من '+sender,870,145,72,'400',font),540,535,'#fff0d4');
 const center=[500+(selected.x-.5)*110,930+(selected.y-.56)*105];
 const constellation=[[130,960],[218,808],[339,872],center,[693,1020],[814,1110],[913,1024],[888,879]];
 ctx.strokeStyle='#f4cb797a';ctx.lineWidth=2;ctx.beginPath();
 constellation.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
 constellation.forEach(([x,y],i)=>star(ctx,x,y,i===3?171:46+(i%3)*7));
 const rng=random(82245);
 for(let i=0;i<70;i++){
  const x=83+rng()*910,y=440+rng()*1030;
  ctx.globalAlpha=.32+rng()*.35;star(ctx,x,y,2+rng()*9);
 }
 ctx.globalAlpha=1;
 paintName(ctx,nameLayout(ctx,phrase,880,200,76,'400',font),540,1547,'#fff0d4');
 const tint=canvas(210,95),t=tint.getContext('2d');
 drawContained(t,logo,0,0,210,95);t.globalCompositeOperation='source-in';t.fillStyle='#f8d894';t.fillRect(0,0,210,95);
 ctx.strokeStyle='#e2b57478';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(151,1770);ctx.lineTo(408,1770);ctx.moveTo(672,1770);ctx.lineTo(929,1770);ctx.stroke();
 ctx.drawImage(tint,435,1722);
 return screen;
}
export async function exportMemory(options,signal){return keepsakePng(await makeMemory(options,signal));}
