import type {SupabaseClient} from '@supabase/supabase-js';
export type LocalAccount={id:string;email:string;password:string;factorId?:string;totpSecret?:string;pageId?:string};
export type LocalAccounts={version:number;users:Record<string,LocalAccount>};
export function signInLocal(runtime:{apiUrl:string;anonKey:string},accounts:LocalAccounts,name:string,options?:{enroll?:boolean}):Promise<SupabaseClient>;
export function totp(secret:string,now?:number):string;
