import type {ReactNode} from 'react';
import {FaInstagram,FaTiktok,FaFacebook,FaFacebookMessenger,FaWhatsapp,FaTelegram,FaYoutube,FaSnapchat,
 FaXTwitter,FaThreads,FaPinterest,FaLinkedin,FaDiscord,FaReddit,FaTwitch,FaGithub,
 FaGlobe,FaEnvelope,FaPhone,FaLink} from 'react-icons/fa6';
import {officialInstagram,useOfficialAccount,useOfficialAccounts} from './publicSite';
import {socialHref,type SocialAccount,type SocialPlatform} from './social';
import './website.css';

const icons={instagram:FaInstagram,tiktok:FaTiktok,facebook:FaFacebook,messenger:FaFacebookMessenger,
 whatsapp:FaWhatsapp,telegram:FaTelegram,youtube:FaYoutube,snapchat:FaSnapchat,x:FaXTwitter,threads:FaThreads,
 pinterest:FaPinterest,linkedin:FaLinkedin,discord:FaDiscord,reddit:FaReddit,twitch:FaTwitch,github:FaGithub,
 website:FaGlobe,email:FaEnvelope,phone:FaPhone,other:FaLink};
export function SocialIcon({platform}:{platform:SocialPlatform}){
 const Icon=icons[platform];return <Icon aria-hidden="true"/>;
}
export function SocialLink({account,children,className,style,order=false}:{account:SocialAccount;children?:ReactNode;className?:string;style?:React.CSSProperties;order?:boolean}){
 const href=socialHref(account.platform,account.href);
 if(!href)return null;
 const label=account.platform==='whatsapp'?'الدعم الفني':account.label;
 return <a data-site-measure={order?'order_contact':['whatsapp','phone','email'].includes(account.platform)?'contact_open':'social_open'} href={href} target={href.startsWith('https:')?'_blank':undefined} rel="noopener noreferrer"
  className={className??'site-social-link'} style={style} aria-label={children?undefined:label} data-official-account={account.id} data-channel={account.platform}>
  {children??<><SocialIcon platform={account.platform}/><span>{label}</span></>}
 </a>;
}
export function OfficialContactLink({children,style}:{children:ReactNode;style?:React.CSSProperties}){
 const account=useOfficialAccount(officialInstagram);
 return account?<SocialLink account={account} style={style}>{children}</SocialLink>:
  <a href="/contact" style={style}>{children}</a>;
}
export default function SocialLinks(){
 const {rows,more,load,error,retry}=useOfficialAccounts();
 return <div className="site-social-list">
  {rows.map(account=><SocialLink key={account.id} account={account}/>)}
  {more&&<button type="button" onClick={load}>عرض حسابات إضافية</button>}
  {error&&<button type="button" onClick={retry}>إعادة تحميل الحسابات</button>}
 </div>;
}
