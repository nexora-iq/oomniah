import {Link} from 'react-router-dom';
import {ArrowLeft} from 'lucide-react';
import {collectionPath,type Collection} from '../../website-cms/collections';
import {CollectionArt} from './CollectionArt';

export default function InvitationTiles({collections}:{collections:Collection[]}){
 return <div className="of-invitation-grid">{collections.map(collection=><Link key={collection.slug} to={collectionPath(collection.slug)}>
  <CollectionArt collection={collection} pattern={collection.pattern}/>
  <span><strong>{collection.title}</strong><span>{collection.description}</span><ArrowLeft size={20}/></span>
 </Link>)}</div>;
}
