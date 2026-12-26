/**
 * CashDrift — Pure Recurring Bills Engine (Phase 8 Integrity Hardened)
 * Integer-paise amounts, deterministic date math, lossless undo, zero double-counting.
 */

import type { TransactionRecord } from './models.ts';
import { addPaise, asPaise, sumPaise, type Paise } from './money.ts';

export type RecurrenceFrequency = 'weekly' | 'monthly' | 'yearly';

/** Lossless snapshot of a completed payment so deleting/undoing restores exact prior state */
export interface BillPaymentEntry {
  transactionId: string;
  occurrenceKey: string;
  previousDueDate: string;
  paidDate: string;
  amountPaise: Paise;
}

export interface RecurringBill {
  id: string;
  name: string;
  /** Positive integer paise */
  amountPaise: Paise;
  category: string;
  categoryId?: string;
  frequency: RecurrenceFrequency;
  /** Anchor day-of-month (1..31) for monthly/yearly bills so Jan 31 -> Feb 28 -> Mar 31 works cleanly */
  anchorDay: number;
  /** Next unpaid due date in local ISO format YYYY-MM-DD */
  dueDate: string;
  active: boolean;
  /** Cycle key of the most recently paid occurrence (prevents duplicate payment entries) */
  lastPaidCycleKey: string | null;
  lastPaidDate: string | null;
  lastPaidTransactionId: string | null;
  /** Rolling payment history (capped at 24) for safe undo & linked-transaction deletion recovery */
  paymentHistory?: BillPaymentEntry[];
  createdAt: number;
  updatedAt: number;
}

export type BillStatus = 'paused' | 'overdue' | 'due-today' | 'upcoming' | 'paid';

export interface EvaluatedBill {
  bill: RecurringBill;
  status: BillStatus;
  daysUntilDue: number;
  occurrenceKey: string;
  isPaidThisCycle: boolean;
  /** Unpaid occurrence count due inside current budget cycle (handles multi-week bills!) */
  unpaidOccurrencesInCycle: number;
  /** Most recent payment entry if it occurred in the current cycle or can be undone */
  latestUndoablePayment: BillPaymentEntry | null;
}

function parseIso(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  return { year: y, month: m, day: d };
}

