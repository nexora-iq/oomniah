/** TASK27B password-change policy, reused by the new account-setup path. */
export function validAccountPassword(value:unknown):value is string{if(typeof value!=='string')return false;const size=new TextEncoder().encode(value).length;return size>=12&&size<=72;}
