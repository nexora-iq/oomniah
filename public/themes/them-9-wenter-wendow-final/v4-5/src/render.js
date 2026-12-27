import {nameLayout,paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';
import * as Q from './core.js';
/* Real source footage. Condensation is an optical mask, not a painted black shape. */
const {clamp,cover,layout,point,LEFT}=Q,TAU=Math.PI*2;
const rng=seed=>{let s=seed>>>0||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>0)/4294967296}};
const size=(c,w,h)=>{c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h))};
function coverImage(ctx,im,x,y,w,h,anchor=.46){if(!im)return;let sw=im.videoWidth||im.naturalWidth||im.width,sh=im.videoHeight||im.naturalHeight||im.height;if(!sw||!sh)return;let b=cover(sw,sh,w,h,anchor);ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(im,x+b.x,y+b.y,b.w,b.h);ctx.restore()}
function text(ctx,t,x,y,s,color='#f4e5ca',font='RainNaskh',align='center',max){ctx.font=s+'px '+font+', serif';ctx.direction='rtl';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(t,x,y,max||100000)}
function fit(ctx,s,t,max,min=14){while(s>min){ctx.font=s+'px RainNaskh, serif';if(ctx.measureText(t).width<=max)return s;s--}return s}
function wrap(ctx,t,max){let lines=[];for(const p of String(t).split('\n')){let c='';for(let w of p.split(/\s+/)){let q=c?c+' '+w:w;if(c&&ctx.measureText(q).width>max){lines.push(c);c=w}else c=q}lines.push(c)}return lines}
function line(ctx,pts,w,a=1,c='#fff'){if(!pts.length)return;ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=w;ctx.globalAlpha=a;ctx.strokeStyle=c;ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(let p of pts.slice(1))ctx.lineTo(p.x,p.y);if(pts.length===1){ctx.arc(pts[0].x,pts[0].y,w/2,0,TAU);ctx.fill()}else ctx.stroke();ctx.restore()}
class Renderer{
 constructor(make,assets,seed=229){this.make=make;this.a=assets;this.rand=rng(seed);for(let k of ['fog','blur','mask','overlay','wet','cinemaBuffer'])this[k]=make(1,1);this.free=[];this.trace=[];this.left=0;this.name=0;this.time=0;this.recipient='سارة';this.sender='نور';this.lastFog=-9;this.lastFade=-1;this.maskDirty=true;this.rains=[]}
 resize(w,h){w=Math.round(w);h=Math.round(h);if(w===this.w&&h===this.h)return;this.w=w;this.h=h;this.l=layout(w,h);for(let k of ['fog','mask','overlay','wet'])size(this[k],w,h);size(this.blur,w*.27,h*.27);size(this.cinemaBuffer,w*.40,h*.40);this.lastFog=-9;this.maskDirty=true}
 reset(){this.trace=[];this.left=0;this.name=0;this.time=0;this.free=[];this.maskDirty=true;this.lastFog=-9;this.rains=[]}
 setNames(n,s='نور'){this.recipient=n;this.sender=s;this.maskDirty=true}
 setHeart(left,trace,name){this.left=clamp(left);this.trace=trace;this.name=clamp(name);this.maskDirty=true}
 addFree(a,b){const p={a:{x:a.x/this.w,y:a.y/this.h},b:{x:b.x/this.w,y:b.y/this.h},t:this.time};this.free.push(p);if(this.free.length>1600)this.free.splice(0,400);this.maskDirty=true;}
 step(dt){dt=clamp(dt,0,.12);this.time+=dt;if(this.time-this.lastFade>.3&&this.free.length){this.free=this.free.filter(p=>this.time-p.t<42);this.maskDirty=true;this.lastFade=this.time}}
 traceTracks(){return [LEFT.slice(0,Math.ceil(this.left*LEFT.length)),...this.trace]}
 updateMask(){if(!this.maskDirty)return;const {w,h,l}=this,m=this.mask.getContext('2d'),wet=this.wet.getContext('2d'),sw=Math.max(6,l.s*.098);m.clearRect(0,0,w,h);wet.clearRect(0,0,w,h);
 const tracks=this.traceTracks().map(t=>t.map(p=>point(l,p)));
 for(let t of tracks){if(!t.length)continue;line(m,t,sw*1.63,.18);line(m,t,sw*1.32,.38);line(m,t,sw*1.08,.8);line(m,t,sw,.99);line(wet,t,sw*1.34,.78,'#f7dfb1')}
 wet.globalCompositeOperation='destination-out';for(let t of tracks)line(wet,t,sw*.98,1);wet.globalCompositeOperation='source-over';
 for(let p of this.free){let age=this.time-p.t,a=clamp(1-(age-12)/30);let z=[{x:p.a.x*w,y:p.a.y*h},{x:p.b.x*w,y:p.b.y*h}];line(m,z,sw*2.05,a*.25);line(m,z,sw*1.32,a*.80)}
 this.maskDirty=false}
 blurFrame(ctx,im,w,h,strength){ctx.clearRect(0,0,w,h);ctx.save();ctx.filter='blur('+Math.max(1.5,w*strength)+'px)';coverImage(ctx,im,0,0,w,h,.46);ctx.restore()}
 updateFog(im,force=false){if(!force&&this.time-this.lastFog<.125)return;const {w,h}=this,b=this.blur.getContext('2d'),bw=this.blur.width,bh=this.blur.height;this.blurFrame(b,im,bw,bh,.025);this.lastFog=this.time;const f=this.fog.getContext('2d');f.clearRect(0,0,w,h);f.globalAlpha=.84;f.drawImage(this.blur,0,0,w,h);f.globalAlpha=1;
 // Soft fog density is strongest around the tracing area. The warm lamps still pass through it.
 let a=f.createRadialGradient(w*.50,h*.38,w*.04,w*.50,h*.38,h*.56);a.addColorStop(0,'rgba(184,170,148,.50)');a.addColorStop(.46,'rgba(142,128,107,.32)');a.addColorStop(1,'rgba(48,38,28,.15)');f.fillStyle=a;f.fillRect(0,0,w,h);
 if(this.a.fog){f.globalAlpha=.66;f.drawImage(this.a.fog,0,0,w,h);f.globalAlpha=1}
 }
 glass(c,im,{force=false,opacity=1}={}){let {w,h}=this;c.fillStyle='#1a1510';c.fillRect(0,0,w,h);coverImage(c,im,0,0,w,h,.46);this.updateMask();this.updateFog(im,force);let o=this.overlay.getContext('2d');o.clearRect(0,0,w,h);o.drawImage(this.fog,0,0);o.globalCompositeOperation='destination-out';o.drawImage(this.mask,0,0);o.globalCompositeOperation='source-over';c.globalAlpha=opacity;c.drawImage(this.overlay,0,0);c.globalAlpha=1;c.globalAlpha=.72*opacity;c.drawImage(this.wet,0,0);c.globalAlpha=1;
 let v=c.createRadialGradient(w*.5,h*.40,w*.1,w*.5,h*.40,h*.77);v.addColorStop(0,'#100a0700');v.addColorStop(1,'#0d0906a6');c.fillStyle=v;c.fillRect(0,0,w,h);
 let bottom=c.createLinearGradient(0,h*.70,0,h);bottom.addColorStop(0,'#100a0700');bottom.addColorStop(1,'#0d0906c9');c.fillStyle=bottom;c.fillRect(0,h*.70,w,h*.30)
 }
 // Arabic names are light typography drawn on top of the optical effect, never cut from it.
 names(c){if(this.left<.98)return;const {l}=this;const fs=Math.min(54,l.s*.24),y=l.cy+l.s*.20,max=l.s*.70;
  const draw=(n,x,a)=>{c.save();c.globalAlpha=a;c.shadowColor='#120b07';c.shadowBlur=Math.max(3,l.s*.07);c.shadowOffsetY=2;c.font=fs+'px RainCalligraphy, RainNaskh, serif';let sz=fs;while(sz>12&&c.measureText(n).width>max){sz--;c.font=sz+'px RainCalligraphy, RainNaskh, serif'}text(c,n,x,y,sz,'#fff0dc','RainCalligraphy','center',max);c.restore()};
  draw(this.sender,l.cx-l.s*.36,1);if(this.name>0)draw(this.recipient,l.cx+l.s*.36,this.name);
  if(this.name>.25){c.save();c.globalAlpha=this.name;c.fillStyle='#f1d3a5';const x=l.cx,yy=y+l.s*.02,s=Math.max(3,l.s*.037);c.beginPath();c.moveTo(x,yy+s);c.bezierCurveTo(x-s*2,yy-s*.5,x-s,yy-s*1.8,x,yy-s*.6);c.bezierCurveTo(x+s,yy-s*1.8,x+s*2,yy-s*.5,x,yy+s);c.fill();c.restore()}
 }
 cinema(c,im,alpha=1){if(alpha<=0)return;let {w,h}=this;c.save();c.globalAlpha=alpha;c.fillStyle='#17110c';c.fillRect(0,0,w,h);coverImage(c,im,0,0,w,h,.46);let p=c.createLinearGradient(0,0,0,h);p.addColorStop(0,'#100c08bd');p.addColorStop(.20,'#100c08d9');p.addColorStop(.58,'#120d09dc');p.addColorStop(.85,'#100b08d2');p.addColorStop(1,'#100b08eb');c.fillStyle=p;c.fillRect(0,0,w,h);c.restore()}
 intro(c,im){let {w,h}=this;c.fillStyle='#15110d';c.fillRect(0,0,w,h);coverImage(c,im,0,0,w,h,.46);let p=c.createLinearGradient(0,0,0,h);p.addColorStop(0,'#100b0770');p.addColorStop(.38,'#100b07c9');p.addColorStop(.68,'#120c08c0');p.addColorStop(1,'#100b07df');c.fillStyle=p;c.fillRect(0,0,w,h);if(this.a.fog){c.globalAlpha=.21;c.drawImage(this.a.fog,0,0,w,h);c.globalAlpha=1}}
 render(c,im,{intro=false,cinema=0,force=false,fogAmount=1}={}){if(intro){this.intro(c,im);return}this.glass(c,im,{force,opacity:fogAmount});this.names(c);this.cinema(c,im,cinema)}
}
function souvenir(make,renderer,im,config,photos){let c=make(1080,1920),ctx=c.getContext('2d'),w=c.width,h=c.height,r=new Renderer(make,renderer.a,419);r.resize(w,h);r.l={cx:w*.5,cy:h*.226,s:355};r.setNames(config.recipient,config.sender);r.setHeart(1,renderer.trace,1);r.step(.1);r.render(ctx,im,{force:true});
 let shade=ctx.createLinearGradient(0,h*.40,0,h);shade.addColorStop(0,'#140e0800');shade.addColorStop(.25,'#170f0bdf');shade.addColorStop(1,'#100b08fd');ctx.fillStyle=shade;ctx.fillRect(0,h*.40,w,h*.60);ctx.fillStyle='#e9d8bc';ctx.font='600 23px sans-serif';ctx.textAlign='center';ctx.fillText('O O M N I A',w/2,82);
 text(ctx,'تحت المطر',w/2,h*.49,76,'#fff0da','RainCalligraphy');
 paintName(ctx,nameLayout(ctx,config.sender,435,126,48,'normal','RainCalligraphy, RainNaskh, serif'),w*.27,h*.552,'#f3d4a2');
 paintName(ctx,nameLayout(ctx,config.recipient,435,126,48,'normal','RainCalligraphy, RainNaskh, serif'),w*.73,h*.552,'#f3d4a2');
 if(photos.length){let n=photos.length,cols=n<=2?n:n<=6?3:n<=12?4:Math.ceil(Math.sqrt(n*1.35)),rows=Math.ceil(n/cols),gap=18,availW=930,availH=592,s=Math.min((availW-gap*(cols-1))/cols,(availH-gap*(rows-1))/rows),ph=s*.91,x0=(w-(s*cols+gap*(cols-1)))/2,y0=h*.60+(availH-(rows*ph+gap*(rows-1)))/2;
 for(let i=0;i<n;i++){let x=x0+(i%cols)*(s+gap),y=y0+Math.floor(i/cols)*(ph+gap);ctx.fillStyle='#f1dfc1';ctx.fillRect(x-5,y-5,s+10,ph+13);ctx.fillStyle='#201813';ctx.fillRect(x,y,s,ph);const photo=photos[i],pw=photo.naturalWidth||photo.width,hh=photo.naturalHeight||photo.height,scale=Math.min(s/pw,ph/hh);ctx.drawImage(photo,x+(s-pw*scale)/2,y+(ph-hh*scale)/2,pw*scale,hh*scale)}}
 text(ctx,config.brandPhrase||'',w/2,h*.931,33,'#f5dec0','RainNaskh','center',930);text(ctx,'من أمنية، بكل حب',w/2,h*.967,27,'#f5dec0','RainNaskh');return c}
export {Renderer,souvenir,text,fit,wrap,coverImage};