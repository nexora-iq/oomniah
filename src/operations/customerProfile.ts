export function normalizeCustomerHandle(value:string,source?:string){
 return source==='instagram'||source==='tiktok'?value.trim().replace(/^@+/,'').toLowerCase():value.trim();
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

