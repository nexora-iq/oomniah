import Themes from'../admin-experience/catalog/Themes';import Prices from'../admin-experience/catalog/Prices';import Coupons from'../admin-experience/catalog/Coupons';import'../admin-experience/catalog/catalog.css';
export default function CatalogWorkspace({section}:{section:'themes'|'prices'|'coupons'}){return section==='themes'?<Themes/>:section==='prices'?<Prices/>:<Coupons/>;}
