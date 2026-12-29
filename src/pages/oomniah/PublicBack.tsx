import {useLayoutEffect} from 'react';
import {Link,useLocation,useNavigate,useNavigationType} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';

function publicBackFallback(path:string){
 if(path.startsWith('/themes/collections/'))return '/themes/collections';
 if(path.startsWith('/themes/'))return '/themes';
 if(path.startsWith('/agents/')||path==='/agent/join'||/^(\/certificate|\/verify)\//.test(path))return '/agents';
 return '/';
}
const previous=new Map<string,string>();
let current:{key:string;path:string;index:number}|undefined;
export default function PublicBack(){
 const {pathname,key}=useLocation(),action=useNavigationType(),navigate=useNavigate();
 useLayoutEffect(()=>{
  if(current?.key===key)return;
  const index=Number(window.history.state?.idx??-1);
  if(current&&action==='PUSH'&&current.index===index-1&&current.path!==pathname)previous.set(key,current.path);
  current={key,path:pathname,index};
  if(previous.size>128)previous.delete(previous.keys().next().value!);
 },[action,key,pathname]);
 if(pathname==='/'||pathname==='/agent/join')return null;
 return <div className="of-wrap of-back-row"><Link className="of-public-back" to={publicBackFallback(pathname)} onClick={event=>{
  if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||!previous.has(key))return;
  event.preventDefault();navigate(-1);
 }}><ArrowRight size={17}/> رجوع</Link></div>;
}
