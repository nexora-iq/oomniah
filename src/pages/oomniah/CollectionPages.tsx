import AdminSelect from '../../admin-experience/AdminSelect';
import {useState,type ReactNode} from 'react';
import {Link,useParams} from 'react-router-dom';
import {ArrowLeft,ArrowUpLeft,Gift,Heart,Mail,MoonStar,PartyPopper,Sparkles} from 'lucide-react';
import {collectionArtwork,collectionIndex,collectionPath,collectionThemeIds,defaultCollections,publicCollections,type Collection,type Group} from '../../website-cms/collections';
import {assetUrl} from '../../website-cms/assets';
import {retryWebsitePublication,usePublicSite} from '../../website-cms/publicSite';
import {SiteMetadata} from '../../website-cms/presentation';
import {CatalogState,ShellHeading,ThemeCards} from './storefront';
import {useOfficialCatalog,type OfficialCatalogState} from './officialCatalog';
import CollectionDirectory from './CollectionDirectory';
import {CollectionArt} from './CollectionArt';
import './collections.css';

const motifs={letters:Heart,reconcile:Mail,surprise:Gift,ceremony:Sparkles,holidays:MoonStar,birthday:PartyPopper};

function CollectionExperience({collection,group,shop,children,preview=false}:{collection:Collection;group?:Group;shop:OfficialCatalogState;children?:ReactNode;preview?:boolean}){
 const item=group??collection,pattern=item.pattern,Icon=motifs[pattern];
 const ids=group?group.themes:collectionThemeIds(collection);
 const available=new Map(shop.catalog?.themes.filter(theme=>theme.available).map(theme=>[theme.id,theme])??[]);
 const themes=ids.flatMap(id=>available.get(id)??[]);
 const cta=collection.cta||'تواصل لإتمام الطلب';
 const artCollection=group&&group.pattern!==collection.pattern?{...collection,image:'',alt:''}:collection;
 return <article className="of-collection-experience" data-pattern={pattern} data-palette={group?.palette??collection.palette} data-collection={collection.slug}>
  <header className="of-collection-hero">
   <div className="of-collection-copy"><span className="of-collection-emblem" aria-hidden="true"><Icon size={23} strokeWidth={1.5}/></span>
    {group&&<p className="of-collection-parent">{collection.title}</p>}
    <h1>{item.title}</h1><p className="of-collection-desc">{item.description}</p>
    {!preview&&themes.length>0&&<div className="of-actions"><a className="of-button" href="#collection-themes">استكشف الهدايا <ArrowLeft size={17}/></a><Link className="of-button of-button-outline" to="/contact">{cta} <ArrowUpLeft size={16}/></Link></div>}
   </div>
   <figure className="of-collection-figure"><CollectionArt key={artCollection.image+pattern} collection={artCollection} pattern={pattern} eager/></figure>
   {pattern==='ceremony'&&<span className="of-collection-rule" aria-hidden="true"/>}
  </header>
  {children}
  <section id={preview?undefined:'collection-themes'} className="of-collection-shelf">
   <h2>هدايا هذه المجموعة</h2>
   {themes.length?<ThemeCards themes={themes} plans={shop.catalog?.plans??[]}/>:<div className="of-collection-empty"><Icon aria-hidden="true" size={25}/><p>لا توجد هدايا متاحة لهذه المجموعة حالياً.</p></div>}
  </section>
 </article>;
}

