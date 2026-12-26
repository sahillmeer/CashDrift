import type { Paise } from './money.ts';

export type TransactionType = 'expense' | 'income';
export type ValueScore = 'worth' | 'neutral' | 'regret';
export type PaymentMethod = 'upi' | 'card' | 'cash' | 'bank';
export type TimeCostMode = 'income' | 'student';
export type SupportedCurrency = 'INR';
export type Weekday = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
export type DateFormatPreference = 'd-mmm' | 'dd-mm-yyyy' | 'mmm-d';
export type DefaultStartScreen = 'home' | 'activity' | 'goals' | 'insights';
export type FixedCommitmentMode = 'baseline-max' | 'baseline-plus-bills';

export const EXPENSE_CATEGORIES = [
  'Food',
  'Transit',
  'Bills',
  'Shopping',
  'Education',
  'Health',
  'Other',
] as const;

export const INCOME_CATEGORIES = [
  'Salary',
  'Allowance',
  'Freelance',
  'Refund',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];

export interface TransactionRecord {
  id: string;
  type: TransactionType;
  /** Always strictly positive integer paise (100 paise = ₹1) */
  amountPaise: Paise;
  merchant: string;
  category: string;
  /** Stable link to CategoryRecord so renames preserve history without rewriting records */
  categoryId?: string;
  /** Local ISO date string YYYY-MM-DD */
  date: string;
  paymentMethod: PaymentMethod;
  /** Optional satisfaction tag (expenses only; null when untagged or income) */
  valueScore: ValueScore | null;
  /** When true, excluded from variable spend so fixed commitments are never double-counted */
  isRecurringBill: boolean;
  /** Optional link to a RecurringBill record (prevents double-counting & duplicate payments) */
  recurringBillId?: string;
  /** Optional occurrence key matching RecurringBill dueDate cycle */
  recurringCycleKey?: string;
  createdAt: number;
  updatedAt: number;
}

export interface BudgetProfile {
  id: 'default';
  name: string;
  mode: TimeCostMode;
  currency: SupportedCurrency;
  /** Day of month (1..28) when the budget cycle starts */
  monthStartDay: number;
  /** Optional planning-only payday day-of-month (1..28). Never auto-creates income. */
  paydayDay?: number | null;
  /** Preferred weekly Value Score review reminder day */
  weeklyReviewDay?: Weekday;
  /** Display date format preference */
  dateFormat?: DateFormatPreference;
  /** Preferred first screen when opening CashDrift without an explicit hash */
  defaultStartRoute?: DefaultStartScreen;
  /**
   * How profile.fixedCommitmentsPaise combines with tracked recurring bills:
   * - 'baseline-max' (default): max(baseline, tracked) — preserves historical v1–v7 math
   * - 'baseline-plus-bills': baseline (legacy untracked commitments) + tracked bills
   */
  fixedCommitmentMode?: FixedCommitmentMode;
  /** Monthly budget (Income Mode) or monthly allowance (Student Mode), integer paise */
  monthlyBudgetPaise: Paise;
  /** Integer monthly working hours used in Income Mode (e.g. 160, 200) */
  monthlyWorkingHours: number;
  /** Monthly fixed commitments (rent, Wi-Fi, subscriptions), integer paise */
  fixedCommitmentsPaise: Paise;
  /** Monthly savings set-aside allocation, integer paise */
  savingsAllocationPaise: Paise;
  updatedAt: number;
}

export interface GoalContribution {
  id: string;
  /** Strictly positive integer paise */
  amountPaise: Paise;
  /** Local ISO date YYYY-MM-DD */
  date: string;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface GoalRecord {
  id: string;
  title: string;
  /** Opening balance saved prior to logged contributions (preserves legacy goals cleanly) */
  openingSavedPaise?: Paise;
  /** Cached total: openingSavedPaise + sum(contributions.amountPaise) */
  savedPaise: Paise;
  targetPaise: Paise;
  monthlyTargetPaise: Paise;
  tone: 'primary' | 'secondary';
  contributions?: GoalContribution[];
  completedAt?: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface OnboardingDraft {
  step: 1 | 2 | 3 | 4;
  mode: TimeCostMode;
  name: string;
  budgetInput: string;
  hoursInput: string;
  fixedInput: string;
  savingsInput: string;
  monthStartDay: number;
  goalTitle: string;
  goalTargetInput: string;
  themePreference: 'system' | 'light' | 'dark';
  updatedAt: number;
}

export function getTodayLocalDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetLocalDate(baseDateStr: string, deltaDays: number): string {
  const [y, m, d] = baseDateStr.split('-').map((part) => Number.parseInt(part, 10));
  const dt = new Date(y, m - 1, d + deltaDays);
  const ry = dt.getFullYear();
  const rm = String(dt.getMonth() + 1).padStart(2, '0');
  const rd = String(dt.getDate()).padStart(2, '0');
  return `${ry}-${rm}-${rd}`;
}

export function createEntityId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
