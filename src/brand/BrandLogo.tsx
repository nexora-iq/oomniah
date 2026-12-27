import type {ImgHTMLAttributes} from 'react';
import {brandLogo,brandName,brandPath,type BrandArtwork,type BrandTone} from './assets';

type Props=Omit<ImgHTMLAttributes<HTMLImageElement>,'src'|'srcSet'> & {
 kind?:BrandArtwork;
 tone?:BrandTone;
 draw?:boolean;
 replay?:number;
};

export default function BrandLogo({kind='wordmark',tone='red',draw=false,replay,alt=brandName,...props}:Props){
 const still=<img {...props} alt={alt} data-oomnia-logo={kind} src={brandLogo(kind,tone)}/>;
 if(!draw||kind!=='mark')return still;
 const motion=`${brandPath}/mark-draw-${tone}.svg${replay===undefined?'':'?preview='+replay}`;
 return <picture className="oomnia-logo-motion">
  <source media="(prefers-reduced-motion: no-preference)" srcSet={motion}/>
  {still}
 </picture>;
}
