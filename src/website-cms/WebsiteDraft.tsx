import type {ReactNode} from 'react';
import {DraftContext} from './publicSite';
import type {SiteContent} from './content';
import type {SocialAccount} from './social';
export function WebsiteDraft({content,accounts,assets,themeCategories,children}:{content:SiteContent;accounts:SocialAccount[];assets:Record<string,string>;themeCategories?:Record<string,string[]>;children:ReactNode}){
 return <DraftContext.Provider value={{version:'draft',content,linked_accounts:accounts,assets,themeCategories}}>{children}</DraftContext.Provider>;
}
