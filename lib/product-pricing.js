/**
 * Compute discount and savings display metrics from selling and original prices.
 */
export function calculateProductPricing(priceValue, compareAtPriceValue) {
  const sellingPrice = priceValue === "" || priceValue === null || priceValue === undefined
    ? NaN
    : Number(priceValue);
  const originalPrice = compareAtPriceValue === "" || compareAtPriceValue === null || compareAtPriceValue === undefined
    ? null
    : Number(compareAtPriceValue);

  const hasValidSellingPrice = Number.isFinite(sellingPrice) && sellingPrice >= 0;
  const hasValidDiscount = hasValidSellingPrice
    && originalPrice !== null
    && Number.isFinite(originalPrice)
    && originalPrice > sellingPrice
    && originalPrice > 0;

  if (!hasValidDiscount) {
    return {
      sellingPrice: hasValidSellingPrice ? sellingPrice : null,
      originalPrice: originalPrice !== null && Number.isFinite(originalPrice) && originalPrice >= 0 ? originalPrice : null,
      hasDiscount: false,
      savings: 0,
      discountPercentage: 0,
    };
  }

  const savings = Math.round((originalPrice - sellingPrice) * 100) / 100;
  const discountPercentage = Math.round(((originalPrice - sellingPrice) / originalPrice) * 100);

  return {
    sellingPrice,
    originalPrice,
    hasDiscount: savings > 0,
    savings,
    discountPercentage,
  };
}

