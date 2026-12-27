export type Scene = 'opening' | 'name' | 'welcome' | 'secret' | 'flower' | 'sender' | 'joke' | 'heart' | 'letter' | 'album' | 'goodbye';
export type Beat = {line:string; reply?:string; prop:'envelope'|'question'|'ribbon'|'flower'|'card'|'spark'|'heart'};
export type StoryNames = {recipient:string; sender:string; voice:'female'|'male'|'neutral'};

export function helloKittyBeats({recipient,sender,voice}:StoryNames):Record<Scene,Beat> {
 const addressed=(female:string,male:string,neutral:string)=>voice==='female'?female:voice==='male'?male:neutral;
 return {
  opening:{line:'هاي الهدية إلك 🎀',prop:'envelope'},
  name:{line:addressed('لحظة… إنتِ '+recipient+'؟ 🥺','لحظة… إنتَ '+recipient+'؟ 🥺','لحظة… '+recipient+'؟ 🥺'),reply:'إي، أني 🎀',prop:'question'},
  welcome:{line:'يا هلا بـ '+recipient+'! 🎀',reply:addressed('يا هلا بيج 🤍','يا هلا بيك 🤍','يا هلا 🤍'),prop:'ribbon'},
  secret:{line:addressed('عندي إلج مفاجأة كلش حلوة… بس لا تستعجلين 🙈','عندي إلك مفاجأة كلش حلوة… بس لا تستعجل 🙈','عندي مفاجأة كلش حلوة… بس لحظة 🙈'),reply:'صدك؟ شنو هي؟ 👀',prop:'flower'},
  flower:{line:addressed('بس قبل المفاجأة… هاي وردة لأحلى عيون 🌷','بس قبل المفاجأة… هاي وردة إلك 🌷','بس قبل المفاجأة… هاي وردة 🌷'),reply:'استلم وردتك',prop:'flower'},
  sender:{line:addressed('تدرين منو دزّلج هاي المفاجأة؟ 🙈','تدري منو دزّلك هاي المفاجأة؟ 🙈','منو دزّ هاي المفاجأة؟ 🙈'),reply:'منو؟ 👀',prop:'card'},
  joke:{line:addressed('متحمسة تشوفيها؟ 🤨','متحمس تشوفها؟ 🤨','جاهز للمفاجأة؟ 🤨'),reply:'أكيد يلااا! 😂',prop:'spark'},
  heart:{line:addressed('هاي من شخص يتمنى يشوف ابتسامتج دائماً… دوسي عالقلب 🩷','هاي من شخص يتمنى يشوف ابتسامتك دائماً… دوس عالقلب 🩷','هاي من شخص يتمنى يشوف ابتسامة هاليوم… دوس عالقلب 🩷'),prop:'heart'},
  letter:{line:'رسالة من القلب',prop:'envelope'},
  album:{line:'ألبوم الذكريات',prop:'card'},
  goodbye:{line:'انتهت المفاجأة… بس الذكرى تبقى. 🎀',prop:'envelope'},
 };
}

export function senderReveal({sender,voice}:StoryNames) {
 return sender+' '+(voice==='female'?'حب يفاجئج':voice==='male'?'حب يفاجئك':'حب يسوي مفاجأة')+' اليوم بطريقة مختلفة 🤍';
}

export const sceneAfter:Partial<Record<Scene,Scene>>={
 opening:'name',name:'welcome',welcome:'secret',secret:'flower',flower:'sender',
 sender:'joke',joke:'heart',heart:'letter',album:'goodbye',
};

export const sceneSounds:Partial<Record<Scene,Effect>>={
 opening:'silk', name:'wonder', flower:'bloom', sender:'reveal', joke:'comic',
 heart:'pulse', letter:'paper', album:'photo',
};

const scores={
 silk:[220,275], typing:[765,680], wonder:[329,495,370], bloom:[523,659,784,1046],
 reveal:[392,523,659], comic:[465,285,350], pulse:[94,79], paper:[570,410,325], photo:[810,325],
} as const;
export type Effect=keyof typeof scores;

export function createStorySound(onDuck:(percent:number)=>void) {
 let audio:AudioContext|undefined;
 let restore:number|undefined;
 let enabled=true;
 let noise:AudioBuffer|undefined;
 const voices=new Set<AudioScheduledSourceNode>();
 function stop() {
  if(restore!==undefined){window.clearTimeout(restore);restore=undefined;onDuck(100);}
  voices.forEach(node=>{try{node.stop();}catch{/* Source already ended. */}});
  voices.clear();
 }
 function play(effect:Effect) {
  if(!enabled||!audio||audio.state!=='running')return;
  if(effect==='typing'&&voices.size)return;
  stop();
  const time=audio.currentTime, frequencies=scores[effect], step=effect==='pulse'?.16:(effect==='typing'?.035:.075);
  if(effect!=='typing') {
   onDuck(65);
   restore=window.setTimeout(()=>{restore=undefined;onDuck(100);},frequencies.length*step*1000+260);
  }
  if(['silk','paper','photo'].includes(effect)){
   if(!noise){
    noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.27),audio.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
   }
   const texture=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
   texture.buffer=noise;
   filter.type='bandpass';filter.frequency.value=effect==='silk'?1800:effect==='paper'?1000:2600;filter.Q.value=.65;
   gain.gain.setValueAtTime(.0001,time);
   gain.gain.exponentialRampToValueAtTime(effect==='photo'?.12:.065,time+.035);
   const end=time+(effect==='photo'?.085:.215);
   gain.gain.exponentialRampToValueAtTime(.0001,end);
   texture.connect(filter).connect(gain).connect(audio.destination);
   texture.start(time);texture.stop(end);
   voices.add(texture);
   texture.onended=()=>{texture.disconnect();filter.disconnect();gain.disconnect();voices.delete(texture);};
  }
  frequencies.forEach((frequency,index)=>{
   const oscillator=audio!.createOscillator(), volume=audio!.createGain(), start=time+index*step;
   const length=effect==='typing'?.035:.28;
   oscillator.type=effect==='silk'||effect==='paper'?'triangle':'sine';
   oscillator.frequency.setValueAtTime(frequency,start);
   oscillator.frequency.exponentialRampToValueAtTime(frequency*(effect==='comic'?1.4:.88),start+length);
   volume.gain.setValueAtTime(.0001,start);
   volume.gain.exponentialRampToValueAtTime(effect==='typing'?.016:.048,start+.012);
   volume.gain.exponentialRampToValueAtTime(.0001,start+length);
   oscillator.connect(volume).connect(audio!.destination);
   oscillator.start(start);oscillator.stop(start+length);
   voices.add(oscillator);
   oscillator.onended=()=>{oscillator.disconnect();volume.disconnect();voices.delete(oscillator);};
  });
 }
 return {
  unlock(){
   if(!enabled||!('AudioContext' in window))return;
   try{audio??=new AudioContext();if(audio.state==='suspended')void audio.resume().catch(()=>{});}catch{/* Optional effects. */}
  },
  play,stop,
  setEnabled(value:boolean){enabled=value;if(!value)stop();},
  dispose(){stop();if(audio&&audio.state!=='closed')void audio.close().catch(()=>{});audio=undefined;noise=undefined;},
 };
}
