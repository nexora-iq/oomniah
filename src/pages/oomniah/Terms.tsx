import {usePublicSite} from '../../website-cms/publicSite';
import {WebsitePage} from '../../website-cms/presentation';

export default function Terms(){
 const {content:{terms}}=usePublicSite();
 return <WebsitePage page={terms} icon="" policy/>;
}
