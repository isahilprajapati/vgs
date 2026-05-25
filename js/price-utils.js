const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/**
 * Parse price from number, "999", "₹1,299", etc.
 */
export function parsePriceNumber(value) {
  if (value == null || value === '') return NaN;
  if (typeof value === 'number' && !Number.isNaN(value)) return value;
  const cleaned = String(value).replace(/[^\d.]/g, '');
  const num = parseFloat(cleaned);
  return Number.isNaN(num) ? NaN : num;
}

/**
 * Format as Indian Rupee: 1299 → ₹1,299
 */
export function formatPrice(value) {
  const num = parsePriceNumber(value);
  if (Number.isNaN(num)) return String(value ?? '').trim() || '₹0';
  return INR_FORMATTER.format(num);
}

/** Normalize for Firestore storage (consistent formatted string) */
export function normalizePriceForStorage(value) {
  const num = parsePriceNumber(value);
  if (Number.isNaN(num)) return String(value ?? '').trim();
  return INR_FORMATTER.format(num);
}
