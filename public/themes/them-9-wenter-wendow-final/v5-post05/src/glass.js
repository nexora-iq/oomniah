import {nameLayout,paintName} from '/themes/them-1-hello-kitty/v4/src/name-layout.js';
import {approximateHeart,windowGlass} from './heart-gesture.js';

export const naskh='RainNaskh, serif';
export const asset=name=>new URL('/themes/them-9-wenter-wendow-final/v5/assets/'+name+'.webp',import.meta.url).href;
export const clamp=(value,min=0,max=1)=>Math.min(max,Math.max(min,value));
export function seed(value){
  return ()=>{value=(Math.imul(value,1664525)+1013904223)|0;return (value>>>0)/4294967296;};
}

export function surface(canvas,width,height){
  const ratio=Math.min(1.7,devicePixelRatio||1,Math.sqrt(1500000/Math.max(1,width*height)));
  const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const ctx=canvas.getContext('2d');
  ctx.setTransform(w/width,0,0,h/height,0,0);
  return ctx;
}

export function movingRain(canvas){
  let width=1,height=1,ctx,offsetX=0,offsetY=0,glassWidth=1,glassHeight=1,atlas;
  const random=seed(126711);
  const drops=Array.from({length:78},()=>({
    x:random(),y:random(),size:1.9+random()**2*5.7,speed:.035+random()*.15,
    alpha:.17+random()*.48,wobble:random()*8,reflect:random()>.84,sprite:Math.floor(random()*4),
  }));
  return {
    resize(image,portrait){
      width=canvas.clientWidth||1;height=canvas.clientHeight||1;
      ctx=surface(canvas,width,height);
      if(!image.naturalWidth)return;
      const box=windowGlass(width,height,image.naturalWidth,image.naturalHeight,portrait);
      offsetX=box.x;offsetY=box.y;glassWidth=box.width;glassHeight=box.height;
    },
    prepare(image){atlas=image;},
    paint(time,reduced,fade){
      if(!ctx||!atlas)return;
      ctx.clearRect(0,0,width,height);ctx.save();
      ctx.beginPath();ctx.rect(offsetX,offsetY,glassWidth,glassHeight);ctx.clip();
      const seconds=reduced?0:time/1000;
      const cell=atlas.naturalWidth/4,row=atlas.naturalHeight/2;
      for(const drop of drops.slice(0,reduced?25:drops.length)){
        const cycle=drop.y+seconds*drop.speed,y=offsetY+(cycle%1)*glassHeight;
        const x=offsetX+glassWidth*drop.x+Math.sin(cycle*14+drop.wobble)*2.6;
        const nearLamp=drop.x>.64&&drop.x<.88;
        const size=drop.size*(.8+Math.sin(cycle*7+drop.wobble)**4*.35);
        ctx.globalAlpha=drop.alpha*fade*(nearLamp?1:.64);
        if(drop.reflect&&!reduced)ctx.drawImage(atlas,drop.sprite*cell+cell*.27,row*.93,cell*.46,row*.99,x-size*.54,y-4*size,size*1.08,size*4.5);
        ctx.drawImage(atlas,drop.sprite*cell+cell*.16,row*.1,cell*.68,row*.83,x-size*.7,y-size*.6,size*1.4,size*1.42);
      }
      ctx.restore();
    },
  };
}

export function heartSamples(path){
  const length=path.getTotalLength();
  return Array.from({length:160},(_,i)=>{
    const point=path.getPointAtLength(i/160*length);
    return {x:point.x/1000,y:point.y/850};
  });
}

function between(point,a,b,width,height){
  const dx=(b.x-a.x)*width,dy=(b.y-a.y)*height;
  const px=(point.x-a.x)*width,py=(point.y-a.y)*height;
  const t=clamp((px*dx+py*dy)/(dx*dx+dy*dy||1));
  return Math.hypot(px-dx*t,py-dy*t);
}

