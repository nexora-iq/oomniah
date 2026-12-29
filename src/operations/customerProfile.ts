export function normalizeCustomerHandle(value:string,source?:string){
 const contact=value.trim();
 if(source!=='instagram'&&source!=='tiktok')return contact;
 if(/^@*[a-z0-9._]+$/i.test(contact))return contact.replace(/^@+/,'').toLowerCase();
 let url:URL;
 try{url=new URL(/^https?:\/\//i.test(contact)?contact:'https://'+contact);}
 catch{return '';}
 const domain=source+'.com';
 if(url.username||url.password||url.port||![domain,'www.'+domain].includes(url.hostname))return '';
 const match=(source==='instagram'?/^\/([a-z0-9._]{1,30})\/?$/i:/^\/@([a-z0-9._]{1,30})\/?$/i).exec(url.pathname);
 return match?.[1].toLowerCase()??'';
}

export function customerProfileUrl(value:string,source?:string){
 const name=normalizeCustomerHandle(value,source);
 if(!/^[a-z0-9._]{1,30}$/.test(name))return '';
 return source==='instagram'?'https://www.instagram.com/'+name+'/':source==='tiktok'?'https://www.tiktok.com/@'+name:'';
}
export const salesSources=[
 {value:'instagram',label:'إنستغرام'},
 {value:'tiktok',label:'تيك توك'},
 {value:'other',label:'أخرى'},
];

