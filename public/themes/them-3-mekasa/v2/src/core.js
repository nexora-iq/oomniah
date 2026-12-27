import {BRAND_PHRASES, selectBrandPhrase} from '/theme-runtime/brand-memory.js';
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),graphemes=s=>typeof Intl!=='undefined'&&Intl.Segmenter?Array.from(new Intl.Segmenter('ar',{granularity:'grapheme'}).segment(String(s)),p=>p.segment):Array.from(String(s));
function config(c={},demoPhotos=[]){
 const male=['ذكر','male','m','boy'].includes(String(c.recipientGender||c.gender||'').toLowerCase()),name=(v,f)=>String(v??f).trim()||f;
 return {recipient:name(c.recipient??c.recipientName,'سارة'),sender:name(c.sender??c.senderName,'أحمد'),gender:male?'male':'female',message:typeof c.message==='string'?c.message:male?'مو كل الكلمات تكفي حتى أوصف شنو تعني إلي.\nبس أريدك تعرف إن وجودك بحياتي شي كلش غالي.\nوأتمنى تبقى هالذكرى بيناتنا.':'مو كل الكلمات تكفي حتى أوصف شنو تعنين إلي.\nبس أريدج تعرفين إن وجودج بحياتي شي كلش غالي.\nوأتمنى تبقى هالذكرى بيناتنا.',
 music:typeof(c.music??c.songUrl)==='string'?(c.music??c.songUrl):'',startSecond:Math.max(0,Number(c.startSecond)||0),clipSeconds:Math.max(0,Number(c.clipSeconds)||0),photos:Array.isArray(c.photos)?c.photos.filter(s=>typeof s==='string'&&s.trim()):demoPhotos,linkId:String(c.linkId??c.giftId??c.id??''),brandPhraseId:String(c.brandPhraseId??c.brandMessageId??''),shareUrl:typeof c.shareUrl==='string'&&/^https?:\/\//i.test(c.shareUrl)?c.shareUrl:''}
}
function copyFor(g){const m=g==='male';return m?{
 question:'تدري شنو معنى هالسكارف؟',yes:'لعد أكيد تعرف ليش اختاريته إلك.',no:'خل أوريك...',play:'خل أوريك',film:['أكو ناس وجودهم وحده أمان.','حتى لو الدنيا كلها ضدك، تتمنى بس يكونون يمك.','وانت بالنسبة إلي من هذوله الناس.'],receive:'استلم السكارف',present:'لو هسه أني يمك، جان لفّيتلك هذا السكارف بنفسي.',presentSub:'بس لحد ما أكون يمك... خلي هذا إلك.',drag:'اسحب طرف السكارف',dragAlt:'اسحب السكارف',letter:'بقى عندي حچي أريد أگولك ياه.',letterSub:'هاي الرسالة إلك.',open:'دوس على الرسالة',readName:'إلك',next:'كمّل',save:'احفظ الذكرى',replay:'أعيد التجربة',end:'مو مهم شكد تبعدنا الدنيا، المهم تبقى تعرف مكانك بگلبي.'
 }:{question:'تدرين شنو معنى هالسكارف؟',yes:'لعد أكيد تعرفين ليش اختاريته إلج.',no:'خل أوريج...',play:'خل أوريج',film:['أكو ناس وجودهم وحده أمان.','حتى لو الدنيا كلها ضدج، تتمنين بس يكونون يمج.','وانتي بالنسبة إلي من هذوله الناس.'],receive:'استلمي السكارف',present:'لو هسه أني يمج، جان لفّيتلج هذا السكارف بنفسي.',presentSub:'بس لحد ما أكون يمج... خلي هذا إلج.',drag:'اسحبي طرف السكارف',dragAlt:'اسحبي السكارف',letter:'بقى عندي حچي أريد أگولج ياه.',letterSub:'هاي الرسالة إلج.',open:'دوسي على الرسالة',readName:'إلج',next:'كمّلي',save:'احفظي الذكرى',replay:'أعيدي التجربة',end:'مو مهم شكد تبعدنا الدنيا، المهم تبقين تعرفين مكانج بگلبي.'}}
// Shared OOMNIA closing bank; IDs are stable so production may persist an assigned ID with each link.
function paginateText(message,fits){
 const chars=graphemes(message),out=[];let start=0;
 if(!chars.length)return[{start:0,end:0,text:''}];
 while(start<chars.length){
  const remaining=chars.length-start,part=n=>chars.slice(start,start+n).join('');let lo=0,hi=Math.min(remaining,128);
  while(fits(part(hi))){lo=hi;if(hi===remaining)break;hi=Math.min(remaining,hi*2)}
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(fits(part(mid)))lo=mid;else hi=mid-1}
  let end=start+Math.max(1,lo);
  if(end<chars.length){const lower=start+Math.max(1,Math.floor((end-start)*.82));for(let i=end;i>=lower;i--)if(/\s|[.!؟،؛…]/u.test(chars[i-1])){end=i;break}}
  out.push({start,end,text:chars.slice(start,end).join('')});start=end;
 }
 return out
}
function dragProgress(dx,dy,w){return clamp(Math.hypot(dx,dy)/Math.max(84,Math.min(w*.31,175)))}
export {clamp,graphemes,config,copyFor,paginateText,dragProgress,BRAND_PHRASES,selectBrandPhrase};