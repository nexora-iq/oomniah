export const brandName='أمنية';
export const brandNameEn='OOMNIA';
export const brandPath='/brand/v1';
export const brandPreviewPath='/__preview/brand';

export type BrandArtwork='mark'|'wordmark';
export type BrandTone='red'|'white';

export function brandLogo(kind:BrandArtwork='wordmark',tone:BrandTone='red',format:'svg'|'png'='svg'){
 return `${brandPath}/${kind}-${tone}.${format}`;
}

export const brandShare={path:brandPath+'/share.png',type:'image/png',width:1200,height:630,alt:brandName+' | '+brandNameEn};
