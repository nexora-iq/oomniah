import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
export const root=resolve(fileURLToPath(new URL('../..',import.meta.url)));
export const stateDir=join(root,'.local-development');
export const stackDir=join(stateDir,'stack');
export const projectId='oomniah-owner-review';
export const apiOrigin='http://127.0.0.1:54321';
export const productionRef='oqrjziudqmjkvgxydwwc';

export function requireLocalUrl(value,port){
 const url=new URL(value);
 if(url.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||
    url.username||url.password||url.search||url.hash||url.pathname!=='/'||
    (port&&url.port!==String(port)))throw Error('Development must use the expected loopback service. Production and hosted targets are refused.');
 return url.origin;
}
