import {useState} from 'react';
import type {RuntimeAssets} from '../theme-management/runtimeSlots';
import './opening-assets.css';

function OpeningImage({src,slot,preview}:{src:string;slot:string;preview:boolean}){
 const [failed,setFailed]=useState(false);
 if(failed)return preview?<span className="theme-slot-warning" role="status">تعذّر تحميل أصل المعاينة. يُعرض التصميم الأصلي.</span>:null;
 return <img className={'theme-slot-'+slot} src={src} alt="" referrerPolicy="no-referrer" onError={()=>setFailed(true)} />;
}

export default function OpeningAssets({assets,preview=false}:{assets?:RuntimeAssets;preview?:boolean}){
 return <>
  {assets?.background&&<OpeningImage key={assets.background} src={assets.background} slot="background" preview={preview}/>}
  {assets?.decoration&&<OpeningImage key={assets.decoration} src={assets.decoration} slot="decoration" preview={preview}/>}
  {preview&&(assets?.preview||assets?.cover)&&<OpeningImage key={assets.preview||assets.cover} src={(assets.preview||assets.cover)!} slot="preview" preview/>}
 </>;
}
