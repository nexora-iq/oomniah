/* OOMNIA Kitty Rig • 2D vector puppet, not body sprite swaps.
   Canvas API, independent articulation, deterministic pose sampling. */
import {nameLayout,paintName} from './name-layout.js';

const OomniaKittyRig=(()=>{
const INK='#261C25',WHITE='#FFFDFE',PINK='#F62D86',DARK='#BE3D68';
const C=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),L=(a,b,t)=>a+(b-a)*t,E=x=>1-Math.pow(1-C(x),3),S=x=>{x=C(x);return x*x*(3-2*x)};
const D=['bottom','right','left','top'];
function outline(c,fn,fill,stroke=INK,line=5.4){c.beginPath();fn(c);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.lineCap='round';c.lineJoin='round';c.stroke()}}
const oval=(c,x,y,rx,ry,f,stroke=null,line=4)=>outline(c,p=>p.ellipse(x,y,rx,ry,0,0,Math.PI*2),f,stroke,line);
const line=(c,x,y,X,Y,w=5)=>outline(c,p=>{p.moveTo(x,y);p.lineTo(X,Y)},null,INK,w);

// Soft candy colour and a consistently rounded silhouette. No texture-dependent character sprites.
function bow(c,x,y,angle=0){c.save();c.translate(x,y);c.rotate(angle);
 let g=c.createLinearGradient(0,-35,0,27);g.addColorStop(0,'#FF62A5');g.addColorStop(.65,PINK);g.addColorStop(1,'#E71870');
 outline(c,p=>{p.moveTo(-8,-5);p.bezierCurveTo(-27,-34,-53,-40,-57,-12);p.bezierCurveTo(-62,17,-40,31,-9,10);p.closePath()},g,INK,5.4);
 outline(c,p=>{p.moveTo(8,-5);p.bezierCurveTo(25,-34,53,-40,57,-12);p.bezierCurveTo(62,17,40,31,9,10);p.closePath()},g,INK,5.4);
 outline(c,p=>{p.moveTo(-14,-8);p.quadraticCurveTo(-35,-18,-34,0);p.quadraticCurveTo(-34,11,-14,8)},null,'#A91954',3.3);
 outline(c,p=>{p.moveTo(14,-8);p.quadraticCurveTo(35,-18,34,0);p.quadraticCurveTo(34,11,14,8)},null,'#A91954',3.3);
 oval(c,0,0,17.5,18,'#FF4092',INK,4.8);
 c.save();c.globalAlpha=.56;outline(c,p=>{p.moveTo(-45,-17);p.quadraticCurveTo(-39,-26,-29,-24)},null,'#FFD3E7',3.1);outline(c,p=>{p.moveTo(29,-24);p.quadraticCurveTo(40,-26,45,-17)},null,'#FFD3E7',3.1);c.restore();c.restore();
}
function paw(c,x,y,rot=0,scale=1){c.save();c.translate(x,y);c.rotate(rot);c.scale(scale,scale);
 outline(c,p=>{p.moveTo(-14,-19);p.bezierCurveTo(-27,-18,-30,-5,-26,8);p.bezierCurveTo(-21,23,7,27,21,17);p.bezierCurveTo(33,8,27,-12,16,-18);p.bezierCurveTo(4,-25,-7,-22,-14,-19);p.closePath()},WHITE,INK,4.8);c.restore();
}


