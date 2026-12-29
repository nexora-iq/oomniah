import {Component,type ReactNode} from 'react';
import {Link,useLocation} from 'react-router-dom';
import BrandLogo from './BrandLogo';
import AccessIssue from '../authority/AccessIssue';

function surface(path:string){
 if(/^\/gift-fill\/?$/.test(path))return 'التعبئة';
 if(/^\/gift-edit\/?$/.test(path))return 'تعديل الهدية';
 if(/^\/(control|master-dashboard)(\/|$)/.test(path))return 'لوحة الإدارة';
 if(/^\/(workspace\/agent|agent|branch)(\/|$)/.test(path))return 'مساحة الوكيل';
 if(/^\/workspace\/sales(\/|$)/.test(path))return 'مساحة المبيعات';
 if(/^\/(auth|account|staff)(\/|$)/.test(path))return 'الحساب';
 return 'الصفحة';
}

export default function PageLoading(){
 const {pathname}=useLocation();
 if(/^\/workspace\/sales(?:\/|$)/.test(pathname)){
  return <div className="om-page-loading" role="status" dir="rtl">
   <BrandLogo kind="mark" width={92} height={50}/>
   <span>جارٍ تحميل مساحة المبيعات…</span>
  </div>;
 }
 return <div data-page-loading="" className="om-page-loading" role="status" aria-label={'جارٍ تحميل '+surface(pathname)}/>;
}

type LoadBoundaryProps={pathname:string;children:ReactNode};
type LoadBoundaryState={path:string;failed:boolean;diagnostic?:string};

function salesLoadDiagnostic(error:unknown){
 if(!(error instanceof Error))return 'SLS-RUNTIME';
 const {message,name}=error;
 if(name==='TimeoutError')return 'SLS-TIMEOUT';
 const asset=message.match(/\/assets\/([\w-]{1,100}\.(?:m?js|css))\b/i)?.[1];
 if(/dynamically imported|importing a module|Loading chunk|preload|module script/i.test(message))return asset?'SLS-ASSET '+asset:'SLS-ASSET';
 if(name==='RangeError'&&/date|time/i.test(message))return 'SLS-DATE';
 if(name==='SecurityError'||/sessionStorage|localStorage/i.test(message))return 'SLS-STORAGE';
 const method=message.match(/\b([\w.]{1,40}) is not a function\b/)?.[1];
 if(method)return 'SLS-METHOD '+method;
 const property=message.match(/Cannot read properties of (?:null|undefined) \(reading '([\w]{1,40})'\)/)?.[1];
 if(property)return 'SLS-DATA '+property;
 if(name==='ReferenceError')return 'SLS-REFERENCE';
 return 'SLS-RUNTIME';
}

class LoadErrorBoundary extends Component<LoadBoundaryProps,LoadBoundaryState>{
 state:LoadBoundaryState={path:this.props.pathname,failed:false};
 static getDerivedStateFromProps({pathname}:LoadBoundaryProps,{path}:LoadBoundaryState){
  return pathname!==path?{path:pathname,failed:false,diagnostic:undefined}:null;
 }
 static getDerivedStateFromError(error:unknown){return {failed:true,diagnostic:salesLoadDiagnostic(error)};}
 render(){
  if(!this.state.failed)return this.props.children;
  if(/^\/workspace\/sales(?:\/|$)/.test(this.props.pathname)){
   const canOpenDrafts=this.props.pathname!=='/workspace/sales/drafts';
   return <AccessIssue title="تعذّر تحميل مساحة المبيعات" description={<>أعد المحاولة لاستعادة الصفحة. رمز الفحص <code dir="ltr">{this.state.diagnostic}</code></>}
    retryLabel="إعادة المحاولة" retry={()=>location.reload()}>
    {canOpenDrafts&&<Link reloadDocument to="/workspace/sales/drafts" className="om-access-secondary">فتح المسودات</Link>}
   </AccessIssue>;
  }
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
