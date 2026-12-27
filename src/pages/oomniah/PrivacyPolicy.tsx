import {usePublicSite} from '../../website-cms/publicSite';
import {WebsitePage} from '../../website-cms/presentation';
export default function PrivacyPolicy(){const site=usePublicSite();return <WebsitePage page={site.content.privacy} icon="" policy/>;}
