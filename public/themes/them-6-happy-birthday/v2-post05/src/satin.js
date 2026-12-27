import {clothSurface} from '/theme-runtime/cloth-surface.js';

export function satinTail(canvas){
  const mesh=clothSurface(canvas,30,10);
  const context=canvas.getContext('2d');
  const source=document.createElement('canvas');
  const texture=source.getContext('2d');
  let width=1,height=1,ready=false,ratio=1;

  function prepare(image){
    if(!texture||!context)return;
    source.width=image.naturalWidth;source.height=image.naturalHeight;
    const points=[[.35,.27],[.56,.25],[.64,.52],[.71,.68],[1,.68],[1,1],[.48,1],[.38,.69],[.33,.44]];
    texture.beginPath();for(const [x,y] of points)texture.lineTo(x*source.width,y*source.height);
    texture.closePath();texture.clip();texture.drawImage(image,0,0);ready=true;
  }

  function resize(w,h){
    width=w;height=h;
    ratio=Math.min(1.6,window.devicePixelRatio||1);
    if(!mesh){
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    }
  }

  function draw(x=0,y=0,progress=0,fall=0){
    if(!ready)return;
    const first=.34,columns=35;
    const position=(t)=>{
      const downstream=t*t*(3-2*t);
      return {
        x:(first+t*(1-first))*width+downstream*x+fall*width*.17,
        y:downstream*y+Math.sin(t*7.5+progress*3)*progress*height*.039*downstream+fall*height*(.18+t*.16),
      };
    };
    if(!fall&&mesh?.(source,width,height,(u,v)=>{
      const {x:ax,y:ay}=position(Math.max(0,(u-first)/(1-first)));
      return [u<first?u*width:ax,ay+v*height];
    }))return;
    if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    }
    context.setTransform(ratio,0,0,ratio,0,0);context.clearRect(0,0,width,height);
    context.globalAlpha=1-.92*Math.max(0,(fall-.35)/.65);
    for(let i=0;i<columns;i++){
      const t=i/columns,next=(i+1)/columns;
      const a=position(t),b=position(next);
      const from=(first+t*(1-first))*source.width,sw=(1-first)*source.width/columns;
      const dw=Math.max(1,b.x-a.x+.7),skew=(b.y-a.y)/dw;
      context.save();context.translate(a.x,a.y);context.transform(1,skew,0,1,0,0);
      const overlap=Math.min(1.7,(source.width-from-sw));
      context.drawImage(source,from,0,sw+overlap,source.height,0,0,dw*(1+overlap/sw),height);context.restore();
    }
    context.globalAlpha=1;
  }
  return {prepare,resize,draw};
}
