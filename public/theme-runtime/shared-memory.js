import {drawContained,keepsakeImage,keepsakePng} from './keepsake-output.js';
import {graphemes} from './message-runtime.js';

const phrases=[
 'شكراً لأنكم اخترتم أمنية لتكون جزءاً من ذكرياتكم.',
 'نتمنى هالذكرى تبقى حلوة مهما مر الوقت.',
 'بعض اللحظات تستحق أن تبقى للأبد.',
 'من قلب اختار الهدية، إلى قلب يستحقها.',
 'لكل هدية حكاية، ويسعدنا نكون جزءاً منها.',
 'نتمنى تبقى هاللحظة ببالكم مهما مر الوقت.',
 'فرحتكم جزء من حكايتنا.',
 'أجمل الهدايا هي اللي يبقى شعورها.',
 'نتمنى هاللحظة ترجع لك بابتسامة.',
 'الذكريات الحلوة تستاهل نحتفظ بيها.',
 'هدية من القلب، وذكرى ما تغيب.',
 'بعض المشاعر تبقى حلوة كلما تذكرناها.',
 'شكراً لأنكم خليتوا لأمنية مكان بهاللحظة.',
 'تبقى الذكرى حلوة حتى بعد ما يمر الوقت.',
 'أجمل الأشياء تبدأ بلحظة بسيطة.',
 'نتمنى هالهدية تخلّي بيومك أثر حلو.',
 'اللي يجي من القلب، يوصل للقلب.',
 'احتفظ بهاللحظة مثل ما حسّيتها أول مرة.',
 'بعض الهدايا تحمل أكثر مما تقوله الكلمات.',
 'حلوة الذكرى من ترجع وياها نفس الفرحة.',
 'إلك من أمنية تمنيات بأيام كلها فرح.',
 'شكراً لأنكم شاركتوا أمنية هالذكرى.',
 'حلوة اللحظات اللي نحب نعيشها من جديد.',
 'تبقى هالهدية تذكّرنا بحلاوة التفاصيل.',
 'نتمنى هاللحظة تظل قريبة من قلبك.',
 'كل ذكرى حلوة تبدأ بتفصيلة.',
 'إلك هالذكرى، بكل الإحساس اللي بيها.',
 'تمنياتنا إلك بلحظات تستحق الاحتفاظ.',
 'يسعدنا إن أمنية صارت جزء من حكايتكم.',
 'خلّي هاللحظة ترجع لك كلما اشتقت إلها.',
 'هدية اليوم تبقى ابتسامة بذاكرة العمر.',
 'تبقى هالذكرى حلوة مثل أول لحظة.',
];

export function memoryPhrase(key='preview'){
 let hash=0;
 for(const char of key)hash=(Math.imul(hash,31)+char.codePointAt(0))>>>0;
 return phrases[hash%phrases.length];
}
export function memoryDate(value){
 if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))return '';
 return new Intl.DateTimeFormat('ar-IQ',{timeZone:'Asia/Baghdad',dateStyle:'long'}).format(new Date(value));
}

export function memoryLines(ctx,text,width){
 const result=[];
 for(const paragraph of text.split(/\r\n|\n|\r/)){
  let line='';
  for(const word of paragraph.match(/\s+|\S+/gu)??[]){
   if(ctx.measureText(line+word).width<=width){line+=word;continue;}
   if(line){result.push(line);line='';}
   if(ctx.measureText(word).width<=width){line=word;continue;}
   for(const unit of graphemes(word)){
    if(ctx.measureText(line+unit).width>width&&line){result.push(line);line='';}
    line+=unit;
   }
  }
  result.push(line);
 }
 return result;
}

