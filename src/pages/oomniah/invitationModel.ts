import {publicCollections,type Collection} from '../../website-cms/collections.ts';

export function publicInvitationCollections(configured:Collection[]|undefined,themes:Parameters<typeof publicCollections>[1]){
 return publicCollections(configured,themes).filter(collection=>collection.pattern==='ceremony');
}
