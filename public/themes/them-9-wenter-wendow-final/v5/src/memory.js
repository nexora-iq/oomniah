import {keepsakeImage,keepsakePng} from '/theme-runtime/keepsake-output.js';
import {nameLayout,paintName} from '/themes/them-1-hello-kitty/v4/src/name-layout.js';
import {asset,naskh,wetTrace} from './glass.js';

export function loadMemory(signal){
  return Promise.all([keepsakeImage(asset('keepsake_base'),signal),keepsakeImage('/brand/v1/mark-white-256.png',signal)]);
}

export function drawMemory(canvas,assets,strokes,names,drawBackground){
  const [base,logo]=assets,width=1080,height=1920;
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(drawBackground)ctx.drawImage(base,0,0,width,height);
  const map=point=>[(.126+point.x*.75)*width,(.132+point.y*.464)*height];
  wetTrace(ctx,strokes,map,width*.75);
  ctx.shadowColor='#9b4b1f';ctx.shadowBlur=15;
  if(names?.recipient)paintName(ctx,nameLayout(ctx,names.recipient,590,195,150,700,naskh),540,745,'#f9d49a');
  if(names?.sender)paintName(ctx,nameLayout(ctx,'من '+names.sender,814,120,67,400,naskh),540,1115,'#f7e0ba');
  ctx.shadowBlur=0;
  const logoWidth=124,logoHeight=logo.naturalHeight/logo.naturalWidth*logoWidth;
  ctx.filter='sepia(1) saturate(1.7)';ctx.drawImage(logo,(width-logoWidth)/2,1552,logoWidth,logoHeight);ctx.filter='none';
  paintName(ctx,nameLayout(ctx,'من أمنية إلى ذكرى',784,83,61,400,naskh),540,1732,'#f7e0ba');
}

export async function makeMemory(assets,strokes,names){
  const canvas=document.createElement('canvas');
  drawMemory(canvas,assets,strokes,names,true);
  return keepsakePng(canvas);
}
