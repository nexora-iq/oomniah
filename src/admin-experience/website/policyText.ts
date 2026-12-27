import type {TextBlock} from '../../website-cms/content';

const numbered=/^\s*[0-9٠-٩]+[.)]\s+\S/;
const maxBlocks=30;
export function policyText(blocks:TextBlock[]){
 return blocks.map((block,index)=>(numbered.test(block.title)?block.title:(index+1)+'. '+block.title)+'\n'+block.body).join('\n\n');
}

export function parsePolicyText(text:string,original:TextBlock[]): TextBlock[]|undefined {
 if(text===policyText(original))return original;
 const source=text.replaceAll('\r\n','\n');
 const lines=source.split('\n'),starts:number[]=[];
 for(let i=0;i<lines.length;i++){
  if(numbered.test(lines[i])&&(i===0||!lines[i-1].trim()))starts.push(i);
 }
 if(starts[0]!==0||starts.length>maxBlocks)return;
 const blocks=starts.map((start,index)=>{
  const end=starts[index+1]??lines.length;
  const title=lines[start].trim();
  const existing=original.find(block=>block.title===title)??original.find((block,i)=>(i+1)+'. '+block.title===title);
  return {...existing,title:existing?.title??title,body:lines.slice(start+1,end-(end<lines.length?1:0)).join('\n')};
 });
 if(blocks.some(block=>block.title.length>200||!block.body.trim()||block.body.length>8000))return;
 return blocks;
}

