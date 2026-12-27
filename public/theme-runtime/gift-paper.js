const source='/theme-runtime/entry-art/';
const ink={
 kitty:['kitty','ribbon','petal'],
 box:['box','ribbon','kitty'],
 bear:['bear','arrow-heart'],
 party:['balloon-pink','party-hat','balloon-yellow'],
 meter:['duo','meter','arrow-heart'],
 arrow:['arrow-envelope','arrow-bow','arrow-cat','arrow-heart'],
};
// The center is deliberately vacant so this can sit behind the original artwork.
const positions=[
 [.12,.14,27,-19],[.24,.19,17,14],[.83,.12,29,18],[.93,.27,20,-13],
 [.07,.42,18,14],[.19,.47,15,-18],[.86,.51,25,-20],[.94,.64,15,12],
 [.17,.72,28,-14],[.09,.85,19,17],[.78,.76,18,17],[.88,.89,32,-21],
];
const stamp=(set,i)=>set[i%set.length];
export function layerGiftPaper(container,kind){
 const set=ink[kind];
 const layer=document.createElement('div');
 layer.className='gift-paper';
 layer.setAttribute('aria-hidden','true');
 for(const [i,[x,y,size,tilt]] of positions.entries()){
  const mark=document.createElement('img');
  mark.alt='';mark.decoding='async';mark.src=source+stamp(set,i)+'.webp';
  mark.style.cssText='left:'+x*100+'%;top:'+y*100+'%;width:'+size+'px;transform:translate(-50%,-50%) rotate('+tilt+'deg)';
  layer.append(mark);
 }
 container.prepend(layer);
}
const images=new Map(),layers=new WeakMap();
function sprite(name){
 if(!images.has(name)){
  const mark=new Image();mark.src=source+name+'.webp';images.set(name,mark);
 }
 return images.get(name);
}
export function paintGiftPaper(ctx,width,height,kind){
 const marks=ink[kind].map(sprite);
 if(marks.some(mark=>!mark.complete||!mark.naturalWidth))return;
 let pattern=layers.get(ctx);
 if(pattern?.width!==width||pattern?.height!==height||pattern.kind!==kind){
  const sheet=document.createElement('canvas'),scale=Math.min(width,height)/400;
  // Cache a CSS-sized surface. Each animated frame needs only one draw.
  sheet.width=Math.min(width,1000);sheet.height=Math.min(height,1300);
  const c=sheet.getContext('2d');if(!c)return;
  c.scale(sheet.width/width,sheet.height/height);
  positions.forEach(([x,y,size,tilt],i)=>{
   const mark=stamp(marks,i),edge=size*scale,aspect=mark.naturalWidth/mark.naturalHeight;
   const w=edge*Math.min(1,aspect),h=edge/Math.max(1,aspect);
   c.save();c.globalAlpha=.16+(i%3)*.035;c.translate(width*x,height*y);c.rotate(tilt*Math.PI/180);
   c.drawImage(mark,-w/2,-h/2,w,h);c.restore();
  });
  layers.set(ctx,pattern={sheet,width,height,kind});
 }
 ctx.drawImage(pattern.sheet,0,0,width,height);
}
