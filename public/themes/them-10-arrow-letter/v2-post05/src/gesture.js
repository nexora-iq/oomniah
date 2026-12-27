export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

export function drawGesture(start,point,travel){
 const dx=point.x-start.x,dy=point.y-start.y;
 const pull=clamp(dx/travel,0,1);
 const angle=Math.atan2(dy,Math.max(14,dx));
 return {pull,angle,short:pull<.26};
}

export function arrowAt(flight,time){
 return {x:flight.from.x+flight.vx*time,y:flight.from.y+flight.vy*time+flight.gravity*time*time/2,
  angle:Math.atan2(-flight.vy-flight.gravity*time,-flight.vx)};
}

export function arrowFlight(from,{pull,angle},target,{w,h}){
 const speed=Math.max(435,w*.83)*(1+pull*.3);
 const flight={from,vx:-Math.cos(angle)*speed,vy:-Math.sin(angle)*speed,gravity:Math.max(115,h*.24),time:1,hit:false};
 const horizontalTime=(target.x-from.x)/flight.vx;
 if(horizontalTime>0){
  const first=Math.max(0,(target.x+target.rx-from.x)/flight.vx);
  const last=(target.x-target.rx-from.x)/flight.vx;
  for(let t=first;t<=last;t+=.005){
   const point=arrowAt(flight,t);
   if(((point.x-target.x)/target.rx)**2+((point.y-target.y)/target.ry)**2<=1){
    flight.hit=true;flight.time=Math.max(.035,t);return flight;
   }
  }
 }
 for(let t=.05;t<=1;t+=.02){
  const {x,y}=arrowAt(flight,t);
  if(x< -18||y< -24||y>h+24){flight.time=t;break;}
 }
 return flight;
}
