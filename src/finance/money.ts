/**
 * CashDrift — Integer-Paise Monetary Utilities
 *
 * STRICT INVARIANT: All monetary calculations use safe integers representing
 * Indian paise (100 paise = ₹1). No floating-point arithmetic is performed on
 * monetary amounts anywhere in this module.
 */

export type Paise = number & { readonly __brand: 'Paise' };

export const PAISE_PER_RUPEE = 100;

export function asPaise(value: number): Paise {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Expected safe integer paise value, received: ${value}`);
  }
  return value as Paise;
}

export function rupeesToPaise(rupees: number): Paise {
  if (!Number.isSafeInteger(rupees)) {
    throw new RangeError(`Expected safe integer rupees value, received: ${rupees}`);
  }
  return asPaise(rupees * PAISE_PER_RUPEE);
}

/**
 * Pure string parser for INR user inputs (e.g. "600", "1,240.50", "₹99.5").
 * Never invokes parseFloat() so inputs like "19.99" are always exact (1999 paise).
 */
export function parseRupeeInputToPaise(raw: string): Paise | null {
  const cleaned = raw.replace(/[₹,\s]/g, '').trim();
  if (!cleaned) return null;
  if (!/^\d+(?:\.\d{0,2})?$/.test(cleaned)) return null;

  const [wholeStr, fracStr = ''] = cleaned.split('.');
  const whole = Number.parseInt(wholeStr, 10);
  const paddedFrac = fracStr.padEnd(2, '0');
  const frac = Number.parseInt(paddedFrac, 10);

  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) return null;
  const total = whole * PAISE_PER_RUPEE + frac;
  if (!Number.isSafeInteger(total)) return null;
  return asPaise(total);
}

/** Pure integer addition */
export function addPaise(a: Paise, b: Paise): Paise {
  return asPaise(a + b);
}

/** Pure integer subtraction */
export function subtractPaise(a: Paise, b: Paise): Paise {
  return asPaise(a - b);
}

/** Sum an array of integer paise amounts */
export function sumPaise(values: readonly Paise[]): Paise {
  let total = 0;
  for (let i = 0; i < values.length; i++) {
    total += values[i];
  }
  return asPaise(total);
}

/** Integer floor division (handles negative dividends mathematically toward -Infinity) */
export function floorDivInt(numerator: number, denominator: number): number {
  if (denominator === 0) {
    throw new RangeError('Division by zero');
  }
  const n = BigInt(numerator);
  const d = BigInt(denominator);
  const q = n / d;
  const r = n % d;
  if (r !== 0n && (n < 0n) !== (d < 0n)) {
    return Number(q - 1n);
  }
  return Number(q);
}

/** Integer rounded division (half-up) using BigInt for zero overflow */
export function roundDivInt(numerator: number, denominator: number): number {
  if (denominator <= 0) {
    throw new RangeError('Denominator must be positive');
  }
  const n = BigInt(numerator);
  const d = BigInt(denominator);
  const half = d / 2n;
  if (n >= 0n) {
    return Number((n + half) / d);
  }
  return Number((n - half) / d);
}

/**
 * Compute integer percentage (0..100) using pure integer math.
 */
export function percentInt(part: number, total: number): number {
  if (total <= 0 || part <= 0) return 0;
  if (part >= total) return 100;
  return roundDivInt(part * 100, total);
}

/**
 * Compute tenths-of-percent (basis * 10, e.g. 544 => "54.4") strictly as integer
 * for clean CSS bar widths without float monetary drift.
 */
export function percentTenthsInt(part: number, total: number): number {
  if (total <= 0 || part <= 0) return 0;
  if (part >= total) return 1000;
  return roundDivInt(part * 1000, total);
}

/** Format non-negative integer rupees using Indian grouping (e.g. 125000 -> "1,25,000"). */
export function formatIndianInteger(absRupees: number): string {
  const digits = String(Math.trunc(Math.abs(absRupees)));
  if (digits.length <= 3) return digits;
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedRest},${last3}`;
}

export interface FormatPaiseOptions {
  showSymbol?: boolean;
  alwaysShowDecimals?: boolean;
  symbol?: string;
}

/**
 * Format integer paise as Indian rupee string using pure integer arithmetic.
 * Examples:
 * - 118000 => "1,180" (or "₹1,180" with showSymbol: true)
 * - 124050 => "1,240.50"
 * - 12500000 => "1,25,000"
 */
export function formatPaise(paise: Paise, options: FormatPaiseOptions = {}): string {
  const { showSymbol = false, alwaysShowDecimals = false, symbol = '₹' } = options;
  const negative = paise < 0;
  const abs = Math.abs(paise);
  const whole = Math.floor(abs / PAISE_PER_RUPEE);
  const frac = abs % PAISE_PER_RUPEE;

  const wholeFormatted = formatIndianInteger(whole);
  const decimals = alwaysShowDecimals || frac > 0 ? `.${String(frac).padStart(2, '0')}` : '';
  const sign = negative ? '−' : '';
  const prefix = showSymbol ? symbol : '';

  return `${sign}${prefix}${wholeFormatted}${decimals}`;
}

/**
 * Compact rupee formatting for tight legends (e.g. ₹24.5k, ₹9.9k, ₹320, ₹1.2L)
 * computed strictly via integer arithmetic.
 */
export function formatPaiseCompact(paise: Paise, symbol = '₹'): string {
  const negative = paise < 0;
  const absRupees = Math.floor(Math.abs(paise) / PAISE_PER_RUPEE);
  const sign = negative ? '−' : '';

  if (absRupees >= 100000) {
    const tenthsLakh = roundDivInt(absRupees * 10, 100000);
    const whole = Math.floor(tenthsLakh / 10);
    const frac = tenthsLakh % 10;
    return `${sign}${symbol}${frac === 0 ? `${whole}L` : `${whole}.${frac}L`}`;
  }

  if (absRupees >= 1000) {
    const tenthsK = roundDivInt(absRupees * 10, 1000);
    const whole = Math.floor(tenthsK / 10);
    const frac = tenthsK % 10;
    return `${sign}${symbol}${frac === 0 ? `${whole}k` : `${whole}.${frac}k`}`;
  }

  return `${sign}${symbol}${formatIndianInteger(absRupees)}`;
}
