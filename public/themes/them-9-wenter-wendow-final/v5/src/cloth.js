import {clamp,surface} from './glass.js';

function strip(ctx,controls,texture,width,weight,phase){
  const [a,b,c,d]=controls;
  const position=t=>{
    const u=1-t;
    return [u**3*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t**3*d[0],
      u**3*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t**3*d[1]];
  };
  const segments=38;
  const edge=(t)=>{
    const point=position(t),before=position(Math.max(0,t-.005)),after=position(Math.min(1,t+.005));
    const dx=after[0]-before[0],dy=after[1]-before[1],length=Math.hypot(dx,dy)||1;
    const fold=Math.sin(t*7.7+phase)*.31+Math.sin(t*16-phase)*.10;
    const spread=width*(1+fold)*(.45+.55*Math.sin(Math.PI*(.28+t*.66)))*weight(t);
    return {near:[point[0]-dy/length*spread,point[1]+dx/length*spread],
      far:[point[0]+dy/length*spread,point[1]-dx/length*spread],fold};
  };
  let prior=edge(0);
  for(let i=1;i<=segments;i++){
    const t=i/segments,next=edge(t),a=prior.near,b=prior.far,c=next.far,d=next.near;
    ctx.save();ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...c);ctx.lineTo(...d);ctx.closePath();
    const light=ctx.createLinearGradient(...a,...b);
    light.addColorStop(0,'#380711');light.addColorStop(.24,'#750b20');light.addColorStop(.52+next.fold*.46,'#b52e47');light.addColorStop(.85,'#580616');light.addColorStop(1,'#da5770');
    ctx.fillStyle=light;ctx.fill();ctx.clip();
    if(texture){
      const xs=[a[0],b[0],c[0],d[0]],ys=[a[1],b[1],c[1],d[1]],minX=Math.min(...xs),minY=Math.min(...ys);
      ctx.globalCompositeOperation='soft-light';ctx.globalAlpha=.48;
      ctx.drawImage(texture,t*(texture.naturalWidth-32),texture.naturalHeight*.21,24,texture.naturalHeight*.56,
        minX,minY,Math.max(...xs)-minX+1,Math.max(...ys)-minY+1);
    }
    ctx.restore();prior=next;
  }
}

export function satinCloth(canvas,grip){
  let texture;
  return {
    prepare(image){texture=image;},
    paint(progress,side=0,down=0){
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if(!width||!height)return;
      const ctx=surface(canvas,width,height);
      ctx.clearRect(0,0,width,height);
      ctx.save();ctx.scale(width/1000,height/620);
      const unwind=clamp((progress-.2)/.57),slip=clamp((progress-.72)/.28);
      const center=[435+slip*155,234+slip*190];
      const end=[915+Math.max(0,side)*.41+slip*33,567+Math.max(-46,down)*.61+slip*22];
      const [x,y]=center;
      const fold=progress*3.4;
      ctx.shadowColor='#21030dcc';ctx.shadowBlur=6;ctx.shadowOffsetY=3;
      strip(ctx,[[15+slip*520,213+slip*136],[261+slip*244,208+slip*158],[613+slip*119,211+slip*172],[880-slip*205,214+slip*190]],texture,41-slip*22,()=>1,fold);
      strip(ctx,[[436+slip*64,0+slip*308],[436+slip*77,143+slip*220],[436+slip*80,303+slip*118],[436+slip*112,478+slip*59]],texture,36-slip*15,()=>1,fold+1);
      strip(ctx,[center,[x-170*(1-unwind),y-23],[x-137*(1-unwind),y-190*(1-unwind)],[x-24*(1-unwind),y+9]],texture,
        58*(1-unwind*.94),t=>.17+.83*Math.sin(Math.PI*t),fold+1);
      strip(ctx,[center,[x+135*(1-unwind),y-105*(1-unwind)],[x+218*(1-unwind),y-20],[x+20*(1-unwind),y+2]],texture,
        60*(1-unwind*.94),t=>.16+.84*Math.sin(Math.PI*t),fold);
      strip(ctx,[center,[x-44,y+26],[x-84,y+49],[x-144*(1-slip*.78),y+142-slip*97]],texture,
        43*(1-slip*.53),t=>.62+.38*t,fold+2);
      strip(ctx,[center,[x+117-progress*17,y+132-progress*57],[end[0]-71,end[1]-106+progress*36],end],
        texture,52-slip*8,t=>.5+.5*t,fold+1);
      ctx.restore();
      grip.style.setProperty('--tail-x',Math.min(110,end[0]*.114-.5)+'%');
      grip.style.setProperty('--tail-y',Math.min(125,end[1]/620*126)+'%');
    },
  };
}
