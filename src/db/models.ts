import type { CategoryKey } from "../theme/themes";

/**
 * Serialisable financial records as stored in IndexedDB.
 * Money is always integer paise (₹1 = 100 paise); amounts are positive —
 * direction lives in `type`, never in the sign.
 */
export type RecordSource = "personal" | "sample";
export type TxType = "income" | "expense";

export interface TransactionRecord {
  id: string;
  amountPaise: number; // positive safe integer
  type: TxType;
  categoryId: CategoryKey;
  name: string;
  note: string;
  dateISO: string; // yyyy-mm-dd (local calendar date)
  timeHHMM: string; // HH:mm
  recurring: boolean;
  iconId?: string; // optional UI icon override key; UI derives icons from category by default
  source: RecordSource;
  createdAt: string; // ISO timestamp
  updatedAt: string;
}

export interface GoalRecord {
  id: string;
  name: string;
  iconId: string; // key into the UI icon map
  colorKey: CategoryKey;
  viz: "segments" | "bar" | "ring" | "dots";
  targetPaise: number; // positive safe integer
  targetDate?: string; // yyyy-mm-dd
  source: RecordSource;
  createdAt: string;
  updatedAt: string;
}

export interface ContributionRecord {
  id: string;
  goalId: string;
  amountPaise: number; // positive safe integer (allocations are always money in)
  dateISO: string;
  note: string;
  source: RecordSource;
  createdAt: string;
  updatedAt: string;
}

/* ── Identifiers, dates, money ──────────────────────────────────────── */
let idCounter = 0;
export function newId(prefix = "id"): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return `${prefix}-${uuid}`;
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
}

/** Local calendar date as yyyy-mm-dd (no UTC-shift surprises). */
export function todayISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function nowISO(): string {
  return new Date().toISOString();
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function assertDateISO(value: string): void {
  if (!DATE_RE.test(value)) throw new Error(`Invalid dateISO "${value}" (want yyyy-mm-dd)`);
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new Error(`Invalid calendar date "${value}"`);
  }
}

export function assertAmountPaise(value: number): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`Invalid amountPaise ${value} (want positive safe integer)`);
  }
}

/** Rupees (number, may have decimals) -> paise integer, rounding to nearest paise. */
export function rupeesToPaise(rupees: number): number {
  const paise = Math.round(rupees * 100);
  assertAmountPaise(paise);
  return paise;
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}
