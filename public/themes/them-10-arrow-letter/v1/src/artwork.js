import {drawContained,keepsakeImage,keepsakePng,keepsakePhotos} from '/theme-runtime/keepsake-output.js';
import {nameLayout,paintName} from '/themes/them-1-hello-kitty/v4/src/name-layout.js';
import {drawCat} from './pixel-cat.js';

const mark = '/brand/v1/wordmark-red.png';
const grain = new URL('../assets/grain.png',import.meta.url).href;
const textColor = '#702331';
const arabic = '"Arrow Arabic",system-ui,sans-serif';

function stroke(ctx, path, color, width, offsetX, offsetY, scale = 1) {
  ctx.save();ctx.translate(offsetX,offsetY);ctx.scale(scale,scale);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(new Path2D(path));ctx.restore();
}

function envelope(ctx,x,y,w,h,open) {
  ctx.save();ctx.translate(x,y);ctx.scale(w/300,h/165);
  ctx.fillStyle='#f0b6c6';ctx.strokeStyle='#c66e71';ctx.lineWidth=5;
  ctx.beginPath();ctx.roundRect(0,0,300,165,8);ctx.fill();ctx.stroke();
  if(open){
    ctx.fillStyle='#e48f9e';ctx.fill(new Path2D('M2 1 L150 -103 L298 1Z'));
    ctx.fillStyle='#fff6e6';ctx.fillRect(32,-54,236,185);
    ctx.fillStyle='#e7bcb1';for(let i=0;i<3;i++)ctx.fillRect(71,-32+i*14,158-i*13,4);
  }
  ctx.fillStyle='#f8d5df';ctx.fill(new Path2D('M2 4 L150 105 L298 4 L298 162 L2 162Z'));
  ctx.stroke(new Path2D('M3 161 L108 79 M297 161 L192 79'));
  if(!open){ctx.fillStyle='#ee9fb2';ctx.fill(new Path2D('M3 3 H297 L150 108Z'));heart(ctx,150,104,35,'#d7384e');}
  ctx.restore();
}

const heartPath = new Path2D('M0 3H2V0H6V3H8V5H10V3H12V0H16V3H18V8H16V11H13V14H11V17H7V14H5V11H2V8H0Z');
function heart(ctx,x,y,size,color) {
  ctx.save();ctx.translate(x-size/2,y-size/2);ctx.scale(size/18,size/18);
  ctx.fillStyle=color;ctx.fill(heartPath);ctx.restore();
}
function bowAndArrow(ctx,x,y,scale) {
  ctx.save();ctx.translate(x,y);ctx.rotate(-.34);
  stroke(ctx,'M-55 -32 Q-19 -54 0 -43 Q19 -54 55 -32','#81482d',12,0,0,scale);
  stroke(ctx,'M-55 -32 Q-19 -54 0 -43 Q19 -54 55 -32','#b97847',7,0,0,scale);
  stroke(ctx,'M-55 -32H55 M0 49V-40','#9e5f42',3,0,0,scale);
  stroke(ctx,'M-7 38L0 48L7 38','#c96573',6,0,0,scale);
  heart(ctx,0,-49*scale,29*scale,'#d7384e');ctx.restore();
}
function cat(ctx,x,y,size,mood) {
  const sprite=document.createElement('canvas');drawCat(sprite,mood);
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(sprite,x,y,size,size);ctx.restore();
}

function canvas(width,height) {
  const surface=document.createElement('canvas');surface.width=width;surface.height=height;
  const ctx=surface.getContext('2d',{alpha:false});
  if(!ctx)throw Error('canvas');
  return {surface,ctx};
}
function background(ctx,width,height,texture) {
  const gradient=ctx.createLinearGradient(0,0,width,height);
  gradient.addColorStop(0,'#f4c9d1');gradient.addColorStop(.52,'#f7efe3');gradient.addColorStop(1,'#f9d7c3');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
  const pattern=ctx.createPattern(texture,'repeat');
  if(pattern){ctx.save();ctx.globalAlpha=.56;ctx.fillStyle=pattern;ctx.fillRect(0,0,width,height);ctx.restore();}
  ctx.strokeStyle='#be7079';ctx.lineWidth=4;ctx.strokeRect(20,20,width-40,height-40);
  ctx.strokeStyle='#fbe1dc';ctx.lineWidth=2;ctx.strokeRect(27,27,width-54,height-54);
  for(const [x,y,scale] of [[.14,.16,21],[.79,.19,18],[.09,.61,15],[.86,.8,20],[.73,.69,12]])heart(ctx,width*x,height*y,scale,'#d66d83');
}
function name(ctx,value,x,y,width,height,maxSize) {
  paintName(ctx,nameLayout(ctx,value,width,height,maxSize,'700',arabic),x,y,textColor);
}

export async function arrowMemory({sender,recipient,photos=[],phrase},signal) {
  const [logo,texture,pictures]=await Promise.all([keepsakeImage(mark,signal),keepsakeImage(grain,signal),keepsakePhotos(photos,signal)]);
  if(signal?.aborted)throw Error('cancelled');
  const {surface,ctx}=canvas(1080,1920);
  background(ctx,1080,1920,texture);
  envelope(ctx,313,302,453,208,true);bowAndArrow(ctx,823,459,1.66);cat(ctx,148,350,133,'happy');
  name(ctx,recipient,540,593,940,90,63);name(ctx,'من '+sender,540,696,864,79,47);
  const top=786,area=770,left=72,width=936,gap=13;
  if(pictures.length){
    const columns=pictures.length<=2?pictures.length:Math.ceil(Math.sqrt(pictures.length));
    const rows=Math.ceil(pictures.length/columns),w=(width-gap*(columns-1))/columns,h=(area-gap*(rows-1))/rows;
    pictures.forEach((picture,index)=>{
      const row=Math.floor(index/columns),count=Math.min(columns,pictures.length-row*columns);
      const x=left+(width-count*w-(count-1)*gap)/2+(index%columns)*(w+gap),y=top+row*(h+gap);
      ctx.fillStyle='#fff6ed';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#ae6266';ctx.lineWidth=3;ctx.strokeRect(x,y,w,h);
      drawContained(ctx,picture,x+8,y+8,w-16,h-16);
    });
  }else{
    envelope(ctx,245,995,590,324,false);cat(ctx,464,1165,152,'happy');
    for(const [x,y,size] of [[259,900,38],[815,925,51],[204,1395,27],[867,1374,32]])heart(ctx,x,y,size,'#d36680');
  }
  name(ctx,'وصلت الرسالة... والباقي بالقلب',540,1637,905,66,47);
  name(ctx,phrase,540,1733,910,93,38);drawContained(ctx,logo,428,1810,224,76);
 return keepsakePng(surface);
}

export async function arrowCover(kind,title,signal) {
  const [logo,texture]=await Promise.all([keepsakeImage(mark,signal),keepsakeImage(grain,signal)]);
  const width=kind==='share'?1200:1080,height=kind==='share'?630:800;
  const {surface,ctx}=canvas(width,height);
  background(ctx,width,height,texture);
  const x=width*.5,w=width*.34,y=height*.31,h=height*.30;
  envelope(ctx,x-w/2,y,w,h,false);cat(ctx,width*.19,height*.46,Math.round(height*.15),'idle');
  bowAndArrow(ctx,width*.68,height*.63,height*.0031);
  if(title)name(ctx,title,x,height*.17,width*.66,height*.11,height*.078);
  drawContained(ctx,logo,x-77,height*.81,154,height*.095);
  return keepsakePng(surface);
}