function face(c,x,y,{tilt=0,expression='neutral',blink=0,gazeX=0,gazeY=0,blush=.13,bowTilt=0,time=0,smile:smileOverride,eyeOpen=1,eyeWide=1,eyeL=1,eyeR=1}={}){
 c.save();c.translate(x,y);c.rotate(tilt);
 // More organic cheek curves and softer, higher ears; preserve the original rig's own bow placement.
 outline(c,p=>{p.moveTo(-117,-34);p.bezierCurveTo(-123,-58,-123,-92,-108,-107);p.bezierCurveTo(-96,-120,-72,-101,-48,-91);p.bezierCurveTo(-18,-99,18,-99,48,-91);p.bezierCurveTo(73,-106,99,-118,111,-104);p.bezierCurveTo(126,-87,123,-55,117,-34);p.bezierCurveTo(134,-8,133,24,120,44);p.bezierCurveTo(100,76,49,83,0,83);p.bezierCurveTo(-49,83,-101,76,-120,44);p.bezierCurveTo(-133,23,-134,-8,-117,-34);p.closePath()},WHITE,INK,5.8);
 for(const q of [-1,1]){
  outline(c,p=>{p.moveTo(q*119,-6);p.quadraticCurveTo(q*135,-11,q*148,-10)},null,INK,4.7);
  outline(c,p=>{p.moveTo(q*122,16);p.quadraticCurveTo(q*137,16,q*151,20)},null,INK,4.7);
  outline(c,p=>{p.moveTo(q*114,38);p.quadraticCurveTo(q*128,45,q*140,52)},null,INK,4.7);
 }
 // All expressions stay friendly. Curiosity is conveyed by a head tilt and a gentle wide-eye,
 // with soft focus rather than angry brows or aggressive shapes.
 const joy=['happy','shy','affection','relieved','playful'].includes(expression),curious=['suspect','curious','surprise'].includes(expression);
 // A smooth eye-shape blend rather than sudden sprite-like switches.
 const smile=smileOverride??(joy?(['affection','relieved'].includes(expression)?.95:S((Math.sin(time*2.1+.8)+.36)/.72)):0);
 let gy=12+gazeY+(expression==='shy'?2.4:0);
 for(const xx of [-52,52]){
  const x=xx+gazeX,k=curious?1.04:1,m=smile;
  const rx=L(8.4*k*eyeWide,10.2,m),ry=12.8*k*eyeOpen*(xx<0?eyeL:eyeR);
  const yy=L(gy,gy+3,S(m)),closing=S(m/.65),arch=11.4*S(m);
  const thickness=L(ry*1.333*(1-blink)+1.1,4.1,closing),up=-arch-thickness,lo=-arch+thickness;
  outline(c,p=>{p.moveTo(x-rx,yy);p.bezierCurveTo(x-rx,yy+up,x+rx,yy+up,x+rx,yy);p.bezierCurveTo(x+rx,yy+lo,x-rx,yy+lo,x-rx,yy);p.closePath()},INK,null);
 }
 oval(c,0,37,10.4,7.1,'#FFD74D',INK,3.1);
 const b=joy?Math.max(.63,blush):blush;
 if(b>0){for(const q of [-1,1]){const g=c.createRadialGradient(q*79,36,1,q*79,36,18);g.addColorStop(0,'rgba(255,115,161,'+(b*.5)+')');g.addColorStop(1,'rgba(255,115,161,0)');c.fillStyle=g;c.beginPath();c.ellipse(q*79,36,19,11,0,0,Math.PI*2);c.fill()}}
 bow(c,82,-78,.22+bowTilt);c.restore();
}


function arm(c,shoulder,hand,elbow){
 // The rounded endpoint is the hand. This avoids an artificial wrist seam during ordinary gestures.
 outline(c,p=>{p.moveTo(...shoulder);p.quadraticCurveTo(...elbow,...hand)},null,INK,34);
 outline(c,p=>{p.moveTo(...shoulder);p.quadraticCurveTo(...elbow,...hand)},null,WHITE,24);
}
function sleeve(c,shoulder,elbow){
 const a=Math.atan2(elbow[1]-shoulder[1],elbow[0]-shoulder[0]);
 c.save();c.translate(...shoulder);c.rotate(a);
 outline(c,p=>{p.moveTo(-10,-16);p.quadraticCurveTo(4,-20,26,-16);p.lineTo(28,16);p.quadraticCurveTo(4,20,-10,16);p.closePath()},'#FF7AAE',INK,4.8);c.restore();
}
function drawLegs(c){
 outline(c,p=>{p.moveTo(-62,150);p.quadraticCurveTo(-64,180,-54,191);p.quadraticCurveTo(-32,207,-4,192);p.quadraticCurveTo(0,188,0,175);p.quadraticCurveTo(0,190,10,194);p.quadraticCurveTo(38,205,55,190);p.quadraticCurveTo(63,179,62,150);p.closePath()},WHITE,INK,5.4);
}
function drawClothing(c){
 let g=c.createLinearGradient(-50,78,70,167);g.addColorStop(0,'#FF4698');g.addColorStop(.65,PINK);g.addColorStop(1,'#F82078');
 outline(c,p=>{p.moveTo(-45,69);p.quadraticCurveTo(0,61,45,69);p.bezierCurveTo(48,94,65,132,68,165);p.quadraticCurveTo(0,175,-68,165);p.bezierCurveTo(-65,132,-48,94,-45,69);p.closePath()},g,INK,5.6);
 outline(c,p=>{p.moveTo(-30,70);p.quadraticCurveTo(-31,97,0,99);p.quadraticCurveTo(31,97,30,70);p.closePath()},WHITE,INK,4.4);
}

function image(c,imgs,id,x,y,w,anchorY=.5,rot=0){const a=imgs?.[id];if(!a||!a.width)return false;let h=w*a.height/a.width;c.save();c.translate(x,y);c.rotate(rot);c.drawImage(a,-w/2,-h*anchorY,w,h);c.restore();return true}
function heartPath(c,x,y,k,fill,opacity=1){c.save();c.translate(x,y);c.scale(k,k);c.globalAlpha=opacity;outline(c,p=>{p.moveTo(0,8);p.bezierCurveTo(-17,-2,-10,-13,0,-7);p.bezierCurveTo(10,-13,17,-2,0,8);p.closePath()},fill,null);c.restore()}
function backdrop(c,w,h,t,palette){const ps={rose:['#FFF7FA','#F8D2E3'],purple:['#FFF8FC','#E8D4F6'],warm:['#FFF9FA','#F9E5EA'],heart:['#FFF5FA','#F5C4DA'],letter:['#775469','#57394E']};const [a,b]=ps[palette]||ps.warm;let g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(0,0,w,h);if(palette!=='letter'){g=c.createRadialGradient(w*.35,h*.25,0,w*.35,h*.25,w*.88);g.addColorStop(0,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h)}
 for(let i=0;i<6;i++){let q=[[.09,.1],[.89,.23],[.11,.8],[.89,.89],[.9,.55],[.17,.44]][i];heartPath(c,q[0]*w,q[1]*h+Math.sin(t*.7+i)*5,w/400*.55,'#E28FAF',.16)}
}
function blinker(t){const u=(t+.75)%3.9;return u>.08&&u<.36?Math.sin((u-.08)/.28*Math.PI):0}

