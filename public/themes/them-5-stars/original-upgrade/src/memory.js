import {prepareNaskh} from '/theme-runtime/naskh.js';
import {keepsakeImage,drawContained,keepsakePng,keepsakePhotos} from '/theme-runtime/keepsake-output.js';
import {drawNight,sampleName,settledName} from './sky.js';
import {nameLayout,paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';

export async function starMemory({recipient,sender,photos,phrase,coordinate},signal){
 const [logo,pictures]=await Promise.all([
  keepsakeImage('/brand/v1/wordmark-white.png',signal),
  keepsakePhotos(photos,signal),
  prepareNaskh(),
 ]);
 if(signal.aborted)throw Error('cancelled');
 const canvas=document.createElement('canvas');
 canvas.width=1080;canvas.height=1920;
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('canvas');
 drawNight(ctx,1080,1920);
 ctx.strokeStyle='#b6bcd64c';ctx.lineWidth=2;ctx.strokeRect(46,46,988,1828);
 for(let ring=1;ring<=3;ring++){
  ctx.beginPath();ctx.ellipse(540,450,150+94*ring,92+54*ring,-.17,0,Math.PI*2);ctx.stroke();
 }
 for(let i=0;i<255;i++){
  const x=55+((i*17981)%969),y=55+((i*14329)%1807);
  ctx.fillStyle=i%7===0?'#ffe1a044':'#e4eaff4a';ctx.fillRect(x,y,1+i%3,1+i%3);
 }
 const specialX=92+coordinate.x*895,specialY=112+coordinate.y*175;
 const light=ctx.createRadialGradient(specialX,specialY,0,specialX,specialY,52);
 light.addColorStop(0,'#ffdd92aa');light.addColorStop(1,'#ffdd9200');
 ctx.fillStyle=light;ctx.fillRect(specialX-52,specialY-52,104,104);
 ctx.font='41px serif';ctx.fillStyle='#ffde9b';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('✦',specialX,specialY);
 settledName(ctx,sampleName(recipient,950,355,172,1950),65,278);
 const name=(value,y,h,sz,color)=>paintName(ctx,nameLayout(ctx,value,888,h,sz,'400','"Oomnia Naskh",serif'),540,y,color);
 name('من '+sender,702,120,55,'#ffdfa6');
 if(pictures.length){
  const cols=pictures.length<3?pictures.length:Math.ceil(Math.sqrt(pictures.length));
  const rows=Math.ceil(pictures.length/cols);
  const gap=16,w=(922-(cols-1)*gap)/cols,h=(803-(rows-1)*gap)/rows;
  pictures.forEach((image,i)=>{
   const row=Math.floor(i/cols),items=Math.min(cols,pictures.length-row*cols);
   const x=(1080-items*w-(items-1)*gap)/2+(i%cols)*(w+gap),y=790+row*(h+gap);
   ctx.fillStyle='#0b1329';ctx.strokeStyle='#8e98b877';ctx.lineWidth=2;
   ctx.beginPath();ctx.roundRect(x,y,w,h,12);ctx.fill();ctx.stroke();
   drawContained(ctx,image,x+6,y+6,w-12,h-12);
  });
 }else{
  ctx.strokeStyle='#ccc1a478';ctx.lineWidth=2;
  const constellation=[[250,1030],[405,945],[575,1090],[692,1052],[800,1260],[650,1350],[480,1265]];
  ctx.beginPath();constellation.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
  constellation.forEach(([x,y],i)=>{ctx.fillStyle=i%2?'#d9e4ff':'#ffdc91';ctx.beginPath();ctx.arc(x,y,i===2?8:4,0,Math.PI*2);ctx.fill();});
 }
 name(phrase,1705,122,55,'#fff0d6');
 ctx.fillStyle='#fff6e9';ctx.beginPath();ctx.roundRect(445,1790,190,60,26);ctx.fill();
 drawContained(ctx,logo,474,1797,132,44);
 return keepsakePng(canvas);
}
