export function isToman(value: number) {
  return Number.isSafeInteger(value) && value >= 0;
}

// Round the discount once, half up, in whole tomans.
export function discountInToman(price: number, percent: number) {
  if (!isToman(price) || !Number.isInteger(percent) || percent < 0 || percent > 100) {
    throw new RangeError('Invalid price or discount');
  }
  return Number((BigInt(price) * BigInt(percent) + 50n) / 100n);
}

export function toRial(toman: number) {
  if (!isToman(toman) || !Number.isSafeInteger(toman * 10)) {
    throw new RangeError('Unsafe payment amount');
  }
  return toman * 10;
}
