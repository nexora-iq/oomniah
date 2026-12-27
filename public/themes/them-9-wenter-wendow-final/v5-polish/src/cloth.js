import {clamp,surface} from './glass.js';
import {clothSurface} from '/theme-runtime/cloth-surface.js';

function triangle(ctx,image,uv,points){
 const [a,b,c]=points,[i,j,k]=uv;
 const u=j[0]-i[0],v=j[1]-i[1],s=k[0]-i[0],t=k[1]-i[1],det=u*t-v*s;
 const x=(b[0]-a[0])*t-(c[0]-a[0])*v,y=(b[1]-a[1])*t-(c[1]-a[1])*v;
 const dx=((c[0]-a[0])*u-(b[0]-a[0])*s)/det,dy=((c[1]-a[1])*u-(b[1]-a[1])*s)/det;
 const ax=x/det,ay=y/det;
 const cx=(a[0]+b[0]+c[0])/3,cy=(a[1]+b[1]+c[1])/3;
 ctx.save();ctx.beginPath();
 points.forEach(([px,py],index)=>{
  const factor=.8/Math.max(1,Math.hypot(px-cx,py-cy));
  ctx[index?'lineTo':'moveTo'](px+(px-cx)*factor,py+(py-cy)*factor);
 });
 ctx.closePath();ctx.clip();ctx.transform(ax,ay,dx,dy,a[0]-ax*i[0]-dx*i[1],a[1]-ay*i[0]-dy*i[1]);
 const left=Math.max(0,Math.min(i[0],j[0],k[0])-2),top=Math.max(0,Math.min(i[1],j[1],k[1])-2);
 const width=Math.min(image.width,Math.max(i[0],j[0],k[0])+2)-left;
 const height=Math.min(image.height,Math.max(i[1],j[1],k[1])+2)-top;
 ctx.drawImage(image,left,top,width,height,left,top,width,height);ctx.restore();
}

const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
export function satinCloth(canvas,grip){
 let image;
 const paintMesh=clothSurface(canvas,24,16);
 return {
  prepare(original){image=original;},
  paint(progress,side=0,down=0){
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(!w||!h||!image)return;
   const free=smooth((progress-.94)/.06),unwrap=smooth(Math.min(.94,progress)/.94);
   const knot=.435,knotY=.39;
   const endX=clamp(side/w,-.14,.28),endY=clamp(down/h,-.27,.28);
   function point(u,v){
    const tail=smooth((u-knot)/.55)*smooth((v-.43)/.48);
    const bow=Math.exp(-((u-knot)**2/.033+(v-knotY)**2/.055));
    const slide=free*(.07+.07*Math.abs(u-knot));
    const tension=(knot-u)*unwrap*.12*Math.exp(-((v-knotY)**2)/.022);
    const followX=tail*(endX*(1-free*.32)+unwrap*.025);
    const x=u+(knot-u)*bow*unwrap*.52+tension+(1-u*.45)*slide+followX;
    const y=v+(knotY-v)*bow*unwrap*.43+tail*endY+free*(.23+.09*(1-u))+
      unwrap*.034*Math.sin(u*11)*smooth(Math.abs(u-knot)*2)*(1-tail);
    return [w*x,h*y];
   }
   if(!paintMesh?.(image,w,h,point)){
   const ctx=surface(canvas,w,h);
   if(!ctx)return;
   ctx.clearRect(0,0,w,h);
   const cols=12,rows=9;
   for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const u=col/cols,v=row/rows,r=(col+1)/cols,b=(row+1)/rows;
    const corners=[[u,v],[r,v],[r,b],[u,b]];
    const uv=corners.map(([x,y])=>[x*image.width,y*image.height]);
    const out=corners.map(([x,y])=>point(x,y));
    triangle(ctx,image,[uv[0],uv[1],uv[2]],[out[0],out[1],out[2]]);
    triangle(ctx,image,[uv[0],uv[2],uv[3]],[out[0],out[2],out[3]]);
   }
   }
   const [tipX,tipY]=point(.965,.925);
   grip.style.setProperty('--tail-x',Math.min(106,tipX/w*110-.5)+'%');
   grip.style.setProperty('--tail-y',Math.min(119,tipY/h*122)+'%');
  },
 };
}
