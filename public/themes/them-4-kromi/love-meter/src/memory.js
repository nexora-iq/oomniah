import {keepsakeImage,drawContained,keepsakePng} from '/theme-runtime/keepsake-output.js';
import {nameLayout,paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';

export async function loveMemory(config,phrase,signal){
 const [characters,logo,photos]=await Promise.all([
  keepsakeImage(new URL('../assets/melody.webp',import.meta.url).href,signal),
  keepsakeImage('/brand/v1/wordmark-white.png',signal),
  Promise.all(config.photos.map(({src})=>keepsakeImage(src,signal))),
 ]);
 if(signal.aborted)throw Error('cancelled');
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
 const ctx=canvas.getContext('2d',{alpha:false});
 const sky=ctx.createRadialGradient(540,650,10,540,650,1250);sky.addColorStop(0,'#704e93');sky.addColorStop(.58,'#422a66');sky.addColorStop(1,'#1b122d');
 ctx.fillStyle=sky;ctx.fillRect(0,0,1080,1920);ctx.strokeStyle='#e7a9ee88';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(44,44,992,1832,42);ctx.stroke();
 ctx.font='35px serif';ctx.fillStyle='#f5bbef9c';
 for(let i=0;i<25;i++)ctx.fillText(i%3===0?'♥':'✦',60+(i*193)%950,85+(i*281)%1730);
 const name=(value,y,h,max,sizeColor)=>paintName(ctx,nameLayout(ctx,value,890,h,max,'700','system-ui,sans-serif'),540,y,sizeColor);
 name(config.recipient,159,130,67,'#ffdeef');
 drawContained(ctx,characters,255,225,570,430);
 ctx.fillStyle='#8856b3';ctx.beginPath();ctx.roundRect(308,643,464,138,35);ctx.fill();ctx.stroke();
 ctx.fillStyle='#281838';ctx.beginPath();ctx.roundRect(333,669,414,87,24);ctx.fill();
 ctx.fillStyle='#ffc8f1';ctx.font='bold 86px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('∞',540,708);
 name('من '+config.sender,839,94,48,'#ffd1ed');
 if(photos.length){
  const cols=photos.length<=2?photos.length:Math.ceil(Math.sqrt(photos.length));
  const rows=Math.ceil(photos.length/cols);
  const gap=13,w=(902-(cols-1)*gap)/cols,h=(715-(rows-1)*gap)/rows;
  photos.forEach((photo,i)=>{
   const row=Math.floor(i/cols),count=Math.min(cols,photos.length-row*cols);
   const x=(1080-count*w-(count-1)*gap)/2+(i%cols)*(w+gap),y=903+row*(h+gap);
   ctx.fillStyle='#2c1b42';ctx.beginPath();ctx.roundRect(x,y,w,h,13);ctx.fill();ctx.stroke();
   drawContained(ctx,photo,x+6,y+6,w-12,h-12);
  });
 }else{
  ctx.fillStyle='#ffcdef';ctx.font='110px system-ui';ctx.fillText('♥',540,1210);
 }
 name(phrase,1695,115,45,'#ffebf4');
 ctx.fillStyle='#fff1f7';ctx.beginPath();ctx.roundRect(447,1784,186,60,24);ctx.fill();drawContained(ctx,logo,476,1790,128,47);
 return keepsakePng(canvas);
}
