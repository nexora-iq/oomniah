import {clothSurface} from '/theme-runtime/cloth-surface.js';

export const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
export const ease=t=>1-(1-t)**3;
export function pullProgress(x,y,travel){
  if(y<=0||Math.abs(x)>Math.max(32,y*1.25))return 0;
  return clamp((y-Math.max(0,Math.abs(x)-y*.46)*.18)/travel);
}
export function canvasSurface(canvas,w,h){
  const ratio=Math.min(1.65,devicePixelRatio||1,Math.sqrt(1500000/Math.max(1,w*h)));
  const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const ctx=canvas.getContext('2d');ctx.setTransform(width/w,0,0,height/h,0,0);return ctx;
}

function warp(ctx,image,uv,points){
  const [a,b,c]=uv,[p,q,r]=points;
  const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1];
  const d=dx*ey-dy*ex;
  if(Math.abs(d)<.0001)return;
  const ax=((q[0]-p[0])*ey-(r[0]-p[0])*dy)/d,cx=((r[0]-p[0])*dx-(q[0]-p[0])*ex)/d;
  const by=((q[1]-p[1])*ey-(r[1]-p[1])*dy)/d,dy2=((r[1]-p[1])*dx-(q[1]-p[1])*ex)/d;
  ctx.save();
  // Overlap by less than a CSS pixel to hide antialias seams across mesh triangles.
  const center=[(p[0]+q[0]+r[0])/3,(p[1]+q[1]+r[1])/3];
  const edge=points.map(point=>{const x=point[0]-center[0],y=point[1]-center[1],norm=Math.hypot(x,y)||1;return [point[0]+x/norm*.65,point[1]+y/norm*.65];});
  ctx.beginPath();ctx.moveTo(...edge[0]);ctx.lineTo(...edge[1]);ctx.lineTo(...edge[2]);ctx.closePath();ctx.clip();
  ctx.transform(ax,by,cx,dy2,p[0]-ax*a[0]-cx*a[1],p[1]-by*a[0]-dy2*a[1]);
  const sx=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))-2),sy=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))-2);
  const sw=Math.min(image.width,Math.ceil(Math.max(a[0],b[0],c[0]))+2)-sx;
  const sh=Math.min(image.height,Math.ceil(Math.max(a[1],b[1],c[1]))+2)-sy;
  ctx.drawImage(image,sx,sy,sw,sh,sx,sy,sw,sh);ctx.restore();
}

export function hangingCloth(canvas,grip){
  const paintMesh=clothSurface(canvas,22,12);
  let base,w=1,h=1,layout,grabU=.83,grabV=.85;
  return {
    prepare(image){base=image;},
    grab(x,y){grabU=clamp((x-layout.x)/layout.w);grabV=clamp((y-layout.y)/layout.h);},
    resize({width,height,anchorX,anchorY,clothWidth,clothHeight}){
      w=width;h=height;
      layout={x:anchorX-clothWidth*.57,y:anchorY-clothHeight*.44,w:clothWidth,h:clothHeight};
      return layout;
    },
    paint({offsetX=0,offsetY=0,p=0,fall=0,time=0,reduced=false}={}){
      if(!layout||!base)return;
      const {x,y,w:width,h:height}=layout;
      const phase=reduced?0:time/420;
      function project(u,v){
        const front=clamp((u-.33)*2.2);
        const weight=Math.exp(-((u-grabU)**2*4.6+(v-grabV)**2*3.5));
        const fringe=clamp((v-.76)/.24),sway=reduced?0:Math.sin(phase+u*37)*fringe;
        const lift=Math.sin(fall*Math.PI);
        const bend=p*height*.12*Math.sin(u*9)*Math.sin(v*Math.PI);
        return [x+u*width+weight*offsetX*(1-fall)+sway*(2+3*p)*weight,
          y+v*height+weight*offsetY*(1-fall)+bend*(1-fall)+lift*height*.19*front+sway*2];
      }
      if(!paintMesh?.(base,w,h,project)){
      const ctx=canvasSurface(canvas,w,h);
      ctx.clearRect(0,0,w,h);
      const cols=6,rows=10;
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const u=i/cols,v=j/rows,U=(i+1)/cols,V=(j+1)/rows;
        const uv=[[u*base.width,v*base.height],[U*base.width,v*base.height],[U*base.width,V*base.height],[u*base.width,V*base.height]];
        const vert=[project(u,v),project(U,v),project(U,V),project(u,V)];
        warp(ctx,base,[uv[0],uv[1],uv[2]],[vert[0],vert[1],vert[2]]);
        warp(ctx,base,[uv[0],uv[2],uv[3]],[vert[0],vert[2],vert[3]]);
      }
      }
      grip.style.setProperty('--grip-x',x+width/2+'px');
      grip.style.setProperty('--grip-y',y+height/2+'px');
      grip.style.setProperty('--grip-w',width+'px');
      grip.style.setProperty('--grip-h',height+'px');
    },
  };
}

