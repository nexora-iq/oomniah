import type{ReactNode}from'react';import{usePublicSite,retryWebsitePublication}from'./publicSite';
// Only the marketing router uses this boundary. Auth, Viewer, fill and workspaces are siblings.
export default function Maintenance({children}:{children:ReactNode}){const site=usePublicSite();return site.maintenance?.enabled?<main className="of-wrap of-inner" dir="rtl" aria-label="صيانة الموقع"><h1>نعود قريباً</h1><p>{site.maintenance.message}</p><p>روابط الهدايا وخدمات الحسابات مستمرة.</p><button type="button" onClick={retryWebsitePublication}>إعادة المحاولة</button></main>:children;}
