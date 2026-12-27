import type {AuthMailer} from './mail.ts';

export function productionSmtpMailer(env:(key:string)=>string|undefined):AuthMailer;
