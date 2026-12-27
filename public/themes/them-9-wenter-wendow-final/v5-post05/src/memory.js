import {keepsakeImage,keepsakePng} from '/theme-runtime/keepsake-output.js';
import {nameLayout,paintName} from '/themes/them-1-hello-kitty/v4/src/name-layout.js';
import {asset,naskh,wetTrace} from './glass.js';

export function loadMemory(signal){
  return Promise.all([
    keepsakeImage(asset('keepsake_base'),signal),keepsakeImage('/brand/v1/mark-white-256.png',signal),
    keepsakeImage(asset('envelope_closed'),signal),keepsakeImage(asset('ribbon_loose'),signal),
  ]);
}

export function drawMemory(canvas,assets,strokes,names,drawBackground){
  const [base,logo,envelope,ribbon]=assets,width=1080,height=1920;
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(drawBackground)ctx.drawImage(base,0,0,width,height);
  const map=point=>[(.1+point.x*.8)*width,(.12+point.y*.42)*height];
  wetTrace(ctx,strokes,map,width*.75);
  ctx.shadowColor='#9b4b1f';ctx.shadowBlur=15;
  if(names?.recipient)paintName(ctx,nameLayout(ctx,names.recipient,700,140,130,700,naskh),540,805,'#f9d49a');
  ctx.save();ctx.translate(530,1130);ctx.rotate(-.08);ctx.shadowColor='#210a08';ctx.shadowBlur=30;ctx.shadowOffsetY=18;
  ctx.drawImage(envelope,-285,-76,570,285);ctx.restore();
  ctx.drawImage(ribbon,210,1220,690,236);
  if(names?.sender)paintName(ctx,nameLayout(ctx,'من '+names.sender,830,135,67,400,naskh),540,1490,'#f7e0ba');
  ctx.shadowBlur=0;
  const logoWidth=124,logoHeight=logo.naturalHeight/logo.naturalWidth*logoWidth;
  if(!drawBackground){ctx.filter='sepia(1) saturate(1.7)';ctx.drawImage(logo,(width-logoWidth)/2,1615,logoWidth,logoHeight);ctx.filter='none';}
  paintName(ctx,nameLayout(ctx,'من أمنية إلى ذكرى',784,83,61,400,naskh),540,1732,'#f7e0ba');
}

export async function makeMemory(assets,strokes,names){
  const canvas=document.createElement('canvas');
  drawMemory(canvas,assets,strokes,names,true);
  return keepsakePng(canvas);
}
