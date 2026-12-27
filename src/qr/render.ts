import type {QrDesign} from './design';
import {qrContrast,unreadableQr} from './design';

/** The existing qrcode.react encoder supplies an untouched, H-level matrix.
 * Read its unit-grid path, never infer encoded content from decorative pixels. */
export function qrMatrix(reference:SVGSVGElement):boolean[][]{
 const n=reference.viewBox.baseVal.width;if(!Number.isInteger(n)||n<29||n>185)throw Error('تعذر تجهيز الباركود.');
 const canvas=document.createElement('canvas');canvas.width=canvas.height=n;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('المتصفح لا يدعم رسم الباركود.');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,n,n);ctx.fillStyle='#000';const path=reference.querySelectorAll('path');const foreground=path[path.length-1];if(!foreground?.getAttribute('d'))throw Error('تعذر تجهيز الباركود.');ctx.fill(new Path2D(foreground.getAttribute('d')!));
 const data=ctx.getImageData(0,0,n,n).data;return Array.from({length:n},(_,y)=>Array.from({length:n},(_,x)=>data[(y*n+x)*4]<128));
}

export function renderQrSvg(matrix:boolean[][],d:QrDesign,logo=''){
 if(qrContrast(d)<4.5)throw Error(unreadableQr);
 const n=matrix.length,heart=d.frame==='heart',bodyHeight=heart?700:d.frame==='soft'?560:640,height=bodyHeight+(d.caption?56:0);
 const side=d.frame==='square'?560:d.frame==='circle'?408:heart?332:480,x=(640-side)/2,y=heart?171:(bodyHeight-side)/2,u=side/n;
 const color=d.foreground,bg=d.background,parts:string[]=[`<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="${height*1536/640}" viewBox="0 0 640 ${height}" role="img" aria-label="باركود الهدية">`];
 if(!d.transparent)parts.push(`<rect width="640" height="${height}" fill="${bg}"/>`);
 if(heart){
  parts.push('<defs><clipPath id="heart-silhouette"><path d="M320 140C160-30 5 80 35 235C65 390 210 555 320 660C430 555 575 390 605 235C635 80 480-30 320 140Z"/></clipPath></defs><g clip-path="url(#heart-silhouette)">');
  const step=u;
  for(let row=0;row*step<height;row++)for(let col=0;col*step<640;col++){
   const px=col*step,py=row*step;
   if(px+step>x-u*.5&&px<x+side+u*.5&&py+step>y-u*.5&&py<y+side+u*.5)continue;
   if((row*19+col*13+row*col*7)%11>=6)continue;
   if(d.modules==='dots')parts.push(`<circle cx="${px+step/2}" cy="${py+step/2}" r="${step*.37}" fill="${color}"/>`);
   else parts.push(`<rect x="${px}" y="${py}" width="${step*.76}" height="${step*.76}" rx="${d.modules==='rounded'?step*.17:0}" fill="${color}"/>`);
  }
  parts.push('</g>');
 }
 if(d.frame==='circle')parts.push(`<circle cx="320" cy="320" r="300" fill="none" stroke="${color}" stroke-width="10"/>`);
 if(d.frame==='soft')parts.push(`<rect x="12" y="12" width="616" height="536" rx="40" fill="none" stroke="${color}" stroke-width="5"/>`);
 const border=d.border;
 if(border&&border!=='none')parts.push(`<rect x="8" y="8" width="624" height="${bodyHeight-16}" rx="30" fill="none" stroke="${border==='gold'?'#ad811d':color}" stroke-width="7"${border==='ribbon'?' stroke-dasharray="18 7"':''}/>`);
 if(!heart||d.transparent)parts.push(`<rect x="${x}" y="${y}" width="${side}" height="${side}" fill="${bg}"/>`);
 const origins=[[4,4],[n-11,4],[4,n-11]],eye=(a:number,b:number)=>origins.some(([ox,oy])=>a>=ox&&a<ox+7&&b>=oy&&b<oy+7);
 const functional=new Set<number>(),alignments:{x:number;y:number}[]=[];
 for(let ay=4;ay<n-8;ay++)for(let ax=4;ax<n-8;ax++){
  let match=true;for(let by=0;by<5&&match;by++)for(let bx=0;bx<5;bx++)if(matrix[ay+by][ax+bx]!== (by===0||by===4||bx===0||bx===4||(by===2&&bx===2))){match=false;break;}
  if(match){alignments.push({x:x+ax*u,y:y+ay*u});for(let by=0;by<5;by++)for(let bx=0;bx<5;bx++)functional.add((ay+by)*n+ax+bx);}
 }
 for(let row=0;row<n;row++)for(let col=0;col<n;col++)if(matrix[row][col]&&!eye(col,row)){
  const px=x+col*u,py=y+row*u;
  // Keep timing/format lanes square; decorative data modules never crop the matrix.
  const style=row===10||col===10||row===12||col===12||functional.has(row*n+col)?'square':d.modules;
  if(style==='dots'){
   parts.push(`<circle cx="${px+u/2}" cy="${py+u/2}" r="${u*.5}" fill="${color}"/>`);
   // Connected dark runs retain enough ink for independent binarizers, while
   // isolated data cells stay circular. All connectors remain inside the cell.
   if(matrix[row][col-1])parts.push(`<rect x="${px}" y="${py+u*.15}" width="${u*.5}" height="${u*.7}" fill="${color}"/>`);
   if(matrix[row][col+1])parts.push(`<rect x="${px+u*.5}" y="${py+u*.15}" width="${u*.5}" height="${u*.7}" fill="${color}"/>`);
   if(matrix[row-1]?.[col])parts.push(`<rect x="${px+u*.15}" y="${py}" width="${u*.7}" height="${u*.5}" fill="${color}"/>`);
   if(matrix[row+1]?.[col])parts.push(`<rect x="${px+u*.15}" y="${py+u*.5}" width="${u*.7}" height="${u*.5}" fill="${color}"/>`);
  }
  else parts.push(`<rect x="${px}" y="${py}" width="${u+.02}" height="${u+.02}" rx="${style==='rounded'?u*.22:0}" fill="${color}"/>`);
 }
 for(const [ox,oy] of origins)for(const [inset,size,fill] of [[0,7,color],[1,5,bg],[2,3,color]] as const){const px=x+(ox+inset)*u,py=y+(oy+inset)*u;if(d.eyes==='circle')parts.push(`<circle cx="${px+size*u/2}" cy="${py+size*u/2}" r="${size*u/2}" fill="${fill}"/>`);else parts.push(`<rect x="${px}" y="${py}" width="${size*u}" height="${size*u}" rx="${d.eyes==='rounded'?Math.min(1,size*.2)*u:0}" fill="${fill}"/>`);}
 if(d.center!=='none'){
  const centerX=x+side/2,box=(n-8)*u*.14,step=box/2+3*u;
  // Keep the badge near the center without covering alignment targets. Never
  // rely on error correction to reconstruct those structural targets.
  const candidates=[0,-step,step,-step*1.4,step*1.4],offset=candidates.find(dy=>alignments.every(a=>centerX+box/2<a.x||centerX-box/2>a.x+5*u||y+side/2+dy+box/2<a.y||y+side/2+dy-box/2>a.y+5*u));
  if(offset===undefined)throw Error(unreadableQr);
  const centerY=y+side/2+offset;
  parts.push(`<rect x="${centerX-box/2}" y="${centerY-box/2}" width="${box}" height="${box}" rx="${box*.16}" fill="${bg}"/>`);
  if(d.center==='heart')parts.push(`<path d="M0 5C-16-13-35 0-25 17L0 40L25 17C35 0 16-13 0 5Z" fill="${color}" transform="translate(${centerX} ${centerY-box*.27}) scale(${box/72})"/>`);
  else{if(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(logo))throw Error('تعذر تحميل شعار أمنية الأصلي.');parts.push(`<image href="${logo}" x="${centerX-box*.45}" y="${centerY-box*.23}" width="${box*.9}" height="${box*.46}"/>`);}
 }
 if(d.caption){const caption=d.caption.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]!));parts.push(`<text x="320" y="${bodyHeight+33}" text-anchor="middle" direction="rtl" font-family="Arial,sans-serif" font-size="24" fill="${color}">${caption}</text>`);}
 parts.push('</svg>');return parts.join('');
}

