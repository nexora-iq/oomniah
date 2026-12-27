// No recipient/content/payment facts: only scoped opaque UUID + input digest.
export function intentStore(storage:Storage,key:string){
 return{
  read(){const value=storage.getItem(key);return value?JSON.parse(value) as{id:string;hash:string;barcode:boolean;operation?:string;delivered?:boolean}:null;},
  async save(id:string,input:Record<string,unknown>,operation?:string){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(Object.fromEntries(Object.entries(input).sort(([a],[b])=>a.localeCompare(b))))))),b=>b.toString(16).padStart(2,'0')).join('');const old=this.read();if(old&&old.hash!==hash)throw Error('يوجد طلب غير محسوم. تحقق من سجل الطلب السابق قبل إنشاء هدية مختلفة.');const record={id:old?.id||id,hash,barcode:input.with_barcode===true,...(operation&&{operation})};storage.setItem(key,JSON.stringify(record));return record.id;},
  clear(){storage.removeItem(key);},
  markDelivered(){const current=this.read();if(current)storage.setItem(key,JSON.stringify({...current,delivered:true}));},
 };
}
