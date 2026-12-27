import {useState} from 'react';
import {assetUrl} from '../../website-cms/assets';
import {useDraftAssets} from '../../website-cms/publicSite';
import {collectionArtwork,type Collection,type CollectionPattern} from '../../website-cms/collections';
export function CollectionArt({collection,pattern,eager=false}:{collection:Collection;pattern:CollectionPattern;eager?:boolean}){
 const assets=useDraftAssets();
 const custom=collection.image&&(assets?assets[collection.image]:assetUrl(collection.image));
 const [failed,setFailed]=useState('');
 const url=custom&&custom!==failed?custom:collectionArtwork[pattern];
 return <img className="of-collection-art" src={url} alt={custom===url?collection.alt:''} width={960} height={640}
  loading={eager?'eager':'lazy'} decoding="async" fetchPriority={eager?'high':undefined} onError={()=>setFailed(url)}/>;
}
