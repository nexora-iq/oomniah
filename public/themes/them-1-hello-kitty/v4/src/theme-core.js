/* OOMNIA — pure, deterministic gift experience state machine; no timer transitions. */
const OomniaKittyThemeCore=(()=>{
'use strict';
const DIRECTIONS=['bottom','right','left','top'],PETALS=11;
const sanitize=(v,fallback)=>String(v??fallback).trim()||fallback;
function config(input={}){
 const photos=Array.isArray(input.photos)?input.photos.map(x=>typeof x==='string'?{src:x,alt:''}:x).filter(x=>x&&typeof x.src==='string'&&x.src.trim()).map(x=>({src:x.src,alt:String(x.alt||'')})):[];
 return {recipient:sanitize(input.recipient,'صاحب الهدية'),sender:sanitize(input.sender,'مرسل الهدية'),message:String(input.message??''),photos,male:input.male===true,
 music:typeof input.music==='string'?input.music:'',startSecond:Math.max(0,Number(input.startSecond)||0),viewerUrl:typeof input.viewerUrl==='string'?input.viewerUrl:'', demo:!!input.demo};
}
const direction=(rng=Math.random,exclude=null)=>{let a=DIRECTIONS.filter(d=>d!==exclude);return a[Math.min(a.length-1,Math.max(0,Math.floor(rng()*a.length)))]};
function initial(data,rng=Math.random,old=null){return {id:'greeting',direction:direction(rng,old?.direction),seed:Math.floor(rng()*1e6),flowers:[],cleared:[],albumPage:0,photoIndex:null,revision:0}}
const STATE={
 greeting:{clip:'peek',text:'هلااوو',action:'tap',hint:'المسي كيتي'},
 wait:{clip:'enter',text:'لحظةة!',action:'tap',hint:'المسي كيتي'},
 identity:{clip:'note',text:d=>`إنتِ ${d.recipient}؟`,action:'choice',choices:[['yes','إي أني'],['no','لا']]},
 found:{clip:'joy',text:'لكيتج أخيراً!',action:'tap',hint:'المسي كيتي'},
 doubt:{clip:'confused',text:'ها؟ متأكدة؟',action:'choice',choices:[['sure','إي متأكدة'],['unsure','مادرررييي']]},
 paper:{clip:'note',text:'لعد ليش اسمج مكتوب هنا؟',action:'choice',choices:[['yes','زين إي أني'],['unsure','مادرررييي']]},
 inspect:{clip:'suspect',text:d=>`ليش تجذبين! لكيتج، إنتِ ${d.recipient}!`,action:'tap',hint:'المسي كيتي'},
 pink:{clip:'rose-pink',text:'زين، أحد وصّاني أنطيج هاي...',action:'object',object:'rose',hint:'المسي الوردة'},
 pinkBloom:{clip:'bloom-pink',text:'يا حظج، شكد حلوة 😭',sub:'وخرّيهن شوية، ما دأشوف جمالج!',action:'petals',palette:'rose'},
 pinkChoice:{clip:'shy',text:'',action:'choice',choices:[['thanks','كلش حلوة 🥹 شكراً ♥️'],['more','أريد بعد 🙄']],palette:'rose'},
 purple:{clip:'rose-purple',text:'هاي بعد وحدة',action:'object',object:'rose',hint:'المسي الوردة'},
 purpleBloom:{clip:'bloom-purple',text:'يا حظج، شكد حلوة 😭',sub:'وخرّيهن شوية، ما دأشوف جمالج!',action:'petals',palette:'purple'},
 purpleChoice:{clip:'shy',text:'',action:'choice',choices:[['thanks','شكرااا 🥹🥹'],['more','ممكن بعد 🙂']],palette:'purple'},
 bouquet:{clip:'bouquet',text:'كافي! هذا يكفي 😭',action:'choice',choices:[['thanks','شكراً كيتييي 🥹♥️'],['more','بس آخر وردة؟ 🙂']],palette:'rose'},
 stop:{clip:'annoyed',text:'لاااا! خل نكمل 😭',action:'tap',hint:'المسي كيتي'},
 surprise:{clip:'surprise',text:'عبالج بس وردة؟ بعد ما خلصنااا 😃',action:'tap',hint:'المسي كيتي'},
 heart:{clip:'heart',text:'هذا هم إلك، دوسي عليه!',action:'object',object:'heart',hint:'المسي القلب'},
 envelope:{clip:'envelope',text:d=>`${d.sender} وصّاني أدزلج هاي 🙄`,action:'object',object:'envelope',hint:'المسي الظرف'},
 letter:{clip:'affection',text:'',action:'continue',panel:'letter',palette:'letter'},
 album:{clip:'album',text:'وهمين خليتلكم ذكرياتكم هنا ♥️',action:'object',object:'album',hint:'المسي الألبوم'},
 albumOpen:{clip:'affection',text:'وهمين خليتلكم ذكرياتكم هنا ♥️',action:'continue',panel:'album',palette:'rose'},
 farewell:{clip:'farewell',text:'خلصت مهمتي، أتمنى فرّحتج اليوم... وهاي وردة بعد مني إلك 🌹',action:'object',object:'farewell',hint:'استلمي وردتج'},
 goodbye:{clip:'wave',text:'',action:'continue',panel:'goodbye',palette:'rose'},
 keepsake:{clip:'affection',text:'ذكراج صارت جاهزة ♡',action:'final',panel:'keepsake',palette:'rose'}
};
const maleDialogue={
 identity:d=>`إنتَ ${d.recipient}؟`,found:'لكيتك أخيراً!',doubt:'ها؟ متأكد؟',paper:'لعد ليش اسمك مكتوب هنا؟',
 inspect:d=>`ليش تجذب! لكيتك، إنتَ ${d.recipient}!`,pink:'زين، أحد وصّاني أنطيك هاي...',
 pinkBloom:'يا حظك، شكد حلوة 😭',purpleBloom:'يا حظك، شكد حلوة 😭',
 surprise:'عبالك بس وردة؟ بعد ما خلصنااا 😃',heart:'هذا هم إلك، دوس عليه!',
 envelope:d=>`${d.sender} وصّاني أدزلك هاي 🙄`,
 farewell:'خلصت مهمتي، أتمنى فرّحتك اليوم... وهاي وردة بعد مني إلك 🌹',keepsake:'ذكراك صارت جاهزة ♡',
};
const maleHint={greeting:'المس كيتي',wait:'المس كيتي',found:'المس كيتي',inspect:'المس كيتي',
 pink:'المس الوردة',purple:'المس الوردة',surprise:'المس كيتي',stop:'المس كيتي',
 heart:'المس القلب',envelope:'المس الظرف',album:'المس الألبوم',farewell:'استلم وردتك'};
function view(state,data){
 const v=STATE[state.id],text=data.male?(maleDialogue[state.id]??v.text):v.text;
 return {...v,text:typeof text==='function'?text(data):text,hint:data.male?(maleHint[state.id]??v.hint):v.hint,
 sub:data.male&&v.sub?'وخّرهن شوية، ما دأشوف جمالك!':v.sub,
 choices:data.male&&state.id==='doubt'?[['sure','إي متأكد'],v.choices[1]]:v.choices||[]};
}
function enter(s,id,patch={}){return {...s,id,revision:s.revision+1,...patch}}
function award(s,id){return s.flowers.includes(id)?s.flowers:[...s.flowers,id]}
function go(s,event,data,rng=Math.random){
 const a=event?.type,value=event?.value,v=STATE[s.id];if(!v)return s;
 if(a==='replay'&&s.id==='keepsake')return initial(data,rng,s);
 if(a==='tap'&&v.action==='tap'){return enter(s,{greeting:'wait',wait:'identity',found:'pink',inspect:'pink',stop:'surprise',surprise:'heart'}[s.id])}
 if(a==='choice'&&v.action==='choice'&&v.choices.some(x=>x[0]===value)){
 const paths={identity:{yes:'found',no:'doubt'},doubt:{sure:'paper',unsure:'inspect'},paper:{yes:'found',unsure:'inspect'},pinkChoice:{thanks:'surprise',more:'purple'},purpleChoice:{thanks:'surprise',more:'bouquet'},bouquet:{thanks:'surprise',more:'stop'}};
 const id=paths[s.id][value];return enter(s,id,id==='bouquet'?{flowers:award(s,'bouquet')}:{});}
 if(a==='object'&&v.action==='object'&&value===v.object){
 const paths={pink:['pinkBloom','pink'],purple:['purpleBloom','purple'],heart:['envelope',null],envelope:['letter',null],album:['albumOpen',null],farewell:['goodbye','red']};const [id,flower]=paths[s.id];return enter(s,id,{cleared:[],...(flower?{flowers:award(s,flower)}:{}),...(id==='albumOpen'?{albumPage:0,photoIndex:null}:{})});
 }
 if(a==='petals'&&v.action==='petals'){
 const valid=Array.isArray(event.indices)?event.indices.filter(i=>Number.isInteger(i)&&i>=0&&i<PETALS):[];
 const cleared=[...new Set([...s.cleared,...valid])];if(cleared.length===s.cleared.length)return s;
 if(cleared.length===PETALS)return enter(s,s.id==='pinkBloom'?'pinkChoice':'purpleChoice',{cleared});
 return {...s,cleared};
 }
 if(a==='continue'&&v.action==='continue'){
 if(s.id==='letter')return enter(s,data.photos.length?'album':'farewell');
 if(s.id==='albumOpen'&&s.photoIndex===null)return enter(s,'farewell');
 if(s.id==='goodbye')return enter(s,'keepsake');
 }
 if(s.id==='albumOpen'){
 const pages=Math.ceil(data.photos.length/2);
 if(a==='page'&&s.photoIndex===null){const page=Math.max(0,Math.min(pages-1,s.albumPage+Number(value||0)));return page===s.albumPage?s:{...s,albumPage:page}}
 if(a==='photo'&&Number.isInteger(value)&&value>=0&&value<data.photos.length)return {...s,photoIndex:value};
 if(a==='closePhoto')return {...s,photoIndex:null};
 }
 return s;
}
// Nearest not-yet-cleared petals from a true swipe trajectory. Four per completed swipe, three swipes total.
const PETAL_TARGETS=[[.11,.13],[.38,.08],[.72,.12],[.91,.27],[.08,.34],[.20,.60],[.87,.56],[.09,.82],[.42,.89],[.78,.85],[.95,.73]];
function pickPetals(state,path,w,h){
 const remaining=PETAL_TARGETS.map((p,i)=>({i,d:path?.length?Math.min(...path.map(q=>Math.hypot(p[0]*w-q.x,p[1]*h-q.y))):i})).filter(q=>!state.cleared.includes(q.i)).sort((a,b)=>a.d-b.d);
 return remaining.slice(0,4).map(q=>q.i)
}
return {config,initial,view,go,direction,pickPetals,STATE,DIRECTIONS,PETAL_TARGETS};
})();
export default OomniaKittyThemeCore;