let originalLogo:Promise<string>|undefined;
export function qrLogo(){return originalLogo??=fetch('/qr/oomniah-original-v1.png',{cache:'force-cache'}).then(async r=>{if(!r.ok)throw Error('تعذر تحميل شعار أمنية.');const b=await r.blob();return await new Promise<string>((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(String(f.result));f.onerror=reject;f.readAsDataURL(new Blob([b],{type:'image/png'}));});});}
export async function verifyQrImage(svg:string,expected:string){
 const {default:decode}=await import('./vendor/jsQR.js'),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
 try{const image=new Image();image.src=url;await image.decode();let final:HTMLCanvasElement|undefined;
  for(const width of [1536,512]){const canvas=document.createElement('canvas');canvas.width=width;canvas.height=Math.round(width*image.naturalHeight/image.naturalWidth);const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error(unreadableQr);ctx.drawImage(image,0,0,canvas.width,canvas.height);if(decode(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height,{inversionAttempts:'dontInvert'})?.data!==expected)throw Error(unreadableQr);if(width===1536)final=canvas;}
  const png=await new Promise<Blob>((resolve,reject)=>final!.toBlob(b=>b?resolve(b):reject(Error(unreadableQr)),'image/png'));return {svg,png};
 }finally{URL.revokeObjectURL(url);}
}
