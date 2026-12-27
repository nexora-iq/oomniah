import {MAX_MP3_BYTES} from '../../src/theme-runtime/media/validateMp3.ts';

const sampleRates=[44100,48000,32000];
const rates1=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0];
const rates2=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0];

export function inspectMp3(bytes:Uint8Array) {
 if(bytes.length<4||bytes.length>MAX_MP3_BYTES)throw Error('MUSIC_INVALID_MP3');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const text=(start:number,length:number)=>String.fromCharCode(...bytes.subarray(start,start+length));
 const syncSafe=(offset:number)=>Array.from(bytes.subarray(offset,offset+4)).reduce((acc,b)=>{
  if(b>127)throw Error('MUSIC_INVALID_MP3');return 128*acc+b;
 },0);
 let start=0, end=bytes.length, name='', artist='';
 if(text(0,3)==='ID3'){
  const version=bytes[3], flags=bytes[5];
  if(bytes.length<10||![2,3,4].includes(version))throw Error('MUSIC_INVALID_MP3');
  const limit=10+syncSafe(6);
  start=limit+(version===4&&(flags&16)?10:0);
  if(start>=end)throw Error('MUSIC_INVALID_MP3');
  let i=10;
  if(version>2&&(flags&64)&&i+4<=limit)i+=version===3?4+view.getUint32(i):syncSafe(i);
  const frameHeader=version===2?6:10;
  while(i+frameHeader<=limit){
   const key=text(i,version===2?3:4);
   const length=version===2?(view.getUint32(i+2)&0xffffff):version===3?view.getUint32(i+4):syncSafe(i+4);
   if(!length||i+frameHeader+length>limit)break;
   if(['TIT2','TT2','TPE1','TP1'].includes(key)&&length>1&&length<8192&&!(flags&128)){
    const pos=i+frameHeader;
    const encoding=['iso-8859-1','utf-16','utf-16be','utf-8'][bytes[pos]];
    if(encoding){
     const payload=bytes.subarray(pos+1,pos+length);
     const label=bytes[pos]===1&&payload[0]===0xfe&&payload[1]===0xff?'utf-16be':encoding;
     const value=new TextDecoder(label).decode(payload).split(String.fromCharCode(0),1)[0].trim().slice(0,160);
     if(key==='TIT2'||key==='TT2')name=value; else artist=value;
    }
   }
   i+=frameHeader+length;
  }
 }
 if(end>=128&&text(end-128,3)==='TAG'){
  name||=text(end-125,30).split(String.fromCharCode(0),1)[0].trim();
  artist||=text(end-95,30).split(String.fromCharCode(0),1)[0].trim();
  end-=128;
 }
 let duration=0,frames=0;
 for(let i=start;i<end;){
  if(i+4>end||bytes[i]!==255||(bytes[i+1]&230)!==226)throw Error('MUSIC_INVALID_MP3');
  const version=(bytes[i+1]>>3)&3, bitrateIndex=bytes[i+2]>>4, sampleIndex=(bytes[i+2]>>2)&3;
  const rate=sampleRates[sampleIndex]/(version===3?1:version===2?2:4);
  const bitrate=(version===3?rates1:rates2)[bitrateIndex];
  if(version===1||!rate||!bitrate)throw Error('MUSIC_INVALID_MP3');
  const length=Math.floor((version===3?144:72)*1000*bitrate/rate)+((bytes[i+2]>>1)&1);
  if(i+length>end)throw Error('MUSIC_INVALID_MP3');
  duration+=(version===3?1152:576)/rate;
  i+=length;frames++;
 }
 if(frames<2)throw Error('MUSIC_INVALID_MP3');
 return {name,artist,duration_ms:Math.round(1000*duration)};
}
