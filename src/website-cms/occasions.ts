import type {OccasionPreference} from './editorial.ts';

const labels:Record<string,string>={ميلاد:'أعياد الميلاد',حب:'الحب',صوت:'إهداء صوتي',شتاء:'الشتاء',صور:'ألبومات الصور',أنمي:'أنمي'};
export const occasionLabel=(key:string)=>Object.hasOwn(labels,key)?labels[key]:key;

export function occasionOptions(keys:string[],preferences:OccasionPreference[]=[]){
 const known=new Set(keys);
 return [...preferences.filter(item=>known.has(item.key)),
  ...keys.filter(key=>!preferences.some(item=>item.key===key)).map(key=>({key,visible:true}))];
}
