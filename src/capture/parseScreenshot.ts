/**
 * CashDrift — Pure Offline Indian Payment Screenshot Parser
 * Zero DOM/Android/network dependencies — independently unit-testable.
 *
 * Handles common UPI / bank / card confirmation layouts conservatively:
 * - Never invents missing fields.
 * - Flags uncertain/multiple amounts explicitly for user confirmation.
 * - Filters out account balances, fees, taxes, UTR/ref IDs, phone numbers, and timestamps.
 * - Uses strict integer-paise parsing (`parseRupeeInputToPaise`).
 */

import type { CategoryRecord } from '../finance/categories.ts';
import type { PaymentMethod, TransactionType } from '../finance/models.ts';
import { parseRupeeInputToPaise, type Paise } from '../finance/money.ts';

export type FieldConfidence = 'high' | 'low' | 'missing';

export interface AmountCandidate {
  amountPaise: Paise;
  rawText: string;
  contextLine: string;
  score: number;
}

export interface ParsedScreenshotResult {
  rawText: string;
  amountPaise: Paise | null;
  amountConfidence: FieldConfidence;
  amountCandidates: AmountCandidate[];
  merchant: string | null;
  merchantConfidence: FieldConfidence;
  date: string | null;
  dateConfidence: FieldConfidence;
  type: TransactionType | null;
  typeConfidence: FieldConfidence;
  paymentMethod: PaymentMethod | null;
  suggestedCategory: string | null;
  suggestedCategoryId?: string;
  uncertainFields: string[];
  hasNoUsableText: boolean;
}

const EXCLUDE_AMOUNT_RE =
  /\b(balance|avl\s*bal|available\s*bal|closing\s*bal|utr|ref(?:erence)?|txn\s*id|transaction\s*id|order\s*id|upi\s*id|invoice|fee|charges?|convenience|gst|tax|cashback\s*earned|reward|phone|mobile|a\/c|account|card\s*ending|ending\s*in|xxxx|\*{2,})\b/i;

const STRONG_TX_AMOUNT_RE =
  /\b(paid|sent|debited|credited|received|total\s*paid|amount\s*paid|you\s*paid|bill\s*amount|total\s*amount|payment\s*of|transfer\s*of)\b/i;