export function heartTrace(samples,outline){
  const strokes=[],coverage=new Uint8Array(samples.length);
  let stroke;
  function cover(last,point,width,height){
    const reach=clamp(width*.047,10,26);
    samples.forEach((sample,i)=>{if(!coverage[i]&&between(sample,last,point,width,height)<=reach)coverage[i]=1;});
  }
  return {
    strokes,coverage,
    setGuide(next,width,height){
      samples=next;coverage.fill(0);
      for(const line of strokes)line.forEach((point,i)=>cover(line[i-1]??point,point,width,height));
    },
    begin(){if(strokes.length===80)strokes.shift();stroke=[];strokes.push(stroke);},
    add(point,width,height){
      if(!stroke)return;
      const last=stroke.at(-1)??point;
      if(stroke.length&&Math.hypot((last.x-point.x)*width,(last.y-point.y)*height)<1.6)return;
      // Interpolating each segment lets a continuous gesture survive slow touch sampling.
      cover(last,point,width,height);
      if(stroke.length===1800)stroke.splice(1,1);
      stroke.push(point);
    },
    release(){stroke=undefined;},
    match(width,height){return outline?approximateHeart(strokes,outline,width,height):null;},
    finished(width,height){
      if(this.match(width,height))return true;
      if(coverage.reduce((sum,value)=>sum+value,0)<samples.length*.77)return false;
      const zones=[0,0,0,0];
      coverage.forEach((value,i)=>{zones[Math.floor(i*zones.length/samples.length)]+=value;});
      return zones.every(count=>count>=23);
    },
  };
}

function tracePath(ctx,strokes,map){
  ctx.beginPath();
  for(const stroke of strokes)stroke.forEach((point,i)=>{
    const [x,y]=map(point);
    if(i===0){ctx.moveTo(x,y);if(stroke.length===1)ctx.lineTo(x+.05,y);}
    else ctx.lineTo(x,y);
  });
}

