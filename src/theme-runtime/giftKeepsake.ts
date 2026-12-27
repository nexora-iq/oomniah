export type Keepsake = {sender:string;recipient:string;message:string;photos:readonly string[]};
export type ShareSelection = {names:boolean;message:boolean;photos:boolean};

export function textLines(ctx:CanvasRenderingContext2D,text:string,width:number) {
 const segmenter=new Intl.Segmenter('ar',{granularity:'grapheme'});
 const lines:string[]=[];
 for(const paragraph of text.split(/\r?\n/)){
  let line='';
  for(const word of paragraph.split(/(\s+)/u)){
   if(ctx.measureText(line+word).width<=width){line+=word;continue;}
   if(line){lines.push(line.trimEnd());line='';}
   if(ctx.measureText(word).width<=width){line=word.trimStart();continue;}
   for(const {segment} of segmenter.segment(word)){
    if(line&&ctx.measureText(line+segment).width>width){lines.push(line);line='';}
    line+=segment;
   }
  }
  lines.push(line.trimEnd());
 }
 return lines;
}

export function canvasToPng(canvas:HTMLCanvasElement):Promise<Blob>{
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('CANVAS_EXPORT')),'image/png'));
}

export async function imageSource(src:string):Promise<HTMLImageElement|undefined>{
 try{
  const url=new URL(src,location.href);
  const imageDraft=url.protocol==='blob:'&&url.origin===location.origin&&url.hash==='#preview.png';
  if(url.username||url.password||!(url.protocol==='https:'||(url.protocol==='http:'&&url.origin===location.origin)||imageDraft))return;
  const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';
  let timer:number|undefined;
  try{
   await Promise.race([new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=reject;img.src=url.href;}),
    new Promise<never>((_,reject)=>{timer=window.setTimeout(()=>reject(Error('IMAGE_TIMEOUT')),2200);})]);
   if(img.naturalWidth)return img;
  }finally{clearTimeout(timer);img.onload=null;img.onerror=null;}
 }catch{/* A failed optional photo is handled by the caller. */}
}

function paper(){
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('CANVAS_UNAVAILABLE');
 const color=ctx.createLinearGradient(0,0,1080,1920);color.addColorStop(0,'#fbe2eb');color.addColorStop(.55,'#fff8f2');color.addColorStop(1,'#efbdcf');
 ctx.fillStyle=color;ctx.fillRect(0,0,1080,1920);
 ctx.fillStyle='#fff8f6';ctx.beginPath();ctx.roundRect(56,76,968,1768,78);ctx.fill();
 ctx.lineWidth=2;ctx.strokeStyle='#e9b7ca';ctx.stroke();
 ctx.save();
 ctx.translate(540,353);
 ctx.fillStyle='#ba3a6b';
 for(const sign of [-1,1]){
  ctx.save();ctx.scale(sign,1);ctx.beginPath();ctx.moveTo(4,-2);ctx.bezierCurveTo(162,-134,174,116,4,28);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(1,15);ctx.quadraticCurveTo(70,68,105,143);ctx.lineTo(50,124);ctx.lineTo(29,158);ctx.lineTo(-15,38);ctx.closePath();ctx.fill();ctx.restore();
 }
 ctx.fillStyle='#e980aa';ctx.beginPath();ctx.roundRect(-27,-18,54,59,19);ctx.fill();ctx.restore();
 ctx.direction='rtl';ctx.textAlign='center';ctx.textBaseline='middle';
 return {canvas,ctx};
}

const font=(size:number,weight=600)=>weight+' '+size+'px system-ui, Arial, sans-serif';

export async function* renderKeepsakePages(gift:Keepsake){
 const {canvas,ctx}=paper(),logo=await imageSource('/brand/v1/mark-red-256.png');
 ctx.font=font(38);
 const lines=[
  ...textLines(ctx,'إلى '+gift.recipient,800),
  ...textLines(ctx,'من '+gift.sender,800),
  '',
  ...textLines(ctx,gift.message,800),
 ];
 const pageSize=21;
 const total=Math.max(1,Math.ceil(lines.length/pageSize));
 for(let index=0;index<total;index++){
  if(index){const next=paper();ctx.drawImage(next.canvas,0,0);}
  if(logo)ctx.drawImage(logo,486,130,108,108);
  ctx.fillStyle='#932554';ctx.font=font(57,750);ctx.fillText('رسالة من القلب',540,555);
  ctx.fillStyle='#4e2439';ctx.font=font(38);
  lines.slice(index*pageSize,(index+1)*pageSize).forEach((line,row)=>ctx.fillText(line,540,658+row*49));
  ctx.fillStyle='#932554';ctx.font=font(30);ctx.fillText('أمنية   ·   '+(index+1)+' / '+total,540,1740);
  yield {blob:await canvasToPng(canvas),index:index+1,total};
 }
}

