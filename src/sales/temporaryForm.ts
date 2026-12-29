import type {DirectPhoto} from '../operations/DirectPhotos';

type Photo=Pick<DirectPhoto,'id'|'name'|'body'>;
type Entry<T>={content:T;batch:string;mediaKey?:string;photoCount:number};
const database='oomniah-sales-form-media';
const store='media';
function databaseRequest<T>(mode:IDBTransactionMode,operation:(storage:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open(database,1);
  open.onupgradeneeded=()=>open.result.createObjectStore(store);
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result;
   const transaction=db.transaction(store,mode);
   const request=operation(transaction.objectStore(store));
   transaction.oncomplete=()=>{db.close();resolve(request.result);};
   transaction.onabort=()=>{db.close();reject(transaction.error??request.error);};
  };
 });
}

// Text stays in this account and tab. Binary data stays on this private origin and
// is addressed only by the random key recorded for the currently visible form.
export function temporaryForm<T>(key:string){
 const storageKey='oomniah:sales:temporary:'+key;
 const read=():Entry<T>|undefined=>{
  try{return JSON.parse(sessionStorage.getItem(storageKey)??'null')??undefined;}catch{return undefined;}
 };
 return {
  read,
  save(content:T,batch:string,photos:DirectPhoto[]){
   const previous=read();
   const mediaKey=photos.length?batch:undefined;
   sessionStorage.setItem(storageKey,JSON.stringify({content,batch,mediaKey,photoCount:photos.length}));
   return previous?.mediaKey&&previous.mediaKey!==mediaKey?
    databaseRequest('readwrite',storage=>storage.delete(previous.mediaKey!)):Promise.resolve();
  },
  savePhotos(batch:string,photos:DirectPhoto[]){
   const files:Photo[]=photos.map(({id,name,body})=>({id,name,body}));
   if(!files.length)return databaseRequest('readwrite',storage=>storage.delete(batch));
   return databaseRequest('readwrite',storage=>storage.put(files,batch));
  },
  async loadPhotos(entry:Entry<T>){
   if(!entry.mediaKey)return [];
   const photos=await databaseRequest<Photo[]|undefined>('readonly',storage=>storage.get(entry.mediaKey!));
   if(!photos||photos.length!==entry.photoCount||photos.some(photo=>!photo.body))throw Error('تعذّر استعادة كل الصور المؤقتة. بقيت بقية الحقول محفوظة.');
   return photos.map(photo=>({...photo,preview:URL.createObjectURL(photo.body!)}));
  },
  clear(){
   const previous=read();
   sessionStorage.removeItem(storageKey);
   return previous?.mediaKey?databaseRequest('readwrite',storage=>storage.delete(previous.mediaKey!)):Promise.resolve();
  },
 };
}
