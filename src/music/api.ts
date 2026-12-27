import {supabase} from '../supabase';
import {linkMediaEndpoint} from '../issuance/linkMediaUrl';

export type Track={id:string;name:string;artist:string;category:string;tags:string[];duration_ms:number;bytes:number;created_at:string;archived:boolean;uses?:number};
export type MusicSelection={track:Track;start:number};
export type MusicRequest={id:string;name:string;artist:string;reference:string;note:string;state:'pending'|'added'|'rejected';created_at:string;track_name?:string};
export type Library={rows:Track[];categories:string[];stats?:{available:number;archived:number;pending:number;bytes:number}};
const errors:Record<string,string>={
 MUSIC_FORBIDDEN:'لا تملك صلاحية لهذه العملية.',
 MUSIC_INVALID_MP3:'اختر ملف MP3 سليم بحجم لا يتجاوز 15 ميغابايت.',
 MUSIC_REQUEST_LIMIT:'وصلت إلى حد طلبات الإضافة لهذا اليوم.',
 MUSIC_SELECTION_INVALID:'الأغنية لم تعد متاحة أو وقت البدء خارج مدتها.',
 R2_NOT_CONFIGURED:'يتطلب التخزين تهيئة خدمة الملفات.',
};
export const musicError=(key?:string)=>errors[key??'']??'تعذرت العملية. تحقق من الاتصال وأعد المحاولة.';
export const musicInput=(song?:MusicSelection)=>({music_track_id:song?.track.id??null,song_start_seconds:song?.start??0});
export const musicEndpoint=()=>linkMediaEndpoint().replace(/\/gift-link-media$/,'/music-library');
export const giftMusicUrl=(short:string)=>musicEndpoint()+'/gift.mp3?'+new URLSearchParams({short});
export function clock(seconds:number){
 if(!Number.isFinite(seconds))return '0:00';
 const s=Math.floor(Math.max(0,seconds));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
}
export async function musicRpc<T>(p_action:string,p_input:Record<string,unknown>={},signal?:AbortSignal):Promise<T>{
 const request=supabase.rpc('oomniah_music_library_v1',{p_action,p_input});
 const {data,error}=await (signal?request.abortSignal(signal):request);
 if(error)throw Error(musicError(error.message));
 return data as T;
}
async function bearer(){
 const {data}=await supabase.auth.getSession();
 if(!data.session)throw Error(musicError('MUSIC_FORBIDDEN'));
 return 'Bearer '+data.session.access_token;
}
export async function previewMusic(track:Pick<Track,'id'>,signal?:AbortSignal){
 const response=await fetch(musicEndpoint()+'/preview.mp3?'+new URLSearchParams({id:track.id}),{
  headers:{Authorization:await bearer()},signal,cache:'no-store',
 });
 if(!response.ok)throw Error(musicError());
 return response.blob();
}
export async function uploadMusic(file:File,fields:Record<string,unknown>,progress:(percent:number)=>void){
 const token=await bearer();
 return new Promise<{id:string;duplicate?:boolean}>((resolve,reject)=>{
  const xhr=new XMLHttpRequest();
  xhr.open('POST',musicEndpoint()+'/upload');
  xhr.timeout=120000;
  xhr.setRequestHeader('Authorization',token);
  xhr.setRequestHeader('Content-Type','audio/mpeg');
  xhr.setRequestHeader('X-Music-Meta',encodeURIComponent(JSON.stringify({...fields,filename:file.name})));
  xhr.upload.onprogress=e=>{if(e.lengthComputable)progress(Math.round(100*e.loaded/e.total));};
  xhr.upload.onload=()=>progress(100);
  xhr.onload=()=>{
   let result;
   try{result=JSON.parse(xhr.responseText);}catch{reject(Error(musicError()));return;}
   if(xhr.status>=200&&xhr.status<300)resolve(result);else reject(Error(musicError(result.error)));
  };
  xhr.onerror=xhr.ontimeout=()=>reject(Error(musicError()));
  xhr.send(file);
 });
}
