import {graphemes} from '/theme-runtime/message-runtime.js';

const FACE='"Oomnia Naskh", serif';
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const rand=(a,b)=>a+Math.random()*(b-a);
const soft=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
function canvas(width,height){
 const node=document.createElement('canvas');
 node.width=Math.max(1,Math.round(width));node.height=Math.max(1,Math.round(height));
 return node;
}

function direction(text){
 return /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(text.match(/\p{Letter}/u)?.[0]??'')?'rtl':'ltr';
}

function splitLines(ctx,value,width){
 const lines=[];
 let current='';
 for(const word of value.match(/\S+\s*|\s+/gu)??[value]){
  if(ctx.measureText(current+word).width<=width){current+=word;continue;}
  if(current.trim()){lines.push(current);current='';}
  if(ctx.measureText(word).width<=width){current=word;continue;}
  for(const unit of graphemes(word)){
   if(current&&ctx.measureText(current+unit).width>width){lines.push(current);current='';}
   current+=unit;
  }
 }
 if(current||!lines.length)lines.push(current);
 return lines;
}

export function sampleName(name,width,height,maxSize=112,limit=950){
 const mask=canvas(width,height),ctx=mask.getContext('2d',{willReadFrequently:true});
 const maxWidth=width*.94,maxHeight=height*.86;
 let low=1,high=Math.min(maxSize,maxHeight),size=high,lines;
 for(let i=0;i<13;i++){
  size=i===0?high:(high+low)/2;
  ctx.font=size+'px '+FACE;
  const rows=splitLines(ctx,name,maxWidth);
  if(rows.length*size*1.14<=maxHeight){lines=rows;low=size;if(i===0)break;}else high=size;
 }
 size=low;ctx.font=size+'px '+FACE;
 lines??=splitLines(ctx,name,maxWidth);
 ctx.textBaseline='alphabetic';ctx.textAlign='center';ctx.direction=direction(name);
 ctx.fillStyle='#fff';
 const lineHeight=size*1.14;
 lines.forEach((line,i)=>{
  const m=ctx.measureText(line);
  const center=height/2+(i-(lines.length-1)/2)*lineHeight;
  const baseline=center+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
  ctx.fillText(line,width/2,baseline);
 });
 const pixels=ctx.getImageData(0,0,mask.width,mask.height).data;
 // Every occupied cell contributes a coverage-weighted point, including isolated Arabic dots.
 const stride=clamp(Math.round(size/26),2,5);
 const collect=step=>{
  const points=[];
  for(let y=0;y<mask.height;y+=step){
   for(let x=0;x<mask.width;x+=step){
    let coverage=0,totalX=0,totalY=0;
    for(let yy=y;yy<Math.min(mask.height,y+step);yy++){
     for(let xx=x;xx<Math.min(mask.width,x+step);xx++){
      const a=pixels[(yy*mask.width+xx)*4+3];
      if(a>=84){coverage+=a;totalX+=xx*a;totalY+=yy*a;}
     }
    }
    if(coverage)points.push({x:totalX/coverage,y:totalY/coverage});
   }
  }
  return points;
 };
 let step=stride,points=collect(step);
 while(points.length>limit&&step<18){step++;points=collect(step);}
 return {mask,points,step,size};
}

function glowSprite(){
 const shape=canvas(32,32),ctx=shape.getContext('2d');
 const glow=ctx.createRadialGradient(16,16,0,16,16,16);
 glow.addColorStop(0,'#fff4cb');glow.addColorStop(.17,'#fff2c7ed');glow.addColorStop(.42,'#dfb67256');glow.addColorStop(1,'#dfb67200');
 ctx.fillStyle=glow;ctx.fillRect(0,0,32,32);
 return shape;
}

export function starField(width,height,mobile=false){
 return Array.from({length:Math.round(clamp(width*height/3350,90,mobile?165:260))},()=>({
  x:Math.random()*width,y:Math.random()*height,
  r:rand(.48,1.55),opacity:rand(.22,.85),wave:rand(0,6.3),warm:Math.random()<.19,
 }));
}

export function drawNight(ctx,width,height){
 const base=ctx.createLinearGradient(0,0,width*.52,height);
 base.addColorStop(0,'#080d1d');base.addColorStop(.55,'#172346');base.addColorStop(1,'#0c1127');
 ctx.fillStyle=base;ctx.fillRect(0,0,width,height);
 const halo=ctx.createRadialGradient(width*.27,height*.67,0,width*.31,height*.64,width*.88);
 halo.addColorStop(0,'#3b487f78');halo.addColorStop(.58,'#2c346d31');halo.addColorStop(1,'#11102d00');
 ctx.fillStyle=halo;ctx.fillRect(0,0,width,height);
 const violet=ctx.createRadialGradient(width*.82,height*.32,0,width*.82,height*.32,Math.max(width,height)*.53);
 violet.addColorStop(0,'#59437248');violet.addColorStop(.58,'#62467118');violet.addColorStop(1,'#11102d00');
 ctx.fillStyle=violet;ctx.fillRect(0,0,width,height);
}

