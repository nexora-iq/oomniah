/* Complete visual layer. The approved V4 entrance remains unchanged.
   All props are photo-rendered, with independent 2D character performances. */
import K from './kitty-rig.js';
import M from './box-kitty-motion.js';
import Core from './theme-core.js';
import {nameLayout,paintName} from '../../../them-1-hello-kitty/v4/src/name-layout.js';
const OomniaBoxRender=(()=>{
'use strict';
const W=432,H=768,C=x=>Math.max(0,Math.min(1,x)),L=(a,b,u)=>a+(b-a)*u,S=x=>{x=C(x);return x*x*(3-2*x)};
function tr(t,k){if(t<=k[0][0])return k[0][1];for(let i=1;i<k.length;i++)if(t<=k[i][0]){let a=k[i-1],b=k[i],v=S((t-a[0])/(b[0]-a[0]));return Array.isArray(a[1])?a[1].map((x,j)=>L(x,b[1][j],v)):L(a[1],b[1],v)}return k.at(-1)[1]}
function round(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r)}
function setName(c,name,x,y,maxW,fs=16,color='#82543f',height=fs*1.55){c.save();paintName(c,nameLayout(c,name,maxW,height,fs,'bold','KittyBoxArabic, system-ui, sans-serif'),x,y,color);c.restore()}
function atlasFrame(c,A,n,x,y,w,center=true){
 const meta=A.propsMeta[n.kind];if(!meta)return false;const index=Math.round(Math.max(0,Math.min(meta.frames.length-1,n.frame||0))),img=A.props[n.kind],still=A.props[n.kind+(index===0?'-closed':'-open')];let [tw,th]=meta.tile,h=w*th/tw,px=center?x-w/2:x,py=center?y-h/2:y;
 if(img){const [sx,sy]=meta.frames[index];c.drawImage(img,sx,sy,tw,th,px,py,w,h)}
 else if(still&&(index===0||index===meta.frames.length-1))c.drawImage(still,px,py,w,h);else return false;
 return {x:px,y:py,w,h};
}
function pendant(c,A,name,x,y,w,shine=0,t=0){
 let a=atlasFrame(c,A,{kind:'pendant',frame:0},x,y,w);if(!a)return;
 if(name)setName(c,name,x,a.y+a.h*.70,a.w*.46,Math.max(9,a.w*.12),'#815334',a.h*.24);
 if(shine){c.save();for(let i=0;i<4;i++){let v=(t*.7+i*.27)%1;let p=[[-.37,.55],[.33,.66],[-.27,.84],[.33,.35]][i],cx=x+p[0]*w,cy=a.y+a.h*p[1],r=(3+5*Math.sin(v*Math.PI))*shine;c.globalAlpha=.3+.5*Math.sin(v*Math.PI);c.strokeStyle='#FFF8DA';c.lineWidth=1.7;c.beginPath();c.moveTo(cx-r,cy);c.lineTo(cx+r,cy);c.moveTo(cx,cy-r);c.lineTo(cx,cy+r);c.stroke()}c.restore()}
}
function tagName(c,A,frame,name){
 const a=A.tag?.[String(frame)];if(!a)return;c.save();c.translate(a.x,a.y);c.rotate(a.angle);
 setName(c,'إلى',0,-a.height*.22,a.width*.76,6.3,'#845763');
 setName(c,name,0,a.height*.15,a.width*.83,8.5,'#754653',a.height*.48);c.restore()
}
function tagOverlay(c,w,h,A,frame,name){let q=Math.min(w/W,h/H);c.save();c.translate((w-W*q)/2,(h-H*q)/2);c.scale(q,q);c.translate(-21.6,102);c.scale(1.10,1.10);tagName(c,A,frame,name);c.restore()}
function shadow(c,x,y,rx=80,ry=16,opacity=.19){M.softShadow(c,x,y,rx,ry,opacity)}
function drawBox(c,A,x=98,y=193,s=.81,drawer=null){
 c.save();c.translate(x,y);c.scale(s,s);shadow(c,218,403,165,33,.24);shadow(c,219,424,193,17,.10);
 if(drawer!==null){let meta=A.propsMeta.drawer,idx=Math.round(C(drawer)*10),f=meta.individual?.[idx],im=f&&A.props[f.image];let [cx,cy,cw,ch]=meta.crop;if(im)c.drawImage(im,0,0,...f.tile,cx,cy,cw,ch);else {let still=A.props[idx===0?'drawer-closed':'drawer-open'];if(still)c.drawImage(still,cx,cy,cw,ch)}}
 else{let im=A.images.opened,at=A.atlas; if(im){let [cx,cy,cw,ch]=at.crop;c.drawImage(im,0,0,...(at.frames['40'].tile||at.tile),cx,cy,cw,ch)}}
 c.restore();
}
let activeIdle=0;
function cat(c,x,y,k,t,patch={},sx=1,sy=1){
 let p={...K.pose('idle',t),y:0,smile:.86,expression:'happy',blush:.67,tilt:.02,angle:0,headX:0,headY:0,left:[-63,141],right:[63,141],le:[-85,118],re:[85,118],...patch};
 if(activeIdle>0){const phase=Math.min(1,activeIdle/1.25),amp=Math.sin(Math.PI*phase),sway=Math.sin(activeIdle*5.1)*amp;p.headY=(p.headY||0)-2.4*amp;p.tilt=(p.tilt||0)+sway*.024;p.bowMotion=(p.bowMotion||0)+sway*.035;p.gazeX=(p.gazeX||0)+sway*2.6;p.blink=Math.max(p.blink||0,Math.max(0,1-Math.abs(activeIdle-.57)/.13));if(p.smile>.6&&Math.abs(activeIdle-.57)<.18)p.smile=Math.max(0,p.smile-.32*Math.max(0,1-Math.abs(activeIdle-.57)/.18))}
 c.save();c.translate(x,y);c.scale(k*sx,k*sy);K.renderPuppet(c,{},p,t,'',{x:0,y:0});c.restore();
}
function catPaw(c,x,y,k,rotation){K.renderPaw(c,x,y,rotation,k)}
function world(c,w,h){M.background(c,w,h);let q=Math.min(w/W,h/H),x=(w-W*q)/2,y=(h-H*q)/2;c.save();c.translate(x,y);c.scale(q,q);return {scale:q,x,y}}
const contentShot={x:-13,y:75,k:1.06};
const bit={letter:1,album:2,music:4};
function contentsMask(d,s={visited:[]}){return Core.items(d).filter(k=>!s.visited.includes(k)).reduce((m,k)=>m|bit[k],0)}
function iconLayout(d,s={visited:[]},A={}){
 const g=A.contentsGeo||{},q=contentShot;
 return Core.items(d).filter(k=>!s.visited.includes(k)).map(id=>{
  if(!g[id])return {id,x:216,y:380,w:80,h:70};
  let poly=g[id].map(([x,y])=>[q.x+x*q.k,q.y+y*q.k]),xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  return {id,x:(left+right)/2,y:(top+bottom)/2,w:right-left,h:bottom-top,poly}
 })
}
function itemScene(c,A,d,s,t,first){
 const q=contentShot,mask=contentsMask(d,s),im=A.images['contents-'+mask];
 // One real, camera-matched render of the box and its actual contents. The remaining objects are real geometry, not icon overlays.
 shadow(c,215,529,184,39,.19);
 if(im)c.drawImage(im,q.x,q.y,432*q.k,540*q.k);
 // Kitty stands at the lower-left edge of the photographed stage, reaching toward the open gift.
 const z=first?S(t/.72):1;
 c.save();c.globalAlpha=z;
 let x=100,y=487,k=.60;shadow(c,x,y+197*k+3,51,11,.19);
 let wave=Math.sin(t*8)*Math.max(0,1-z)+(activeIdle>0?Math.sin(activeIdle*7)*Math.sin(Math.PI*Math.min(1,activeIdle/1.25))*.9:0);
 cat(c,x,y,k,t,{smile:.48,expression:'curious',tilt:.06,blush:.64,gazeX:3,right:[113,65+wave*13],re:[108,105],left:[-60,143]});
 c.restore();
 return iconLayout(d,s,A)
}
function holdScene(c,A,d,s,t,kind,open=false,wind=0){
 let entry=open?1:S(t/.52);
 // Box recedes slightly as the character and chosen object come closer.
 
 if(kind==='music'){
  const dance=s.id==='musicDance',v=dance?Math.sin(t*6.2)*S(t/.45):0,p=dance?Math.sin(t*3.1):0;
  let x=110,y=334-Math.abs(v)*10,k=.67;shadow(c,x,332+197*k+2,52,11,.21);cat(c,x,y,k,t,{smile:dance?.95:.72,expression:'happy',tilt:.12*p,angle:.045*p,left:dance?[-102,83-20*p]:[-63,141],right:dance?[118,80+20*p]:[106,92],re:[112,115],le:[-110,116]});
  const f=dance?Math.round(L(6,8,S(t/.72))):Math.round(C(wind)*6),ax=289,ay=465,ww=240;
  shadow(c,ax,ay+69,82,12,.15);atlasFrame(c,A,{kind:'music',frame:f},ax,ay,ww);
  if(dance){for(let i=0;i<4;i++){let z=(t*.68+i*.23)%1;let xx=ax-68+i*45+Math.sin(t*3+i)*8,yy=ay-60-z*115;c.save();c.globalAlpha=(1-z)*.72;c.fillStyle=i%2?'#D28AAB':'#B86291';c.font='bold '+(22+i%2*5)+'px sans-serif';c.fillText(i%2?'♪':'♫',xx,yy);c.restore()}}
  return;
 }
 let x=L(80,216,entry),y=L(376,294,entry),k=L(.64,.85,entry);shadow(c,x,y+197*k+3,52,11,.22);
 // Hold props between the paws, never using a flat face-only sprite.
 let hands=kind==='album'?[-60,60]:[-106,106],handY=154;
 cat(c,x,y,k,t,{smile:kind==='letter'?.40:.63,expression:kind==='letter'?'curious':'shy',tilt:-.055,blush:.82,gazeY:open?6:3,left:[hands[0],handY],right:[hands[1],handY],le:[-90,118],re:[90,118]});
 const targetX=x,targetY=y+k*151,width=kind==='album'?224:240,frame=open?Math.round(S((t-.05)/.9)*(A.propsMeta[kind].frames.length-1)):0;
 let actualX=L(252,targetX,entry),actualY=L(360,targetY,entry);
 atlasFrame(c,A,{kind,frame},actualX,actualY,width);
 if(entry>.86){catPaw(c,x+hands[0]*k,y+handY*k,.44,-.18);catPaw(c,x+hands[1]*k,y+handY*k,.44,.16)}
}
function searchScene(c,A,d,s,t){
 const u=S(t/.55),v=S((t-1.02)/.60),peek=u*(1-v),drawer=s.id==='drawer'?S(t/1.03):0;
 drawBox(c,A,98,193,.81,drawer);
 const x=109+35*peek,y=361+8*peek;shadow(c,x,y+197*.69+3,48,10,.25);
 cat(c,x,y,.69,t,{expression:'curious',smile:s.id==='drawer'?.72:tr(t,[[0,.44],[.55,0],[1.22,0],[1.72,.25]]),tilt:.24*peek,gazeX:9*peek,gazeY:10*peek,eyeOpen:1-.32*peek,headX:12*peek,headY:15*peek,right:[L(72,122,peek),L(132,69,peek)],re:[116,114]});
 if(s.id==='drawer'&&drawer>.50){let p=S((drawer-.5)/.5);c.save();c.globalAlpha=p;c.translate(312,492);c.scale(1,.47);pendant(c,A,d.recipient,0,0,64,p,t+activeIdle);c.restore()}
}
function pendantScene(c,A,d,s,t){
 drawBox(c,A,210,219,.49,1);let u=S(t/.87),x=198,y=313,k=.82;shadow(c,x,y+197*k+3,69,13,.2);
 cat(c,x,y,k,t,{expression:'affection',smile:.93,blush:.84,tilt:-.07,left:[-68,112],right:[68,112],le:[-89,120],re:[89,120]});
 let ww=L(54,173,u),px=L(342,x,u),py=L(514,443,u);pendant(c,A,d.recipient,px,py,ww,u,t+activeIdle);
 if(u>.92){catPaw(c,x-56,y+k*112,.46,-.13);catPaw(c,x+56,y+k*112,.46,.13)}
}
const durations={voice:.65,lid:.65,peek:M.duration.peek,grip:M.duration.open,out:M.duration.exit,choose:1.08,letterIntro:.7,letterRead:1.15,albumIntro:.7,albumRead:1.1,musicIntro:.68,musicDance:3.15,search:1.8,drawer:1.18,pendant:1.25,ending:1.4};
function draw(c,w,h,s,d,A,t=0,interaction={}){
 const id=s.id;activeIdle=Math.max(0,Number(interaction.idle)||0);
 if(['intro','voice','ribbon','lid','peek','grip','out','gift','sender'].includes(id)){
  if(interaction.motion==='untie'){M.draw(c,w,h,'untie',0,A,interaction.drag??0);tagOverlay(c,w,h,A,Math.round(interaction.drag||0),d.recipient);return}
  if(id==='intro'||id==='voice'||id==='ribbon'){
   if((id==='voice'&&t<.65)||activeIdle>0){
    world(c,w,h);
    const tt=activeIdle||t,u=activeIdle?tt/1.25:tt/.65,pulse=Math.sin(tt*(activeIdle?12:27))*Math.sin(C(u)*Math.PI),at=A.atlas,im=A.images.closed;
    c.save();c.translate(-21.6,102);c.scale(1.1,1.1);shadow(c,218,403,165,33,.25);c.translate(216,403);c.rotate(pulse*(activeIdle?.026:.018));c.translate(-216,-403);if(im){let [x,y,ww,hh]=at.crop;c.drawImage(im,0,0,...(at.frames['0'].tile||at.tile),x,y,ww,hh)}tagName(c,A,0,d.recipient);c.restore();
    c.strokeStyle='#D19AB4';c.lineWidth=2;c.lineCap='round';for(const q of [-1,1]){c.globalAlpha=id==='voice'?Math.abs(pulse)*.65:0;c.beginPath();let xx=216+q*166;c.moveTo(xx,408);c.lineTo(xx+q*12,402);c.stroke()}c.restore();
   }else{M.draw(c,w,h,'closed',0,A);tagOverlay(c,w,h,A,0,d.recipient)}
   return
  }
  if(id==='lid'){const tt=activeIdle>0?Math.min(.65,activeIdle):t;M.draw(c,w,h,tt<.65?'knock':'unwrapped',tt,A);return}
  if(id==='peek'){M.draw(c,w,h,'peek',Math.min(t,M.duration.peek),A,0,activeIdle);return}
  if(id==='grip'){M.draw(c,w,h,'open',Math.min(t,M.duration.open),A,0,activeIdle);return}
  if(id==='out'){if(activeIdle>0)M.draw(c,w,h,'done',0,A,0,activeIdle);else M.draw(c,w,h,'exit',Math.min(t,M.duration.exit),A);return}
  M.draw(c,w,h,'done',0,A,0,activeIdle);return
 }
 let st=world(c,w,h),spots=[];
 if(id==='choose')spots=itemScene(c,A,d,s,t,s.visited.length===0);
 else if(id==='letterIntro'||id==='letterRead')holdScene(c,A,d,s,t,'letter',id==='letterRead');
 else if(id==='albumIntro'||id==='albumRead')holdScene(c,A,d,s,t,'album',id==='albumRead');
 else if(id==='musicIntro'||id==='musicDance')holdScene(c,A,d,s,id==='musicDance'&&interaction.danceClock!==undefined?interaction.danceClock:t,'music',id==='musicDance',interaction.wind||0);
 else if(id==='search'||id==='drawer')searchScene(c,A,d,s,t);
 else if(id==='pendant')pendantScene(c,A,d,s,t);
 else if(id==='ending'||id==='keepsake'){
  drawBox(c,A,183,207,.58,1);shadow(c,124,345+197*.79+3,55,13,.23);let p=K.pose('wave',Math.min(t,1.4));if(activeIdle>0){let arc=Math.sin(Math.PI*Math.min(1,activeIdle/1.25)),v=Math.sin(activeIdle*9)*arc;p.right=[p.right[0]+8*v,p.right[1]-9*arc]};cat(c,124,345,.79,t,{...p,y:0,smile:.94,blush:.8});
  pendant(c,A,d.recipient,305,485,140,1,t+activeIdle);
 }
 c.restore();
 return {layout:spots,transform:st};
}
// Construct a 9:16 souvenir of the entire actual gift. All photos are included;
// the private letter content is deliberately absent from this renderer.
function cover(c,img,x,y,w,h){let iw=img.width||img.naturalWidth,ih=img.height||img.naturalHeight,sc=Math.min(w/iw,h/ih);c.save();round(c,x,y,w,h,12);c.clip();c.fillStyle='#F6E4EB';c.fillRect(x,y,w,h);c.drawImage(img,x+(w-iw*sc)/2,y+(h-ih*sc)/2,iw*sc,ih*sc);c.restore()}
function souvenir(c,w,h,d,A,photos=[],logo){
 activeIdle=0;M.background(c,w,h);let sx=w/432,sy=h/768;c.save();c.scale(sx,sy);
 const n=photos.length;
 if(logo)c.drawImage(logo,171,24,90,90*logo.naturalHeight/logo.naturalWidth);
 else{c.textAlign='center';c.textBaseline='middle';c.fillStyle='#AA426E';c.font='bold 14px sans-serif';c.fillText('OOMNIA',216,35);}
 if(!d.privateShare){
  setName(c,'إلى',216,54,382,12,'#813552');
  setName(c,d.recipient,216,80,382,25,'#813552',42);
  setName(c,'من',216,110,380,11,'#9E5576');
  setName(c,d.sender,216,134,380,17,'#9E5576',34);
 }
 // Hero retains the full visual memory: box, Kitty, the opened contents and named pendant.
 const compact=n>0,heroScale=compact?.69:.88,heroY=compact?85:75;
 c.save();c.translate(216*(1-heroScale),heroY);c.scale(heroScale,heroScale);
 drawBox(c,A,112,48,.73,1);shadow(c,97,219+197*.73+3,50,12,.17);cat(c,97,219,.73,2,{expression:'happy',smile:.96,blush:.82,right:[109,87],re:[115,119]});
 let icons=Core.items(d),spots=icons.map((id,i)=>({id,x:54+i*(icons.length===3?102:icons.length===2?131:0)}));
 for(let q of spots)atlasFrame(c,A,{kind:q.id,frame:A.propsMeta[q.id].frames.length-1},q.x,398,92);
 pendant(c,A,d.privateShare?'':d.recipient,359,372,105,.8,0);c.restore();
 if(n){
  const top=422,bottom=682,cols=n<=3?n:n<=4?2:n<=9?3:n<=20?4:Math.min(10,Math.ceil(Math.sqrt(n*1.22))),rows=Math.ceil(n/cols),gap=Math.min(n>40?3:7,(bottom-top)/Math.max(1,3*rows)),ww=(388-(cols-1)*gap)/cols,hh=(bottom-top-(rows-1)*gap)/rows;
  for(let i=0;i<n;i++){let xx=22+(i%cols)*(ww+gap),yy=top+Math.floor(i/cols)*(hh+gap),pw=ww,ph=hh;if(n===3){const landscapes=photos.filter(im=>(im.width||im.naturalWidth)>=(im.height||im.naturalHeight)).length>=2;if(landscapes){pw=i===2?388:190;xx=i===2?22:22+i*198;ph=i===2?150:132;yy=i===2?top+140:top}else{pw=190;xx=i===0?22:220;ph=i===0?290:141;yy=i===0?top:top+(i-1)*149}}c.save();c.fillStyle='#FFF9F7';round(c,xx-2,yy-2,pw+4,ph+4,13);c.fill();cover(c,photos[i],xx,yy,pw,ph);c.restore()}
 }else{
  setName(c,'هدية صغيرة، وذكرى حلوة',216,557,385,21,'#93506F');

 }
 setName(c,d.brandPhrase??'',216,711,388,16,'#93506F',34);
 setName(c,'من أمنية، بكل حب',216,751,380,13,'#A65E80');
 c.restore();
}
return {W,H,durations,draw,souvenir,iconLayout,contentsMask,atlasFrame,pendant,drawBox};
})();
export default OomniaBoxRender;
