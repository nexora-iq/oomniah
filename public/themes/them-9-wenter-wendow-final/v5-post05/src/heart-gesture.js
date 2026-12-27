function bounds(points){
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 for(const {x,y} of points){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
 return {left,top,width:right-left,height:bottom-top};
}

function distance(point,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,px=point.x-a.x,py=point.y-a.y;
 const t=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(px-dx*t,py-dy*t);
}

function near(point,lines,limit){
 return lines.some(line=>line.some((end,i)=>i>0&&distance(point,line[i-1],end)<=limit));
}

export function approximateHeart(strokes,outline,width,height){
 const normalize=(points,box)=>points.map(({x,y})=>({x:(x-box.left)/box.width,y:(y-box.top)/box.height}));
 const template=normalize(outline,bounds(outline)),loop=[...template,template[0]];
 for(let i=strokes.length-1;i>=Math.max(0,strokes.length-4);i--){
  const recent=strokes.slice(i).filter(line=>line.length>3);
  if(!recent.length)continue;
  const area=bounds(recent.flat());
  const w=area.width*width,h=area.height*height;
  if(Math.min(w,h)<38||w/h<.54||w/h>1.92)continue;
  for(const degrees of [0,-15,15,-30,30]){
   const angle=degrees*Math.PI/180, cos=Math.cos(angle), sin=Math.sin(angle);
   const rotated=recent.map(line=>line.map(({x,y})=>({x:x*width*cos-y*height*sin,y:x*width*sin+y*height*cos})));
   const rotatedBox=bounds(rotated.flat());
   const lines=rotated.map(line=>normalize(line,rotatedBox)),points=lines.flat();
   // The inward notch and the bottom tip distinguish a heart from a circle.
   if(!points.some(({x,y})=>Math.abs(x-.5)<.19&&y>.10&&y<.40)||
      !points.some(({x,y})=>Math.abs(x-.5)<.26&&y>.85)||
      points.some(({x,y})=>Math.abs(x-.5)<.065&&y<.035))continue;
   if(template.filter(point=>near(point,lines,.17)).length<template.length*.78)continue;
   if(points.filter(point=>near(point,[loop],.19)).length>=points.length*.72)return area;
  }
 }
 return null;
}

export function windowGlass(width,height,imageWidth,imageHeight,portrait){
 const scale=Math.max(width/imageWidth,height/imageHeight);
 const w=imageWidth*scale,h=imageHeight*scale;
 return {x:(width-w)*.5+w*(portrait?.085:.114),y:(height-h)*.5,
  width:w*(portrait?.836:.83),height:h*(portrait?.765:.754)};
}
