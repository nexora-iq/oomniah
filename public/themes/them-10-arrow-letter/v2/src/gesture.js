export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

// Decorative aiming on the envelope plane. All coordinates are screen-space pixels.
export function drawGesture(start,point,travel,target,attempts){
  const pull=clamp((point.x-start.x)/travel,0,1);
  const lean=clamp((point.y-start.y)/travel,-1,1);
  const tolerance=attempts>=2?28:17;
  const end={x:target.x,y:target.y+lean*72};
  return {pull,lean,end,short:pull<.28,hit:Math.abs(end.y-target.y)<=tolerance};
}

export function arc(from,to,t){
  const q=1-t,lift=Math.min(65,Math.abs(from.x-to.x)*.23);
  return {x:q*from.x+t*to.x,y:q*from.y+t*to.y-4*q*t*lift};
}
