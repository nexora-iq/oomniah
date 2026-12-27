import {useEffect,useState,type RefObject} from 'react';
import {supabase} from '../supabase';
import BrandEntrance from '../brand/BrandEntrance';
import type {BrandTone} from '../brand/assets';
import {consumeWelcome,readWelcome} from '../agent-workspace/welcome';

export default function AdminWelcome({user,target,tone}:{user:string;target:RefObject<HTMLElement|null>;tone:BrandTone}){
 const [active,setActive]=useState(()=>readWelcome(user)),[name,setName]=useState('');
 useEffect(()=>{
  if(!active)return;
  const abort=new AbortController();
  void supabase.from('profiles').select('full_name,fullname').eq('id',user).abortSignal(abort.signal).maybeSingle().then(({data})=>{
   if(!abort.signal.aborted&&data)setName(data.full_name?.trim()||data.fullname?.trim()||'');
  });
  return()=>abort.abort();
 },[active,user]);
 return active?<BrandEntrance kind="owner" target={target} tone={tone} title={name?'أهلاً، '+name:'أهلاً بعودتك'}
  description="أهلاً بعودتك إلى أمنية" onDone={()=>{consumeWelcome(user);setActive(false);}}/>:null;
}
