export const PRIVATE_BUCKET = 'agent_identity_private_v1';
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export function token(): string { return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''); }
export async function digest(value: string | Uint8Array): Promise<string> {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(bytes))),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function keyedHash(key: string,value: string) {
  if (key.length<32) throw new Error('SERVER_CONFIGURATION_REQUIRED');
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
}
const b64=(a:Uint8Array)=>btoa(String.fromCharCode(...a));
const unb64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export type Sealed = { version:1; iv:string; ciphertext:string };
export async function seal(keyBase64:string,value:unknown,context:string):Promise<Sealed> {
  const raw=unb64(keyBase64);if(raw.length!==32)throw new Error('SERVER_CONFIGURATION_REQUIRED');
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt']);const iv=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(context)},key,new TextEncoder().encode(JSON.stringify(value)));
  return {version:1,iv:b64(iv),ciphertext:b64(new Uint8Array(ciphertext))};
}
export async function unseal(keyBase64:string,value:Sealed,context:string):Promise<any> {
  if(value.version!==1)throw new Error('INVALID_ENVELOPE');
  const key=await crypto.subtle.importKey('raw',unb64(keyBase64),'AES-GCM',false,['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(value.iv),additionalData:new TextEncoder().encode(context)},key,unb64(value.ciphertext))));
}
export async function readBounded(request:Request,max:number):Promise<Uint8Array> {
  const reader=request.body?.getReader();if(!reader)return new Uint8Array();const chunks:Uint8Array[]=[];let size=0;
  try { while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)throw new Error('BODY_TOO_LARGE');chunks.push(value);} }
  catch(e){await reader.cancel().catch(()=>{});throw e;}
  const result=new Uint8Array(size);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length;}return result;
}
function crc32(bytes:Uint8Array){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}

/** Decode PNG container + bounded zlib scanlines, verify CRC, strip ancillary
 * metadata. JPEG is converted to PNG in the browser, then fully checked here.
 * This checks a file, NEVER proves the identity depicted in that file. */
export async function validateDocument(bytes:Uint8Array,mime:string):Promise<Uint8Array> {
  if(bytes.length<45||bytes.length>MAX_DOCUMENT_BYTES||mime!=='image/png'||
    ![137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b))throw new Error('INVALID_DOCUMENT');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);const kept:Uint8Array[]=[bytes.slice(0,8)], compressed:Uint8Array[]=[];
  let offset=8,width=0,height=0,channels=0,ended=false,sawData=false;
  while(offset+12<=bytes.length){
    const length=view.getUint32(offset);if(length>MAX_DOCUMENT_BYTES||offset+length+12>bytes.length)throw new Error('INVALID_DOCUMENT');
    const kind=new TextDecoder().decode(bytes.slice(offset+4,offset+8)),data=bytes.slice(offset+8,offset+8+length);
    if(crc32(bytes.slice(offset+4,offset+8+length))!==view.getUint32(offset+8+length))throw new Error('INVALID_DOCUMENT');
    if(kind==='IHDR'){
      if(offset!==8||length!==13)throw new Error('INVALID_DOCUMENT');width=view.getUint32(offset+8);height=view.getUint32(offset+12);
      channels=({0:1,2:3,6:4} as Record<number,number>)[data[9]];
      if(!width||!height||width*height>8000000||data[8]!==8||!channels||data[10]!==0||data[11]!==0||data[12]!==0)throw new Error('UNSUPPORTED_DOCUMENT_IMAGE');
    }else if(kind==='IDAT'){sawData=true;compressed.push(data);}
    else if(kind==='IEND'){if(length||!sawData)throw new Error('INVALID_DOCUMENT');ended=true;}
    else if(kind==='acTL'||(kind.charCodeAt(0)&32)===0)throw new Error('UNSUPPORTED_DOCUMENT_IMAGE');
    if(['IHDR','IDAT','IEND'].includes(kind))kept.push(bytes.slice(offset,offset+length+12));
    offset+=length+12;if(ended)break;
  }
  if(!ended||offset!==bytes.length||!width)throw new Error('INVALID_DOCUMENT');
  const stream=new Blob(compressed.map(b=>new Uint8Array(b))).stream().pipeThrough(new DecompressionStream('deflate'));
  const reader=stream.getReader();const rowSize=1+width*channels,expected=rowSize*height;let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;if(total+value.length>expected)throw new Error('DOCUMENT_DECOMPRESSION_LIMIT');
    for(let i=0;i<value.length;i++)if((total+i)%rowSize===0&&value[i]>4)throw new Error('INVALID_DOCUMENT');total+=value.length;}}
  catch(e){await reader.cancel().catch(()=>{});throw e;}
  if(total!==expected)throw new Error('INVALID_DOCUMENT');
  const normalized=new Uint8Array(kept.reduce((n,b)=>n+b.length,0));let position=0;for(const b of kept){normalized.set(b,position);position+=b.length;}return normalized;
}
