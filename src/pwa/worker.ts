export const workerPath='/oomniah-sw.js';
let pending:Promise<ServiceWorkerRegistration>|undefined;
export function ensureWorker(){
 if(!('serviceWorker'in navigator)||!window.isSecureContext)return Promise.reject(Error('التثبيت وإشعارات الجهاز يحتاجان متصفحاً يدعم الاتصال الآمن.'));
 return pending??=navigator.serviceWorker.getRegistration('/').then(r=>{const existing=r?.active??r?.waiting??r?.installing;if(existing&&existing.scriptURL!==new URL(workerPath,location.origin).href)throw Error('يوجد عامل خدمة مختلف؛ يلزم مراجعة الإعداد قبل التثبيت.');return navigator.serviceWorker.register(workerPath,{scope:'/',updateViaCache:'none'});}).catch(e=>{pending=undefined;throw e;});
}
