import {useEffect,useState} from 'react';
import {Download,Share2} from 'lucide-react';
import {brandLogo} from '../../brand/assets';
import {FIRST_WISH_YEAR} from '../../theme-management/firstWish';
import type {GiftDraft} from '../policy';
import {canvasToPng,imageSource,textLines} from '../giftKeepsake';
import {loadPublicModule} from '../publicModules';
import {WishDialog} from './Readings';
import {sceneImage,wishAsset,wishPage} from './story';

const font=(size:number,weight=400)=>`${weight} ${size}px "First Wish Naskh", serif`;

function cover(ctx:CanvasRenderingContext2D,img:HTMLImageElement){
 const scale=Math.max(1080/img.naturalWidth,1920/img.naturalHeight);
 const width=img.naturalWidth*scale,height=img.naturalHeight*scale;
 ctx.drawImage(img,(1080-width)/2,(1920-height)/2,width,height);
}

async function keepsake(gift:GiftDraft,key:string,includeNames:boolean,includeMessage:boolean,page:number,includeAlbum:boolean,issuedAt?:string){
 await Promise.all([document.fonts.load(font(44),'أمنية'),document.fonts.load(font(52,700),'أمنية')]);
 const [art,logo,memory,album]=await Promise.all([
  imageSource(sceneImage('finale')),imageSource(brandLogo('mark','white','png')),
  loadPublicModule('/theme-runtime/shared-memory.js'),
  includeAlbum?imageSource(wishAsset('keepsake-album')):undefined,
 ]);
 if(!art||!logo)throw Error('KEEPSAKE_ASSET');
 const canvas=document.createElement('canvas');
 canvas.width=1080;canvas.height=1920;
 const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('KEEPSAKE_CANVAS');
 cover(ctx,art);
 if(album){
  const width=367,height=width*album.naturalHeight/album.naturalWidth;
  ctx.save();ctx.shadowBlur=15;ctx.shadowOffsetY=8;ctx.shadowColor='#210f07bb';
  ctx.drawImage(album,119,1325,width,height);ctx.restore();
 }
 const shade=ctx.createLinearGradient(0,0,0,640);
 shade.addColorStop(0,'#110b0daa');shade.addColorStop(1,'#0000');
 ctx.fillStyle=shade;ctx.fillRect(0,0,1080,640);
 ctx.drawImage(logo,68,75,105,105*logo.naturalHeight/logo.naturalWidth);
 const footShade=ctx.createLinearGradient(0,1530,0,1920);
 footShade.addColorStop(0,'#11090700');footShade.addColorStop(1,'#140b07df');
 ctx.fillStyle=footShade;ctx.fillRect(0,1530,1080,390);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.direction='rtl';
 ctx.fillStyle='#ffedcd';ctx.font=font(60);ctx.fillText('من أمنية إلى ذكرى',540,210);
 ctx.fillStyle='#eab86c';ctx.font=font(108,700);ctx.fillText(String(FIRST_WISH_YEAR),540,323);
 const date=memory.memoryDate(issuedAt);
 if(date){ctx.fillStyle='#f0cca5';ctx.font=font(31);ctx.fillText(date,540,436);}
 ctx.font=font(46);
 const names=includeNames?[
  ...(gift.recipient_name?textLines(ctx,'إلى '+gift.recipient_name,780):[]),
  ...(gift.sender_name?textLines(ctx,'من '+gift.sender_name,780):[]),
 ]:[];
 ctx.font=font(43);
 const pages=wishPage(includeMessage?textLines(ctx,gift.message,782):[],9);
 const copy=pages[Math.min(pages.length-1,page)];
 const top=1120,end=1800;
 ctx.fillStyle='#ffe9c2';
 const nameHeight=Math.min(52,152/Math.max(1,names.length));
 ctx.font=font(Math.min(48,nameHeight*.95));
 if(!includeMessage)names.forEach((name,index)=>ctx.fillText(name,540,500+nameHeight*index,840));
 if(includeMessage){
  const paper=ctx.createLinearGradient(87,top,993,end);
  paper.addColorStop(0,'#fff2d5');paper.addColorStop(.7,'#f1d8ae');paper.addColorStop(1,'#e4be8b');
  ctx.save();ctx.shadowBlur=28;ctx.shadowOffsetY=14;ctx.shadowColor='#210f07bb';
  ctx.fillStyle=paper;ctx.beginPath();ctx.roundRect(80,top,920,end-top,9);ctx.fill();ctx.restore();
  ctx.strokeStyle='#aa622da3';ctx.lineWidth=2;ctx.strokeRect(102,top+22,876,end-top-44);
  ctx.fillStyle='#a25d27';ctx.font=font(32);ctx.fillText('❦',540,top+38);
  ctx.fillStyle='#532b17';ctx.font=font(Math.min(45,nameHeight*.92));
  names.forEach((name,index)=>ctx.fillText(name,540,top+80+nameHeight*index,782));
  const firstLine=top+92+names.length*nameHeight;
  ctx.font=font(43);
  copy.forEach((line,index)=>ctx.fillText(line,540,firstLine+index*43,782));
 }
 ctx.font=font(36);ctx.fillStyle=includeMessage?'#815227':'#ffe6b7';
 for(const [index,line] of textLines(ctx,memory.memoryPhrase(key),870).entries()){
  ctx.fillText(line,540,(includeMessage?end-90:1735)+index*42);
 }
 if(includeMessage&&pages.length>1){
  ctx.font=font(25);ctx.fillText(`صفحة ${Math.min(page+1,pages.length)} من ${pages.length}`,540,end-45);
 }
 return {blob:await canvasToPng(canvas),total:pages.length};
}

