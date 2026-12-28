import {websiteAppearance,whiteBrand,type WebsiteAppearance} from '../../src/website-cms/appearance.ts';
import {publicReviews} from '../../src/website-cms/reviews.ts';

const backgrounds:Record<WebsiteAppearance,string>={
 white:'#fff',red:'#88071b',black:'#101010',ramadan:'#071827',eid:'#fff9ee',christmas:'#101c31',valentine:'#fff0ef',
};

export function withPublishedWebsite(html:string,site:unknown){
 if(!site||typeof site!=='object')return html;
 const published=site as {content?:{appearance?:unknown;editorial?:Record<string,unknown>}};
 const appearance=websiteAppearance(published.content?.appearance);
 const editorial=published.content?.editorial;
 const snapshot=editorial?{...published,content:{...published.content,editorial:{...editorial,
  testimonials:publicReviews(site).map(review=>({
   name:review.name,quote:review.quote,theme_slug:review.theme,image:review.image,featured:review.featured,visible:true,
  })),
 }}}:site;
 const json=JSON.stringify(snapshot).replaceAll('<','\\u003c');
 const head='<style>html:has(#root:not([data-mounted])){background:'+backgrounds[appearance]+'}'+
  '#oomnia-page-loader:not([data-handoff]){background:'+backgrounds[appearance]+'}</style>'+
  '<script type="application/json" id="oomniah-published-website">'+json+'</script>';
 const themed=whiteBrand(appearance)?html.replace(/(<picture>)[\s\S]*?(<\/picture>)/,(_,open,close)=>
  open+'<img src="/brand/v1/mark-white.svg" alt="" width="92" height="50">'+close):html;
 return themed.replace('</head>',()=>head+'</head>');
}
