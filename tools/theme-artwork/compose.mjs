/* Compose static catalog and share art from the approved renderers and assets.
 * Loaded in the local browser by generate.mjs. Never imported by the application.
 */
const themes='/themes/';
const load=path=>import(/* @vite-ignore */ new URL(path,location.origin).href);
const prop=async path=>{
 const image=new Image();
 image.src=path;
 await image.decode();
 return image;
};
const create=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
const bitmap=async url=>{
 const image=await prop(url);
 const canvas=create(image.naturalWidth,image.naturalHeight),ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(image,0,0);
 const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);
 let x0=canvas.width,y0=canvas.height,x1=0,y1=0;
 for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
  if(data[(y*canvas.width+x)*4+3]<8)continue;
  x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
 }
 return {image,source:[x0,y0,x1-x0+1,y1-y0+1]};
};
function object(ctx,asset,x,y,width,height,{shadow='#32102055',tilt=0,blur=20}={}){
 const [sx,sy,sw,sh]=asset.source;
 const scale=Math.min(width/sw,height/sh);
 const dw=sw*scale,dh=sh*scale;
 ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
 ctx.shadowColor=shadow;ctx.shadowOffsetY=blur*.6;ctx.shadowBlur=blur;
 ctx.drawImage(asset.image,sx,sy,sw,sh,-dw/2,-dh/2,dw,dh);ctx.restore();
}
function cover(ctx,image,w,h,anchor=.50){
 const ratio=Math.max(w/image.naturalWidth,h/image.naturalHeight);
 const width=image.naturalWidth*ratio,height=image.naturalHeight*ratio;
 ctx.drawImage(image,(w-width)/2,(h-height)*anchor,width,height);
}
function glow(ctx,x,y,r,color){
 const grad=ctx.createRadialGradient(x,y,0,x,y,r);
 grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+'00');
 ctx.fillStyle=grad;ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
}
function gradient(ctx,w,h,colors){
 const grad=ctx.createLinearGradient(0,0,w,h);
 colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
 ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
}
function sparkle(ctx,x,y,r,color,alpha=1){
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.fillStyle=color;
 ctx.beginPath();ctx.moveTo(0,-r);ctx.quadraticCurveTo(r*.10,-r*.10,r*.66,0);
 ctx.quadraticCurveTo(r*.10,r*.10,0,r);ctx.quadraticCurveTo(-r*.10,r*.10,-r*.66,0);
 ctx.quadraticCurveTo(-r*.10,-r*.10,0,-r);ctx.fill();ctx.restore();
}
function dot(ctx,x,y,r,color){
 ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function grain(ctx,w,h,amount=10){
 const noise=create(180,140),g=noise.getContext('2d'),im=g.createImageData(180,140),rnd=random(147);
 for(let i=0;i<im.data.length;i+=4){
  const light=rnd()>.52?255:0;im.data[i]=light;im.data[i+1]=light;im.data[i+2]=light;im.data[i+3]=rnd()*amount;
 }
 g.putImageData(im,0,0);ctx.fillStyle=ctx.createPattern(noise,'repeat');ctx.fillRect(0,0,w,h);
}
function sweep(ctx,w,h,tone){
 ctx.save();ctx.translate(w*.5,h*.45);
 for(const offset of [0,18,44]){
  ctx.beginPath();ctx.ellipse(0,0,w*.37+offset,h*.30+offset,-.23,0,Math.PI*2);
  ctx.strokeStyle=tone;ctx.lineWidth=1;ctx.stroke();
 }
 ctx.restore();
}
function glitter(ctx,w,h,points,palette){
 for(const [x,y,size,kind=0] of points)sparkle(ctx,w*x,h*y,size,palette[kind],.86);
}

async function rose(ctx,w,h,share,base){
 const [{default:Rig},{default:Render},bouquet,petal]=await Promise.all([
  load(base+'src/kitty-rig.js'),load(base+'src/theme-render.js'),
  bitmap(base+'assets/props/rose-bouquet.png'),bitmap(base+'assets/props/petal-pink.png'),
 ]);
 Render.background(ctx,w,h,0,'rose',13);
 glow(ctx,w*.54,h*.43,w*.46,'#fff7fae8');
 sweep(ctx,w,h,'#cc548b37');
 const drawing=create(780,800);
 Rig.draw(drawing.getContext('2d'),780,800,{clip:'affection',transparent:true,centerY:.45,characterScale:1.55},1.95);
 const kitty=await bitmap(drawing.toDataURL());
 object(ctx,kitty,w*(share?.445:.475),h*(share?.445:.49),h*.70,h*(share?.67:.72),{shadow:'#6e214a45',blur:25});
 object(ctx,bouquet,w*(share?.626:.645),h*(share?.59:.63),h*.41,h*.42,{tilt:-.14,shadow:'#7f345f48',blur:23});
 for(const [x,y,angle] of [[.25,.25,-.6],[.76,.24,.70],[.22,.65,.31],[.79,.65,-.21],[.32,.81,-.65]]){
  object(ctx,petal,w*x,h*y,h*.058,h*.057,{tilt:angle,blur:6,shadow:'#7f345f31'});
 }
 glitter(ctx,w,h,[[.28,.39,25],[.74,.40,19],[.62,.16,12,1],[.80,.51,12],[.36,.18,12]],['#ffffff','#d879ad']);
}
async function box(ctx,w,h,share,base){
 const [{default:Rig},{default:Motion},gift,envelope]=await Promise.all([
  load(base+'src/kitty-rig.js'),load(base+'src/box-kitty-motion.js'),
  bitmap(base+'assets/box/closed.webp'),bitmap(base+'assets/props/letter-closed.webp'),
 ]);
 Motion.background(ctx,w,h);
 glow(ctx,w*.48,h*.36,w*.46,'#fff5ecd0');
 const drawing=create(780,800);
 const painter=drawing.getContext('2d');
 painter.translate(390,360);painter.scale(1.75,1.75);
 Rig.renderPuppet(painter,{}, {...Rig.pose('idle',1.25),expression:'happy',smile:.86,blush:.54},1.25,'');
 const kitty=await bitmap(drawing.toDataURL());
 ctx.save();ctx.filter='blur(19px)';ctx.fillStyle='#88577541';ctx.beginPath();ctx.ellipse(w*.53,h*.76,w*.27,h*.07,0,0,Math.PI*2);ctx.fill();ctx.restore();
 object(ctx,kitty,w*.412,h*.42,h*.58,h*.57,{blur:25,shadow:'#6e214a26'});
 object(ctx,gift,w*.577,h*(share?.55:.61),w*(share?.382:.51),h*.60,{blur:25,shadow:'#5e263d4a'});
 object(ctx,envelope,w*.744,h*(share?.66:.71),h*.21,h*.14,{tilt:.16,blur:11,shadow:'#5e263d3f'});
 glitter(ctx,w,h,[[.23,.38,26],[.74,.23,18],[.70,.31,12],[.80,.47,17],[.36,.18,12]],['#ffffff']);
}
async function rain(ctx,w,h,share,base){
 const [{Renderer},{RIGHT},poster,fog]=await Promise.all([
  load(base+'src/render.js'),load(base+'src/core.js'),prop(base+'assets/rain-poster.webp'),prop(base+'assets/condensation.webp'),
 ]);
 const render=new Renderer(create,{fog},691);
 render.resize(w,h);render.l={...render.l,cx:w*.51,cy:h*.44,s:h*.365};
 render.setNames('','');render.setHeart(1,[RIGHT],0);
 render.glass(ctx,poster,{force:true,opacity:.66});
 glow(ctx,w*.51,h*.45,h*.57,'#caa46d30');
 ctx.save();
 const {cx,cy,s}=render.l;
 ctx.globalCompositeOperation='screen';
 ctx.shadowColor='#f8b98966';ctx.shadowBlur=19;ctx.lineWidth=2.7;ctx.strokeStyle='#f8d3adc1';
 ctx.beginPath();ctx.moveTo(cx,cy-.30*s);
 ctx.bezierCurveTo(cx-.33*s,cy-.82*s,cx-.92*s,cy-.61*s,cx-.83*s,cy-.04*s);
 ctx.bezierCurveTo(cx-.76*s,cy+.38*s,cx-.31*s,cy+.64*s,cx,cy+.87*s);
 ctx.bezierCurveTo(cx+.31*s,cy+.64*s,cx+.76*s,cy+.38*s,cx+.83*s,cy-.04*s);
 ctx.bezierCurveTo(cx+.92*s,cy-.61*s,cx+.33*s,cy-.82*s,cx,cy-.30*s);ctx.stroke();ctx.restore();
 grain(ctx,w,h,12);
}
async function scarf(ctx,w,h,share,base){
 const [{Fabric},scene,fabric]=await Promise.all([
  load(base+'src/scarf.js'),prop(base+'assets/sunset.webp'),prop(base+'assets/scarf.webp'),
 ]);
 cover(ctx,scene,w,h,.58);
 const tint=ctx.createLinearGradient(0,0,0,h);tint.addColorStop(0,'#2d100e1a');tint.addColorStop(.52,'#42152e18');tint.addColorStop(1,'#180b18cf');
 ctx.fillStyle=tint;ctx.fillRect(0,0,w,h);
 glow(ctx,w*.64,h*.53,w*.38,'#f8984550');
 const stage=create(800,390);stage.style.cssText='width:800px;height:390px';
 document.body.append(stage);
 const render=new Fabric(stage,fabric);
 render.w=800;render.h=390;render.dpr=1;render.reduced=false;render.draw(1.7);render.observer.disconnect();stage.remove();
 const cloth=await bitmap(stage.toDataURL());
 object(ctx,cloth,w*.51,h*.58,w*(share?.57:.70),h*.42,{shadow:'#15080bc0',tilt:-.13,blur:32});
 grain(ctx,w,h,16);
}
async function bears(ctx,w,h,share,base){
 const asset=await bitmap(base+'assets/'+(share?'pose-hug.webp':'pose-present.webp'));
 gradient(ctx,w,h,['#ffdbe3','#fff3e1','#d6aeaa']);
 glow(ctx,w*.50,h*.42,w*.50,'#fff4dbea');
 sweep(ctx,w,h,'#a25a5b32');
 const rnd=random(42);
 for(let i=0;i<66;i++){
  const x=w*(.12+rnd()*.76),y=h*(.12+rnd()*.66);
  dot(ctx,x,y,1+rnd()*3,i%4===0?'#d7859366':'#fff9f4b0');
 }
 object(ctx,asset,w*.51,h*(share?.435:.48),h*.67,h*(share?.68:.78),{shadow:'#7c323735',blur:26});
 glitter(ctx,w,h,[[.28,.24,27],[.71,.23,18],[.72,.57,19],[.27,.64,13],[.36,.12,10]],['#ffffff']);
 grain(ctx,w,h,8);
}
async function birthday(ctx,w,h,share,base){
 const root=base+'../Images/';
 const [flags,balloon1,balloon2,hat,letter]=await Promise.all(['1.png','balloon1.png','balloon2.png','hat.png','heart_letter.png'].map(file=>bitmap(new URL(root+file,location.origin).pathname)));
 gradient(ctx,w,h,['#faadc1','#fff1e0','#ffd2d4']);
 glow(ctx,w*.48,h*.51,w*.46,'#fff8e7ff');
 ctx.lineWidth=2;ctx.strokeStyle='#ffffff54';
 for(let i=0;i<w;i+=78){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,h);ctx.stroke();}
 for(let i=0;i<h;i+=78){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(w,i);ctx.stroke();}
 const rng=random(885);
 for(let i=0;i<64;i++){
  ctx.save();ctx.translate(rng()*w,rng()*h);ctx.rotate(rng()*3);
  ctx.fillStyle=['#fa9eac','#ffc98c','#ca7395','#ffffff'][i%4];
  ctx.fillRect(0,0,3+rng()*5,3+rng()*11);ctx.restore();
 }
 object(ctx,flags,w*.31,h*.13,w*.47,h*.20,{tilt:.09,blur:9});
 object(ctx,flags,w*.72,h*.10,w*.47,h*.20,{tilt:-.10,blur:9});
 object(ctx,balloon1,w*.26,h*.46,h*.22,h*.58,{tilt:-.23,blur:12,shadow:'#99395050'});
 object(ctx,balloon2,w*.75,h*.44,h*.22,h*.56,{tilt:.21,blur:12,shadow:'#99395050'});
 object(ctx,letter,w*.51,h*.60,w*.43,h*.34,{tilt:-.08,blur:24,shadow:'#ba596f57'});
 object(ctx,hat,w*.53,h*.35,h*.26,h*.26,{tilt:.29,blur:12,shadow:'#a73b5c3a'});
 glitter(ctx,w,h,[[.35,.45,18],[.68,.56,16],[.60,.23,12],[.32,.7,12]],['#ffffff']);
 grain(ctx,w,h,8);
}
async function stars(ctx,w,h,share,base){
 const {drawNight}=await load(base+'src/sky.js');
 drawNight(ctx,w,h);
 const rnd=random(333);
 for(let i=0;i<460;i++){
  const x=rnd()*w,y=rnd()*h,angle=y/h-(.74-.48*x/w);
  const light=Math.abs(angle)<.11;
  dot(ctx,x,y,(light?1.57:1.02)*rnd()+.35,i%7===0?'#f7d8acb4':'#cbdcf1'+(light?'9a':'76'));
 }
 const locations=[[.26,.49],[.36,.34],[.49,.46],[.62,.27],[.73,.41],[.79,.61],[.64,.65]];
 ctx.beginPath();locations.forEach(([x,y],i)=>i?ctx.lineTo(w*x,h*y):ctx.moveTo(w*x,h*y));
 ctx.strokeStyle='#c5d4fb55';ctx.lineWidth=1.3;ctx.stroke();
 locations.forEach(([x,y],i)=>{
  glow(ctx,w*x,h*y,h*(i===2?.29:.11),i===2?'#ffcf806d':'#aacafb56');
  sparkle(ctx,w*x,h*y,h*(i===2?.073:.022),'#ffecc5');
 });
 ctx.save();const tail=ctx.createLinearGradient(w*.78,h*.14,w*.60,h*.23);
 tail.addColorStop(0,'#bcd3ff00');tail.addColorStop(1,'#ffecbc');
 ctx.strokeStyle=tail;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w*.78,h*.14);ctx.lineTo(w*.60,h*.23);ctx.stroke();ctx.restore();
 grain(ctx,w,h,16);
}
async function meter(ctx,w,h,share,base){
 const [device,cast]=await Promise.all(['device.webp','duo-frame.webp'].map(file=>bitmap(base+'assets/'+file)));
 gradient(ctx,w,h,['#dcc0f0','#fff0f8','#cfb6ea']);
 glow(ctx,w*.60,h*.45,w*.48,'#fff6fde8');
 sweep(ctx,w,h,'#a967a64b');
 const rnd=random(71);
 for(let i=0;i<64;i++){
  const x=rnd()*w,y=rnd()*h;
  dot(ctx,x,y,rnd()*3+1,i%3===0?'#d191c379':'#fff9fee5');
 }
 object(ctx,device,w*.57,h*.46,h*.70,h*.74,{tilt:.10,blur:26,shadow:'#7533665b'});
 object(ctx,cast,w*.362,h*.61,h*.47,h*.48,{tilt:-.04,blur:18,shadow:'#2f164e49'});
 glitter(ctx,w,h,[[.26,.38,22],[.69,.2,23],[.76,.46,15],[.66,.72,17],[.34,.22,14]],['#ffffff']);
}
const composers={
 'them-1-hello-kitty':rose,'them-2-kitty-box':box,'them-9-wenter-wendow-final':rain,'them-3-mekasa':scarf,
 'them-8-love-me1':bears,'them-6-happy-birthday':birthday,'them-5-stars':stars,'them-4-kromi':meter,
};
const darkThemes=new Set(['them-9-wenter-wendow-final','them-3-mekasa','them-5-stars']);
export async function render(launch,mode){
 const share=mode==='share',w=share?1200:1080,h=share?630:800;
 const canvas=create(w,h),ctx=canvas.getContext('2d',{alpha:false});
 const base=themes+launch.slug+'/'+launch.release+'/';
 if(launch.slug==='them-10-arrow-letter'){
  const {arrowCover}=await load(base+'src/artwork.js');
  const raw=await arrowCover(mode,'',AbortSignal.timeout(10000));
  const url=URL.createObjectURL(raw);
  try{const source=await prop(url);ctx.drawImage(source,0,0,w,h);}
  finally{URL.revokeObjectURL(url);}
 }else{
  await composers[launch.slug](ctx,w,h,share,base);
  if(share){
   const tone=darkThemes.has(launch.slug)?'white':'red';
   const mark=await bitmap('/brand/v1/wordmark-'+tone+'.png');
   object(ctx,mark,w*.50,h*.885,168,43,{shadow:tone==='white'?'#100a19bf':'#ffffffe5',blur:12});
  }
 }
 return canvas.toDataURL(share?'image/jpeg':'image/webp',share?.90:.89);
}