export function wetTrace(ctx,strokes,map,width,opacity=1){
  ctx.save();
  ctx.globalAlpha*=opacity;
  tracePath(ctx,strokes,map);
  ctx.lineJoin='round';ctx.lineCap='round';
  ctx.strokeStyle='#050e156e';ctx.lineWidth=width*.042;ctx.stroke();
  ctx.translate(0,width*.011);
  tracePath(ctx,strokes,map);
  ctx.lineWidth=width*.007;
  const [x]=map({x:0,y:0}),light=ctx.createLinearGradient(x,0,x+width,0);
  light.addColorStop(0,'#2c506453');light.addColorStop(.51,'#65858b8a');light.addColorStop(.87,'#f9b979b8');light.addColorStop(1,'#93b7c286');
  ctx.strokeStyle=light;ctx.stroke();
  const random=seed(572);
  for(const stroke of strokes)for(let i=1;i<stroke.length;i++){
    const [x0,y0]=map(stroke[i-1]),[x1,y1]=map(stroke[i]),distance=Math.hypot(x1-x0,y1-y0);
    const spacing=clamp(width*.006,1.3,4);
    if(distance<spacing)continue;
    for(let d=0;d<distance;d+=spacing){
      const t=d/distance,x=x0+(x1-x0)*t+(random()-.5)*width*.023;
      const y=y0+(y1-y0)*t+(random()-.5)*width*.03;
      const r=spacing*(.12+random()*.42),amber=x>width*.65;
      ctx.fillStyle=amber&&random()>.32?'#eabd889b':random()>.46?'#adc2c76f':'#0a1a22a1';
      ctx.beginPath();ctx.ellipse(x,y,r,r*.75,.4,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
}

export function paintFog(canvas,trace,samples,guide,progress=0){
  const width=canvas.clientWidth||1,height=canvas.clientHeight||1;
  const ctx=surface(canvas,width,height),map=point=>[point.x*width,point.y*height];
  ctx.clearRect(0,0,width,height);
  const fog=ctx.createRadialGradient(width*.49,height*.45,0,width*.49,height*.45,width*.51);
  fog.addColorStop(0,'rgba(172,157,144,.68)');fog.addColorStop(.56,'rgba(146,153,158,.54)');
  fog.addColorStop(1,'rgba(95,109,123,.36)');
  ctx.fillStyle=fog;ctx.fillRect(0,0,width,height);
  const random=seed(622);
  for(let i=0;i<280;i++){
    const x=random(),y=random(),center=1-Math.hypot((x-.5)*2,(y-.46)*2);
    if(center<=0)continue;
    ctx.fillStyle=i%2?'#e7d2ab':'#1c344b';ctx.globalAlpha=center*.23;
    ctx.fillRect(x*width,y*height,.5+random()*1.3,1+random()*1.6);
  }
  ctx.globalAlpha=1;
  if(guide){
    ctx.fillStyle='#ffddb270';
    samples.forEach((point,i)=>{if(!trace.coverage[i]&&i%2===0){const[x,y]=map(point);ctx.beginPath();ctx.arc(x,y,Math.max(.8,width*.0025),0,Math.PI*2);ctx.fill();}});
  }
  tracePath(ctx,trace.strokes,map);
  ctx.lineJoin='round';ctx.lineCap='round';ctx.globalCompositeOperation='destination-out';
  const brush=clamp(width*.038,14,32);
  ctx.strokeStyle='#000';ctx.shadowColor='#000';ctx.shadowBlur=brush*.22;
  ctx.lineWidth=brush;ctx.stroke();
  ctx.shadowBlur=0;ctx.globalCompositeOperation='source-over';
  wetTrace(ctx,trace.strokes,map,brush*21,.34+progress*.25);
  if(progress){
    const glow=ctx.createRadialGradient(width*.73,height*.42,0,width*.73,height*.42,width*.34);
    glow.addColorStop(0,'#eaa44f69');glow.addColorStop(1,'#efb97100');
    ctx.globalAlpha=progress;ctx.globalCompositeOperation='screen';ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
}

export function nameParticles(canvas,name){
  if(!name||!canvas.clientWidth||!canvas.clientHeight)return;
  const width=canvas.clientWidth,height=canvas.clientHeight;
  const mask=document.createElement('canvas');mask.width=Math.ceil(width);mask.height=Math.ceil(height);
  const brush=mask.getContext('2d',{willReadFrequently:true});
  const layout=nameLayout(brush,name,width*.96,height*.84,Math.min(width*.26,height*.76),700,naskh);
  paintName(brush,layout,width*.5,height*.53,'#f6d29a');
  const pixels=brush.getImageData(0,0,mask.width,mask.height).data,random=seed(381);
  const spacing=Math.max(2,Math.round(Math.sqrt(width*height/21000)*2.15)),points=[];
  for(let y=spacing;y<mask.height;y+=spacing)for(let x=spacing;x<mask.width;x+=spacing){
    if(pixels[(y*mask.width+x)*4+3]<165)continue;
    points.push({x,y,fromX:x+(random()-.5)*width*.36,fromY:y+(random()-.5)*height*.7,
      delay:random()*.48,radius:.62+random()*spacing*.49,tone:random()});
  }
  const ctx=surface(canvas,width,height);
  return (progress)=>{
    ctx.clearRect(0,0,width,height);
    ctx.globalAlpha=clamp((progress-.59)*1.6)*.72;
    ctx.shadowColor='#ffc179';ctx.shadowBlur=8;ctx.drawImage(mask,0,0,width,height);ctx.shadowBlur=0;
    for(const point of points){
      const step=clamp((progress-point.delay)/(1-point.delay)),ease=1-(1-step)**3;
      if(!step)continue;
      ctx.globalAlpha=(.44+point.tone*.5)*ease;
      ctx.fillStyle=point.tone>.72?'#fff5cd':point.tone>.28?'#edb974':'#ab6638';
      ctx.beginPath();ctx.arc(point.fromX+(point.x-point.fromX)*ease,point.fromY+(point.y-point.fromY)*ease,point.radius,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
  };
}
