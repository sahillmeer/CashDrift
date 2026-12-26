/**
 * CashDrift — Pure Category Budgets Engine
 *
 * Integer-paise arithmetic only. Category budgets are OPTIONAL spending lenses
 * and NEVER alter or double-count inside the global Safe-to-Spend calculation.
 */

import type { CategoryRecord } from './categories.ts';
import type { BudgetProfile, TransactionRecord } from './models.ts';
import { asPaise, percentInt, subtractPaise, sumPaise, type Paise } from './money.ts';
import { getMonthProgress } from './calculations.ts';

export type CategoryBudgetPeriod = 'cycle' | 'monthly';
export type CategoryBudgetStatus = 'calm' | 'approaching' | 'exceeded';

export interface CategoryBudgetRecord {
  id: string;
  categoryId: string;
  /** Snapshot label matched cleanly alongside categoryId for legacy/renamed records */
  categoryName: string;
  /** Strictly positive integer paise limit */
  limitPaise: Paise;
  /** 'cycle' respects custom monthStartDay; 'monthly' uses calendar 1..end */
  period: CategoryBudgetPeriod;
  createdAt: number;
  updatedAt: number;
}

export interface CategoryBudgetProgress {
  budget: CategoryBudgetRecord;
  displayName: string;
  spentPaise: Paise;
  /** Positive remaining amount; may be negative when exceeded */
  remainingPaise: Paise;
  /** Exact integer percentage used (0..999+, capped in bar visual separately) */
  percentUsed: number;
  /** Bar fill clamped 0..100 */
  barPercent: number;
  status: CategoryBudgetStatus;
  windowStart: string;
  windowEnd: string;
  transactionCount: number;
}

export function calculateCategoryBudgetProgress(
  budgets: readonly CategoryBudgetRecord[],
  transactions: readonly TransactionRecord[],
  categories: readonly CategoryRecord[],
  profile: Pick<BudgetProfile, 'monthStartDay'>,
  todayDate: string
): CategoryBudgetProgress[] {
  const cycleWin = getMonthProgress(todayDate, profile.monthStartDay ?? 1);
  const calendarWin = getMonthProgress(todayDate, 1);

  return budgets.map((budget) => {
    const win = budget.period === 'cycle' ? cycleWin : calendarWin;
    const cat = categories.find((c) => c.id === budget.categoryId);
    const displayName = cat?.name ?? budget.categoryName;
    const targetLower = displayName.trim().toLowerCase();
    const snapshotLower = budget.categoryName.trim().toLowerCase();

    const matching = transactions.filter((t) => {
      if (t.type !== 'expense') return false;
      if (t.date < win.cycleStartDate || t.date > win.cycleEndDate) return false;
      if (t.categoryId && t.categoryId === budget.categoryId) return true;
      const tLower = t.category.trim().toLowerCase();
      return tLower === targetLower || tLower === snapshotLower;
    });

    const spentPaise = sumPaise(matching.map((t) => t.amountPaise));
    const remainingPaise = subtractPaise(budget.limitPaise, spentPaise);
    const rawPct =
      budget.limitPaise > 0
        ? Math.round((spentPaise * 100) / budget.limitPaise)
        : 0;
    const barPercent = percentInt(spentPaise, budget.limitPaise);

    let status: CategoryBudgetStatus = 'calm';
    if (spentPaise > budget.limitPaise) {
      status = 'exceeded';
    } else if (rawPct >= 75) {
      status = 'approaching';
    }

    return {
      budget,
      displayName,
      spentPaise,
      remainingPaise: asPaise(remainingPaise),
      percentUsed: rawPct,
      barPercent,
      status,
      windowStart: win.cycleStartDate,
      windowEnd: win.cycleEndDate,
      transactionCount: matching.length,
    };
  });
}
