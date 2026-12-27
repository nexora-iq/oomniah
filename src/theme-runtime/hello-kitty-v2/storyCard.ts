
import {canvasToPng,imageSource,textLines,type ShareSelection} from '../giftKeepsake';
import {character,prop,roses,type Rose} from './story';

export type StoryCardGift = {
 sender:string;recipient:string;message:string;photos:readonly string[];earned:readonly Rose[];
};
export const personalSelection:ShareSelection={names:true,photos:true,message:false};
type Subject = {kitty:HTMLImageElement;bow:HTMLImageElement;flowers:HTMLImageElement[]};
const width=1080,height=1920,photosPerPage=4;
const font=(size:number,weight=650)=>weight+' '+size+'px "IBM Plex Sans Arabic", Cairo, system-ui, Arial, sans-serif';

export function storyPageCount(gift:StoryCardGift,selection:ShareSelection){
 return selection.photos?Math.max(1,Math.ceil(gift.photos.length/photosPerPage)):1;
}
function place(ctx:CanvasRenderingContext2D,img:HTMLImageElement,x:number,y:number,w:number,h:number){
 const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight);
 const iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;
 ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);
}
function rounded(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,color:string,stroke?:string){
 ctx.beginPath();ctx.roundRect(x,y,w,h,r);
 ctx.fillStyle=color;ctx.fill();
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=3;ctx.stroke();}
}
async function loadSubject(gift:StoryCardGift):Promise<Subject>{
 const [kitty,bow,...flowers]=await Promise.all([
  imageSource(character('affectionate')),imageSource(prop('bow-pink')),
  ...gift.earned.map(rose=>imageSource(prop(roses[rose]))),
 ]);
 if(!kitty||!bow||flowers.some(image=>!image))throw Error('STORY_ART_UNAVAILABLE');
 return {kitty,bow,flowers:flowers.filter((image):image is HTMLImageElement=>!!image)};
}

async function drawPage(gift:StoryCardGift,selection:ShareSelection,index:number,subject:Subject,signal?:AbortSignal){
 const list=selection.photos?gift.photos.slice(index*photosPerPage,(index+1)*photosPerPage):[];
 const photos=await Promise.all(list.map(imageSource));
 signal?.throwIfAborted();
 if(photos.some(photo=>!photo))throw Error('STORY_PHOTO_UNAVAILABLE');
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('STORY_CANVAS_UNAVAILABLE');
 const backdrop=ctx.createLinearGradient(0,0,width,height);
 backdrop.addColorStop(0,'#fff1f5');backdrop.addColorStop(1,'#fad9e7');
 ctx.fillStyle=backdrop;ctx.fillRect(0,0,width,height);
 rounded(ctx,47,53,986,1814,65,'#fffbfc','#db9bb4');
 ctx.direction='rtl';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#92536b';ctx.font=font(32);ctx.fillText('أمنية  ♡  OOMNIA',540,134);
 ctx.fillStyle='#852d50';ctx.font=font(56,760);ctx.fillText('ذكرى صُنعت لأجلك',540,258,830);
 let artTop=344;
 if(selection.names){
  ctx.fillStyle='#a64368';ctx.font=font(80,780);
  const recipient=textLines(ctx,gift.recipient,865).slice(0,2);
  recipient.forEach((line,i)=>ctx.fillText(line,540,361+i*87));
  artTop=373+recipient.length*82;
  ctx.fillStyle='#865169';ctx.font=font(32);
  ctx.fillText('بكل الحب، من '+gift.sender,540,artTop-5,824);
  artTop+=43;
 }
 const kittyHeight=photos.length>2?376:photos.length?435:565;
 place(ctx,subject.kitty,297,artTop,486,kittyHeight);
 const flowerSize=photos.length>2?158:198;
 const corners=[{x:108,y:artTop+kittyHeight*.36},{x:776,y:artTop+kittyHeight*.36},
  {x:104,y:artTop+kittyHeight*.68},{x:777,y:artTop+kittyHeight*.68}];
 subject.flowers.forEach((image,i)=>place(ctx,image,corners[i].x,corners[i].y,flowerSize,flowerSize));
 let y=artTop+kittyHeight+45;
 if(selection.message){
  ctx.fillStyle='#713349';ctx.font=font(32);
  const lines=textLines(ctx,gift.message,805),limit=photos.length?2:Math.max(2,Math.floor((1530-y)/41));
  lines.slice(0,limit).forEach((line,i)=>ctx.fillText(i===limit-1&&lines.length>limit?line.trimEnd()+'…':line,540,y+i*42,805));
  y+=Math.min(lines.length,limit)*42+22;
 }
 if(photos.length){
  const rows=Math.ceil(photos.length/2);
  const size=Math.min(347,Math.floor((1590-y-(rows-1)*32)/rows));
  photos.forEach((img,i)=>{
   if(!img)return;
   const columns=Math.min(2,photos.length-(i-i%2));
   const center=540-(columns===2?(i%2===0?-(size+42)/2:(size+42)/2):0);
   const top=y+Math.floor(i/2)*(size+32);
   ctx.save();
   ctx.translate(center,top+size/2);ctx.rotate(i%2?.047:-.047);
   rounded(ctx,-size/2,-size/2,size,size,15,'#ffeff5','#efc4d5');
   place(ctx,img,-size/2+12,-size/2+12,size-24,size-24);
   ctx.restore();
  });
 }
 ctx.fillStyle='#8a3253';ctx.font=font(39,750);
 ctx.fillText('بعض الهدايا تمرّ،',540,1663);ctx.fillText('وبعضها تبقى ذكرى.',540,1715);
 place(ctx,subject.bow,490,1752,100,74);
 const total=storyPageCount(gift,selection);
 if(total>1){ctx.font=font(27);ctx.fillStyle='#965b71';ctx.direction='ltr';ctx.fillText((index+1)+' / '+total,879,1796);}
 return canvasToPng(canvas);
}

export async function renderStoryPage(gift:StoryCardGift,selection:ShareSelection,index:number,signal?:AbortSignal){
 const subject=await loadSubject(gift);
 signal?.throwIfAborted();
 return drawPage(gift,selection,index,subject,signal);
}
export async function* renderStoryPages(gift:StoryCardGift,selection:ShareSelection,signal?:AbortSignal){
 const subject=await loadSubject(gift);
 const total=storyPageCount(gift,selection);
 for(let index=0;index<total;index++){
  signal?.throwIfAborted();
  yield {index:index+1,blob:await drawPage(gift,selection,index,subject,signal)};
 }
}
