import {useLocation} from 'react-router-dom';
import {landingSections,type LandingSection} from './landingState';
import {usePublicSite} from '../../website-cms/publicSite';
import {publicCollections} from '../../website-cms/collections';
import {websiteSections} from '../../website-cms/layout';
import {publicInvitationCollections} from './invitationModel';
import {useOfficialCatalog} from './officialCatalog';

export const landingLinks=[
 ['home-hero','الرئيسية'],['occasions-section','المناسبات'],['themes-section','الهدايا'],
 ['invitations-section','الدعوات'],['how-to-buy-section','طريقة الطلب'],['features-section','حكايتنا'],
 ['verified-pages-section','التحقق من الحسابات'],['suggestions-section','شاركنا أمنيتك'],['official-pages-section','التواصل'],
] as const;

export function useLandingLinks(){
 const site=usePublicSite(),shop=useOfficialCatalog();
 const content=site.content,layout=websiteSections(content,{initial:!site.version,projected:site.layoutVersion===2});
 const shown=(id:string)=>layout.some(section=>section.id===id&&section.visible);
 return landingLinks.filter(([id])=>{
  if(id==='suggestions-section'||id==='home-hero')return true;
  if(id==='occasions-section')return shown(id)&&!!(shop.catalog?.categories.length||(site.publicationStatus==='ready'&&publicCollections(content.editorial?.collections,shop.catalog?.themes??[]).some(row=>row.pattern!=='ceremony')));
  if(id==='invitations-section')return shown('themes-section')&&site.publicationStatus==='ready'&&
   publicInvitationCollections(content.editorial?.collections,shop.catalog?.themes??[]).length>0;
  if(id==='themes-section')return shown(id)&&!!(shop.catalog?.themes.length||shop.loading||shop.error);
  return shown(id);
 });
}


const whiteItems=[
 ['home-hero','الرئيسية'],['themes-section','الهدايا'],['pricing-section','الأسعار'],
 ['verified-pages-section','حساباتنا'],['join-us-section','الوكلاء'],['features-section','عن أمنية'],
] as const;

export function useWhiteLanding(){
 const location=useLocation();
 const site=usePublicSite(),{content}=site;
 const layout=websiteSections(content,{initial:!site.version,projected:site.layoutVersion===2});
 const shown=(id:string)=>id==='home-hero'||layout.some(section=>section.id===id&&section.visible);
 const allowed=(id:string)=>shown(id)&&(id!=='join-us-section'||content.editorial?.portal?.visible!==false);
 function to(id:string,expand?:LandingSection){
  const next=new URLSearchParams(location.pathname==='/'?location.search:'');
  next.delete('view');next.delete('theme');
  next.delete('open');
  if(expand)next.set('view',expand);
  return '/'+(next.size?'?'+next.toString():'')+'#'+id;
 }
 const contactTo=allowed(landingSections.accounts)&&shown('official-pages-section')?to(landingSections.accounts):
  shown('official-pages-section')?to('official-pages-section'):null;
 return {links:whiteItems.filter(([id])=>allowed(id)),to,allowed,contactTo};
}
