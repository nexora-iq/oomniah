import type {ReactNode,Ref} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,BriefcaseBusiness,Link2,Plus} from 'lucide-react';
import BrandLogo from '../brand/BrandLogo';

export function WorkspaceHeader({home,onHome,logoRef,children}:{
 home?:string;onHome?:()=>void;logoRef?:Ref<HTMLButtonElement>;children:ReactNode;
}){
 return <header className="aw-header"><div className="aw-header-inner">
  {home?<Link className="aw-logo" to={home} aria-label="الرئيسية"><BrandLogo alt="أمنية"/></Link>:
   <button ref={logoRef} className="aw-logo" type="button" onClick={onHome} aria-label="الرئيسية"><BrandLogo alt="أمنية"/></button>}
  <div className="aw-header-actions">{children}</div>
 </div></header>;
}

type HomeAction={description:string;target?:string;run?:()=>void;disabled?:boolean};
export function WorkspaceHomeCards({create,business,fill}:{create:HomeAction;business:HomeAction;fill?:HomeAction}){
 return <div className="aw-home-cards">{[
  {action:create,title:'إنشاء طلب جديد',Icon:Plus,primary:true},
  ...(fill?[{action:fill,title:'إنشاء رابط تعبئة',Icon:Link2,primary:false}]:[]),
  {action:business,title:'إدارة أعمالي',Icon:BriefcaseBusiness,primary:false},
 ].map(({action,title,Icon,primary})=>{
  const className='aw-home-card'+(primary?' aw-create-card':'');
  const content=<><span className="aw-big-icon"><Icon/></span><div><h2>{title}</h2><p>{action.description}</p></div><ArrowLeft/></>;
  return action.target?<Link key={title} className={className} to={action.target}>{content}</Link>:
   <button key={title} className={className} type="button" onClick={action.run} disabled={action.disabled}>{content}</button>;
 })}</div>;
}