function formatIso(year: number, month1: number, day: number): string {
  return `${year}-${String(month1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

export function diffDaysIso(fromDate: string, toDate: string): number {
  const a = parseIso(fromDate);
  const b = parseIso(toDate);
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86_400_000);
}

export function getBillOccurrenceKey(
  bill: Pick<RecurringBill, 'id' | 'frequency'>,
  dueDate: string
): string {
  return `${bill.id}::${bill.frequency}::${dueDate}`;
}

export function advanceDueDate(
  currentDueDate: string,
  frequency: RecurrenceFrequency,
  anchorDay: number
): string {
  const { year, month, day } = parseIso(currentDueDate);
  const targetAnchor = Math.max(1, Math.min(31, Math.trunc(anchorDay || day)));

  if (frequency === 'weekly') {
    const dt = new Date(Date.UTC(year, month - 1, day + 7));
    return formatIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  if (frequency === 'monthly') {
    let nextMonth = month + 1;
    let nextYear = year;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    const maxDay = daysInMonth(nextYear, nextMonth);
    return formatIso(nextYear, nextMonth, Math.min(targetAnchor, maxDay));
  }

  const nextYear = year + 1;
  const maxDay = daysInMonth(nextYear, month);
  return formatIso(nextYear, month, Math.min(targetAnchor, maxDay));
}

export function hasLinkedPaymentForOccurrence(
  bill: RecurringBill,
  occurrenceKey: string,
  transactions: readonly TransactionRecord[]
): boolean {
  // Check actual transaction store first so deleted orphaned payments don't falsely lock a bill
  const hasTx = transactions.some(
    (t) =>
      t.type === 'expense' &&
      t.recurringBillId === bill.id &&
      t.recurringCycleKey === occurrenceKey
  );
  if (hasTx) return true;
  if (bill.lastPaidCycleKey === occurrenceKey && bill.lastPaidTransactionId) {
    // Only trust flag if matching tx is still present OR legacy bill has no history tracking
    return transactions.some((t) => t.id === bill.lastPaidTransactionId);
  }
  return bill.lastPaidCycleKey === occurrenceKey && !bill.lastPaidTransactionId;
}

/**
 * Count every unpaid occurrence of an active bill due on or before `cycleEndDate`.
 * Fixes weekly multi-occurrence undercounting inside custom/monthly cycles!
 * Hard-capped at 12 iterations to guard against ancient missed dates.
 */
export function countUnpaidOccurrencesInCycle(
  bill: RecurringBill,
  cycleEndDate: string,
  transactions: readonly TransactionRecord[]
): number {
  if (!bill.active) return 0;
  if (bill.dueDate > cycleEndDate) return 0;

  let count = 0;
  let cursor = bill.dueDate;
  const MAX_STEPS = 12;

  for (let i = 0; i < MAX_STEPS; i++) {
    if (cursor > cycleEndDate) break;
    const occKey = getBillOccurrenceKey(bill, cursor);
    if (!hasLinkedPaymentForOccurrence(bill, occKey, transactions)) {
      count += 1;
    }
    const next = advanceDueDate(cursor, bill.frequency, bill.anchorDay);
    if (next <= cursor) break;
    cursor = next;
  }

  return count;
}

/**
 * Pure helper to restore a RecurringBill when a linked payment is undone or deleted.
 */
export function restoreBillAfterPaymentRemoval(
  bill: RecurringBill,
  removedTransactionId: string
): RecurringBill {
  const history = [...(bill.paymentHistory ?? [])];
  const matchIdx = history.findIndex((h) => h.transactionId === removedTransactionId);

  if (matchIdx === -1) {
    // Fallback for legacy bills paid before paymentHistory existed
    if (bill.lastPaidTransactionId === removedTransactionId) {
      return {
        ...bill,
        lastPaidCycleKey: null,
        lastPaidDate: null,
        lastPaidTransactionId: null,
      };
    }
    return bill;
  }

  const removedEntry = history[matchIdx];
  const remainingHistory = history.filter((h) => h.transactionId !== removedTransactionId);
  const wasLatest = bill.lastPaidTransactionId === removedTransactionId;
  const newLatest = remainingHistory[remainingHistory.length - 1] ?? null;

  return {
    ...bill,
    dueDate: wasLatest ? removedEntry.previousDueDate : bill.dueDate,
    lastPaidCycleKey: wasLatest ? (newLatest?.occurrenceKey ?? null) : bill.lastPaidCycleKey,
    lastPaidDate: wasLatest ? (newLatest?.paidDate ?? null) : bill.lastPaidDate,
    lastPaidTransactionId: wasLatest
      ? (newLatest?.transactionId ?? null)
      : bill.lastPaidTransactionId,
    paymentHistory: remainingHistory,
  };
}

/**
 * Pure helper returning the updated bill + payment history entry when marking paid.
 */
export function buildPaidBillUpdate(
  bill: RecurringBill,
  occurrenceKey: string,
  paymentTxId: string,
  paidDate: string,
  now: number
): RecurringBill {
  const entry: BillPaymentEntry = {
    transactionId: paymentTxId,
    occurrenceKey,
    previousDueDate: bill.dueDate,
    paidDate,
    amountPaise: bill.amountPaise,
  };
  const nextHistory = [...(bill.paymentHistory ?? []), entry].slice(-24);

  return {
    ...bill,
    dueDate: advanceDueDate(bill.dueDate, bill.frequency, bill.anchorDay),
    lastPaidCycleKey: occurrenceKey,
    lastPaidDate: paidDate,
    lastPaidTransactionId: paymentTxId,
    paymentHistory: nextHistory,
    updatedAt: now,
  };
}

export function evaluateRecurringBills(
  bills: readonly RecurringBill[],
  transactions: readonly TransactionRecord[],
  todayDate: string,
  cycleStartDate: string,
  cycleEndDate: string
): EvaluatedBill[] {
  return bills
    .map((bill) => {
      const occurrenceKey = getBillOccurrenceKey(bill, bill.dueDate);
      const daysUntilDue = diffDaysIso(todayDate, bill.dueDate);
      const paidInCurrentCycle = transactions.some(
        (t) =>
          t.type === 'expense' &&
          t.isRecurringBill &&
          t.recurringBillId === bill.id &&
          t.date >= cycleStartDate &&
          t.date <= cycleEndDate
      );
      const unpaidOccurrencesInCycle = countUnpaidOccurrencesInCycle(
        bill,
        cycleEndDate,
        transactions
      );

      const history = bill.paymentHistory ?? [];
      const latestEntry = history.length > 0 ? history[history.length - 1] : null;
      const latestUndoablePayment =
        latestEntry && transactions.some((t) => t.id === latestEntry.transactionId)
          ? latestEntry
          : null;

      if (!bill.active) {
        return {
          bill,
          status: 'paused' as const,
          daysUntilDue,
          occurrenceKey,
          isPaidThisCycle: paidInCurrentCycle,
          unpaidOccurrencesInCycle: 0,
          latestUndoablePayment,
        };
      }

      if (hasLinkedPaymentForOccurrence(bill, occurrenceKey, transactions)) {
        return {
          bill,
          status: 'paid' as const,
          daysUntilDue,
          occurrenceKey,
          isPaidThisCycle: true,
          unpaidOccurrencesInCycle,
          latestUndoablePayment,
        };
      }

      if (daysUntilDue < 0) {
        return {
          bill,
          status: 'overdue' as const,
          daysUntilDue,
          occurrenceKey,
          isPaidThisCycle: paidInCurrentCycle,
          unpaidOccurrencesInCycle,
          latestUndoablePayment,
        };
      }

      if (daysUntilDue === 0) {
        return {
          bill,
          status: 'due-today' as const,
          daysUntilDue,
          occurrenceKey,
          isPaidThisCycle: paidInCurrentCycle,
          unpaidOccurrencesInCycle,
          latestUndoablePayment,
        };
      }

      return {
        bill,
        status: 'upcoming' as const,
        daysUntilDue,
        occurrenceKey,
        isPaidThisCycle: paidInCurrentCycle,
        unpaidOccurrencesInCycle,
        latestUndoablePayment,
      };
    })
    .sort((a, b) => {
      const rank: Record<BillStatus, number> = {
        overdue: 0,
        'due-today': 1,
        upcoming: 2,
        paid: 3,
        paused: 4,
      };
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      return a.bill.dueDate.localeCompare(b.bill.dueDate);
    });
}

export interface CycleBillsCommitment {
  paidBillsInCyclePaise: Paise;
  unpaidBillsInCyclePaise: Paise;
  totalTrackedBillsInCyclePaise: Paise;
  overdueCount: number;
  upcomingCount: number;
  paidCount: number;
}

/**
 * Pure commitment calculator for Safe-to-Spend integration.
 *
 * - Paid linked bill transactions in current cycle -> `paidBillsInCyclePaise`.
 * - Every active unpaid occurrence due on or before `cycleEndDate` (including
 *   multiple weekly occurrences AND overdue bills!) -> `unpaidBillsInCyclePaise`.
 * - Marking a bill paid shifts that occurrence from unpaid -> paid, leaving
 *   `paid + unpaid` identical (zero double-counting!).
 * - Paused bills never reserve funds.
 */
export function calculateCycleBillsCommitment(
  bills: readonly RecurringBill[],
  transactions: readonly TransactionRecord[],
  todayDate: string,
  cycleStartDate: string,
  cycleEndDate: string
): CycleBillsCommitment {
  const evaluated = evaluateRecurringBills(
    bills,
    transactions,
    todayDate,
    cycleStartDate,
    cycleEndDate
  );

  const paidBillsInCyclePaise = sumPaise(
    transactions
      .filter(
        (t) =>
          t.type === 'expense' &&
          t.isRecurringBill &&
          Boolean(t.recurringBillId) &&
          t.date >= cycleStartDate &&
          t.date <= cycleEndDate
      )
      .map((t) => t.amountPaise)
  );

  let unpaidTotal = 0;
  let overdueCount = 0;
  let upcomingCount = 0;
  let paidCount = 0;

  for (const item of evaluated) {
    if (!item.bill.active) continue;

    if (item.isPaidThisCycle) {
      paidCount += 1;
    }

    if (item.unpaidOccurrencesInCycle > 0) {
      if (item.status === 'overdue') {
        overdueCount += 1;
      } else {
        upcomingCount += 1;
      }
      unpaidTotal += item.bill.amountPaise * item.unpaidOccurrencesInCycle;
    }
  }

  const unpaidBillsInCyclePaise = asPaise(unpaidTotal);
  const totalTrackedBillsInCyclePaise = addPaise(paidBillsInCyclePaise, unpaidBillsInCyclePaise);

  return {
    paidBillsInCyclePaise,
    unpaidBillsInCyclePaise,
    totalTrackedBillsInCyclePaise,
    overdueCount,
    upcomingCount,
    paidCount,
  };
}
