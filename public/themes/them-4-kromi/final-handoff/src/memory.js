import {keepsakeImage,drawContained,keepsakePng,keepsakePhotos} from '/theme-runtime/keepsake-output.js';
import {prepareNaskh} from '/theme-runtime/naskh.js';
import {nameLayout,paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';
import {fingerprintPaths} from './fingerprint.js';

const asset=name=>new URL('../assets/'+name,import.meta.url).href;

export async function loveMemory(config,outcome,phrase,signal){
 const [characters,device,logo,photos]=await Promise.all([
  keepsakeImage(asset(outcome.id==='infinity'?'duo-frame.webp':'finale-frame.webp'),signal),
  keepsakeImage(asset('device.webp'),signal),
  keepsakeImage('/brand/v1/wordmark-white.png',signal),
  keepsakePhotos(config.photos,signal),
  prepareNaskh(),
 ]);
 if(signal.aborted)throw Error('cancelled');
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
 const ctx=canvas.getContext('2d',{alpha:false});
 const sky=ctx.createLinearGradient(0,0,0,1920);
 sky.addColorStop(0,'#dcc0f0');sky.addColorStop(.44,'#f6d6ef');sky.addColorStop(1,'#fff0f7');
 ctx.fillStyle=sky;ctx.fillRect(0,0,1080,1920);
 const glow=ctx.createRadialGradient(540,619,22,540,619,620);
 glow.addColorStop(0,outcome.id==='infinity'?'#fff4d7':'#fff2f2');glow.addColorStop(1,'#fff2f200');
 ctx.fillStyle=glow;ctx.fillRect(0,140,1080,1020);
 ctx.strokeStyle='#fff8f8';ctx.lineWidth=4;ctx.beginPath();ctx.roundRect(46,46,988,1828,42);ctx.stroke();
 ctx.font='27px serif';ctx.fillStyle='#fff8df';
 for(const [x,y,mark] of [[123,228,'✦'],[860,350,'✦'],[184,592,'✧'],[948,702,'✧'],[136,1617,'✦'],[914,1664,'✦']])ctx.fillText(mark,x,y);
 ctx.beginPath();ctx.arc(865,179,47,-.84,2.34);ctx.quadraticCurveTo(890,188,896,144);ctx.fill();
 const name=(value,y,h,max,color)=>paintName(ctx,nameLayout(ctx,value,890,h,max,'400','"Oomnia Naskh",serif'),540,y,color);
 const gallery=photos.length>0;
 name(config.recipient,gallery?148:197,gallery?126:150,gallery?76:87,'#652d56');
 if(!gallery){
  ctx.save();ctx.rotate(-.10);
  ctx.fillStyle='#fff4ee9c';ctx.beginPath();ctx.ellipse(455,828,388,483,0,0,Math.PI*2);ctx.fill();
  ctx.restore();
 }
 drawContained(ctx,characters,...(gallery?[340,204,400,265]:[203,290,674,510]));
 const [x,y,w]=gallery?[310,387,460]:[182,674,716];
 const h=w*121/130;
 ctx.drawImage(device,x,y,w,h);
 ctx.fillStyle='#54243f';ctx.font='900 '+Math.round(w*(outcome.id==='infinity'?.187:outcome.label.length>5?.117:.13))+'px system-ui';
 ctx.direction='ltr';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(outcome.label,x+w*.497,y+h*.438);
 for(let i=0;i<8;i++){
  ctx.save();ctx.translate(x+w*.303+i*w*.051,y+h*.52);ctx.transform(1,0,-.32,1,0,0);
  ctx.fillStyle='#ed78af';ctx.beginPath();ctx.roundRect(0,0,w*.041,h*.025,4);ctx.fill();ctx.restore();
 }
 ctx.save();ctx.translate(x+w*.413,y+h*.665);ctx.scale(w*.176/180,w*.176/180);
 ctx.strokeStyle='#fff6dd';ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=4.8;
 for(const path of fingerprintPaths)ctx.stroke(new Path2D(path));ctx.restore();
 name('من '+config.sender,gallery?860:1427,gallery?84:140,gallery?49:62,'#713360');
 if(photos.length){
  const cols=photos.length<=2?photos.length:Math.ceil(Math.sqrt(photos.length));
  const rows=Math.ceil(photos.length/cols);
  const gap=13,cellW=(902-(cols-1)*gap)/cols,cellH=(686-(rows-1)*gap)/rows;
  photos.forEach((photo,i)=>{
   const row=Math.floor(i/cols),count=Math.min(cols,photos.length-row*cols);
   const left=(1080-count*cellW-(count-1)*gap)/2+(i%cols)*(cellW+gap),top=914+row*(cellH+gap);
   ctx.fillStyle='#fff6f7';ctx.beginPath();ctx.roundRect(left,top,cellW,cellH,14);ctx.fill();ctx.stroke();
   drawContained(ctx,photo,left+8,top+8,cellW-16,cellH-16);
  });
 }
 name(phrase,gallery?1697:1633,115,53,'#74365f');
 ctx.fillStyle='#fff6f4';ctx.beginPath();ctx.roundRect(441,1777,198,65,27);ctx.fill();
 drawContained(ctx,logo,475,1786,130,47);
 return keepsakePng(canvas);
}
