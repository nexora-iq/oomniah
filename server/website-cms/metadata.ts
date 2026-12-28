import {collectionArtwork,matchCollectionRoute,publicCollections,type Collection} from '../../src/website-cms/collections.ts';
import {anonymousReviewer,reviewsHeading,type publicReviews} from '../../src/website-cms/reviews.ts';

type EditorialMetadata={title:string;description:string;image?:string;imageType?:string;imageWidth?:number;imageHeight?:number;imageAlt?:string;indexable?:boolean;shareTitle?:string;shareDescription?:string;shareUrl?:string;structured?:unknown[]};
type PublicTheme={id:string;slug:string;available:boolean};
export function collectionMetadata(path:string,site:unknown,catalog:unknown,origin:string,assetOrigin?:string):EditorialMetadata|null{
 const route=matchCollectionRoute(path);
 if(!route)return null;
 const content=(site as {content?:{editorial?:{collections?:Collection[]}}}|null)?.content;
 const themes=(catalog as {themes?:PublicTheme[]}|null)?.themes;
 const choices=publicCollections(content?.editorial?.collections,Array.isArray(themes)?themes:[]);
 if(!route.collection)return {title:'مجموعات المناسبات | أمنية',description:'تصفّح مجموعات الهدايا الرقمية حسب المناسبة.',indexable:choices.length>0};
 const group=choices.find(item=>item.slug===route.collection);
 const selected=route.group?group?.groups.find(item=>item.slug===route.group):group;
 if(!selected||!group)return {title:'المجموعة غير متاحة | أمنية',description:'تصفّح المجموعات المتاحة في كتالوج أمنية.',indexable:false};
 const custom=selected.pattern===group.pattern&&assetOrigin&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(group.image);
 return {title:selected.title+' | أمنية',description:selected.description,indexable:true,
  image:custom?new URL('/functions/v1/website-assets/image?id='+group.image,assetOrigin).href:new URL(collectionArtwork[selected.pattern],origin).href,
  imageType:custom?'image/png':'image/webp'};
}

export {websiteMetadata,siteMetadataRoutes} from '../../src/website-cms/metadata.ts';

const escape=(raw:string)=>raw.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));

type PageCopy={heading:string;description:string;body?:string;links:{href:string;label:string}[];reviews?:ReturnType<typeof publicReviews>};
export function applyWebsiteMetadata(html:string,site:EditorialMetadata,pageUrl:string,privateGift=false,copy?:PageCopy){
 const data=site.structured?.map(item=>'<script type="application/ld+json" data-oomnia-seo>'+JSON.stringify(item).replaceAll('<','\\u003c')+'</script>').join('')??'';
 const document=html.replace(/<head>([\s\S]*?)<\/head>/i,(_,old:string)=>{
  const fields:Record<string,string>={title:site.title,'og:site_name':'أمنية | OOMNIA','og:locale':'ar_IQ','og:title':site.shareTitle||site.title,'twitter:title':site.shareTitle||site.title,
   description:site.description,'og:description':site.shareDescription||site.description,'twitter:description':site.shareDescription||site.description,
  };
  if(privateGift)fields.robots='noindex, nofollow, noarchive';
  else{fields['og:url']=pageUrl;fields['twitter:url']=pageUrl;if(site.indexable!==undefined)fields.robots=site.indexable?'index, follow':'noindex, follow';}
  if(site.shareUrl){fields['og:url']=site.shareUrl;fields['twitter:url']=site.shareUrl;}
  if(site.image){
   fields['og:image']=site.image;fields['og:image:secure_url']=site.image;fields['og:image:type']=site.imageType??'image/png';fields['twitter:image']=site.image;
   fields['twitter:card']='summary_large_image';
   if(site.imageWidth&&site.imageHeight){
    fields['og:image:width']=String(site.imageWidth);fields['og:image:height']=String(site.imageHeight);
   }
   if(site.imageAlt){fields['og:image:alt']=site.imageAlt;fields['twitter:image:alt']=site.imageAlt;}
  }
  const head=old.replace(/<title>[^<]*<\/title>/i,'').replace(/<link\s+rel="canonical"[^>]*>/gi,'')
   .replace(/<meta\s+(?:name|property)="([^"]+)"[^>]*>/gi,(tag:string,field:string)=>
    field==='keywords'||Object.hasOwn(fields,field)||site.image&&['og:image:width','og:image:height','og:image:alt'].includes(field)||
     privateGift&&(['og:url','twitter:url'].includes(field)||!site.image&&/^(?:og|twitter):image(?::|$)/.test(field))?'':tag);
  return '<head>'+head+'<title>'+escape(site.title)+'</title>'+
   (privateGift?'':'<link rel="canonical" href="'+escape(pageUrl)+'">')+
   Object.entries(fields).map(([field,value])=>'<meta '+(field.startsWith('og:')?'property':'name')+'="'+field+'" content="'+escape(value)+'">').join('')+
   data+'</head>';
 });
 return copy?document.replace('<!-- oomniaseo -->',()=>
  '<noscript><section data-site-shell class="om-site-shell" dir="rtl"><h1>'+escape(copy.heading)+'</h1><p>'+escape(copy.description)+'</p>'+
  (copy.body?'<p>'+escape(copy.body)+'</p>':'')+
  '<nav aria-label="روابط أمنية">'+copy.links.map(({href,label})=>'<a href="'+escape(href)+'">'+escape(label)+'</a>').join(' ')+'</nav>'+
  (copy.reviews?.length?(copy.heading===reviewsHeading?'':'<h2>'+reviewsHeading+'</h2>')+
   copy.reviews.map(row=>'<figure><blockquote>'+escape(row.quote)+'</blockquote><figcaption>'+escape(row.name||anonymousReviewer)+'</figcaption></figure>').join(''):'')+
  '</section></noscript>'):document;
}
