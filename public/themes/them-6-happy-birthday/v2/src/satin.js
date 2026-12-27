export function satinTail(canvas){
  const context=canvas.getContext('2d');
  const source=document.createElement('canvas');
  const texture=source.getContext('2d');
  let width=1,height=1,ready=false;

  function prepare(image){
    if(!texture||!context)return;
    source.width=image.naturalWidth;source.height=image.naturalHeight;
    const points=[[.35,.27],[.56,.25],[.64,.52],[.71,.68],[1,.68],[1,1],[.48,1],[.38,.69],[.33,.44]];
    texture.beginPath();for(const [x,y] of points)texture.lineTo(x*source.width,y*source.height);
    texture.closePath();texture.clip();texture.drawImage(image,0,0);ready=true;
  }

  function resize(w,h){
    width=w;height=h;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    context?.setTransform(dpr,0,0,dpr,0,0);
  }

  function draw(x=0,y=0,progress=0,fall=0){
    if(!ready)return;
    context.clearRect(0,0,width,height);
    const first=.34,columns=48;
    const position=(t)=>{
      const downstream=t*t*(3-2*t);
      return {
        x:(first+t*(1-first))*width+downstream*x+fall*width*.17,
        y:downstream*y+Math.sin(t*7.5+progress*3)*progress*height*.045+fall*height*(.18+t*.16),
      };
    };
    context.globalAlpha=1-fall*.92;
    for(let i=0;i<columns;i++){
      const t=i/columns,next=(i+1)/columns;
      const a=position(t),b=position(next);
      const from=(first+t*(1-first))*source.width,sw=(1-first)*source.width/columns;
      const dw=Math.max(1,b.x-a.x+.7),skew=(b.y-a.y)/dw;
      context.save();context.translate(a.x,a.y);context.transform(1,skew,0,1,0,0);
      context.drawImage(source,from,0,sw,source.height,0,0,dw,height);context.restore();
    }
    context.globalAlpha=1;
  }
  return {prepare,resize,draw};
}
