export const englishDigits=(text:string)=>text.replace(/[٠-٩۰-۹]/g,char=>String(char.charCodeAt(0)-(char<='٩'?0x660:0x6f0)));
export function moneyDigits(raw:string):string|null{
 const text=englishDigits(raw).replace(/[,\u066c\s\u200e\u200f]/g,'');
 return /^\d*$/.test(text)?text.replace(/^0+(?=\d)/,''):null;
}
export const formatMoneyInput=(digits:string)=>digits.replace(/\B(?=(\d{3})+(?!\d))/g,',');
export function moneyCaret(formatted:string,digitsBefore:number){if(digitsBefore<=0)return 0;let count=0;for(let i=0;i<formatted.length;i++)if(/\d/.test(formatted[i])&&++count===digitsBefore)return i+1;return formatted.length;}
