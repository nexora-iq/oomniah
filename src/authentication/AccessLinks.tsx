import {Link} from 'react-router-dom';
import type {AuthorityContext} from '../authority/api';
import {hasAdminWorkspace} from '../authority/client';
export default function AccessLinks({context}:{context:AuthorityContext}){const sales=hasAdminWorkspace(context);return <nav className="auth-access-links" dir="rtl" aria-label="مساحات الحساب"><Link to="/auth/security">أمان الحساب والجلسات</Link>{hasAdminWorkspace(context)&&<Link to={context.owner?'/control/platform/overview':'/control/platform'}>OOMNIA Admin</Link>}{sales&&<Link to="/workspace/sales/overview">OOMNIA Sales</Link>}{context.authentication.kind==='agent'&&<Link to="/workspace/agent/overview">مساحة الوكيل</Link>}</nav>;}
