const family='OomniaArabic, OomniaLatin, Noto Sans Arabic, sans-serif';
const graphemes=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;

function wrap(ctx,value,width){
 const lines=[];
 let line='';
 for(const word of value.split(/\s+/u)){
  if(line&&ctx.measureText(line+' '+word).width<=width){line+=' '+word;continue;}
  if(line)lines.push(line);
  line='';
  if(ctx.measureText(word).width<=width){line=word;continue;}
  const parts=graphemes?Array.from(graphemes.segment(word),part=>part.segment):Array.from(word);
  for(const part of parts){
   if(line&&ctx.measureText(line+part).width>width){lines.push(line);line='';}
   line+=part;
  }
 }
 if(line)lines.push(line);
 return lines;
}

export function nameLayout(ctx,value,width,height,maxSize,weight='bold',fontFamily=family){
 const name=value.trim();
 // Use the first strong letter to preserve the reading order of mixed names.
 const firstLetter=name.match(/\p{Letter}/u)?.[0]??'';
 const direction=/[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(firstLetter)?'rtl':'ltr';
 const at=(size)=>{
  const font=weight+' '+size+'px '+fontFamily;
  ctx.font=font;
  const lines=wrap(ctx,name,width),lineHeight=size*1.28;
  return {font,lines,lineHeight,direction};
 };
 let low=0.5,high=maxSize,layout=at(maxSize);
 if(layout.lines.length*layout.lineHeight<=height)return layout;
 layout=at(low);
 for(let step=0;step<12;step++){
  const size=(low+high)/2,option=at(size);
  if(option.lines.length*option.lineHeight<=height){low=size;layout=option;}
  else high=size;
 }
 return layout;
}

export function paintName(ctx,layout,x,y,color){
 const {font,lines,lineHeight,direction}=layout;
 ctx.save();
 ctx.font=font;
 ctx.direction=direction;
 ctx.textAlign='center';
 ctx.textBaseline='middle';
 ctx.fillStyle=color;
 lines.forEach((line,i)=>ctx.fillText(line,x,y+(i-(lines.length-1)/2)*lineHeight));
 ctx.restore();
}
