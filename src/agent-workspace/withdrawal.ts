export const withdrawalProcessingNote='لديك طلب سحب قيد المعالجة. يمكنك تقديم طلب سحب جديد بعد اكتمال طلبك الحالي.';
type WithdrawalSummary={withdraw_in_progress_iqd?:string;has_open_withdrawal?:boolean;withdraw_pending_review_iqd:string;withdraw_in_transfer_iqd:string;available_iqd:string};
export function withdrawalState(summary:WithdrawalSummary){
 // Legacy fallback adds disjoint stages once; never add the reserved ledger again.
 const pending=summary.withdraw_in_progress_iqd??(BigInt(summary.withdraw_pending_review_iqd)+BigInt(summary.withdraw_in_transfer_iqd)).toString();
 const open=summary.has_open_withdrawal??BigInt(pending)>0n;
 return {pending,open,canRequest:!open&&BigInt(summary.available_iqd)>0n};
}
