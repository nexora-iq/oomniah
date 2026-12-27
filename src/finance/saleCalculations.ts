type NumericValue = number | string | null | undefined;

export const QR_PRICE_IQD = 3000;

/** pages.owner_percentage is the PLATFORM share in the existing POS contract. */
export function resolvePlatformPercentage(value: NumericValue): number {
  if (value == null || (typeof value === 'string' && value.trim() === '')) return 50;
  const percentage = Number(value);
  return Number.isFinite(percentage) && percentage >= 0 && percentage <= 100 ? percentage : 50;
}

export interface SaleQuoteInput {
  basePrice: number;
  withBarcode: boolean;
  isTrial: boolean;
  platformPercentage: NumericValue;
  coupon?: { discount_type: string; discount_value: NumericValue } | null;
}

/** Existing pricing: discount the whole sale (including QR), then split the net. */
export function calculateSaleQuote(input: SaleQuoteInput) {
  const originalTotalPrice = input.isTrial ? 0 : input.basePrice + (input.withBarcode ? QR_PRICE_IQD : 0);
  const couponValue = Number(input.coupon?.discount_value ?? 0);
  const requestedDiscount = !input.isTrial && input.coupon && Number.isFinite(couponValue)
    ? (input.coupon.discount_type === 'percentage' ? originalTotalPrice * (couponValue / 100) : couponValue)
    : 0;
  const discountAmount = Math.min(originalTotalPrice, Math.max(0, requestedDiscount));
  const finalPrice = originalTotalPrice - discountAmount;
  const percentage = resolvePlatformPercentage(input.platformPercentage);
  // Keep the existing fractional-IQD behavior; a rounding policy needs separate approval.
  const ownerCut = finalPrice * (percentage / 100);
  const pageCut = finalPrice * ((100 - percentage) / 100);
  return { originalTotalPrice, discountAmount, finalPrice, ownerCut, pageCut };
}

export interface StoredSaleAmounts {
  price?: NumericValue;
  owner_cut?: NumericValue;
}

/** Never infer historical components or reprice from is_barcode/current branch ratios. */
export function readStoredSaleAmounts(sale: StoredSaleAmounts) {
  return { gross: Number(sale.price || 0), platformShare: Number(sale.owner_cut || 0) };
}

export function summarizeStoredSales(sales: readonly StoredSaleAmounts[]) {
  return sales.reduce((total, sale) => {
    const amounts = readStoredSaleAmounts(sale);
    return { gross: total.gross + amounts.gross, platformShare: total.platformShare + amounts.platformShare };
  }, { gross: 0, platformShare: 0 });
}
