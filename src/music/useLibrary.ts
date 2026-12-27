import {useEffect,useState} from 'react';
import {musicRpc,type Library} from './api';

export function useLibrary(open:boolean,params:{q:string;category:string;status:string;sort:string;offset:number},revision=0){
 const {q,category,status,sort,offset}=params;
 const [data,setData]=useState<Library>();
 const [state,setState]=useState({loading:true,error:''});
 useEffect(()=>{
  if(!open)return;
  const abort=new AbortController();
  const timer=setTimeout(()=>{
   setState({loading:true,error:''});
   void musicRpc<Library>('list',{q,category,status,sort,offset},AbortSignal.any([abort.signal,AbortSignal.timeout(10000)])).then(result=>{
    if(!abort.signal.aborted){setData(result);setState({loading:false,error:''});}
   }).catch((e:Error)=>{if(!abort.signal.aborted)setState({loading:false,error:e.message});});
  },q?180:0);
  return()=>{clearTimeout(timer);abort.abort();};
 },[open,q,category,status,sort,offset,revision]);
 return {data,...state};
}

