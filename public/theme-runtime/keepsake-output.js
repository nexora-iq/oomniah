import {bounded} from './runtime.js';

export function keepsakeImage(src,signal){
 const image=new Image();
 image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';
 const ready=new Promise((resolve,reject)=>{
  image.onload=async()=>{
   try{await image.decode?.();if(!image.naturalWidth)throw Error('photo');resolve(image);}
   catch{reject(Error('decode'));}
  };
  image.onerror=()=>reject(Error('photo'));image.src=src;
 });
 return bounded(ready,12000,signal).catch(error=>{image.removeAttribute('src');throw error;})
  .finally(()=>{image.onload=image.onerror=null;});
}

export async function keepsakePhotos(photos,signal){
 const results=[];
 // Keep no more than one full-resolution photo decoded for the print sheet.
 for(const photo of photos){
  const image=await keepsakeImage(typeof photo==='string'?photo:photo.src,signal);
  try{
   if(signal?.aborted)throw Error('cancelled');
   const max=photos.length>8?430:photos.length>2?700:1200;
   const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
   const tile=document.createElement('canvas');
   tile.width=Math.max(1,Math.round(image.naturalWidth*scale));
   tile.height=Math.max(1,Math.round(image.naturalHeight*scale));
   const ctx=tile.getContext('2d');
   if(!ctx)throw Error('canvas');
   ctx.drawImage(image,0,0,tile.width,tile.height);
   results.push(tile);
  }finally{image.removeAttribute('src');}
 }
 return results;
}

export function drawContained(ctx,image,x,y,w,h){
 const sw=image.naturalWidth||image.width,sh=image.naturalHeight||image.height;
 if(!sw||!sh)throw Error('decode');
 const scale=Math.min(w/sw,h/sh);
 const width=sw*scale,height=sh*scale;
 ctx.drawImage(image,x+(w-width)/2,y+(h-height)/2,width,height);
}

export function keepsakePng(canvas){
 if(canvas.width!==1080||canvas.height!==1920)return Promise.reject(Error('dimensions'));
 return bounded(new Promise((resolve,reject)=>{
  canvas.toBlob(blob=>blob?.size&&blob.type==='image/png'?resolve(blob):reject(Error('png')),'image/png');
 }),14000);
}

export const keepsakeBrand=signal=>keepsakeImage('/brand/v1/wordmark-red.png',signal);
export function drawKeepsakeBrand(ctx,wordmark,x=824,y=165){
 ctx.save();ctx.fillStyle='#fff9f3';ctx.beginPath();
 if(typeof ctx.roundRect==='function')ctx.roundRect(x,y,190,57,20);else ctx.rect(x,y,190,57);
 ctx.fill();
 drawContained(ctx,wordmark,x+18,y+8,154,41);
 ctx.restore();
}

export async function shareGiftLink(url,title,root){
 try{
  if(navigator.share){await navigator.share({title,url});return 'shared';}
 }catch(error){if(error.name==='AbortError')return 'cancelled';}
 try{await navigator.clipboard.writeText(url);return 'copied';}
 catch{
  const input=document.createElement('textarea');input.value=url;input.readOnly=true;
  Object.assign(input.style,{position:'fixed',opacity:'0'});
  root.append(input);input.select();
  try{return document.execCommand('copy')?'copied':'failed';}
  catch{return 'failed';}
  finally{input.remove();}
 }
}
