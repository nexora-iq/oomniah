import type {CSSProperties} from 'react';
import type {WishFraming} from './story';

type Point=readonly [number,number];
const albumCorners:Record<WishFraming,readonly [Point,Point,Point,Point]>={
 portrait:[[.255,.489],[.795,.473],[.833,.653],[.253,.665]],
 wide:[[.600,.428],[.830,.420],[.851,.651],[.599,.658]],
};

/** Project the photograph onto the four inner corners of the paper. */
export function albumPlane(framing:WishFraming,frameWidth:number,frameHeight:number):CSSProperties{
 const [origin,topRight,bottomRight,bottomLeft]=albumCorners[framing];
 const relative=([x,y]:Point):Point=>[(x-origin[0])*frameWidth,(y-origin[1])*frameHeight];
 const [topX,topY]=relative(topRight),[endX,endY]=relative(bottomRight),[leftX,leftY]=relative(bottomLeft);
 const width=Math.max(1,Math.hypot(topX,topY));
 const height=Math.max(1,Math.hypot(leftX,leftY));
 const dx1=topX-endX,dy1=topY-endY,dx2=leftX-endX,dy2=leftY-endY;
 const dx3=endX-topX-leftX,dy3=endY-topY-leftY;
 const determinant=dx1*dy2-dx2*dy1;
 const gx=determinant?(dx3*dy2-dx2*dy3)/determinant:0;
 const gy=determinant?(dx1*dy3-dx3*dy1)/determinant:0;
 return {
  left:(origin[0]*100)+'%',top:(origin[1]*100)+'%',width,height,
  transform:`matrix3d(${topX*(1+gx)/width},${topY*(1+gx)/width},0,${gx/width},${leftX*(1+gy)/height},${leftY*(1+gy)/height},0,${gy/height},0,0,1,0,0,0,0,1)`,
 };
}
