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
  let base,flat,w=1,h=1,ctx,layout;
  return {
    prepare(images){[base,flat]=images;},
    resize({width,height,anchorX,anchorY,clothWidth,clothHeight}){
      w=width;h=height;
      ctx=canvasSurface(canvas,w,h);
      layout={x:anchorX-clothWidth*.73,y:anchorY-clothHeight*.05,w:clothWidth,h:clothHeight};
      return layout;
    },
    paint({offsetX=0,offsetY=0,p=0,fall=0,time=0,reduced=false}={}){
      if(!ctx||!layout||!base)return;
      ctx.clearRect(0,0,w,h);
      const {x,y,w:width,h:height}=layout;
      const phase=reduced?0:time/420;
      function project(u,v){
        const front=clamp((u-.41)*2.65),weight=v**1.55,nearTop=clamp(v/.16);
        const sway=Math.sin(phase+v*3.4+u*1.7);
        const shiftX=weight*((reduced?0:width*.021*sway)*(1-p)+front*offsetX*.82-(1-front)*p*width*.09);
        const shiftY=nearTop*(front*weight*(offsetY*.87)-(1-front)*weight*p*height*.42);
        const slack=fall*(.11+.28*front+v*.11);
        return [x+u*width+shiftX+fall*width*(-.24+.17*front)+Math.sin(u*6+phase)*fall*width*.014,
          y+v*height+shiftY+h*slack+weight*(reduced?0:height*.009*sway)];
      }
      const cols=6,rows=10;
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const u=i/cols,v=j/rows,U=(i+1)/cols,V=(j+1)/rows;
        const uv=[[u*base.width,v*base.height],[U*base.width,v*base.height],[U*base.width,V*base.height],[u*base.width,V*base.height]];
        const vert=[project(u,v),project(U,v),project(U,V),project(u,V)];
        warp(ctx,base,[uv[0],uv[1],uv[2]],[vert[0],vert[1],vert[2]]);
        warp(ctx,base,[uv[0],uv[2],uv[3]],[vert[0],vert[2],vert[3]]);
      }
      if(fall>.64&&flat){
        // The fabric turns into its edge briefly while dropping past the branch.
        ctx.save();ctx.globalAlpha=(fall-.64)*.58;
        const [fx,fy]=project(.76,.67);ctx.translate(fx,fy);ctx.rotate(-.29*fall);
        ctx.drawImage(flat,-width*.145,0,width*.29,height*.56);ctx.restore();
      }
      const end=project(.75,.91);
      grip.style.setProperty('--grip-x',clamp(end[0],26,w-26)+'px');
      grip.style.setProperty('--grip-y',clamp(end[1],32,h-31)+'px');
      grip.style.setProperty('--grip-w',clamp(width*.5,58,162)+'px');
      grip.style.setProperty('--grip-h',clamp(height*.155,48,98)+'px');
    },
  };
}