export default function CollectionPage(){
 const {collectionKey,groupKey}=useParams(),{content,publicationStatus}=usePublicSite(),shop=useOfficialCatalog();
 const collections=publicationStatus==='ready'?publicCollections(content.editorial?.collections,shop.catalog?.themes??[]):[];
 const collection=collections.find(item=>item.slug===collectionKey);
 const group=groupKey?collection?.groups.find(item=>item.slug===groupKey):undefined;
 const valid=!!collection&&(!groupKey||!!group);
 const selected=group??collection;
 const cover=valid&&selected&&collection&&selected.pattern===collection.pattern?assetUrl(collection.image):undefined;
 const detail=(!collectionKey?{title:'مجموعات المناسبات | أمنية',description:'تصفّح مجموعات الهدايا الرقمية حسب المناسبة.',indexable:collections.length>0}:
  valid&&selected?{title:selected.title+' | أمنية',description:selected.description,indexable:true,image:cover||collectionArtwork[selected.pattern],imageType:cover?'image/png':'image/webp'}:
  {title:'المجموعة غير متاحة | أمنية',description:'تصفّح مجموعات أمنية المتاحة.',indexable:false});
 return <div className="of-wrap of-inner of-collection-page"><SiteMetadata detail={detail}/>
  <nav aria-label="مسار المجموعات" className="of-collection-breadcrumb"><Link to="/themes">الهدايا</Link>
   {collectionKey&&<Link to={collectionIndex}>مجموعات المناسبات</Link>}
   {valid&&group&&collection&&<Link to={collectionPath(collection.slug)}>{collection.title}</Link>}
  </nav>
  <CatalogState shop={shop} word="مجموعات المناسبات"/>
  {publicationStatus!=='ready'?<div role="status" className="of-feedback">{publicationStatus==='failed'?<>
   تعذّر عرض المجموعات. <button type="button" className="of-text" onClick={retryWebsitePublication}>إعادة المحاولة</button>
  </>:'جارٍ تحميل المجموعات…'} <Link to="/themes">استكشف الهدايا</Link></div>:
  !collectionKey?<><ShellHeading title="مجموعات المناسبات" description="اختر المناسبة واكتشف الهدايا المتاحة."/>
   {!shop.loading&&!shop.error&&<CollectionDirectory themes={shop.catalog?.themes??[]} index/>}</>:
   valid&&collection?<CollectionExperience collection={collection} group={group} shop={shop}>
    {!!collection.groups.length&&<nav className="of-collection-groups" aria-label="أنواع المناسبة">
     <Link to={collectionPath(collection.slug)} aria-current={!group?'page':undefined}>كل الهدايا</Link>
     {collection.groups.map(row=><Link data-pattern={row.pattern} key={row.slug} aria-current={row.slug===group?.slug?'page':undefined} to={collectionPath(collection.slug,row.slug)}>{row.title}</Link>)}
    </nav>}
   </CollectionExperience>:!shop.loading&&!shop.error&&<ShellHeading title="هذه المجموعة غير متاحة حالياً">
    <Link className="of-button" to={collectionIndex}>عرض المجموعات المتاحة</Link>
   </ShellHeading>}
 </div>;
}

export function CollectionPreview(){
 const {content}=usePublicSite(),shop=useOfficialCatalog();
 const collections=content.editorial?.collections??defaultCollections(shop.catalog?.themes??[]);
 const [selected,setSelected]=useState(''),[sub,setSub]=useState('');
 const collection=collections.find(row=>row.slug===selected)??collections[0];
 const group=collection?.groups.find(row=>row.slug===sub);
 if(!collection)return <p>لا توجد مجموعات في المسودة.</p>;
 return <div className="of-site of-collection-preview" dir="rtl">
  <label>المجموعة<AdminSelect value={collection.slug} onChange={e=>{setSelected(e.target.value);setSub('');}}>
   {collections.map(row=><option value={row.slug} key={row.slug}>{row.title||row.slug}</option>)}
  </AdminSelect></label>
  <label>نوع المناسبة<AdminSelect value={group?.slug??''} onChange={e=>setSub(e.target.value)}>
   <option value="">المجموعة الرئيسية</option>{collection.groups.map(row=><option key={row.slug} value={row.slug}>{row.title||row.slug}</option>)}
  </AdminSelect></label>
  <CollectionExperience collection={collection} group={group} shop={shop} preview/>
 </div>;
}