export default function Keepsake({gift,giftKey,issuedAt,album,close}:{
 gift:GiftDraft;giftKey:string;issuedAt?:string;album:boolean;close:()=>void;
}){
 const [names,setNames]=useState(true),[message,setMessage]=useState(false),[page,setPage]=useState(0);
 const [result,setResult]=useState<{blob:Blob;total:number;url:string}>();
 const [error,setError]=useState(false),[attempt,setAttempt]=useState(0),[status,setStatus]=useState('');
 useEffect(()=>{
  let live=true,url:string|undefined;
  setResult(undefined);setError(false);setStatus('');
  void keepsake(gift,giftKey,names,message,page,album,issuedAt).then(rendered=>{
   if(!live)return;
   url=URL.createObjectURL(rendered.blob);
   setResult({...rendered,url});
  }).catch(()=>{if(live)setError(true);});
  return()=>{live=false;if(url)URL.revokeObjectURL(url);};
 },[gift,giftKey,names,message,page,album,issuedAt,attempt]);
 const filename='oomnia-first-wish-2027.png';
 const file=result&&new File([result.blob],filename,{type:'image/png'});
 const canShare=!!file&&navigator.canShare?.({files:[file]});
 return <WishDialog label="معاينة الذكرى" close={close}>
  <h2>معاينة الذكرى</h2>
  <div className="fw-memory-layout">
   {result?<img className="fw-memory-proof" src={result.url} alt="الصورة التي ستُحفظ بقياس 1080 × 1920"/>:
    <p role="status">{error?'تعذّر تجهيز الصورة.':'جارٍ تجهيز الذكرى…'}</p>}
   <div className="fw-memory-options">
    <label><input type="checkbox" checked={names} onChange={event=>setNames(event.target.checked)}/> إظهار الأسماء</label>
    {gift.message&&<label><input type="checkbox" checked={message} onChange={event=>{setMessage(event.target.checked);setPage(0);}}/> إظهار الرسالة</label>}
    {message&&result&&result.total>1&&<label>صفحة من الرسالة<select value={page} onChange={event=>setPage(Number(event.target.value))}>
     {Array.from({length:result.total},(_,index)=><option value={index} key={index}>{index+1} / {result.total}</option>)}
    </select></label>}
    {error&&<button type="button" onClick={()=>setAttempt(value=>value+1)}>إعادة المحاولة</button>}
    {result?<a className="fw-gold fw-download" href={result.url} download={filename}><Download size={18}/> تنزيل الصورة</a>:
     <button className="fw-gold" type="button" disabled><Download size={18}/> تنزيل الصورة</button>}
    {result&&<a className="fw-open-image" href={result.url} target="_blank" rel="noopener noreferrer">فتح الصورة للحفظ</a>}
    {canShare&&<button type="button" onClick={()=>{if(file)void navigator.share({files:[file]}).catch(failure=>{
     if(failure?.name!=='AbortError')setStatus('تعذّرت المشاركة. يمكنك تنزيل الصورة.');
    });}}><Share2 size={18}/> مشاركة الصورة</button>}
    {status&&<p role="status">{status}</p>}
   </div>
  </div>
 </WishDialog>;
}
