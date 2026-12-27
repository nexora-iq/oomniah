import {giftPath} from './giftToken';
import {useState} from 'react';
import {QRCodeSVG} from 'qrcode.react';
export default function IssuedGiftLink({gift}:{gift:{short_id:string;theme_slug:string;status:string}}){
 const [qr,setQr]=useState(false);const path=giftPath(gift.theme_slug,gift.short_id);
 if(!path)return null;
 return <section className="issued-gift-link"><a href={path} target="_blank" rel="noreferrer">عرض رابط الهدية: {gift.short_id}</a><p>الحالة: {gift.status}</p><button type="button" onClick={()=>setQr(v=>!v)}>{qr?'إخفاء QR':'عرض QR'}</button>{qr&&<QRCodeSVG value={location.origin+path} size={160} title="QR لرابط الهدية"/>}</section>;
}
