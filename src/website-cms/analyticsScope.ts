import {launchTheme} from '../theme-management/displayNames.ts';
import {previewSlug} from '../theme-management/previewPaths.ts';

const pages=new Set(['/','/themes','/themes/collections','/invitations','/prices','/how-it-works','/faq',
 '/agents','/agents/guide','/about','/contact','/privacy-policy','/terms','/agents/terms','/agents/privacy','/reviews']);

export function analyticsRoute(pathname:string){
 pathname=pathname.replace(/\/$/,'')||'/';
 const preview=previewSlug(/^\/p\/([a-z]+)$/.exec(pathname)?.[1]);
 if(preview){
  const path='/preview/'+preview;
  return {key:path,path,theme:preview,preview:true};
 }
 if(pages.has(pathname))return {key:pathname,path:pathname};
 const theme=/^\/(themes|preview)\/([a-z0-9-]+)$/.exec(pathname);
 if(theme&&launchTheme(theme[2]))return {key:pathname,path:pathname,theme:theme[2],preview:theme[1]==='preview'};
 if(/^\/themes\/collections\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(pathname))
  return {key:pathname,path:'/themes/collections'};
}
