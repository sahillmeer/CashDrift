import type { ActivityTransaction } from "./mock";
import type { CategoryKey } from "../theme/themes";

/**
 * Pure Home aggregates over transaction view models (signed rupees).
 * Month boundaries are local calendar months: [yyyy-mm-01, todayISO].
 * Future-dated records never count toward the current month.
 */
export function monthPrefix(todayISO: string): string {
  return todayISO.slice(0, 7);
}

/**
 * Records dated up to today. Future-dated records stay stored (and remain
 * manageable in Activity/Goals) but never affect current summaries.
 */
export function visibleUpTo<T extends { dateISO: string }>(items: T[], todayISO: string): T[] {
  return items.filter((tx) => tx.dateISO <= todayISO);
}

export function inCurrentMonth(dateISO: string, todayISO: string): boolean {
  return dateISO >= `${monthPrefix(todayISO)}-01` && dateISO <= todayISO;
}

export interface Totals {
  income: number;
  expense: number; // absolute rupees
  net: number;
}

export function summarizeTransactions(items: ActivityTransaction[]): Totals {
  let income = 0;
  let expense = 0;
  for (const tx of items) {
    if (tx.amount >= 0) income += tx.amount;
    else expense += Math.abs(tx.amount);
  }
  return { income, expense, net: income - expense };
}

export function currentMonthTotals(items: ActivityTransaction[], todayISO: string): Totals {
  return summarizeTransactions(items.filter((tx) => inCurrentMonth(tx.dateISO, todayISO)));
}

export interface MonthCategorySlice {
  key: CategoryKey;
  total: number; // rupees spent this month
  pct: number; // share of current-month expenses
}

export function currentMonthCategoryBreakdown(
  items: ActivityTransaction[],
  todayISO: string,
): MonthCategorySlice[] {
  const monthExpenses = items.filter((tx) => tx.amount < 0 && inCurrentMonth(tx.dateISO, todayISO));
  const totalExpense = monthExpenses.reduce((s, tx) => s + Math.abs(tx.amount), 0);
  const byKey = new Map<CategoryKey, number>();
  for (const tx of monthExpenses) {
    byKey.set(tx.categoryKey, (byKey.get(tx.categoryKey) ?? 0) + Math.abs(tx.amount));
  }
  return [...byKey.entries()]
    .map(([key, total]) => ({
      key,
      total,
      pct: totalExpense > 0 ? Math.round((total / totalExpense) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export interface SafeToSpend {
  spent: number; // rupees spent this month (expenses up to today)
  remaining: number | null; // null when no budget configured
  fraction: number; // 0..1 of budget spent (0 when no budget)
}

export function safeToSpend(
  items: ActivityTransaction[],
  budgetPaise: number | null,
  todayISO: string,
): SafeToSpend {
  const spent = items
    .filter((tx) => tx.amount < 0 && inCurrentMonth(tx.dateISO, todayISO))
    .reduce((s, tx) => s + Math.abs(tx.amount), 0);
  if (budgetPaise === null) {
    return { spent, remaining: null, fraction: 0 };
  }
  const budgetRupees = budgetPaise / 100;
  return {
    spent,
    remaining: Math.max(budgetRupees - spent, 0),
    fraction: budgetRupees > 0 ? Math.min(spent / budgetRupees, 1) : 0,
  };
}

/**
 * Cumulative balance at the end of each day in the trailing window.
 * Returns one point per day; hasData=false when the window is empty.
 */
export function dailyCumulative(
  items: ActivityTransaction[],
  endISO: string,
  days = 30,
): { points: number[]; hasData: boolean } {
  const sorted = [...items].sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  const points: number[] = [];
  let cumulative = 0;
  let idx = 0;
  const end = new Date(`${endISO}T00:00:00Z`);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (days - 1));

  // Balance carried into the window.
  const startISO = start.toISOString().slice(0, 10);
  while (idx < sorted.length && sorted[idx].dateISO < startISO) {
    cumulative += sorted[idx].amount;
    idx += 1;
  }
  for (let i = 0; i < days; i += 1) {
    const day = new Date(start);
    day.setUTCDate(day.getUTCDate() + i);
    const iso = day.toISOString().slice(0, 10);
    while (idx < sorted.length && sorted[idx].dateISO <= iso) {
      cumulative += sorted[idx].amount;
      idx += 1;
    }
    points.push(cumulative);
  }
  const hasData = sorted.length > 0;
  return { points, hasData };
}
