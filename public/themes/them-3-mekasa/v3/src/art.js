import {nameLayout,paintName} from '/themes/them-1-hello-kitty/v4/src/name-layout.js';
import {keepsakeImage,keepsakePng} from '/theme-runtime/keepsake-output.js';
import {canvasSurface,clamp} from './cloth.js';

export const asset=name=>new URL('../assets/'+name+'.webp',import.meta.url).href;
export const family='ScarfNaskh, serif';
const logo='/brand/v1/mark-white.svg';
const art=['scarf-bench','03-bench','envelope-closed','sender-tag-blank','wax-seal-blank'];

export function artPack(signal){
  return Promise.all([...art.map(name=>keepsakeImage(asset(name),signal)),keepsakeImage(logo,signal)]);
}

function stitchedMask(text,w,h,maxSize){
  const surface=document.createElement('canvas');surface.width=Math.max(1,Math.ceil(w));surface.height=Math.max(1,Math.ceil(h));
  const ctx=surface.getContext('2d',{willReadFrequently:true});
  const layout=nameLayout(ctx,text,w*.97,h*.85,maxSize,700,family);
  paintName(ctx,layout,w*.5,h*.52,'#fff');
  return surface;
}
export function stitches(ctx,text,w,h,progress=1,maxSize=Math.min(w*.23,h*.74)){
  if(!text)return;
  const mask=stitchedMask(text,w,h,maxSize),maskCtx=mask.getContext('2d',{willReadFrequently:true});
  const result=maskCtx.getImageData(0,0,mask.width,mask.height).data;
  paintStitches(ctx,mask,result,w,h,progress,/^\s*[\p{Script=Arabic}]/u.test(text));
}
function paintStitches(ctx,mask,pixels,w,h,progress,rtl){
  ctx.clearRect(0,0,w,h);ctx.save();
  ctx.beginPath();ctx.rect(rtl?w*(1-progress):0,0,w*progress,h);ctx.clip();
  ctx.shadowColor='#220600';ctx.shadowBlur=3;ctx.shadowOffsetY=2;ctx.drawImage(mask,0,0,w,h);
  ctx.shadowColor='transparent';ctx.globalCompositeOperation='source-atop';
  const gradient=ctx.createLinearGradient(0,0,w*.7,h);
  gradient.addColorStop(0,'#dd9f45');gradient.addColorStop(.24,'#f5d485');gradient.addColorStop(.58,'#b6772c');gradient.addColorStop(.83,'#ffde8a');gradient.addColorStop(1,'#b7772c');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  const pitch=clamp(w/88,1.4,5.5);
  ctx.lineWidth=pitch*.52;
  for(let y=pitch*.5;y<h;y+=pitch)for(let x=pitch*.42;x<w;x+=pitch){
    if(pixels[(Math.floor(y)*mask.width+Math.floor(x))*4+3]<160)continue;
    ctx.strokeStyle=(Math.floor(x/pitch)+Math.floor(y/pitch))%3?'#ffe7a7b5':'#855017bd';
    ctx.beginPath();ctx.moveTo(x-pitch*.35,y+pitch*.45);ctx.lineTo(x+pitch*.40,y-pitch*.37);ctx.stroke();
  }
  ctx.restore();
}
export function embroidery(canvas,name){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!name)return;
  const ctx=canvasSurface(canvas,w,h),mask=stitchedMask(name,w,h,Math.min(w*.26,h*.78));
  const pixels=mask.getContext('2d',{willReadFrequently:true}).getImageData(0,0,mask.width,mask.height).data;
  const rtl=/^\s*[\p{Script=Arabic}]/u.test(name);
  return p=>paintStitches(ctx,mask,pixels,w,h,p,rtl);
}
export function senderInk(canvas,sender){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!sender)return;
  const ctx=canvasSurface(canvas,w,h);
  const name=nameLayout(ctx,'من '+sender,w*.94,h*.94,Math.min(w*.22,h*.88),700,family);
  ctx.clearRect(0,0,w,h);paintName(ctx,name,w*.5,h*.5,'#4e2818');
}

function cover(ctx,image,w,h){
  const ratio=Math.max(w/image.width,h/image.height),width=image.width*ratio,height=image.height*ratio;
  ctx.drawImage(image,(w-width)/2,(h-height)/2,width,height);
}
export function drawMemory(target,assets,backdrop,names){
  const w=1080,h=1920;
  target.width=w;target.height=h;
  const ctx=target.getContext('2d'),[cloth,bench,envelope,tag,wax,mark]=assets;
  ctx.fillStyle='#2d180c';ctx.fillRect(0,0,w,h);
  ctx.save();ctx.beginPath();ctx.roundRect(28,28,w-56,h-56,36);ctx.clip();
  cover(ctx,backdrop,w,h);ctx.drawImage(bench,-75,1130,1220,475);
  ctx.drawImage(cloth,-31,680,1135,586);
  ctx.save();ctx.translate(88,1003);ctx.rotate(-.08);ctx.drawImage(envelope,0,0,431,279);
  ctx.drawImage(wax,162,122,89,89);
  ctx.filter='sepia(1) saturate(3) brightness(.93)';ctx.drawImage(mark,176,150,62,32);ctx.restore();
  if(names?.recipient){
    const lettering=document.createElement('canvas');lettering.width=395;lettering.height=165;
    stitches(lettering.getContext('2d'),names.recipient,395,165,1,112);
    ctx.save();ctx.translate(730,955);ctx.rotate(.15);ctx.drawImage(lettering,-198,-83);ctx.restore();
  }
  if(names?.sender){
    ctx.save();ctx.translate(736,1095);ctx.rotate(.14);ctx.drawImage(tag,-184,-76,368,144);
    paintName(ctx,nameLayout(ctx,'من '+names.sender,306,96,59,700,family),0,-5,'#4e2818');ctx.restore();
  }
  const fade=ctx.createLinearGradient(0,1350,0,h);fade.addColorStop(0,'#28130700');fade.addColorStop(.74,'#241209f3');fade.addColorStop(1,'#150c07');
  ctx.fillStyle=fade;ctx.fillRect(0,1350,w,h-1350);
  ctx.filter='sepia(1) saturate(3)';ctx.drawImage(mark,469,1540,142,76);ctx.filter='none';
  paintName(ctx,nameLayout(ctx,'من أمنية إلى ذكرى',833,100,66,400,family),540,1725,'#f6e3ba');
  ctx.restore();
  for(const [inset,line,color] of [[22,6,'#edbb6b'],[39,2,'#a87341']]){
    ctx.strokeStyle=color;ctx.lineWidth=line;ctx.beginPath();ctx.roundRect(inset,inset,w-inset*2,h-inset*2,34);ctx.stroke();
  }
}
export async function exportMemory(assets,backdrop,names){
  const canvas=document.createElement('canvas');
  drawMemory(canvas,assets,backdrop,names);
  return keepsakePng(canvas);
}
