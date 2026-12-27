/** Display only: server re-prices and checks its locked pricing revision. */
export function issuanceQuote(base:number,qr:number,platformPercentage:number,coupon?:{discount_type:string;discount_value:number}|null){
 if(![base,qr].every(n=>Number.isSafeInteger(n)&&n>=0)||!Number.isFinite(platformPercentage)||platformPercentage<0||platformPercentage>100)throw Error('إعداد تسعير غير صالح.');
 const originalTotalPrice=base+qr;if(!Number.isSafeInteger(originalTotalPrice))throw Error('إعداد تسعير غير صالح.');
 const value=coupon?Number(coupon.discount_value):0,bps=Math.round(value*100);
 if(!Number.isFinite(value)||value<0||coupon&&(coupon.discount_type==='percentage'?bps>10000:!Number.isSafeInteger(value)))throw Error('إعداد خصم غير صالح.');
 const requested=coupon?(coupon.discount_type==='percentage'?Number(BigInt(originalTotalPrice)*BigInt(bps)/10000n):value):0;
 const discountAmount=Math.min(originalTotalPrice,Math.max(0,requested)),finalPrice=originalTotalPrice-discountAmount;
 const pageCut=Number(BigInt(finalPrice)*BigInt(Math.round((100-platformPercentage)*100))/10000n);
 return{originalTotalPrice,discountAmount,finalPrice,pageCut,ownerCut:finalPrice-pageCut};
}
