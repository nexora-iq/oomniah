import {useEffect,useState} from 'react';
import {intentStore} from '../issuance/intentStore';

export type AttemptState='committed'|'retired'|'unknown';
export type AttemptAction='read'|'retire';
type Pending={id:string;operation:string};

export function useFinancialAttempt(scope:string|undefined){
 const [snapshot,setSnapshot]=useState<{scope:string;pending:Pending|null}>();
 function store(){
  if(!scope)throw Error('تعذر تحديد الحساب. حدّث الصلاحيات أولاً.');
  return intentStore(sessionStorage,'oomniah:financial-attempt:'+scope);
 }
 function read():Pending|null{
  const row=store().read();
  if(!row)return null;
  if(!row.operation||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(row.id))
   throw Error('تعذر قراءة معرّف المحاولة السابقة. راجع سجل العمليات قبل محاولة أخرى.');
  return {id:row.id,operation:row.operation};
 }
 useEffect(()=>{
  if(!scope)return;
  try{
   const row=intentStore(sessionStorage,'oomniah:financial-attempt:'+scope).read();
   setSnapshot({scope,pending:row?.operation?{id:row.id,operation:row.operation}:null});
  }catch{/* A new command still requires working storage and a usable key. */}
 },[scope]);
 return {
  pending:scope===snapshot?.scope?snapshot?.pending:null,
  read,
  async begin(operation:string,input:Record<string,unknown>,key:string=crypto.randomUUID()){
   const id=await store().save(key,{operation,...input},operation);
   if(scope)setSnapshot({scope,pending:{id,operation}});
   return id;
  },
  clear(){store().clear();if(scope)setSnapshot({scope,pending:null});},
 };
}
