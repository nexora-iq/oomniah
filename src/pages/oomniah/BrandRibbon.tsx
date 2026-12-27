const ribbonAssets={
 hero:{src:'/official/ribbon-hero.webp',width:810,height:406},
 transition:{src:'/official/ribbon-transition.webp',width:1040,height:346},
 footer:{src:'/official/ribbon-footer.webp',width:672,height:448},
} as const;

export default function BrandRibbon({placement}:{placement:keyof typeof ribbonAssets}){
 return <div className="of-brand-ribbon" data-ribbon={placement} data-parallax aria-hidden="true">
  <img {...ribbonAssets[placement]} loading="lazy" decoding="async" alt="" data-depth/>
 </div>;
}
