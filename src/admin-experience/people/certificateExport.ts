/** Exports the single approved SVG design; never captures the DOM or screen. */import {certificateBrand,certificateDate,certificateDisclaimer,certificateStates,certificateStatement,certificateTitle,type AgentCertification} from './certificateModel';

const bytes=(text:string)=>new TextEncoder().encode(text);

/** A single A4 landscape page containing the same high-resolution artwork as the PNG. */
export function imagePdf(jpeg:Uint8Array,width:number,height:number){
 const chunks:Uint8Array[]=[bytes('%PDF-1.4\n')],offsets=[0];
 let length=chunks[0].length;
 const append=(chunk:Uint8Array)=>{chunks.push(chunk);length+=chunk.length;};
 const object=(id:number,body:string)=>{offsets[id]=length;append(bytes(id+' 0 obj\n'+body+'\nendobj\n'));};
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
 offsets[4]=length;
 append(bytes('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n'));
 append(jpeg);append(bytes('\nendstream\nendobj\n'));
 const content='q 842 0 0 595 0 0 cm /Im0 Do Q';
 object(5,'<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream');
 const xref=length;
 append(bytes('xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+
  'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF'));
 return new Blob(chunks as BlobPart[],{type:'application/pdf'});
}

function lines(context:CanvasRenderingContext2D,text:string,maxWidth:number){
 const output:string[]=[];
 for(const word of text.split(/\s+/)){
  const last=output.at(-1);
  const combined=last?last+' '+word:word;
  if(!last||context.measureText(combined).width>maxWidth)output.push(word);
  else output[output.length-1]=combined;
 }
 return output;
}

export async function certificateBlob(record:AgentCertification,url:string,qrMarkup:string,format:'png'|'pdf'){
 const logo=new Image(),qr=new Image();
 const artwork=qrMarkup.includes('xmlns=')?qrMarkup:qrMarkup.replace(/^<svg\b/,'<svg xmlns="http://www.w3.org/2000/svg"');
 const qrUrl=URL.createObjectURL(new Blob([artwork],{type:'image/svg+xml;charset=utf-8'}));
 try{
  logo.src='/brand/v1/mark-red-256.png';qr.src=qrUrl;
  await Promise.all([logo.decode(),qr.decode(),
   document.fonts.load('900 44px Cairo',certificateTitle).catch(()=>[]),
   document.fonts.load('400 23px "IBM Plex Sans Arabic"',certificateStatement).catch(()=>[])]);
  const canvas=document.createElement('canvas');
  canvas.width=3600;canvas.height=2544;
  const context=canvas.getContext('2d');
  if(!context)throw Error('CERTIFICATE_RENDER_UNAVAILABLE');
  context.scale(3,3);
  const red='#d71932',ink='#171717',muted='#55464a';
  context.fillStyle='#fff';context.fillRect(0,0,1200,848);
  context.strokeStyle=red;context.lineWidth=3;context.strokeRect(23,23,1154,802);
  context.strokeStyle='#e8c0c8';context.lineWidth=1;context.strokeRect(33,33,1134,782);
  context.fillStyle=red;context.fillRect(525,22,150,5);
  context.drawImage(logo,552,60,96,96);
  context.textAlign='center';
  const text=(value:string,y:number,font:string,color=ink,direction:CanvasDirection='rtl',width=940)=>{
   context.font=font;context.fillStyle=color;context.direction=direction;context.fillText(value,600,y,width);
  };
  text('OOMNIA',178,'700 17px Manrope, Arial',red,'ltr');
  text(certificateTitle,245,'900 47px Cairo, Tahoma, sans-serif');
  text(record.name||'الاسم غير منشور',320,'700 46px Cairo, Tahoma, sans-serif',ink,'rtl',990);
  context.font='400 25px "IBM Plex Sans Arabic", Tahoma, sans-serif';
  const statement=record.state==='active'?certificateStatement:certificateStates[record.state];
  for(const [index,row] of lines(context,statement,950).entries())
   text(row,378+index*36,'400 25px "IBM Plex Sans Arabic", Tahoma, sans-serif',muted);
  text('رقم الشهادة',465,'700 19px "IBM Plex Sans Arabic", Tahoma, sans-serif',muted);
  text(record.code,495,'700 22px Manrope, Arial',ink,'ltr');
  text('تاريخ الاعتماد · '+certificateDate(record.approved_at),530,'600 20px "IBM Plex Sans Arabic", Tahoma, sans-serif',muted);
  context.imageSmoothingEnabled=false;
  context.drawImage(qr,521,550,158,158);
  text(url,735,'500 16px Manrope, Arial',red,'ltr',1050);
  text(certificateBrand,771,'700 22px Cairo, Tahoma, sans-serif');
  text(certificateDisclaimer,799,'400 15px "IBM Plex Sans Arabic", Tahoma, sans-serif',muted);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(Error('CERTIFICATE_RENDER_FAILED')),
   format==='png'?'image/png':'image/jpeg',.98));
  return format==='pdf'?imagePdf(new Uint8Array(await blob.arrayBuffer()),canvas.width,canvas.height):blob;
 }finally{URL.revokeObjectURL(qrUrl);}
}

export function certificateFile(blob:Blob,name:string,format:'png'|'pdf'){
 const href=URL.createObjectURL(blob),anchor=document.createElement('a');
 anchor.href=href;anchor.download=name+'.'+format;
 document.body.append(anchor);anchor.click();anchor.remove();
 setTimeout(()=>URL.revokeObjectURL(href),10000);
}
