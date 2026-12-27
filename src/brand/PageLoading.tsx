import {Component,type ReactNode} from 'react';
import {useLocation} from 'react-router-dom';
import BrandLogo from './BrandLogo';
import AccessIssue from '../authority/AccessIssue';

function surface(path:string){
 if(/^\/gift-fill\/?$/.test(path))return 'التعبئة';
 if(/^\/(control|master-dashboard)(\/|$)/.test(path))return 'لوحة الإدارة';
 if(/^\/(workspace\/agent|agent|branch)(\/|$)/.test(path))return 'مساحة الوكيل';
 if(/^\/workspace\/sales(\/|$)/.test(path))return 'مساحة المبيعات';
 if(/^\/(auth|account|staff)(\/|$)/.test(path))return 'الحساب';
 return 'الصفحة';
}

export default function PageLoading(){
 const {pathname}=useLocation();
 return <div data-page-loading="" className="om-page-loading" role="status" aria-label={'جارٍ تحميل '+surface(pathname)}/>;
}

type LoadBoundaryProps={pathname:string;children:ReactNode};
type LoadBoundaryState={path:string;failed:boolean};
class LoadErrorBoundary extends Component<LoadBoundaryProps,LoadBoundaryState>{
 state={path:this.props.pathname,failed:false};
 static getDerivedStateFromProps({pathname}:LoadBoundaryProps,{path}:LoadBoundaryState){
  return pathname!==path?{path:pathname,failed:false}:null;
 }
 static getDerivedStateFromError(){return {failed:true};}
 render(){
  if(!this.state.failed)return this.props.children;
  if(/^\/(control|workspace|agent)(\/|$)/.test(this.props.pathname))return <AccessIssue title={'تعذّر تحميل '+surface(this.props.pathname)} description="أعد المحاولة لاستعادة الصفحة." retryLabel="إعادة المحاولة" retry={()=>location.reload()}/>;
  return <main className="om-page-loading" dir="rtl">
   <BrandLogo kind="mark" width={92} height={50}/>
   <p role="alert">تعذّر تحميل {surface(this.props.pathname)}.</p>
   <button type="button" onClick={()=>location.reload()}>إعادة المحاولة</button>
  </main>;
 }
}

export function PageLoadBoundary({children}:{children:ReactNode}){
 const {pathname}=useLocation();
 return <LoadErrorBoundary pathname={pathname}>{children}</LoadErrorBoundary>;
}
