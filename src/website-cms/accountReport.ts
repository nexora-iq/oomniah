export const reportPlatforms={
 instagram:'إنستغرام',tiktok:'تيك توك',facebook:'فيسبوك',telegram:'تيليغرام',
 snapchat:'سناب شات',x:'إكس',youtube:'يوتيوب',other:'أخرى',
} as const;
export type ReportPlatform=keyof typeof reportPlatforms;
export type ReportedAccount={platform:ReportPlatform;url:string};
const hosts:Record<string,Exclude<ReportPlatform,'other'>>={
 'instagram.com':'instagram','tiktok.com':'tiktok','facebook.com':'facebook','fb.com':'facebook',
 't.me':'telegram','telegram.me':'telegram','snapchat.com':'snapchat','x.com':'x',
 'twitter.com':'x','youtube.com':'youtube',
};
const canonicalHosts:Record<Exclude<ReportPlatform,'other'>,string>={
 instagram:'www.instagram.com',tiktok:'www.tiktok.com',facebook:'www.facebook.com',
 telegram:'t.me',snapchat:'www.snapchat.com',x:'x.com',youtube:'www.youtube.com',
};
const user=/^[a-z0-9._-]{1,100}$/i;

function httpsUrl(value:string){
 if(value.length>1000||!/^https:\/\//i.test(value)||Array.from(value).some(char=>char.charCodeAt(0)<=32||char.charCodeAt(0)===127||char==='\\'))return null;
 try{
  const url=new URL(value);
  if(url.username||url.password||url.port||!/^([a-z0-9-]+[.])+[a-z][a-z0-9-]{1,62}$/.test(url.hostname))return null;
  if(/\.(?:local|test|localhost|internal|invalid|example|onion)$/.test(url.hostname))return null;
  return url;
 }catch{return null;}
}

export function canonicalReportedAccount(value:string):ReportedAccount|null{
 const url=httpsUrl(value.trim());
 if(!url)return null;
 const host=url.hostname.replace(/^(?:www|m|mobile)[.]/,'');
 const platform=Object.hasOwn(hosts,host)?hosts[host]:undefined;
 const path=url.pathname.replace(/\/+$/,'');
 if(!platform)return path?{platform:'other',url:'https://'+host+path}:null;
 const parts=path.slice(1).split('/');
 let account=parts[0]?.replace(/^@/,'')??'';
 if(platform==='facebook'&&path==='/profile.php'&&/^\d{3,24}$/.test(url.searchParams.get('id')??'')){
  return {platform,url:'https://'+canonicalHosts.facebook+'/profile.php?id='+url.searchParams.get('id')};
 }
 if(platform==='snapchat'&&parts[0]==='add'&&parts.length===2)account=parts[1];
 else if(platform==='youtube'&&parts[0]==='channel'&&parts.length===2&&/^UC[a-z0-9_-]{22}$/i.test(parts[1])){
  return {platform,url:'https://'+canonicalHosts.youtube+'/channel/'+parts[1]};
 }else if(parts.length!==1||platform==='snapchat'||((platform==='tiktok'||platform==='youtube')&&!parts[0]?.startsWith('@')))return null;
 if(!user.test(account)||/^(?:profile[.]php|share|login|redirect|explore|stories|reels|about|settings|watch|home|search|signup)$/i.test(account))return null;
 const prefix=platform==='snapchat'?'/add/':platform==='tiktok'||platform==='youtube'?'/@':'/';
 return {platform,url:'https://'+canonicalHosts[platform]+prefix+account.toLowerCase()};
}

export function reportEvidenceUrl(value:string){
 const url=httpsUrl(value.trim());
 return url?.href??null;
}
