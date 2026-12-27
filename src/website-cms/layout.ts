import type {Section,SectionId,SiteContent} from './content.ts';

const initialOrder:SectionId[]=['home-hero','themes-section','occasions-section','features-section','how-to-buy-section','pricing-section','story-ads-section','faq-section','official-pages-section','join-us-section','partners-section','pages-section','verified-pages-section','payment-section'];

export function websiteSections(content:SiteContent,options:{initial?:boolean;projected?:boolean}={}):Section[]{
 const sections=[...content.sections];
 if(!options.projected){
  const insert=(id:SectionId,anchor:SectionId,title:string,visible:boolean)=>{
   if(sections.some(s=>s.id===id))return;
   const index=sections.findIndex(s=>s.id===anchor);
   sections.splice(index<0?sections.length:index+1,0,{id,title,visible,description:'',image:'',alt:'',cta:'',target:''});
  };
  insert('occasions-section','themes-section','المناسبات',true);
  insert('partners-section','join-us-section','براندات تثق بنا وتعاونّا معها',content.editorial?.partnersVisible!==false);
 }
 if(options.initial)sections.sort((a,b)=>initialOrder.indexOf(a.id)-initialOrder.indexOf(b.id));
 return sections;
}
