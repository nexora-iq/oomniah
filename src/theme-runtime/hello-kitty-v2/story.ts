export type Voice = 'female' | 'male' | 'neutral';
export type Names = { recipient: string; sender: string; voice: Voice };
export type Rose = 'pink' | 'purple' | 'bouquet' | 'farewell';
export type Sound = 'knock-double' | 'dialogue-pop' | 'question-comedy' | 'happy-hop' |
 'flower-bloom' | 'petal-swipe' | 'heart-pulse' | 'paper-unfold' | 'farewell-sparkle';
export type Scene = 'intro' | 'wonder' | 'name' | 'found' | 'denied' | 'note' | 'caught' |
 'pink' | 'pink-petals' | 'pink-reply' | 'purple' | 'purple-petals' | 'purple-reply' |
 'bouquet' | 'annoyed' | 'surprise' | 'heart' | 'sender' | 'letter' |
 'album' | 'media' | 'farewell' | 'farewell-wave' | 'keepsake';
type Action = { label: string; to: Scene; earns?: Rose; sound?: Sound };
type Card = { lines: string[]; pose: string; prop?: string; actions?: Action[]; effect?: 'near' | 'hop'; next?:Scene };
export const kitAssets = '/themes/them-1-hello-kitty/asset-v2/';
export const character = (name: string) => kitAssets+'sprites/character/kitty-'+name+'.png';
export const prop = (name: string) => kitAssets+'sprites/props/'+name+'.png';
export const roses: Record<Rose,string> = { pink:'rose-pink-open', purple:'rose-purple-open', bouquet:'rose-bouquet', farewell:'rose-red-farewell' };
export const roseNames: Record<Rose,string> = { pink:'الوردة الوردية', purple:'الوردة البنفسجية', bouquet:'الباقة الكبيرة', farewell:'وردة الوداع' };

export function makeCards({recipient,sender,voice}: Names): Record<Scene,Card> {
 const say = (female:string,male:string,neutral:string) => voice==='female'?female:voice==='male'?male:neutral;
 const next = (to:Scene, label:string): Action => ({label,to});
 const unsure = next('caught','مادرررييي');
 return {
  intro:{lines:['هلااوو'],pose:'peek',next:'wonder'},
  wonder:{lines:['لحظةة!'],pose:'confused',next:'name'},
  name:{lines:[say('إنتِ '+recipient+'؟','إنتَ '+recipient+'؟','إنت '+recipient+'؟')],pose:'read-note',
   actions:[{label:'إي أني',to:'found',sound:'happy-hop'},{label:'لا',to:'denied',sound:'question-comedy'}]},
  found:{lines:[say('لكيتج أخيراً!','لكيتك أخيراً!','لكيتك أخيراً!')],pose:'jump-happy',effect:'hop',next:'pink'},
  denied:{lines:[say('ها؟ متأكدة؟','ها؟ متأكد؟','ها؟ أكيد؟')],pose:'confused',effect:'near',
   actions:[next('note',say('إي متأكدة','إي متأكد','إي أكيد')),{...unsure,sound:'question-comedy'}]},
  note:{lines:[say('لعد ليش اسمج مكتوب هنا؟','لعد ليش اسمك مكتوب هنا؟','لعد ليش الاسم مكتوب هنا؟')],pose:'read-note',
   actions:[{label:'زين إي أني',to:'found',sound:'happy-hop'},{...unsure,sound:'question-comedy'}]},
  caught:{lines:[say('ليش تجذبين! لكيتج، إنتِ '+recipient+'!','ليش تجذب! لكيتك، إنتَ '+recipient+'!','ليش هيچ! لكيتك، إنت '+recipient+'!')],pose:'suspicious',effect:'near',next:'pink'},
  pink:{lines:[say('زين، أحد وصّاني أنطيج هاي...','زين، أحد وصّاني أنطيك هاي...','زين، أحد وصّاني أنطيك هاي...')],pose:'hide-flower',prop:'rose-pink-bud'},
  'pink-petals':{lines:[say('يا حظج، شكد حلوة 😭','يا حظك، شكد حلوة 😭','يا حظك، شكد حلوة 😭'),
    say('وخرّيهن شوية، ما دأشوف جمالج!','وخّرهن شوية، ما دأشوف جمالك!','وخّرهن شوية، ما دأشوفك!')],pose:'offer-one-paw',prop:roses.pink},
  'pink-reply':{lines:[say('يا حظج، شكد حلوة 😭','يا حظك، شكد حلوة 😭','يا حظك، شكد حلوة 😭')],pose:'affectionate',prop:roses.pink,
   actions:[next('surprise','كلش حلوة 🥹 شكراً ♥️'),next('purple','أريد بعد 🙄')]},
  purple:{lines:['هاي بعد وحدة 💜'],pose:'offer-one-paw',prop:'rose-purple-bud'},
  'purple-petals':{lines:[],pose:'offer-one-paw',prop:roses.purple},
  'purple-reply':{lines:[],pose:'offer-one-paw',prop:roses.purple,
   actions:[next('surprise','شكرااا 🥹🥹'),{label:'ممكن بعد 🙂',to:'bouquet',earns:'bouquet',sound:'flower-bloom'}]},
  bouquet:{lines:['كافي! هذا يكفي 😭'],pose:'struggling',prop:roses.bouquet,effect:'near',
   actions:[next('surprise','شكراً كيتييي 🥹♥️'),{label:'بس آخر وردة؟ 🙂',to:'annoyed',sound:'question-comedy'}]},
  annoyed:{lines:['لاااا! خل نكمل 😭'],pose:'annoyed',effect:'near',next:'surprise'},
  surprise:{lines:[say('عبالج بس وردة؟ بعد ما خلصنااا 😃','عبالك بس وردة؟ بعد ما خلصنااا 😃','بس وردة؟ بعد ما خلصنااا 😃')],pose:'jump-happy',effect:'hop',next:'heart'},
  heart:{lines:[say('هذا هم إلك، دوسي عليه!','هذا هم إلك، دوس عليه!','هذا هم إلك، اضغط عليه!')],pose:'point',prop:'heart-pink'},
  sender:{lines:[sender+' '+say('وصّاني أدزلج هاي 🙄','وصّاني أدزلك هاي 🙄','وصّاني أدزلك هاي 🙄')],pose:'present-prop',prop:'envelope-closed'},
  letter:{lines:[],pose:'affectionate'},
  album:{lines:['وهمين خليتلكم ذكرياتكم هنا ♥️'],pose:'present-prop',prop:'album-closed'},
  media:{lines:[],pose:'affectionate'},
  farewell:{lines:[say('خلصت مهمتي، أتمنى فرّحتج اليوم... وهاي وردة بعد مني إلك 🌹','خلصت مهمتي، أتمنى فرّحتك اليوم... وهاي وردة بعد مني إلك 🌹','خلصت مهمتي، أتمنى فرّحتك اليوم... وهاي وردة بعد مني إلك 🌹')],
   pose:'offer-one-paw',prop:roses.farewell},
  'farewell-wave':{lines:[],pose:'wave',prop:roses.farewell,actions:[next('keepsake',say('احتفظي بذكراج ♡','احتفظ بذكراك ♡','احتفظ بذكراك ♡'))]},
  keepsake:{lines:[],pose:'wave'},
 };
}

export const petals = [
 [6,22,-14],[48,6,38],[84,17,6],[97,39,62],[17,42,32],[73,36,-15],
 [71,57,46],[8,65,70],[27,74,13],[89,72,-35],[31,94,31],[68,86,-30],
] as const;
