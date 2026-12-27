export const duration=4600;

export const outcomes=[
 {id:'1000',weight:35,limit:1000,near:800,label:'1,000%',kuromi:'ألف بالمية؟! خوش حب! 💗',melody:'أهم شي هالفرحة تبقى وياكم كل يوم. 🥹'},
 {id:'5000',weight:30,limit:5000,near:3500,label:'5,000%',kuromi:'هاا! هاي صدگ نتيجة تفرّح! 💗',melody:'أحلى شي من الحب يخلّينا نبتسم. 🥹'},
 {id:'9999',weight:25,limit:9999,near:8500,label:'9,999%',kuromi:'شسوي ويا هالرقم؟! قلبي ما يتحمّل 😭💗',melody:'ماكو أحلى من اهتمامكم ببعض. 🥹'},
 {id:'infinity',weight:10,limit:9999,near:8500,label:'∞',kuromi:'لحظةة!! هاي النتيجة حتى الجهاز ما متوقعها 😭💗',melody:'تره مو الجهاز خربان... الحب ما ينحسب! 🥹'},
];

export function chooseOutcome(random=Math.random){
 const roll=random();
 let upper=0;
 for(const outcome of outcomes){
  upper+=outcome.weight;
  if(roll<upper/100)return outcome;
 }
 return outcomes.at(-1);
}

const formatter=new Intl.NumberFormat('en-US');
const times=[0,.22,.43,.64,.86,1];
const readingHolds=[0,.035,.035,.055,0];
export function meterSnapshot(milliseconds,outcome){
 const progress=Math.max(0,Math.min(1,milliseconds/duration));
 if(progress===1)return {progress,bars:8,stage:5,label:outcome.label};
 const values=[0,50,100,500,outcome.near,outcome.limit];
 const stage=times.findLastIndex(value=>value<=progress);
 const departure=times[stage]+readingHolds[stage];
 const portion=Math.max(0,(progress-departure)/(times[stage+1]-departure));
 const eased=portion*portion*(3-2*portion);
 const value=values[stage]+(values[stage+1]-values[stage])*eased;
 return {progress,bars:Math.ceil(progress*8),stage,label:formatter.format(Math.floor(value))+'%'};
}

export function dialogue({sender,senderGender,gender}){
 const female=gender!=='male';
 const forRecipient=(f,m)=>female?f:m;
 const affection=senderGender==='female'?forRecipient('تحبج','تحبك'):forRecipient('يحبج','يحبك');
 const request=senderGender==='female'?'وصّتني':'وصّاني';
 const known=['male','female'].includes(senderGender);
 return {
  intro:forRecipient('هلااوو ','هلااوو '),
  welcome:forRecipient('... تعالي نجرب شغلة 🤭','... تعال نجرب شغلة 🤭'),
  greeting:forRecipient('عندي سالفة وياج، بس لا تضحكين 🙄','عندي سالفة وياك، بس لا تضحك 🙄'),
  explanation:known?sender+' '+request+' '+forRecipient('أقيسلج','أقيسلك')+' شكد '+affection+'... وجبت الجهاز وياي.':
   'الهدية من '+sender+'... والجهاز من عندي، خل نفحص هالحب 🤭',
  hold:forRecipient('خلي إصبعج عالبصمة','خلي إصبعك عالبصمة'),
  release:forRecipient('هسه ارفعي إصبعج!','هسه ارفع إصبعك!'),
  resume:forRecipient('بعد شويّة... كمّلي الضغط','بعد شويّة... كمّل الضغط'),
  aside:forRecipient('على كيفج! بعد عندي شي إلج 🤭','على كيفك! بعد عندي شي إلك 🤭'),
  secret:'وهاي رسالة من '+sender+'، مخصوص '+forRecipient('إلج 💌','إلك 💌'),
  open:forRecipient('افتحي الرسالة','افتح الرسالة'),
  nextPage:forRecipient('كمّلي القراءة','كمّل القراءة'),
  album:forRecipient('شوفي صوركم','شوف صوركم'),
  save:forRecipient('احفظي الذكرى','احفظ الذكرى'),
 };
}