// Performance tracks use anticipation, purposeful action, reaction, and a comfortable held pose.
// No scene/sequence advancement is caused by these tracks.
const interp=(a,b,u)=>Array.isArray(a)?a.map((v,i)=>L(v,b[i],u)):L(a,b,u);
function track(t,keys){if(t<=keys[0][0])return keys[0][1];for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){const a=keys[i-1],b=keys[i];return interp(a[1],b[1],S((t-a[0])/(b[0]-a[0])));}return keys[keys.length-1][1];}
const pulse=(t,at,duration)=>{const u=(t-at)/duration;return u>0&&u<1?Math.sin(Math.PI*u):0;};
function pose(clip,t){
 const n={x:0,y:0,stageY:0,k:1,sx:1,sy:1,angle:0,tilt:0,headK:1,headX:0,headY:0,left:[-63,141],right:[63,141],le:[-77,110],re:[77,110],expression:'neutral',blush:.10,smile:0,eyeOpen:1,eyeWide:1,eyeL:1,eyeR:1,gazeX:0,gazeY:0,blink:0,bowMotion:0,prop:null,palette:'warm',jump:0,focus:0};
 const tr=(...keys)=>track(t,keys), set=(v,...keys)=>n[v]=tr(...keys);
 const hands=(left,right,le,re)=>{if(left)n.left=tr(...left);if(right)n.right=tr(...right);if(le)n.le=le;if(re)n.re=re;};
 const restL=[-63,141],restR=[63,141], breathing=1.25*Math.sin(t*2.0);
 const greeting=(...keys)=>set('smile',...keys);
 switch(clip){
 case 'idle':
  n.tilt=.024*Math.sin(t*1.5);n.gazeX=1.8*Math.sin(t*.9);n.gazeY=.7*Math.sin(t*1.1);break;
 case 'wave':
  n.expression='happy';n.re=[125,118];n.right=tr([0,restR],[.2,[89,123]],[.43,[122,69]],[.65,[133,66]],[.88,[112,57]],[1.10,[134,69]],[1.32,[112,57]],[1.55,[130,70]],[1.9,[104,99]],[2.25,restR]);
  set('tilt',[0,0],[.43,-.09],[1.35,.055],[2.25,0]);set('angle',[0,0],[.45,-.035],[1.5,.028],[2.25,0]);greeting([0,0],[.38,.9],[1.15,.2],[1.5,.94],[2.15,.1]);n.blush=.55;
  break;
 case 'surprise':
  n.expression='surprise';
  set('k',[0,1],[.14,.92],[.42,1.09],[.83,1.02],[1.5,1]);set('sy',[0,1],[.14,1.04],[.38,.97],[.82,1]);
  set('y',[0,0],[.17,-18],[.38,-8],[.65,0]);set('eyeOpen',[0,1],[.18,1.43],[.5,1.35],[1.15,1.08]);set('eyeWide',[0,1],[.18,1.10],[.7,1]);
  set('tilt',[0,0],[.16,-.10],[.52,.10],[1.3,.045]);set('headY',[0,0],[.22,-8],[.7,0]);
  hands([[0,restL],[.28,[-80,65]],[.64,[-91,78]],[1.2,restL]],[[0,restR],[.28,[82,62]],[.7,[113,72]],[1.3,[108,80]]],[-91,114],[120,116]);n.blink=pulse(t,.86,.23);break;
 case 'note':
  n.expression='neutral';set('tilt',[0,0],[.52,.055],[.92,-.035],[1.32,.043],[1.8,0]);set('headY',[0,0],[.56,8],[1.28,8],[1.8,-2],[2.13,0]);set('gazeY',[0,0],[.45,9],[1.3,9],[1.78,0]);set('gazeX',[0,0],[.5,-5],[.83,5],[1.2,-3],[1.55,0]);set('eyeOpen',[0,1],[.55,.78],[1.45,.78],[1.8,1.07],[2.15,1]);
  n.left=tr([0,[-44,163]],[.58,[-38,116]],[1.4,[-38,116]],[2.08,[-38,124]]);
  n.right=[-n.left[0],n.left[1]];n.le=[-69,130];n.re=[69,130];n.prop={id:'note',x:0,y:n.left[1],w:92,angle:0};n.blink=pulse(t,1.43,.2);break;
 case 'confused':
  n.expression='curious';set('angle',[0,0],[.28,-.045],[.82,.025],[1.43,-.02],[2.18,0]);set('tilt',[0,0],[.42,-.15],[1.1,.17],[1.48,.12],[2.15,.07]);set('eyeOpen',[0,1],[.38,1.19],[.9,.7],[1.42,1.10],[2.12,1]);set('eyeL',[0,1],[.7,.74],[1.12,1],[1.5,1]);set('gazeX',[0,0],[.42,-6],[.8,5],[1.4,-2],[1.85,0]);set('gazeY',[0,0],[.6,-5],[1.25,3],[1.8,0]);n.right=tr([0,restR],[.43,[98,68]],[1.15,[108,74]],[1.8,[112,94]],[2.15,[99,112]]);n.re=[123,121];n.left=tr([0,restL],[.95,restL],[1.42,[-102,108]],[2.15,[-91,120]]);n.le=[-91,126];n.blink=pulse(t,1.22,.21);break;
 case 'joy':
  n.expression='happy';n.blush=tr([0,.15],[.35,.88],[2.22,.72]);set('y',[0,0],[.2,13],[.54,-54],[.82,0],[1.03,10],[1.31,-34],[1.57,0],[1.74,6],[2.0,0]);set('sx',[0,1],[.2,1.065],[.53,.96],[.82,1.05],[1.32,.98],[1.65,1.035],[2,1]);set('sy',[0,1],[.2,.92],[.53,1.045],[.82,.95],[1.32,1.025],[1.65,.97],[2,1]);set('tilt',[0,0],[.54,-.12],[1.31,.11],[2.0,-.035]);greeting([0,.1],[.28,1],[.9,.85],[1.31,1],[2.0,.92]);
  hands([[0,restL],[.18,[-45,111]],[.5,[-116,65]],[.84,[-92,86]],[1.32,[-113,65]],[1.72,[-89,91]],[2.18,[-46,68]]],[[0,restR],[.18,[45,111]],[.5,[116,65]],[.84,[92,86]],[1.32,[113,65]],[1.72,[89,91]],[2.18,[46,68]]],[-112,119],[112,119]);break;
 case 'shy':
  n.expression='shy';set('headY',[0,0],[.68,14],[1.35,12],[2.17,1]);set('tilt',[0,0],[.55,-.14],[1.26,-.10],[2.17,.06]);set('gazeY',[0,0],[.35,7],[1.20,7],[1.8,0]);set('gazeX',[0,0],[.65,-5],[1.65,4],[2.2,0]);set('eyeOpen',[0,1],[.5,.73],[1.3,.76],[2.2,1]);n.blush=tr([0,.18],[.65,.98],[2.3,.86]);greeting([0,0],[.62,.92],[1.25,.90],[1.6,.08],[2.1,.88]);
  hands([[0,restL],[.5,[-52,56]],[1.35,[-53,58]],[2.15,[-43,78]]],[[0,restR],[.5,[52,56]],[1.35,[53,58]],[2.15,[43,78]]],[-81,112],[81,112]);break;
 case 'suspect':
  // Close inspection. Pull back, lean into the actual viewer, scan, retreat, and double-check.
  n.expression='curious';n.focus=tr([0,0],[.34,0],[.85,1],[1.8,1],[2.18,0],[2.42,0],[2.82,.73],[3.15,.73],[3.62,0]);
  set('k',[0,1],[.30,.95],[.85,1.73],[1.75,1.73],[2.19,.97],[2.44,.97],[2.83,1.38],[3.15,1.38],[3.65,1.04]);
  set('headK',[0,1],[.30,.985],[.85,1.22],[1.75,1.22],[2.19,1],[2.83,1.14],[3.15,1.14],[3.65,1]);set('stageY',[0,0],[.85,.04],[1.8,.04],[2.19,0],[2.83,.025],[3.15,.025],[3.65,0]);
  set('x',[0,0],[.32,.025],[.88,-.065],[1.20,-.035],[1.68,.065],[2.18,0],[2.84,.045],[3.15,.045],[3.65,0]);set('headX',[0,0],[.34,4],[.85,-4],[1.17,-4],[1.67,4],[2.18,0],[2.85,5],[3.65,0]);
  set('headY',[0,0],[.30,-4],[.85,-12],[1.8,-12],[2.2,0],[2.85,-6],[3.65,0]);set('tilt',[0,0],[.32,.13],[.88,-.14],[1.17,-.07],[1.68,.12],[2.19,-.05],[2.44,-.05],[2.84,.13],[3.15,.06],[3.65,-.035]);set('angle',[0,0],[.31,.047],[.85,-.02],[1.7,.02],[2.18,0],[2.83,-.03],[3.65,0]);
  set('eyeOpen',[0,1],[.34,1.14],[.76,1.20],[.96,.40],[1.25,.50],[1.66,.37],[1.87,1.18],[2.2,1.10],[2.82,.70],[3.10,1.13],[3.65,1]);set('eyeL',[0,1],[.94,.72],[1.3,1],[1.65,1],[1.77,1],[2.82,1],[3.65,1]);set('eyeR',[0,1],[.94,1],[1.3,1],[1.66,.72],[1.9,1],[2.85,.78],[3.1,1],[3.65,1]);set('eyeWide',[0,1],[.86,1.05],[1.8,1.05],[2.3,1],[3.6,1]);set('gazeX',[0,0],[.85,1],[1.07,-10],[1.35,10],[1.65,0],[1.86,0],[2.4,0],[2.86,-5],[3.15,0]);set('gazeY',[0,0],[.9,0],[1.14,-4],[1.42,4],[1.72,0],[2.4,0],[2.85,3],[3.65,0]);
  n.right=tr([0,restR],[.32,[96,80]],[.85,[93,56]],[1.8,[93,56]],[2.19,[91,100]],[2.45,[91,100]],[2.85,[96,59]],[3.15,[96,59]],[3.65,[88,103]]);n.re=[120,115];n.left=tr([0,restL],[.84,[-80,126]],[1.8,[-80,126]],[2.19,restL],[3.65,restL]);n.blink=Math.max(pulse(t,2.22,.23),pulse(t,3.18,.2));greeting([0,0],[3.15,0],[3.7,0]);break;
 case 'rose-pink':case 'rose-purple':case 'farewell':{
  const farewell=clip==='farewell';n.expression=farewell?'happy':'shy';n.palette=clip==='rose-purple'?'purple':'rose';
  set('tilt',[0,0],[.44,-.09],[1.06,-.055],[1.50,.053],[2.24,.025]);set('gazeX',[0,0],[.42,-7],[.96,-6],[1.35,0]);set('gazeY',[0,0],[.42,6],[.96,6],[1.35,0]);set('k',[0,1],[.45,.97],[1.12,1.06],[1.7,1.035]);n.blush=tr([0,.30],[1,.84],[2,.7]);greeting([0,.12],[.54,.4],[1.1,.92],[1.76,.35],[2.25,.85]);
  n.left=tr([0,[-68,156]],[.42,[-57,137]],[.84,[-71,125]],[1.29,[-102,121]],[1.84,[-98,126]],[2.6,[-98,126]]);n.le=[-92,122];n.prop={id:farewell?'rose-red-farewell':clip==='rose-purple'?'rose-purple-bud':'rose-pink-bud',x:n.left[0],y:n.left[1],w:tr([0,72],[.56,82],[1.29,96],[1.84,89]),anchor:.87,angle:tr([0,-.23],[.45,-.30],[1.25,-.09],[1.84,-.14])};n.right=farewell?tr([0,restR],[.48,[90,124]],[1.05,[124,72]],[1.25,[111,59]],[1.46,[135,75]],[1.66,[111,59]],[1.87,[132,77]],[2.2,[109,90]],[2.6,[103,104]]):restR;n.re=farewell?[123,119]:[77,110];if(farewell)set('headY',[0,0],[.36,8],[.68,0]);break;
 }
 case 'bloom-pink':case 'bloom-purple':
  n.expression='happy';n.palette=clip==='bloom-purple'?'purple':'rose';n.blush=tr([0,.4],[.7,.90],[2.0,.75]);set('k',[0,1],[.46,1.12],[.85,1.02],[1.35,1]);set('eyeOpen',[0,1],[.47,.8],[.76,1.29],[1.25,1.1],[2,1]);set('tilt',[0,-.04],[.49,0],[.8,-.13],[1.35,.08],[2.3,0]);greeting([0,.1],[.48,.65],[.78,0],[1.45,.93],[2.2,.9]);n.left=tr([0,[-38,125]],[.5,[-38,110]],[.87,[-101,69]],[1.55,[-76,92]],[2.0,[-63,129]]);n.right=tr([0,[38,125]],[.5,[38,110]],[.87,[101,69]],[1.55,[83,76]],[2.3,[105,93]]);n.le=[-92,120];n.re=[92,120];break;
 case 'bouquet':
  n.expression='happy';n.palette='rose';n.blush=tr([0,.25],[.75,.7],[2,.8]);set('x',[0,-.24],[.35,-.14],[.7,-.07],[1.02,0],[1.4,0]);set('angle',[0,-.075],[.35,.065],[.7,-.04],[1.12,.018],[1.42,0]);set('y',[0,6],[.18,-8],[.34,4],[.52,-6],[.71,4],[.93,-3],[1.16,0]);set('tilt',[0,-.05],[.45,.08],[.75,-.04],[1.37,.11],[2.05,-.06],[2.5,-.015]);set('gazeY',[0,5],[.85,5],[1.15,0],[1.8,0]);greeting([0,.3],[.42,.7],[.8,.24],[1.4,.96],[2.3,.9]);set('k',[0,.92],[.9,1],[1.37,1.055],[2,1.02]);set('headY',[0,2],[1.35,-4],[1.8,5],[2.18,0]);
  n.left=tr([0,[-50,159]],[1.0,[-47,156]],[1.37,[-51,145]],[2.1,[-48,152]]);n.right=tr([0,[59,159]],[1.0,[61,156]],[1.37,[65,145]],[2.1,[61,152]]);n.le=[-86,128];n.re=[86,128];n.prop={id:'rose-bouquet',x:8,y:(n.left[1]+n.right[1])/2+9,w:tr([0,156],[1.03,160],[1.37,169],[2.1,157]),anchor:.64,angle:tr([0,-.045],[.35,.04],[.75,-.027],[1.2,0],[2.15,.018])};break;
 case 'annoyed':
  // Playful "enough!" — a light stop gesture followed by a cheerful shrug, never anger.
  n.expression='playful';set('tilt',[0,0],[.32,.10],[.75,-.11],[1.13,.10],[1.55,-.065],[2,0]);set('k',[0,1],[.34,1.065],[.75,1],[1.5,1]);greeting([0,0],[.31,.96],[.67,.60],[1.14,.90],[1.95,.12]);set('eyeOpen',[0,1],[.33,.82],[1.15,.94],[2,1]);n.blush=.62;
  hands([[0,restL],[.34,[-91,72]],[.69,[-91,83]],[1.05,[-117,94]],[1.75,[-94,111]],[2.1,[-88,120]]],[[0,restR],[.34,[91,72]],[.69,[91,83]],[1.05,[117,94]],[1.75,[94,111]],[2.1,[88,120]]],[-98,112],[98,112]);break;
 case 'heart':
  n.expression='affection';n.palette='heart';n.blush=tr([0,.35],[.7,.90],[2.5,.75]);set('tilt',[0,-.025],[.56,-.12],[1.0,-.10],[1.5,.03],[2.3,.045]);set('headY',[0,0],[.65,9],[1.05,8],[1.5,0]);set('gazeY',[0,3],[.7,7],[1.25,3],[1.7,0]);greeting([0,.10],[.56,.98],[1.23,.87],[1.5,.35],[2.15,.93]);
  n.left=tr([0,[-49,151]],[.57,[-54,125]],[1.13,[-54,125]],[1.55,[-65,139]],[2.24,[-59,145]]);n.right=[-n.left[0],n.left[1]];n.le=[-84,115];n.re=[84,115];n.prop={id:'heart-pink',x:0,y:n.left[1]-10,w:tr([0,139],[.65,151],[1.13,147],[1.60,171],[2.22,158])*(1+.019*Math.sin(t*5)),anchor:.46,angle:tr([0,0],[.66,-.03],[1.3,0],[2.2,.02])};break;
 case 'envelope':case 'album':{
  const album=clip==='album';n.expression='shy';n.palette='rose';set('tilt',[0,0],[.45,album?.04:-.10],[1.01,album?-.06:.07],[1.68,0]);set('headY',[0,0],[.64,8],[1.05,8],[1.58,0]);set('gazeY',[0,2],[.47,8],[1.05,8],[1.55,0]);set('gazeX',[0,0],[.53,-4],[.95,4],[1.58,0]);set('eyeOpen',[0,1],[.5,.8],[1.0,.87],[1.58,1.04],[2,1]);n.blush=tr([0,.25],[.85,.60],[2,.68]);greeting([0,0],[.68,.5],[1.39,.25],[1.9,.90]);
  n.left=tr([0,[-61,153]],[.62,[-69,124]],[1.04,[-69,124]],[1.57,[-73,121]],[2.05,[-69,124]]);n.right=tr([0,[61,153]],[.62,[69,124]],[1.04,[69,124]],[1.57,[73,121]],[2.05,[69,124]]);n.le=[-86,118];n.re=[86,118];n.prop={id:album?'album-closed':'envelope-closed',x:0,y:(n.left[1]+n.right[1])/2-4,w:tr([0,130],[.62,146],[1.57,159],[2.05,150]),anchor:.48,angle:tr([0,.02],[.62,-.035],[1.57,.015],[2.05,0])};break;
 }
 case 'affection':
  n.expression='affection';n.blush=tr([0,.3],[.7,.96],[2.2,.85]);set('tilt',[0,0],[.52,-.12],[1.18,-.065],[1.7,.04],[2.2,.04]);set('headY',[0,0],[.62,10],[1.18,13],[1.8,0]);set('k',[0,1],[.62,1.035],[1.18,1.035],[2,1]);greeting([0,.05],[.48,1],[1.38,.98],[1.92,.35],[2.2,.95]);n.left=tr([0,restL],[.55,[-39,102]],[1.18,[-28,101]],[1.9,[-32,102]]);n.right=[-n.left[0],n.left[1]];n.le=[-79,113];n.re=[79,113];break;
 }
 // Only micro-performance continues after the purposeful gesture; no forced repeats or scene advances.
 n.y+=breathing;
 if(clip!=='suspect'||t>3.8){n.tilt+=.012*Math.sin(t*1.35);n.bowMotion=.022*Math.sin(t*2.25);}
 if(clip!=='suspect'||t>3.75)n.blink=Math.max(n.blink,blinker(t+1.6)*.98);
 return n;
}
const noteLayouts=new WeakMap();
function paper(c,x,y,w,name){
 outline(c,p=>{p.rect(x-w/2,y-29,w,58)},'#FFF8F1',INK,3.6);
 let noteLayout=noteLayouts.get(c);
 if(noteLayout?.name!==name||noteLayout?.width!==w){
  c.save();
  noteLayout={name,width:w,layout:nameLayout(c,name,w-20,46,14)};
  noteLayouts.set(c,noteLayout);
  c.restore();
 }
 paintName(c,noteLayout.layout,x,y,'#784459');
}