export function settledName(ctx,shape,left,top,time=0){
 ctx.save();
 ctx.globalAlpha=.12;
 ctx.drawImage(shape.mask,left,top);
 ctx.globalAlpha=1;
 const r=clamp(shape.step*.25,.53,2.05);
 for(let i=0;i<shape.points.length;i++){
  const {x,y}=shape.points[i];
  const shimmer=.85+.14*Math.sin(i*.23+time/850);
  ctx.globalAlpha=shimmer;
  ctx.fillStyle=i%7===0?'#ffda8d':i%3===0?'#bfcfff':'#fff3d7';
  ctx.fillRect(left+x-r*.51,top+y-r*.55,r,r);
  if(i%17===0){
   ctx.globalAlpha=.35;
   ctx.fillRect(left+x-r*1.2,top+y-.36,r*2.45,.72);
   ctx.fillRect(left+x-.36,top+y-r*1.2,.72,r*2.45);
  }
 }
 ctx.restore();
}

export function createSky(view){
 const ctx=view.getContext('2d'),glow=glowSprite();
 let width=1,height=1,bg,stars=[],shape,pins=[],bounds;
 let launch,meteor,nextMeteor=6000,senderAt=0,grain;
 let offset={x:0,y:0},wanted={x:0,y:0};

 function resize(w,h,ratio){
  width=w;height=h;view.width=Math.round(w*ratio);view.height=Math.round(h*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  bg=canvas(w,h);drawNight(bg.getContext('2d'),w,h);
  const paper=bg.getContext('2d');
  // Quiet, fixed constellations near the edges. They cannot be mistaken for the interactive star.
  for(const [x,y,size,tilt] of [[.13,.14,4,-.23],[.84,.18,4,.27],[.11,.48,5,.24],[.9,.61,4,-.18],[.2,.82,5,-.29],[.76,.86,3,.18]]){
   paper.save();paper.translate(x*w,y*h);paper.rotate(tilt);paper.strokeStyle='#bbb0f461';
   paper.beginPath();paper.moveTo(-size,0);paper.lineTo(size,0);paper.moveTo(0,-size);paper.lineTo(0,size);paper.stroke();paper.restore();
  }
  grain=canvas(w,h);
  const dust=grain.getContext('2d');
  for(let i=0;i<Math.min(870,w*h/530);i++){
   const a=Math.random(),x=a*w,y=(.7-a*.41+rand(-.17,.17))*h;
   const strength=rand(.08,.37),s=rand(.4,1.05);
   dust.fillStyle=i%5===0?'#e4a4db':'#b9bde8';dust.globalAlpha=strength;dust.fillRect(x,y,s,s);
  }
  stars=starField(w,h,w<650);
 }
 function formation(name,region,selected){
  bounds=region;
  if(region.width<1||region.height<1)return 0;
  shape=sampleName(name,region.width,region.height,Math.min(161,region.width*.39),width<650?780:960);
  launch=selected;
  pins=shape.points.map((point,i)=>{
   const from=stars[(i*29+17)%stars.length];
   return {x:from.x,y:from.y, bend:rand(-105,105), delay:rand(0,540), point};
  });
  return pins.length;
 }
 function restart(){
  stars=starField(width,height,width<650);shape=undefined;meteor=undefined;nextMeteor=rand(5200,8500);
  offset={x:0,y:0};wanted={x:0,y:0};
 }
 function points(time,mode,progress,reduced){
  const dim=mode==='form'?1-.65*clamp(progress/540,0,1):mode==='search'||mode==='start'?1:.31;
  for(const star of stars){
   const shimmer=reduced?1:.84+.16*Math.sin(time/1450+star.wave);
   ctx.globalAlpha=star.opacity*shimmer*dim;
   ctx.fillStyle=star.warm?'#ffdfa3':'#c9d5f9';
   const x=star.x+offset.x*star.r,y=star.y+offset.y*star.r;
   ctx.fillRect(x,y,star.r,star.r);
   if(star.r>1.38){ctx.globalAlpha*=.45;ctx.drawImage(glow,x-3,y-3,7,7);}
  }
  ctx.globalAlpha=1;
 }
 function shooting(time,mode){
  if(!['search','form','start'].includes(mode))return;
  if(time>nextMeteor){
   meteor={at:time,x:rand(width*.38,width*.95),y:rand(height*.16,height*.7),len:rand(38,82)};
   nextMeteor=time+rand(5200,10500);
  }
  if(!meteor)return;
  const t=clamp((time-meteor.at)/830,0,1);
  if(t===1){meteor=undefined;return;}
  const x=meteor.x-t*145,y=meteor.y+t*70;
  ctx.globalAlpha=Math.sin(t*Math.PI)*.72;
  const tail=ctx.createLinearGradient(x,y,x+meteor.len,y-meteor.len*.45);
  tail.addColorStop(0,'#fff2cb');tail.addColorStop(1,'#fff2cb00');
  ctx.strokeStyle=tail;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+meteor.len,y-meteor.len*.45);ctx.stroke();ctx.globalAlpha=1;
 }
 function nameFrame(time,progress){
  if(!shape)return;
  const {x:left,y:top,width:w,height:h}=bounds;
  if(progress>=2280){settledName(ctx,shape,left,top,time);return;}
  const glide=soft(clamp((progress-120)/640,0,1));
  const headX=lerp(launch.x,left+w/2,glide),headY=lerp(launch.y,top+h/2,glide)-Math.sin(glide*Math.PI)*35;
  if(progress<1130){
   ctx.globalAlpha=1-clamp((progress-760)/370,0,1);
   for(let i=3;i>=0;i--){
    const tail=soft(clamp((progress-120-i*36)/640,0,1));
    const x=lerp(launch.x,left+w/2,tail),y=lerp(launch.y,top+h/2,tail)-Math.sin(tail*Math.PI)*35;
    const r=26-i*5;ctx.drawImage(glow,x-r/2,y-r/2,r,r);
   }
   ctx.fillStyle='#fff2c0';ctx.fillRect(headX-1,headY-1,2,2);ctx.globalAlpha=1;
  }
  const radius=clamp(shape.step*.25,.58,1.95);
  for(let i=0;i<pins.length;i++){
   const pin=pins[i],t=clamp((progress-380-pin.delay)/1290,0,1);
   if(t===0)continue;
   const eased=soft(t);
   const x=lerp(pin.x,left+pin.point.x,eased);
   const y=lerp(pin.y,top+pin.point.y,eased)+Math.sin(t*Math.PI)*pin.bend;
   ctx.globalAlpha=Math.min(1,t*4);
   ctx.fillStyle=i%6===0?'#ffe1a0':'#fff4dc';ctx.fillRect(x-radius/2,y-radius/2,radius,radius);
   if(i%24===0&&t<.92){
    const tail=soft(Math.max(0,t-.07));
    ctx.globalAlpha*=.24;ctx.strokeStyle='#cfd9fd';ctx.lineWidth=.7;ctx.beginPath();
    ctx.moveTo(lerp(pin.x,left+pin.point.x,tail),lerp(pin.y,top+pin.point.y,tail)+Math.sin(Math.PI*Math.max(0,t-.07))*pin.bend);
    ctx.lineTo(x,y);ctx.stroke();
   }
  }
  if(progress>1880){
   const t=(progress-1880)/400,x=left+w*t;
   ctx.globalAlpha=Math.sin(t*Math.PI)*.42;ctx.drawImage(glow,x-36,top+h*.5-30,72,60);
  }
  ctx.globalAlpha=1;
 }
 function render(time,mode,progress=0,reduced=false){
  if(!bg)return;
  offset={x:lerp(offset.x,wanted.x,.05),y:lerp(offset.y,wanted.y,.05)};
  ctx.drawImage(bg,0,0,width,height);
  ctx.globalAlpha=mode==='reading'?.32:.86;
  ctx.drawImage(grain,0,0,width,height);ctx.globalAlpha=1;
  points(time,mode,progress,reduced);
  if(!reduced)shooting(time,mode);
  if(mode==='form')nameFrame(time,reduced?2280:progress);
  if(mode==='sender'&&shape){
   ctx.save();ctx.globalAlpha=.18;
   const reveal=reduced?1:soft(clamp((time-senderAt)/720,0,1));
   ctx.drawImage(shape.mask,(width-shape.mask.width*.7)/2,Math.max(18,bounds.y*.4-22*reveal),shape.mask.width*.7,shape.mask.height*.7);
   ctx.restore();
  }
 }
 return {resize,formation,restart,render,sender:time=>{senderAt=time;},clear:()=>{meteor=undefined;},
  parallax:(x,y)=>{wanted={x:clamp((x/width-.5)*7,-3,3),y:clamp((y/height-.5)*6,-2.5,2.5)};}};
}
