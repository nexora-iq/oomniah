const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
function config(input){
 return {
  recipient:input.recipient,sender:input.sender,gender:input.gender,
  message:input.message,music:input.music,startSecond:input.startSecond,
  photos:input.photos.map(photo=>photo.src),linkId:input.giftId,shareUrl:input.viewerUrl,
 };
}
function copyFor(c){const m=c.gender==='male';return {
 intro:m?'عندي إلك سؤال...':'عندي إلج سؤال...',
 question:c.recipient+'، '+(m?'تحب ':'تحبين ')+c.sender+'؟',
 yes:'أكيييد',no:'لا 🙂',
 reaction:{surprise:m?'هااا؟ صدگ تحچي؟':'هااا؟ صدگ تحچين؟',inspect:'لحظة، خل أتأكد...',shrug:'ها؟ شنو هالسالفة؟',sit:'حتى شويّة؟'},
 rejections:[
  {pose:'surprise',text:(m?'هااا؟ ولا شويّة تحب ':'هااا؟ ولا شويّة تحبين ')+c.sender+'؟'},
  {pose:'inspect',text:'زين، إشعار من '+c.sender+(m?' ما يخلّيك تبتسم؟ 👀':' ما يخلّيج تبتسمين؟ 👀')},
  {pose:'shrug',text:'يعني حتى لو '+(m?'أغنيتك المفضلة':'أغنيتج المفضلة')+' إهداء من '+c.sender+'؟'},
  {pose:'facepalm',text:'زين لو وردة كل صباح من '+c.sender+'؟ هم لا؟'},
  {pose:'surprise',text:c.recipient+'، هذا سؤال حب مو امتحان وزاري! 😂'},
  {pose:'inspect',text:'أني دبدوب مو مهندس مساحة!'},
  {pose:'shrug',text:(m?'لو گلبك يجاوب هسه، يكول أكيد؟':'لو گلبج يجاوب هسه، يكول أكيد؟')},
  {pose:'joy',text:'حتى لو شوق صغير قد أذني، ماكو؟ 🥹'},
  {pose:'facepalm',text:'تره أني بس الدبدوب، مو محامي '+c.sender+'!'},
  {pose:'surprise',text:'ولو رسالة من '+c.sender+(m?' بيها «أحبك»؟':' بيها «أحبج»؟')},
  {pose:'inspect',text:(m?'لو تجيك هدية من ':'لو تجيج هدية من ')+c.sender+(m?'، تفرح؟':'، تفرحين؟')},
  {pose:'shrug',text:'زين، دبدوب مثلي ويا وردة من '+c.sender+'؟'},
  {pose:'facepalm',text:'أني جنت متوقع سؤال واحد! شنو هالمفاوضات؟ 😂'},
  {pose:'joy',text:(m?'إذا اشتقت، يخطر ببالك ':'إذا اشتقتي، يخطر ببالج ')+c.sender+'؟'},
  {pose:'surprise',text:'حتى بالصدفة من تسمع'+(m?'':'ين')+' هالاسم، ما تضحك'+(m?'':'ين')+'؟'},
  {pose:'inspect',text:(m?'لو عندك أمنية حلوة، ':'لو عندج أمنية حلوة، ')+'اسم '+c.sender+' بيها؟'},
  {pose:'shrug',text:'زين لو نبدّل السؤال: '+(m?'يعجبك وجود ':'يعجبج وجود ')+c.sender+(m?' بحياتك؟':' بحياتج؟')},
  {pose:'facepalm',text:'شكلي محتاج أفتح قسم تحقيقات للدباديب!'},
  {pose:'joy',text:'هدية صغيرة من '+c.sender+(m?' تسوي يومك أحلى؟':' تسوي يومج أحلى؟')},
  {pose:'surprise',text:(m?'حتى لو تسولفون وتنسى الوقت؟':'حتى لو تسولفون وتنسين الوقت؟')},
  {pose:'inspect',text:'لو الهدية تكول '+(m?'أحبك، هم تبقى عاللا؟':'أحبج، هم تبقين عاللا؟')},
  {pose:'shrug',text:'أني من جماعة الحب والهدايا، مو من جماعة الأسئلة الصعبة!'},
  {pose:'facepalm',text:'تره ماكو لجنة امتحان… الجواب براحت'+(m?'ك':'ج')+'! 😂'},
  {pose:'joy',text:(m?'آخر سؤال… تحب ':'آخر سؤال… تحبين ')+c.sender+'؟'}
 ],
 yesLine:'يييي! خوش جواب! ❤️',
 neutral:m?'عادي، أهم شي تفرح. هاي هديتك!':'عادي، أهم شي تفرحين. هاي هديتج!',
 gift:'من '+c.sender+(m?'، مخصوص إلك.':'، مخصوص إلج.'),
 heart:m?'دوس عالقلب':'دوسي عالقلب',
 next:m?'كمّل':'كمّلي',take:m?'شوف الهدية':'شوفي الهدية',
 save:m?'احفظ الذكرى':'احفظي الذكرى',replay:'إعادة التجربة',end:m?'أتمنى هالضحكة تبقى وياك بكل يوم.':'أتمنى هالضحكة تبقى وياج بكل يوم.',
 read:m?'إلك':'إلج',
 };
}
const REACTIONS=['surprise','inspect','shrug','facepalm','joy'];
function growth(n){n=Math.max(0,Math.floor(n));return {width:Math.min(16000,48*Math.pow(1.40,Math.min(n,20))+Math.max(0,n-20)*100),height:Math.min(14000,54*Math.pow(1.33,Math.min(n,20))+Math.max(0,n-20)*70),font:Math.min(42,17+3*n)}}
// Convert logical growth to the physically visible portion of the viewport.
// The extra 16px is only visual bleed; the hit target can never be thousands of pixels.
function confirmGeometry(n,anchor,viewport){
 const g=growth(n),right=Number.isFinite(anchor.right)?anchor.right:anchor.left+anchor.width,bottom=Number.isFinite(anchor.bottom)?anchor.bottom:anchor.top+anchor.height;
 const maxW=Math.max(44,right-viewport.left+16),maxH=Math.max(50,bottom-viewport.top+16);
 return {width:Math.max(44,Math.min(anchor.width*g.width/100,maxW)),height:Math.max(50,Math.min(g.height,maxH)),font:g.font,maxW,maxH};
}
// The visual contrast is playful, but the negative option stays readable and tappable.
// Keep its center fixed so a fast repeat tap cannot suddenly land on the yes button.
function noGeometry(n,anchor){
 const start=Math.max(52,anchor.width*.48),width=Math.max(52,start*Math.pow(.925,Math.max(0,n)));
 return {width,height:Math.max(44,54-Math.max(0,n)*.58),left:(start-width)/2,font:Math.max(15,17-n*.12),compact:width<96};
}
function validTap(start,end){return !!start&&start.id===end.pointerId&&Math.hypot(end.clientX-start.x,end.clientY-start.y)<=24}
function rejection(copy,n){return copy.rejections[(Math.max(1,n)-1)%copy.rejections.length]}
function shuffled(rng=Math.random,previous=[]){const r=REACTIONS.slice();for(let i=r.length-1;i>0;i--){const j=Math.min(i,Math.floor(rng()*(i+1)));[r[i],r[j]]=[r[j],r[i]]}if(previous.length&&r[0]===previous[0])r.push(r.shift());return r;}
function initial(rng=Math.random,previous=[],lastVariant=-1){let variant=Math.min(2,Math.floor(rng()*3));if(variant===lastVariant)variant=(variant+1)%3;return{phase:'question',noCount:0,reaction:null,queue:shuffled(rng,previous),answered:null,revision:0,variant}}
function reduce(s,event,rng=Math.random){if(!event)return s;const e=event.type;
 if(e==='replay'&&s.phase==='ending')return initial(rng,s.queue,s.variant);
 if(s.phase==='question'){
  if(e==='yes')return {...s,phase:'celebrate',answered:'yes',reaction:null,revision:s.revision+1};
  if(e==='no'){
   const n=s.noCount+1;if(n>24)return {...s,noCount:25,phase:'neutral',answered:'no',reaction:null,revision:s.revision+1};const poses=['surprise','inspect','shrug','facepalm','surprise','inspect','shrug','joy','facepalm','surprise','inspect','shrug','facepalm','joy','surprise','inspect','shrug','facepalm','joy','surprise','inspect','shrug','facepalm','joy'];return {...s,noCount:n,previousReaction:s.reaction||null,reaction:poses[(n-1)%poses.length],revision:s.revision+1};
  }
 }
 if((s.phase==='celebrate'||s.phase==='neutral')&&e==='continue')return {...s,phase:'gift',revision:s.revision+1};
 if(s.phase==='gift'&&e==='open')return {...s,phase:'reading',revision:s.revision+1};
 if(s.phase==='reading'&&e==='finish')return {...s,phase:event.photos?'album':'ending',revision:s.revision+1};
 if(s.phase==='album'&&e==='finish')return {...s,phase:'ending',revision:s.revision+1};
 return s;
}
export {clamp,config,copyFor,initial,reduce,growth,rejection,confirmGeometry,noGeometry,validTap};