export async function renderStoryCard(gift:Keepsake,selection:ShareSelection):Promise<Blob>{
 const {canvas,ctx}=paper();
 const [logo,photo]=await Promise.all([imageSource('/brand/v1/mark-red-256.png'),selection.photos&&gift.photos[0]?imageSource(gift.photos[0]):undefined]);
 if(selection.photos&&gift.photos.length&&!photo)throw Error('PHOTO_UNAVAILABLE');
 if(logo)ctx.drawImage(logo,486,130,108,108);
 ctx.fillStyle='#932554';ctx.font=font(64,800);ctx.fillText('وصلتني هدية من أمنية',540,566);
 ctx.font=font(38);ctx.fillText('بعض الهدايا تتحول إلى ذكريات لا تُنسى',540,659,850);
 let y=780;
 if(selection.names){
  ctx.fillStyle='#692244';ctx.font=font(35,750);
  for(const line of textLines(ctx,'من '+gift.sender+' إلى '+gift.recipient,790).slice(0,3)){ctx.fillText(line,540,y);y+=48;}
 }
 if(photo){
  const height=370,width=670,x=(1080-width)/2;
  const scale=Math.max(width/photo.naturalWidth,height/photo.naturalHeight);
  const sw=width/scale,sh=height/scale;
  ctx.save();ctx.beginPath();ctx.roundRect(x,y, width,height,24);ctx.clip();
  ctx.drawImage(photo,(photo.naturalWidth-sw)/2,(photo.naturalHeight-sh)/2,sw,sh,x,y,width,height);ctx.restore();y+=height+46;
 }
 if(selection.message){
  ctx.fillStyle='#692244';ctx.font=font(36);
  const lines=textLines(ctx,gift.message,790),limit=Math.max(1,Math.floor((1570-y)/50));
  lines.slice(0,limit).forEach((line,index)=>ctx.fillText(index===limit-1&&lines.length>limit?line.slice(0,-2)+'…':line,540,y+index*50));
 }
 ctx.fillStyle='#892b54';ctx.font=font(37,750);ctx.direction='ltr';ctx.fillText('@oomniah.co',540,1710);
 return canvasToPng(canvas);
}

// The PNGs are already compressed. Store them in a ZIP so multiple pages can
// be saved as one file without browser download permissions or dependencies.
const crcTable=Uint32Array.from({length:256},(_,index)=>{
 let crc=index;
 for(let bit=0;bit<8;bit++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1;
 return crc;
});
function crc32(bytes:Uint8Array){
 let crc=0xffffffff;
 for(const byte of bytes)crc=(crc>>>8)^crcTable[(crc^byte)&255];
 return (crc^0xffffffff)>>>0;
}

export function archiveKeepsakePages(gift:Keepsake){
 return archiveImages(renderKeepsakePages(gift),'oomnia-letter');
}

export async function archiveImages(pages:AsyncIterable<{blob:Blob;index:number}>,filename:string){
 const parts:BlobPart[]=[],directory:Uint8Array<ArrayBuffer>[]=[];
 let offset=0,directorySize=0;
 for await(const {blob,index} of pages){
  const name=new TextEncoder().encode(filename+'-'+index+'.png');
  const bytes=new Uint8Array(await blob.arrayBuffer()),checksum=crc32(bytes);
  const local=new Uint8Array(30+name.length),header=new DataView(local.buffer);
  header.setUint32(0,0x04034b50,true);header.setUint16(4,20,true);
  header.setUint16(12,33,true);
  header.setUint32(14,checksum,true);header.setUint32(18,bytes.length,true);header.setUint32(22,bytes.length,true);
  header.setUint16(26,name.length,true);local.set(name,30);
  const central=new Uint8Array(46+name.length),entry=new DataView(central.buffer);
  entry.setUint32(0,0x02014b50,true);entry.setUint16(4,20,true);entry.setUint16(6,20,true);
  central.set(local.subarray(6,30),8);entry.setUint32(42,offset,true);central.set(name,46);
  parts.push(local,bytes);directory.push(central);
  offset+=local.length+bytes.length;directorySize+=central.length;
 }
 const end=new Uint8Array(22),footer=new DataView(end.buffer);
 footer.setUint32(0,0x06054b50,true);footer.setUint16(8,directory.length,true);footer.setUint16(10,directory.length,true);
 footer.setUint32(12,directorySize,true);footer.setUint32(16,offset,true);
 return new Blob([...parts,...directory,end],{type:'application/zip'});
}

export function downloadKeepsake(blob:Blob,name:string){
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;
 link.click();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}