export function mountSharedMemory(root,config,{signal,name,kind,paint,edition}){
 const button=root.getElementById('save'),replay=root.getElementById('replay');
 button.textContent='احفظ الذكرى';replay.textContent='عيش اللحظة من جديد';replay.removeAttribute('aria-label');
 const dialog=document.createElement('dialog');dialog.className='shared-memory';dialog.setAttribute('aria-label','احفظ الذكرى');
 dialog.innerHTML='<div class="shared-memory-panel"><header><h2>احفظ الذكرى</h2><button type="button" data-close aria-label="إغلاق">إغلاق</button></header><fieldset></fieldset><img alt="معاينة الذكرى"><p role="status"></p><nav aria-label="صفحات الذكرى"><button type="button" data-prev aria-label="الصفحة السابقة">السابقة</button><span data-page></span><button type="button" data-next aria-label="الصفحة التالية">التالية</button><button type="button" data-save>حفظ الصورة</button></nav><p class="shared-memory-invite">للذكريات الحلوة مكان خاص ❤️<br>شاركها بستوري وتاگنا <bdi>@oomniah.co</bdi> على إنستغرام أو تيك توك، حتى نعيد نشرها ونخليها ضمن هايلايت ذكرياتكم.</p></div>';
 root.append(dialog);
 const $=selector=>dialog.querySelector(selector);
 const fields={},date=memoryDate(config.issuedAt),phrase=memoryPhrase(config.giftId??kind);
 if(edition==='post05')dialog.querySelector('.shared-memory-invite').textContent='إذا حبيتوا، شاركونا الذكرى بالستوري وسوّولنا تاك على @oomniah.co بانستا أو تيك توك. يسعدنا نعيد نشر ذكرياتكم ونخليها بالهايلايت بإذنكم 🤍';
 for(const [key,label,available] of [
  ['names','إظهار الأسماء',config.sender||config.recipient],['message','إظهار الرسالة',config.message?.length],
  ['date','إظهار التاريخ',date],['phrase','إظهار رسالة أمنية',true],
 ]){
  const field=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.name=key;input.disabled=!available;
  field.append(input,document.createTextNode(label));$('fieldset').append(field);fields[key]=input;
 }
 if(!date)fields.date.parentElement.title='تاريخ الإصدار غير متاح في هذه المعاينة';
 const preview=$('img'),status=$('[role=status]'),prev=$('[data-prev]'),next=$('[data-next]'),save=$('[data-save]'),counter=$('[data-page]');
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
 const ctx=canvas.getContext('2d');
 const papers={rain:['them-9-wenter-wendow-final/v5/assets/letter_blank.webp','#412716'],scarf:['them-3-mekasa/v3/assets/letter-blank.webp','#50251a'],stars:['them-5-stars/v2/assets/objects/blank_letter.webp','#2b1d13'],arrow:['them-10-arrow-letter/v2/assets/objects/letter_blank.webp','#6f1726'],birthday:['them-6-happy-birthday/v2/assets/objects/birthday_letter_blank.webp','#611421']};
 const [paperPath,ink]=papers[kind];
 let page=0,job,blob,url,base,logo,paper,lines=[],pages=1;
 const perPage=26;
 function release(){
  job?.abort();job=undefined;blob=undefined;
  if(url){URL.revokeObjectURL(url);url=undefined;}
  preview.removeAttribute('src');base=undefined;
 }
 async function render(reset=false){
  job?.abort();const current=new AbortController();job=current;
  if(reset)page=0;
  const local=AbortSignal.any([signal,current.signal]);
  status.textContent='جارٍ تجهيز الصورة…';save.disabled=prev.disabled=next.disabled=true;blob=undefined;
  const personal=fields.names.checked;
  try{
   const [stamp]=await Promise.all([logo??keepsakeImage('/brand/v1/mark-white.svg',local),document.fonts.load('36px "IBM Plex Sans Arabic"')]);
   if(local.aborted)return;
   logo=stamp;
   if(!base||base.personal!==personal){
    const surface=document.createElement('canvas');surface.width=1080;surface.height=1920;
    await paint(surface,personal,local);
    if(local.aborted)return;
    base={surface,personal};
   }
   ctx.font='38px "IBM Plex Sans Arabic", sans-serif';
   lines=fields.message.checked?memoryLines(ctx,config.message??'',744):[];
   pages=1+Math.ceil(lines.length/perPage);
   page=Math.min(page,pages-1);
   ctx.clearRect(0,0,1080,1920);ctx.drawImage(base.surface,0,0);
   if(page){
    paper??=await keepsakeImage('/themes/'+paperPath,local);
    if(local.aborted)return;
    ctx.drawImage(paper,52,224,976,1486);
    ctx.fillStyle=ink;ctx.direction='rtl';ctx.textAlign='right';
    const first=(page-1)*perPage;
    for(const [index,line] of lines.slice(first,first+perPage).entries())ctx.fillText(line,914,352+index*47);
   }else if(fields.date.checked||fields.phrase.checked){
    ctx.fillStyle='#241713ed';ctx.beginPath();ctx.roundRect(210,55,806,167,20);ctx.fill();
    ctx.fillStyle='#fff3db';ctx.textAlign='center';ctx.direction='rtl';
    ctx.font='36px "IBM Plex Sans Arabic", sans-serif';
    if(fields.date.checked)ctx.fillText(date,613,120);
    if(fields.phrase.checked)ctx.fillText(phrase,613,182,746);
   }
   ctx.save();ctx.shadowColor='#211414';ctx.shadowBlur=7;
   drawContained(ctx,logo,62,54,104,42);
   ctx.restore();
   const result=await keepsakePng(canvas);
   if(local.aborted)return;
   blob=result;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(result);preview.src=url;
   counter.textContent=pages>1?(page+1)+' / '+pages:'';
   prev.hidden=next.hidden=pages<=1;prev.disabled=page===0;next.disabled=page===pages-1;save.disabled=false;
   status.textContent=pages>1?'الرسالة موزعة على صفحات حتى تبقى كاملة. احفظ الصفحات التي تريدها.':'';
  }catch{
   if(!local.aborted){status.textContent='تعذّر تجهيز الصورة. اضغط للمحاولة مجدداً.';save.disabled=false;}
  }
 }
 function close(){if(dialog.open)dialog.close();release();}
 button.addEventListener('click',()=>{
  if(dialog.open)return;
  Object.values(fields).forEach(input=>{input.checked=false;});dialog.showModal();void render(true);
 },{signal});
 dialog.addEventListener('change',()=>void render(true),{signal});
 dialog.addEventListener('close',()=>{if(!dialog.open)release();},{signal});
 $('[data-close]').addEventListener('click',close,{signal});
 prev.addEventListener('click',()=>{page--;void render();},{signal});
 next.addEventListener('click',()=>{page++;void render();},{signal});
 save.addEventListener('click',()=>{
  if(!blob){void render();return;}
  const link=document.createElement('a');link.href=url;link.download=name+(pages>1?'-'+(page+1):'')+'.png';
  document.body.append(link);link.click();link.remove();
 },{signal});
 signal.addEventListener('abort',()=>{release();dialog.remove();},{once:true});
 return {close};
}
