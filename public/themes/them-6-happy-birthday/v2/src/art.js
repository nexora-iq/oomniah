import {nameLayout,paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';
import {drawContained,keepsakeImage,keepsakePng} from '/theme-runtime/keepsake-output.js';

export const asset=(file)=>new URL('../assets/'+file,import.meta.url).href;
export const object=(name)=>asset('objects/'+name+'.webp');

const family='BirthdayNaskh';
export function loadFonts(){
  return Promise.all([document.fonts.load('400 24px '+family,'أمنية'),document.fonts.load('700 26px '+family,'أمنية')]);
}

export function makeConfetti(canvas){
  const context=canvas.getContext('2d');
  let width=1,height=1,pieces=[];
  function resize(w,h){
    width=w;height=h;
    const ratio=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    context?.setTransform(ratio,0,0,ratio,0,0);
  }
  function burst(now,x=width/2,y=height*.24,count=32){
    pieces.push(...Array.from({length:width<600?Math.ceil(count*.67):count},()=>({
      born:now,x:x+(Math.random()-.5)*width*.61,y:y-Math.random()*height*.16,
      vx:(Math.random()-.5)*85,vy:21+Math.random()*79,
      angle:Math.random()*6.28,turn:(Math.random()-.5)*5,size:2+Math.random()*5,
      life:900+Math.random()*630,color:Math.random()<.54?'#fbd794':'#c88738',
    })));
  }
  function draw(now){
    if(!context)return false;
    context.clearRect(0,0,width,height);
    pieces=pieces.filter(p=>now-p.born<p.life);
    for(const p of pieces){
      const age=(now-p.born)/1000;
      context.save();context.translate(p.x+age*p.vx,p.y+age*p.vy+22*age*age);context.rotate(p.angle+age*p.turn);
      context.globalAlpha=Math.min(1,age*9,(p.life-age*1000)/350);
      context.fillStyle=p.color;context.fillRect(-p.size*.5,0,p.size,Math.max(1,p.size*.44));context.restore();
    }
    return pieces.length>0;
  }
  return {resize,burst,draw,reset(){pieces=[];draw(0);}};
}

export async function makeMemory(screen,{recipient,sender,greeting,closing,personal},signal){
  const [base,logo]=await Promise.all([
    keepsakeImage(asset('keepsake/birthday_keepsake_base.webp'),signal),
    keepsakeImage('/brand/v1/mark-white.svg',signal),loadFonts(),
  ]);
  if(signal.aborted)throw new DOMException('Cancelled','AbortError');
  const ctx=screen.getContext('2d');
  if(!ctx)throw Error('canvas');
  ctx.clearRect(0,0,1080,1920);
  drawContained(ctx,base,0,0,1080,1920);
  const ink=(value,y,w,h,size,color,weight='400')=>{
    if(!value)return;
    ctx.save();ctx.shadowColor='#220908';ctx.shadowBlur=6;
    paintName(ctx,nameLayout(ctx,value,w,h,size,weight,family),540,y,color);ctx.restore();
  };
  ink(greeting,231,878,94,83,'#fff2d6');
  if(personal){
    ink(recipient,395,855,214,155,'#ffd57e','700');
    if(sender)ink('من '+sender,552,785,100,66,'#fff1d2');
  }
  ink(closing,1586,865,105,66,'#fff0d4');
  const mark=document.createElement('canvas');mark.width=132;mark.height=96;
  const paint=mark.getContext('2d');
  if(!paint)throw Error('canvas');
  drawContained(paint,logo,0,0,mark.width,mark.height);
  paint.globalCompositeOperation='source-in';paint.fillStyle='#edbd67';paint.fillRect(0,0,mark.width,mark.height);
  ctx.drawImage(mark,474,1688);
}

export async function publicMemory(options,signal){
  const screen=document.createElement('canvas');screen.width=1080;screen.height=1920;
  await makeMemory(screen,{...options,personal:false},signal);
  return keepsakePng(screen);
}