function puppet(c,imgs,p,t,name,look={x:0,y:0}){
 c.save();c.translate(0,p.y);c.rotate(p.angle);
 drawLegs(c);
 const sides=[{s:[-45,86],h:p.left,e:p.le},{s:[45,86],h:p.right,e:p.re}];
 for(const q of sides){arm(c,q.s,q.h,q.e);sleeve(c,q.s,q.e)}
 drawClothing(c);
 c.save();c.translate(p.headX,-7+p.headY+(1-p.headK)*72);c.scale(p.headK,p.headK);
 face(c,0,0,{tilt:p.tilt,expression:p.expression,blink:p.blink,gazeX:p.gazeX+(1-p.focus)*look.x*.42,gazeY:p.gazeY+(1-p.focus)*look.y*.38,blush:p.blush,bowTilt:p.bowMotion,time:t,smile:p.smile,eyeOpen:p.eyeOpen,eyeWide:p.eyeWide,eyeL:p.eyeL,eyeR:p.eyeR});c.restore();
 // Raised hands remain in front of the cheeks; held gifts remain behind the gripping paws.
 if(p.prop){const q=p.prop;if(q.id==='note')paper(c,q.x,q.y,q.w,name);else image(c,imgs,q.id,q.x,q.y,q.w,q.anchor,q.angle);
 for(let i=0;i<sides.length;i++){const q=sides[i];if(i===1&&p.prop.id.startsWith('rose-')&&p.prop.id!=='rose-bouquet')continue; if(i===1&&p.prop.id==='rose-red-farewell')continue; paw(c,q.h[0],q.h[1],Math.atan2(q.h[1]-q.e[1],q.h[0]-q.e[0])-Math.PI/2,.63)}
 }else{
 for(const q of sides){if(q.h[1]<104){
 const a=q.s,e=q.e,h=q.h,u=.54,v=1-u;
 const start=[v*v*a[0]+2*u*v*e[0]+u*u*h[0],v*v*a[1]+2*u*v*e[1]+u*u*h[1]];
 const control=[v*e[0]+u*h[0],v*e[1]+u*h[1]];
 c.save();c.beginPath();c.rect(-170,46,340,122);c.clip();arm(c,start,h,control);c.restore();
 }}

 }
 c.restore();
}

