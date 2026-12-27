import {Link} from 'react-router-dom';
import {ArrowLeft} from 'lucide-react';
import {retryWebsitePublication,usePublicSite} from '../../website-cms/publicSite';
import {SiteMetadata} from '../../website-cms/presentation';
import InvitationTiles from './InvitationTiles';
import {useOfficialCatalog} from './officialCatalog';
import {publicInvitationCollections} from './invitationModel';
import {CatalogState,ShellHeading} from './storefront';

export default function Invitations(){
 const {content,publicationStatus}=usePublicSite(),shop=useOfficialCatalog();
 const rows=publicationStatus==='ready'?publicInvitationCollections(content.editorial?.collections,shop.catalog?.themes??[]):[];
 return <div className="of-inner of-wrap of-invitations-page">
  <SiteMetadata detail={{title:'الدعوات الإلكترونية | أمنية',description:'استكشف الدعوات الإلكترونية المتاحة في كتالوج أمنية.',indexable:rows.length>0}}/>
  <ShellHeading title="الدعوات الإلكترونية" description="دعوات للأعراس والمناسبات، من أول إعلانٍ عن الفرح."/>
  <CatalogState shop={shop} word="الدعوات"/>
  {publicationStatus==='failed'&&<p role="alert">تعذّر عرض الدعوات. <button type="button" className="of-text" onClick={retryWebsitePublication}>إعادة المحاولة</button></p>}
  {rows.length?<InvitationTiles collections={rows}/>:publicationStatus==='ready'&&!shop.loading&&!shop.error&&<div className="of-feedback"><p>لا توجد دعوات متاحة للطلب حالياً.</p><Link className="of-button" to="/themes">استكشف الهدايا <ArrowLeft size={18}/></Link></div>}
 </div>;
}
