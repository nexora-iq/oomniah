import type {ReactNode} from 'react';
import {FileQuestion,RefreshCw,ShieldAlert,WifiOff} from 'lucide-react';
import BrandLogo from '../brand/BrandLogo';
import {Link} from 'react-router-dom';
import './access-issue.css';

export default function AccessIssue({title,kind='access',description,children,retry,retryLabel='إعادة التحقق',retryDisabled=false}:{
 title:string;kind?:'access'|'connection'|'missing';description?:ReactNode;children?:ReactNode;retry?:()=>void;retryLabel?:string;retryDisabled?:boolean;
}){
 const Icon=kind==='connection'?WifiOff:kind==='missing'?FileQuestion:ShieldAlert;
 let appearance:string|null=null;
 try{appearance=localStorage.getItem('oomniah-admin-theme');}catch{/* System appearance remains available. */}
 return <main className="om-access-issue" data-appearance={appearance||undefined} dir="rtl">
  <div className="om-access-brand"><BrandLogo kind="mark"/><span>أمنية | OOMNIA</span></div>
  <section className="om-access-card" aria-label={title}>
   <span className="om-access-icon"><Icon size={34} aria-hidden/></span>
   <h1>{title}</h1>{description&&<p role="status">{description}</p>}
   <div className="om-access-actions">{retry&&<button type="button" className="om-access-primary" onClick={retry} disabled={retryDisabled}><RefreshCw size={18}/>{retryLabel}</button>}{children}<Link to="/" className="om-access-secondary">الموقع الرسمي</Link></div>
  </section>
 </main>;
}