function edge(dir,w,h){return {bottom:[w/2,h,0],top:[w/2,0,Math.PI],left:[0,h*.49,Math.PI/2],right:[w,h*.49,-Math.PI/2]}[dir]||[w/2,h,0]}
function blendPose(a,b,u){const p={...b};for(const k of ['x','y','stageY','k','sx','sy','angle','tilt','headK','headX','headY','blush','jump','smile','eyeOpen','eyeWide','eyeL','eyeR','gazeX','gazeY','blink','bowMotion','focus'])p[k]=L(a[k],b[k],u);for(const k of ['left','right','le','re'])p[k]=[L(a[k][0],b[k][0],u),L(a[k][1],b[k][1],u)];p.expression=u<.5?a.expression:b.expression;if(a.prop&&b.prop&&a.prop.id===b.prop.id){p.prop={...b.prop};for(const k of ['x','y','w','angle'])if(Number.isFinite(a.prop[k])&&Number.isFinite(b.prop[k]))p.prop[k]=L(a.prop[k],b.prop[k],u)}else p.prop=u<.5?a.prop:b.prop;return p}
function draw(c,w,h,options={},t=0){
 const clip=options.clip||'idle',dir=options.direction||'bottom',name=options.name||'سارة',imgs=options.images||{};let p=pose(clip,t);const transition=C(t/(options.transitionSeconds||.42));if(options.fromClip&&!['peek','enter'].includes(clip)&&!['peek','enter'].includes(options.fromClip)&&transition<1)p=blendPose(pose(options.fromClip,options.fromTime||1),p,S(transition));const palette=options.palette||p.palette;
 if(!options.transparent)backdrop(c,w,h,t,palette);
 const scale=Math.min(w/360,h/620)*1.025*(options.characterScale||1),look=options.pointer?{x:C((options.pointer.x-w/2)/w,-.5,.5)*9,y:C((options.pointer.y-h*.4)/h,-.5,.5)*5}:{x:Math.sin(t*1.5)*2,y:0};
 if(clip==='peek'){
  const [x,y,ang]=edge(dir,w,h),u=E(t/.9),v=E(t/.38),Y=L(124,-73,u),pawY=L(50,-3,v);
  c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(ang);
  face(c,0,Y+Math.sin(t*2)*2.3,{tilt:Math.sin(t*1.4)*.022,blink:blinker(t),gazeX:look.x,gazeY:look.y,bowTilt:Math.sin(t*2)*.023,time:t});
  paw(c,-89,pawY,-.10+Math.sin(t*2)*.023,.82);paw(c,89,pawY,.10-Math.sin(t*2)*.023,.82);c.restore();
  return {peek:true,bubble:dir==='bottom'?[w/2,h-scale*218]:dir==='top'?[w/2,scale*218]:dir==='left'?[w*.69,h*.27]:[w*.31,h*.27],headVisible:t>.48}
 }
 if(clip==='enter'){
  const [x,y,ang]=edge(dir,w,h),u=E(t/.78);c.save();c.translate(L(x,w/2,u),L(y,h*.43,u));c.scale(scale,scale);c.rotate(L(ang,0,u));c.translate(0,L(-73,0,u));puppet(c,imgs,pose('surprise',t),t,name,look);c.restore();return {bubble:[w/2,h*.18],headVisible:true}
 }
 const k=scale*1.02*p.k;let x=w*((options.centerX??.5)+p.x),y=h*((options.centerY??.42)+p.stageY);
 c.save();c.translate(x,y);c.scale(k*p.sx,k*p.sy);puppet(c,imgs,p,t,name,look);c.restore();
 if(clip==='confused'){const opacity=track(t,[[0,0],[.48,0],[.82,.9],[1.35,.9],[2.1,0]]);c.save();c.globalAlpha=opacity;c.fillStyle='#CD7398';c.font='bold '+Math.round(scale*30)+'px KittyArabic, sans-serif';c.textAlign='center';c.fillText('؟',w*.18,h*.25);c.fillText('؟',w*.82,h*.29);c.restore()}
 if(clip==='bloom-pink'||clip==='bloom-purple'){
  let id=clip==='bloom-purple'?'rose-purple-open':'rose-pink-open',petal=clip==='bloom-purple'?'petal-purple':'petal-pink';
  const fw=track(t,[[0,.25],[.47,.51],[.7,.59],[1.06,.48],[1.65,.20],[1.95,.08]]),fy=track(t,[[0,.57],[.5,.48],[.72,.48],[1.1,.55],[1.65,.69],[1.95,.78]]);
  c.save();c.globalAlpha=track(t,[[0,1],[1.08,1],[1.55,.55],[1.95,0]]);image(c,imgs,id,w*.50,h*fy,w*fw,.50,Math.sin(t*1.6)*.045);c.restore();
  const targets=[[.11,.13],[.38,.08],[.72,.12],[.91,.27],[.08,.34],[.20,.60],[.87,.56],[.09,.82],[.42,.89],[.78,.85],[.95,.73]];for(let i=0;i<targets.length;i++){if(options.clearedPetals?.includes(i))continue;let a=i/11*Math.PI*2,travel=E((t-.57)/.95),px=L(w*.5,targets[i][0]*w,travel),py=L(h*.47,targets[i][1]*h,travel)+Math.sin(t*2+i)*5*travel;if(travel>0)image(c,imgs,petal,px,py,w*(.085+.025*(i%3)),.5,a+Math.sin(t+i)*.16)}
 }
 const bubbleY=clip==='suspect'&&p.focus>.12?h*.085:Math.max(h*.095,y+k*(p.y-160));return {bubble:[w/2,bubbleY],headVisible:true};
}
function hit(x,y,w,h,state,t=0){
 const k=Math.min(w/360,h/620)*1.025;
 if(state.clip==='peek'){const [a,b,z]=edge(state.direction,w,h);let dx=(x-a)/k,dy=(y-b)/k,lx=dx*Math.cos(z)+dy*Math.sin(z),ly=-dx*Math.sin(z)+dy*Math.cos(z);return Math.abs(lx)<153&&ly>-192&&ly<24}
 if(state.clip==='enter'&&t<.8)return true;
 const p=pose(state.clip==='enter'?'surprise':state.clip,t),sz=k*(state.clip==='enter'?1:1.02)*p.k,
 ox=w*.5+p.x*w,oy=h*(.42+p.stageY)+(state.clip==='enter'?.01*h:0);
 let dx=(x-ox)/(sz*p.sx),dy=(y-oy)/(sz*p.sy)-p.y;
 const lx=dx*Math.cos(p.angle)+dy*Math.sin(p.angle),ly=-dx*Math.sin(p.angle)+dy*Math.cos(p.angle);
 const hx=(lx-p.headX)/p.headK,hy=(ly+7-p.headY-(1-p.headK)*72)/p.headK;
 const head=(hx/154)**2+((hy+13)/117)**2<1.25;
 return head||(Math.abs(lx)<130&&ly>54&&ly<208);
}
const clips=['peek','enter','idle','wave','surprise','note','confused','joy','shy','suspect','rose-pink','bloom-pink','rose-purple','bloom-purple','bouquet','annoyed','heart','envelope','album','affection','farewell'];
return {draw,pose,blendPose,hit,clips,directions:D,version:'4.0.0-preview'};
})();
export default OomniaKittyRig;
