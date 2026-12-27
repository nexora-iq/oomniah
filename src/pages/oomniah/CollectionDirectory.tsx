import {useId} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft} from 'lucide-react';
import {collectionIndex,collectionPath,collectionThemeIds,publicCollections} from '../../website-cms/collections';
import {usePublicSite} from '../../website-cms/publicSite';
import type {CatalogTheme} from '../../pricing/catalog';
import {CollectionArt} from './CollectionArt';
import './collections.css';

export default function CollectionDirectory({themes,index=false}:{themes:CatalogTheme[];index?:boolean}){
 const {content,version,publicationStatus}=usePublicSite(),heading=useId();
 if(version!=='draft'&&publicationStatus!=='ready')return null;
 const collections=publicCollections(content.editorial?.collections,themes);
 if(!collections.length)return index?<p className="of-feedback">لا توجد مجموعات متاحة حالياً. <Link to="/themes">عرض كتالوج الثيمات</Link></p>:null;
 return <section className="of-collection-directory" aria-labelledby={index?undefined:heading} aria-label={index?'المجموعات المتاحة':undefined}>
  {!index&&<header className="of-collection-directory-title"><h2 id={heading}>مجموعات المناسبات</h2><Link className="of-text" to={collectionIndex}>كل المجموعات <ArrowLeft size={16}/></Link></header>}
  <div className="of-collection-tiles">{collections.map(collection=><Link to={collectionPath(collection.slug)} key={collection.slug}
   className="of-collection-tile" data-pattern={collection.pattern} data-palette={collection.palette} data-collection={collection.slug}>
   <CollectionArt collection={collection} pattern={collection.pattern}/>
   <div><h3>{collection.title}</h3><p>{collection.description}</p><span>{collectionThemeIds(collection).length.toLocaleString('ar-IQ')} من الثيمات المتاحة <ArrowLeft size={15}/></span></div>
  </Link>)}</div>
  {version==='draft'&&<p>تُعاين المجموعات الفارغة والمخفية من خيار «مجموعات المناسبات» في لوحة المعاينة.</p>}
 </section>;
}