const NOISE_MERCHANT_RE =
  /^(payment\s*(successful|completed|done|failed|pending)(\s+via\s+\w+)?|transaction\s*(successful|completed|details)|paid\s*successfully|completed|paid|payment|purchase|order|transferred|debited|credited|sent|received|(?:(?:paid|sent|debited|credited|received|transferred|payment)\s+)?(?:via|using|through|with)\s+(?:upi|card|bank|net\s*banking|imps|neft|rtgs|gpay|google\s*pay|phonepe|paytm|bhim|wallet)|upi|google\s*pay|gpay|phonepe|paytm|bhim|cred|amazon\s*pay|view\s*details|share|done|split\s*expense|pay\s*again|repeat|check\s*balance|powered\s*by|banking\s*name|transfer\s*details|to:?|from:?|paid\s*to:?|sent\s*to:?|received\s*from:?)$/i;

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function isValidIso(year: number, month1: number, day: number): string | null {
  if (year < 2000 || year > 2100 || month1 < 1 || month1 > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month1 - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month1 - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return `${year}-${String(month1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function offsetIsoDate(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function extractAmountCandidates(lines: string[]): AmountCandidate[] {
  const candidates: AmountCandidate[] = [];
  const seen = new Set<string>();

  // Match currency-prefixed values (₹ 500, Rs. 1,240.50, INR 799) OR standalone prominent currency-like amounts
  const currencyRe = /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/gi;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const prev = lines[i - 1] ?? '';
    const next = lines[i + 1] ?? '';
    const windowCtx = `${prev} ${line} ${next}`;

    const isExcludedLine = EXCLUDE_AMOUNT_RE.test(line);
    const hasCurrency = /(?:₹|rs\.?|inr)/i.test(line);
    const regex = hasCurrency ? currencyRe : /^([\d,]+(?:\.\d{1,2})?)$/;

    const matches = hasCurrency
      ? [...line.matchAll(regex)]
      : (() => {
          const m = line.trim().match(regex);
          return m ? [m] : [];
        })();

    for (const m of matches) {
      const cleaned = (m[1] ?? '').replace(/,/g, '');
      // Skip likely IDs, phone numbers, years, or zero values
      if (!cleaned || cleaned.replace('.', '').length >= 9) continue;
      if (/^20\d{2}$/.test(cleaned) && !hasCurrency) continue;
      if (/^\d{10,}$/.test(cleaned)) continue;

      const paise = parseRupeeInputToPaise(cleaned);
      if (!paise || paise <= 0) continue;

      let score = 0;
      if (hasCurrency) score += 4;
      if (STRONG_TX_AMOUNT_RE.test(line)) score += 5;
      else if (STRONG_TX_AMOUNT_RE.test(prev) || STRONG_TX_AMOUNT_RE.test(next)) score += 3;
      if (i <= 5) score += 2; // Prominent top-of-screen amount
      if (line.trim().length <= 16) score += 2; // Standalone hero amount line
      if (isExcludedLine) score -= 9;
      if (/\b(balance|avl|available)\b/i.test(windowCtx) && !STRONG_TX_AMOUNT_RE.test(line)) {
        score -= 4;
      }
      if (/\b(fee|gst|tax|charge)\b/i.test(windowCtx) && !STRONG_TX_AMOUNT_RE.test(line)) {
        score -= 5;
      }

      const key = `${paise}`;
      const existing = seen.has(key);
      if (existing) {
        const idx = candidates.findIndex((c) => c.amountPaise === paise);
        if (idx >= 0 && score > candidates[idx].score) {
          candidates[idx] = { amountPaise: paise, rawText: m[0].trim(), contextLine: line, score };
        }
      } else {
        seen.add(key);
        candidates.push({ amountPaise: paise, rawText: m[0].trim(), contextLine: line, score });
      }
    }
  }

  return candidates
    .filter((c) => c.score > -2)
    .sort((a, b) => b.score - a.score || b.amountPaise - a.amountPaise)
    .slice(0, 5);
}

function cleanMerchantCandidate(raw: string): string | null {
  const s = raw
    .replace(/^(paid\s*to|sent\s*to|received\s*from|transfer\s*to|debited\s*for|to|from|at)\s*:?\s*/i, '')
    // Strip trailing sentence / status / bank-metadata clauses common in notifications & receipts
    .replace(/\.\s+(?:credited|debited|paid|sent|received|transferred|payment|available|avl|bal(?:ance)?|ref(?:erence)?|utr|txn|transaction|on\s+\d|using|via|from\s+your|to\s+your).*$/i, '')
    .replace(/\s+(?:via|using|through)\s+(?:upi|card|bank|net\s*banking|imps|neft|rtgs|gpay|google\s*pay|phonepe|paytm|bhim|wallet)\b.*$/i, '')
    .replace(/\s+(?:ref(?:erence)?|utr|txn\s*id|transaction\s*id|avl\s*bal|available\s*bal)\b.*$/i, '')
    .replace(/[.,;:]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length < 2 || s.length > 48) return null;
  if (NOISE_MERCHANT_RE.test(s)) return null;
  if (/^\d[\d\s./:-]*$/.test(s)) return null; // Pure numbers/dates
  if (/^[^a-zA-Z]*$/.test(s)) return null; // No letters
  if (/@/.test(s) && !s.includes(' ')) return null; // Pure UPI handle (e.g. abc@okicici)
  if (EXCLUDE_AMOUNT_RE.test(s)) return null;
  return s;
}

function extractMerchant(lines: string[]): { merchant: string | null; confidence: FieldConfidence } {
  // Priority 1: Explicit labeled line or inline payment phrase
  // ("Paid to Zomato", "Received from Arjun", "Paid ₹500 to Cafe Coffee Day")
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const inlineWithAmount = line.match(
      /(?:paid|sent|received|transferred)\s+(?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?\s+(?:to|from)\s+(.+)$/i
    );
    if (inlineWithAmount) {
      const cleaned = cleanMerchantCandidate(inlineWithAmount[1]);
      if (cleaned) return { merchant: cleaned, confidence: 'high' };
    }
    const inline = line.match(/^(?:paid\s*to|sent\s*to|received\s*from|transfer\s*to|merchant|payee)\s*:?\s+(.+)$/i);
    if (inline) {
      const cleaned = cleanMerchantCandidate(inline[1]);
      if (cleaned) return { merchant: cleaned, confidence: 'high' };
    }
    if (/^(paid\s*to|sent\s*to|received\s*from|to|from|merchant|payee)\s*:?$/i.test(line.trim()) && lines[i + 1]) {
      const cleaned = cleanMerchantCandidate(lines[i + 1]);
      if (cleaned) return { merchant: cleaned, confidence: 'high' };
    }
  }

  // Priority 2: Best non-noise descriptive line near top
  for (let i = 0; i < Math.min(lines.length, 8); i++) {
    const line = lines[i];
    if (/(?:₹|rs\.?|inr)\s*[\d,]/i.test(line)) continue;
    const cleaned = cleanMerchantCandidate(line);
    if (cleaned) return { merchant: cleaned, confidence: 'low' };
  }

  return { merchant: null, confidence: 'missing' };
}

function extractDate(
  text: string,
  todayDate: string
): { date: string | null; confidence: FieldConfidence } {
  // ISO: 2026-12-24
  const isoMatch = text.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const iso = isValidIso(+isoMatch[1], +isoMatch[2], +isoMatch[3]);
    if (iso) return { date: iso, confidence: 'high' };
  }

  // DD Mon YYYY or DD Mon, YYYY (e.g., 24 Dec 2026)
  const dmyWord = text.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*,?\s+(20\d{2})\b/i);
  if (dmyWord) {
    const m = MONTH_MAP[dmyWord[2].toLowerCase()];
    const iso = isValidIso(+dmyWord[3], m, +dmyWord[1]);
    if (iso) return { date: iso, confidence: 'high' };
  }

  // Mon DD, YYYY (e.g., Dec 24, 2026)
  const mdyWord = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+(\d{1,2}),?\s+(20\d{2})\b/i);
  if (mdyWord) {
    const m = MONTH_MAP[mdyWord[1].toLowerCase()];
    const iso = isValidIso(+mdyWord[3], m, +mdyWord[2]);
    if (iso) return { date: iso, confidence: 'high' };
  }

  // DD/MM/YYYY or DD-MM-YYYY (Indian convention)
  const dmyNum = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (dmyNum) {
    const iso = isValidIso(+dmyNum[3], +dmyNum[2], +dmyNum[1]);
    if (iso) return { date: iso, confidence: 'high' };
  }

  // Relative labels
  if (/\byesterday\b/i.test(text)) {
    return { date: offsetIsoDate(todayDate, -1), confidence: 'low' };
  }
  if (/\btoday\b/i.test(text)) {
    return { date: todayDate, confidence: 'low' };
  }

  return { date: null, confidence: 'missing' };
}

function detectType(text: string): { type: TransactionType | null; confidence: FieldConfidence } {
  const hasIncome = /\b(received\s*from|money\s*received|credited\s*to|credited|refund\s*(?:received|processed)|cashback\s*credited|payment\s*received)\b/i.test(text);
  const hasExpense = /\b(paid\s*to|you\s*paid|sent\s*to|money\s*sent|debited\s*from|debited|payment\s*to|purchase|order\s*placed)\b/i.test(text);

  if (hasExpense && !hasIncome) return { type: 'expense', confidence: 'high' };
  if (hasIncome && !hasExpense) return { type: 'income', confidence: 'high' };
  if (hasExpense && hasIncome) return { type: 'expense', confidence: 'low' };
  return { type: null, confidence: 'missing' };
}

function detectPaymentMethod(text: string): PaymentMethod | null {
  if (/\b(upi|gpay|google\s*pay|phonepe|paytm|bhim|@[a-z]{2,})\b/i.test(text)) return 'upi';
  if (/\b(credit\s*card|debit\s*card|visa|mastercard|rupay|card\s*ending)\b/i.test(text)) return 'card';
  if (/\b(neft|imps|rtgs|net\s*banking|bank\s*transfer|a\/c|account\s*ending)\b/i.test(text)) return 'bank';
  if (/\b(cash)\b/i.test(text)) return 'cash';
  return null;
}

const CATEGORY_RULES: Array<{ type: TransactionType; target: string; re: RegExp }> = [
  { type: 'expense', target: 'Food', re: /\b(swiggy|zomato|cafe|coffee|chai|tea|restaurant|bakery|pizza|burger|biryani|food|dining|canteen|starbucks|mcdonald|dominos|kfc|blinkit|zepto|instamart|grocery|supermarket)\b/i },
  { type: 'expense', target: 'Transit', re: /\b(uber|ola|rapido|metro|irctc|rail|bus|flight|indigo|air\s*india|petrol|diesel|fuel|hpcl|iocl|bpcl|fastag|toll|parking|auto|cab)\b/i },
  { type: 'expense', target: 'Bills', re: /\b(electricity|bescom|tata\s*power|airtel|jio|vi|vodafone|act\s*fibernet|broadband|wifi|wi-fi|recharge|rent|water\s*bill|gas\s*bill|insurance|emi|netflix|spotify|youtube|subscription)\b/i },
  { type: 'expense', target: 'Shopping', re: /\b(amazon|flipkart|myntra|ajio|nykaa|meesho|croma|reliance\s*digital|zudio|store|mall|decathlon|ikea)\b/i },
  { type: 'expense', target: 'Health', re: /\b(pharmacy|apollo|medplus|1mg|pharmeasy|hospital|clinic|doctor|dental|lab|diagnostic|gym|cult\.?fit)\b/i },
  { type: 'expense', target: 'Education', re: /\b(udemy|coursera|books?|college|tuition|school|university|exam|stationery|fee)\b/i },
  { type: 'income', target: 'Salary', re: /\b(salary|payroll|stipend)\b/i },
  { type: 'income', target: 'Refund', re: /\b(refund|reversal|cashback)\b/i },
  { type: 'income', target: 'Freelance', re: /\b(freelance|invoice|consulting)\b/i },
];

export function suggestCategoryLocally(
  merchant: string | null,
  rawText: string,
  txType: TransactionType,
  categories: readonly CategoryRecord[]
): { name: string | null; id?: string } {
  const haystack = `${merchant ?? ''} ${rawText}`;
  const visible = categories.filter((c) => c.type === txType && !c.hidden);

  for (const rule of CATEGORY_RULES) {
    if (rule.type !== txType) continue;
    if (rule.re.test(haystack)) {
      const match = visible.find((c) => c.name.trim().toLowerCase() === rule.target.toLowerCase());
      if (match) return { name: match.name, id: match.id };
      const fallbackAny = categories.find(
        (c) => c.type === txType && c.name.trim().toLowerCase() === rule.target.toLowerCase()
      );
      if (fallbackAny) return { name: fallbackAny.name, id: fallbackAny.id };
    }
  }
  return { name: null };
}

export function parsePaymentScreenshotText(
  rawText: string,
  todayDate: string,
  categories: readonly CategoryRecord[] = []
): ParsedScreenshotResult {
  const normalized = (rawText ?? '').replace(/\r\n/g, '\n');
  const lines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0 || normalized.replace(/\s+/g, '').length < 3) {
    return {
      rawText: normalized,
      amountPaise: null,
      amountConfidence: 'missing',
      amountCandidates: [],
      merchant: null,
      merchantConfidence: 'missing',
      date: null,
      dateConfidence: 'missing',
      type: null,
      typeConfidence: 'missing',
      paymentMethod: null,
      suggestedCategory: null,
      uncertainFields: ['amount', 'merchant', 'date', 'type'],
      hasNoUsableText: true,
    };
  }

  const amountCandidates = extractAmountCandidates(lines);
  const topAmt = amountCandidates[0] ?? null;
  const secondAmt = amountCandidates[1] ?? null;
  const amountConfidence: FieldConfidence = !topAmt
    ? 'missing'
    : secondAmt && secondAmt.score >= topAmt.score - 2
      ? 'low'
      : topAmt.score >= 6
        ? 'high'
        : 'low';

  const { merchant, confidence: merchantConfidence } = extractMerchant(lines);
  const { date, confidence: dateConfidence } = extractDate(normalized, todayDate);
  const { type, confidence: typeConfidence } = detectType(normalized);
  const paymentMethod = detectPaymentMethod(normalized);

  const effectiveType: TransactionType = type ?? 'expense';
  const cat = suggestCategoryLocally(merchant, normalized, effectiveType, categories);

  const uncertainFields: string[] = [];
  if (amountConfidence !== 'high') uncertainFields.push('amount');
  if (merchantConfidence !== 'high') uncertainFields.push('merchant');
  if (dateConfidence !== 'high') uncertainFields.push('date');
  if (typeConfidence !== 'high') uncertainFields.push('type');

  return {
    rawText: normalized,
    amountPaise: topAmt?.amountPaise ?? null,
    amountConfidence,
    amountCandidates,
    merchant,
    merchantConfidence,
    date,
    dateConfidence,
    type,
    typeConfidence,
    paymentMethod,
    suggestedCategory: cat.name,
    suggestedCategoryId: cat.id,
    uncertainFields,
    hasNoUsableText: false,
  };
}

/** Deterministic fingerprint to prevent duplicate commits from repeated taps or re-delivered share intents */
export function createCaptureFingerprint(
  captureId: string | null,
  amountPaise: Paise,
  merchant: string,
  date: string
): string {
  const normMerchant = merchant.trim().toLowerCase().replace(/\s+/g, ' ');
  return `${captureId ?? 'manual'}|${amountPaise}|${normMerchant}|${date}`;
}
