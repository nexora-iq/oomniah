import {keepsakeImage,keepsakePhotos,keepsakePng,drawContained as contain} from '/theme-runtime/keepsake-output.js';
import {nameLayout,paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';

const root='/themes/them-6-happy-birthday/';
const assets=['Images/1.png','Images/balloon1.png','Images/balloon2.png','Images/hat.png','/brand/v1/wordmark-red.png'];

export async function birthdayMemory({sender,recipient,photos,phrase},signal){
 const [[flags,left,right,hat,logo],pictures]=await Promise.all([
  Promise.all(assets.map(src=>keepsakeImage(src.startsWith('/')?src:root+src,signal))),
  keepsakePhotos(photos,signal),
 ]);
 if(signal.aborted)throw Error('cancelled');
 const canvas=document.createElement('canvas');
 canvas.width=1080;canvas.height=1920;
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('canvas');
 const back=ctx.createLinearGradient(0,0,1080,1920);
 back.addColorStop(0,'#fff4ed');back.addColorStop(.47,'#ffe8ec');back.addColorStop(1,'#ffd2de');
 ctx.fillStyle=back;ctx.fillRect(0,0,1080,1920);
 ctx.strokeStyle='#fff9';ctx.lineWidth=2;ctx.beginPath();
 for(let x=0;x<1080;x+=80){ctx.moveTo(x,0);ctx.lineTo(x,1920);}
 for(let y=0;y<1920;y+=80){ctx.moveTo(0,y);ctx.lineTo(1080,y);}
 ctx.stroke();
 const glow=ctx.createRadialGradient(540,420,12,540,420,610);
 glow.addColorStop(0,'#fffaf2');glow.addColorStop(1,'#fffaf200');
 ctx.fillStyle=glow;ctx.fillRect(0,0,1080,1060);
 contain(ctx,flags,0,5,415,225);
 ctx.save();ctx.translate(1080,0);ctx.scale(-1,1);contain(ctx,flags,0,5,415,225);ctx.restore();
 contain(ctx,left,90,224,174,335);contain(ctx,right,817,276,173,335);
 ctx.fillStyle='white';ctx.strokeStyle='#333';ctx.lineWidth=6;ctx.beginPath();ctx.arc(540,290,101,0,2*Math.PI);ctx.fill();ctx.stroke();
 ctx.fillStyle='#ff7882';ctx.beginPath();ctx.roundRect(120,381,840,104,36);ctx.fill();ctx.stroke();
 const name=(value,y,height,maxSize,color)=>paintName(ctx,nameLayout(ctx,value,810,height,maxSize,'700','"Birthday Arabic",system-ui,sans-serif'),540,y,color);
 name(recipient,433,90,62,'#392029');
 ctx.direction='ltr';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='99px "Titan One",system-ui,sans-serif';
 contain(ctx,hat,728,488,112,115);
 ctx.lineJoin='round';ctx.lineWidth=10;ctx.strokeStyle='#333';
 for(const [word,y,fill] of [['Happy',555,'#fff'],['Birthday',668,'#ff7882']]){
  ctx.fillStyle=fill;ctx.strokeText(word,540,y);ctx.fillText(word,540,y);
 }
 name('من '+sender,791,92,42,'#502b36');
 if(pictures.length){
  const width=930,height=785,leftEdge=75,top=858,gap=12;
  const cols=pictures.length<=2?pictures.length:Math.ceil(Math.sqrt(pictures.length*.95));
  const rows=Math.ceil(pictures.length/cols);
  const cellW=(width-gap*(cols-1))/cols,cellH=(height-gap*(rows-1))/rows;
  pictures.forEach((picture,index)=>{
   const row=Math.floor(index/cols),number=Math.min(cols,pictures.length-row*cols);
   const x=leftEdge+(width-number*cellW-(number-1)*gap)/2+(index%cols)*(cellW+gap),y=top+row*(cellH+gap);
   ctx.fillStyle='#fff9f6';ctx.beginPath();ctx.roundRect(x,y,cellW,cellH,10);ctx.fill();
   contain(ctx,picture,x+5,y+5,cellW-10,cellH-10);
  });
 }else{
  contain(ctx,left,193,925,240,500);contain(ctx,right,651,1000,240,500);
  ctx.fillStyle='#ed829f';ctx.font='118px sans-serif';ctx.fillText('♥',540,1230);
 }
 name(phrase,1723,116,44,'#662d42');
 contain(ctx,logo,478,1794,124,68);
 return keepsakePng(canvas);
}
