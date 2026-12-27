/* Kitty Box V5 — pure, user-driven gift flow. No automatic dialogue transitions. */
const OomniaBoxCore=(()=>{
'use strict';
function str(v,f=''){return typeof v==='string'&&v.trim()?v.trim():f}
function validMedia(v){if(typeof v!=='string'||!v.trim())return '';let s=v.trim();return /^(javascript|vbscript):/i.test(s)||(/^data:/i.test(s)&&!/^data:(image|audio)\//i.test(s))?'':s}
function normalize(input={}){
 const recipient=str(input.recipient,input.male?'صاحب الهدية':'صاحبة الهدية'),sender=str(input.sender,'مرسل الهدية'),message=typeof input.message==='string'?input.message:'';
 const photos=(Array.isArray(input.photos)?input.photos:[]).map(x=>typeof x==='string'?{src:validMedia(x),alt:''}:{src:validMedia(x?.src),alt:str(x?.alt,'')}).filter(x=>x.src);
 let viewerUrl='';try{const u=new URL(input.viewerUrl||'');if(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password)viewerUrl=u.href}catch{}
 return {recipient,sender,message,photos,music:validMedia(input.music),startSecond:Math.max(0,Number.isFinite(Number(input.startSecond))?Number(input.startSecond):0),viewerUrl,male:input.male===true};
}
const items=d=>['letter',...(d.photos.length?['album']:[]),...(d.music?['music']:[])];
function initial(){return {id:'intro',visited:[],selected:null,photoIndex:0,zoom:null,revision:0,round:0}}
function change(s,id,patch={}){return {...s,id,revision:s.revision+1,...patch}}
function complete(s,d){let visited=[...new Set([...s.visited,s.selected])].filter(x=>items(d).includes(x));return change(s,items(d).every(x=>visited.includes(x))?'search':'choose',{visited,selected:null,zoom:null})}
function reduce(s,e,d){
 const type=e?.type;if(type==='replay')return {...initial(),revision:s.revision+1,round:s.round+1};
 if(s.id==='albumRead'){
  if(type==='page'){const n=Math.max(0,Math.min(d.photos.length-1,s.photoIndex+(Number(e.value)||0)));return n===s.photoIndex?s:{...s,photoIndex:n,zoom:null}}
  if(type==='zoom'&&Number.isInteger(e.value)&&e.value>=0&&e.value<d.photos.length)return {...s,zoom:e.value}
  if(type==='closeZoom'&&s.zoom!==null)return {...s,zoom:null};
 }
 if(type==='back'&&['letterRead','albumRead','musicDance'].includes(s.id))return complete(s,d);
 if(s.id==='choose'&&type==='item'&&items(d).includes(e.value)&&!s.visited.includes(e.value)){
  return change(s,e.value==='letter'?'letterIntro':e.value==='album'?'albumIntro':'musicIntro',{selected:e.value,photoIndex:0,zoom:null});
 }
 const map={intro:'voice',voice:'ribbon',lid:'peek',peek:'grip',grip:'out',out:'gift',gift:'sender',sender:'choose',letterIntro:'letterRead',albumIntro:'albumRead',musicIntro:'musicDance',search:'drawer',drawer:'pendant',pendant:'ending',ending:'keepsake'};
 if(s.id==='ribbon'&&type==='unwrap')return change(s,'lid');
 if(s.id==='musicIntro'&&type==='wind')return change(s,'musicDance');
 if(type==='next'&&map[s.id]&&s.id!=='musicIntro')return change(s,map[s.id]);
 return s;
}
function view(s,d){
 const v={
  intro:{text:'',hint:'',button:'افتحي هديتج',visual:'closed',action:'next'},
  voice:{text:'ألووو؟ أكو أحد هنا؟ 🥺',button:'إي، هنا!',visual:'closed',action:'next'},
  ribbon:{text:'فكّي الربطة، طولت القعدة جوّه 😭',button:'فكّي الشريط',visual:'closed',action:'unwrap'},
  lid:{text:'يلااا، افتحي الغطاء!',button:'افتحي الصندوق',visual:'unwrapped',action:'next'},
  peek:{text:'هلااوو! 👀',button:'كمّلي فتحه',visual:'peek',action:'next'},
  grip:{text:'لحظة شويّة، خلي أطلع!',button:'يلا اطلعي!',visual:'open',action:'next'},
  out:{text:'وأخيراً طلعت! 😭',button:'كمّلي',visual:'done',action:'next'},
  gift:{text:'زين، هذا الصندوق كله إلج!',button:'شنو بيه؟',visual:'done',action:'next'},
  sender:{text:'شوفي شنو مختارلج '+d.sender+' 👀',button:'خل أشوف!',visual:'done',action:'next'},
  choose:{text:s.visited.length?'شنو نفتح بعد؟':'يلااا، شنو نفتح أول شي؟',hint:'المسي الهدية اللي تريدينها',visual:'contents',action:'choose'},
  letterIntro:{text:'هاي مو مني، بس ظليت حافظة الأمانة 🙄',button:'افتحي الظرف',visual:'letter',action:'next'},
  letterRead:{text:'',visual:'letter',panel:'letter',action:'back',button:'رجّعيني للصندوق'},
  albumIntro:{text:'شوفي شنو مخبّيلج هنا 🥹',button:'افتحي الألبوم',visual:'album',action:'next'},
  albumRead:{text:'',visual:'album',panel:'album',action:'back',button:'رجّعيني للصندوق'},
  musicIntro:{text:'لفّي المفتاح، خل أرقصلج!',button:'لفّي المفتاح',visual:'music',action:'wind'},
  musicDance:{text:'عجبتج الأغنية؟ مخصوص إلج 🥹',button:'رجّعيني للصندوق',visual:'dance',action:'back'},
  search:{text:'لحظةة! أكو شي بعد جوّه!',button:'افتحي الدرج',visual:'search',action:'next'},
  drawer:{text:'شوفي شنو لكيتلج!',button:'خذي القلادة',visual:'drawer',action:'next'},
  pendant:{text:'وهاي خليها ذكرى مني إلج ♡',button:'شكراً كيتي 🥹',visual:'pendant',action:'next'},
  ending:{text:'خلصت مهمتي… أتمنى فرحتج اليوم 🩷',button:'خلّيها ذكرى',visual:'ending',action:'next'},
  keepsake:{text:'ذكرى من هديتج',visual:'keepsake',panel:'keepsake'}
 };
 const scene=v[s.id]||v.intro;
 if(!d.male)return scene;
 const male={
  intro:{button:'افتح هديتك'},
  ribbon:{text:'فك الربطة، طولت القعدة جوّه 😭',button:'فك الشريط'},
  lid:{text:'يلااا، افتح الغطاء!',button:'افتح الصندوق'},
  peek:{button:'كمّل فتحه'},
  out:{button:'كمّل'},
  gift:{text:'زين، هذا الصندوق كله إلك!'},
  sender:{text:'شوف شنو مختارلك '+d.sender+' 👀'},
  choose:{hint:'المس الهدية اللي تريدها'},
  letterIntro:{button:'افتح الظرف'},
  letterRead:{button:'رجّعني للصندوق'},
  albumIntro:{text:'شوف شنو مخبّيلك هنا 🥹',button:'افتح الألبوم'},
  albumRead:{button:'رجّعني للصندوق'},
  musicIntro:{text:'لف المفتاح، خل أرقصلك!',button:'لف المفتاح'},
  musicDance:{text:'عجبتك الأغنية؟ مخصوص إلك 🥹',button:'رجّعني للصندوق'},
  search:{button:'افتح الدرج'},
  drawer:{text:'شوف شنو لكيتلك!',button:'خذ القلادة'},
  pendant:{text:'وهاي خليها ذكرى مني إلك ♡'},
  ending:{text:'خلصت مهمتي… أتمنى فرحتك اليوم 🩷',button:'خلّيها ذكرى'},
  keepsake:{text:'ذكرى من هديتك'},
 };
 return {...scene,...male[s.id]};
}
return {normalize,items,initial,reduce,view};
})();
export default OomniaBoxCore;
