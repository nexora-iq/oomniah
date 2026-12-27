export function segmentHits(x1,y1,x2,y2,rect){
  let start=0,end=1;
  for(const [a,b,min,max] of [[x1,x2,rect.left,rect.right],[y1,y2,rect.top,rect.bottom]]){
    const distance=b-a;
    if(!distance){if(a<min||a>max)return false;continue;}
    const near=(min-a)/distance,far=(max-a)/distance;
    start=Math.max(start,Math.min(near,far));end=Math.min(end,Math.max(near,far));
    if(start>end)return false;
  }
  return true;
}

export function ribbonProgress(startX,startY,x,y,travel){
  const right=x-startX,down=y-startY;
  return Math.max(0,Math.min(1,(right+Math.max(0,down)*.22)/travel));
}

export function photoStep(distance,width){
  return width>0&&Math.abs(distance)>=width*.22?Math.sign(distance):0;
}
