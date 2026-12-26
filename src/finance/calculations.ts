/**
 * CashDrift — Pure Financial Calculation Engine
 *
 * UI-independent, zero side effects, integer-paise arithmetic only.
 */

import type { BudgetProfile, GoalRecord, TransactionRecord, ValueScore } from './models.ts';
import { sumContributionsInRange } from './goals.ts';
import { calculateCycleBillsCommitment, type RecurringBill } from './recurring.ts';
import {
  addPaise,
  asPaise,
  floorDivInt,
  formatPaise,
  formatPaiseCompact,
  percentInt,
  percentTenthsInt,
  roundDivInt,
  subtractPaise,
  sumPaise,
  type Paise,
} from './money.ts';

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  return { year: y, month: m, day: d };
}

export function formatIsoDate(year: number, month1: number, day: number): string {
  return `${year}-${String(month1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getYearMonth(dateStr: string): string {
  return dateStr.slice(0, 7);
}

/**
 * Pure calendar budget-cycle window calculator supporting custom monthStartDay (1..28).
 * Works across 28/29/30/31-day months, leap years, and Dec -> Jan year rollovers.
 */
export function getMonthProgress(
  todayDateStr: string,
  monthStartDay = 1
): {
  yearMonth: string;
  cycleStartDate: string;
  cycleEndDate: string;
  dayIndex: number;
  totalDays: number;
  daysLeft: number;
} {
  const { year, month, day } = parseDateParts(todayDateStr);
  const startDay = Math.max(1, Math.min(28, Math.trunc(monthStartDay || 1)));

  if (startDay === 1) {
    const totalDays = getDaysInMonth(year, month - 1);
    const clampedDay = Math.max(1, Math.min(totalDays, day));
    const daysLeft = totalDays - clampedDay + 1;
    return {
      yearMonth: `${year}-${String(month).padStart(2, '0')}`,
      cycleStartDate: formatIsoDate(year, month, 1),
      cycleEndDate: formatIsoDate(year, month, totalDays),
      dayIndex: clampedDay,
      totalDays,
      daysLeft,
    };
  }

  let startYear = year;
  let startMonth = month;
  if (day < startDay) {
    startMonth -= 1;
    if (startMonth < 1) {
      startMonth = 12;
      startYear -= 1;
    }
  }

  let endMonth = startMonth + 1;
  let endYear = startYear;
  if (endMonth > 12) {
    endMonth = 1;
    endYear += 1;
  }

  const startDt = Date.UTC(startYear, startMonth - 1, startDay);
  const nextCycleStartDt = Date.UTC(endYear, endMonth - 1, startDay);
  const todayDt = Date.UTC(year, month - 1, day);
  const msPerDay = 86_400_000;

  const totalDays = Math.round((nextCycleStartDt - startDt) / msPerDay);
  const dayIndex = Math.max(1, Math.min(totalDays, Math.round((todayDt - startDt) / msPerDay) + 1));
  const daysLeft = totalDays - dayIndex + 1;

  const endDt = new Date(nextCycleStartDt - msPerDay);
  const cycleStartDate = formatIsoDate(startYear, startMonth, startDay);
  const cycleEndDate = formatIsoDate(
    endDt.getUTCFullYear(),
    endDt.getUTCMonth() + 1,
    endDt.getUTCDate()
  );

  return {
    yearMonth: `${startYear}-${String(startMonth).padStart(2, '0')}`,
    cycleStartDate,
    cycleEndDate,
    dayIndex,
    totalDays,
    daysLeft,
  };
}

export function getHourlyRatePaise(profile: BudgetProfile): Paise {
  const hours = Math.max(1, Math.trunc(profile.monthlyWorkingHours));
  return asPaise(floorDivInt(Math.max(0, profile.monthlyBudgetPaise), hours));
}

export function getDailyBaseAllowancePaise(profile: BudgetProfile, totalDaysInMonth: number): Paise {
  const days = Math.max(1, Math.trunc(totalDaysInMonth));
  return asPaise(floorDivInt(Math.max(0, profile.monthlyBudgetPaise), days));
}

export interface TimeCostResult {
  mode: 'income' | 'student';
  /** Quantity scaled by 10 as pure integer (e.g. 59 => 5.9 hrs/days) */
  tenths: number;
  shortLabel: string;
  fullLabel: string;
}

function formatTenths(tenths: number): string {
  const whole = Math.floor(tenths / 10);
  const frac = tenths % 10;
  return frac === 0 ? `${whole}` : `${whole}.${frac}`;
}

/**
 * Time-Cost translation using pure integer math (scaled in tenths).
 * - Income Mode: monthly income / working hours = hourly rate; expense / hourly rate = work hours.
 * - Student Mode: monthly allowance / days in month = daily budget; expense / daily budget = budget days.
 */
export function calculateTimeCost(
  amountPaise: Paise,
  profile: BudgetProfile,
  totalDaysInMonth: number
): TimeCostResult {
  if (amountPaise <= 0) {
    return {
      mode: profile.mode,
      tenths: 0,
      shortLabel: profile.mode === 'income' ? '0 hrs' : '0 days',
      fullLabel: profile.mode === 'income' ? '0 hrs of work' : '0 days of budget',
    };
  }

  if (profile.mode === 'income') {
    const hourlyRate = getHourlyRatePaise(profile);
    if (hourlyRate <= 0) {
      return { mode: 'income', tenths: 0, shortLabel: '—', fullLabel: 'Set income & hours' };
    }
    const tenths = roundDivInt(amountPaise * 10, hourlyRate);
    if (tenths === 0) {
      return {
        mode: 'income',
        tenths: 0,
        shortLabel: '< 0.1 hr',
        fullLabel: '< 0.1 hr of work',
      };
    }
    const value = formatTenths(tenths);
    const unit = tenths === 10 ? 'hr' : 'hrs';
    return {
      mode: 'income',
      tenths,
      shortLabel: `${value} ${unit}`,
      fullLabel: `${value} ${unit} of work`,
    };
  }

  const dailyBase = getDailyBaseAllowancePaise(profile, totalDaysInMonth);
  if (dailyBase <= 0) {
    return { mode: 'student', tenths: 0, shortLabel: '—', fullLabel: 'Set allowance' };
  }
  const tenths = roundDivInt(amountPaise * 10, dailyBase);
  if (tenths === 0) {
    return {
      mode: 'student',
      tenths: 0,
      shortLabel: '< 0.1 day',
      fullLabel: '< 0.1 day of budget',
    };
  }
  const value = formatTenths(tenths);
  const unit = tenths === 10 ? 'day' : 'days';
  return {
    mode: 'student',
    tenths,
    shortLabel: `${value} ${unit}`,
    fullLabel: `${value} ${unit} of budget`,
  };
}

export interface SafeToSpendResult {
  yearMonth: string;
  cycleStartDate: string;
  cycleEndDate: string;
  dayIndex: number;
  totalDays: number;
  daysLeft: number;
  monthlyBudgetPaise: Paise;
  fixedCommitmentsPaise: Paise;
  savingsAllocationPaise: Paise;
  cycleGoalContributionsPaise: Paise;
  committedPaise: Paise;
  variableSpentMonthPaise: Paise;
  recurringRecordedMonthPaise: Paise;
  spentTodayPaise: Paise;
  remainingPoolPaise: Paise;
  safePerDayPaise: Paise;
  deficitPaise: Paise;
  fixedPctTenths: number;
  spentPctTenths: number;
  leftPctTenths: number;
  paceNote: string;
  rateNote: string;
  timeCost: TimeCostResult;
}

/**
 * Calculate Safe-to-Spend Today using pure integer paise arithmetic.
 * Recurring bills marked `isRecurringBill: true` are explicitly EXCLUDED from
 * variable spend to prevent double-counting against `fixedCommitmentsPaise`.
 */
export function calculateSafeToSpend(
  profile: BudgetProfile,
  transactions: readonly TransactionRecord[],
  todayDateStr: string,
  recurringBills: readonly RecurringBill[] = [],
  goals: readonly GoalRecord[] = []
): SafeToSpendResult {
  const { yearMonth, cycleStartDate, cycleEndDate, dayIndex, totalDays, daysLeft } =
    getMonthProgress(todayDateStr, profile.monthStartDay ?? 1);

  const cycleTx = transactions.filter(
    (t) => t.date >= cycleStartDate && t.date <= cycleEndDate
  );
  const variableMonthExpenses = cycleTx.filter(
    (t) => t.type === 'expense' && !t.isRecurringBill
  );
  const recurringMonthExpenses = cycleTx.filter(
    (t) => t.type === 'expense' && t.isRecurringBill
  );

  const variableSpentMonthPaise = sumPaise(variableMonthExpenses.map((t) => t.amountPaise));
  const recurringRecordedMonthPaise = sumPaise(recurringMonthExpenses.map((t) => t.amountPaise));
  const spentTodayPaise = sumPaise(
    variableMonthExpenses.filter((t) => t.date === todayDateStr).map((t) => t.amountPaise)
  );

  // Zero double-counting: compare profile baseline fixed commitments against
  // tracked recurring bills (paid in cycle + unpaid/overdue active in cycle).
  const billsCommitment =
    recurringBills.length > 0
      ? calculateCycleBillsCommitment(
          recurringBills,
          transactions,
          todayDateStr,
          cycleStartDate,
          cycleEndDate
        )
      : null;

  const effectiveFixedCommitmentsPaise = billsCommitment
    ? profile.fixedCommitmentMode === 'baseline-plus-bills'
      ? addPaise(profile.fixedCommitmentsPaise, billsCommitment.totalTrackedBillsInCyclePaise)
      : asPaise(Math.max(profile.fixedCommitmentsPaise, billsCommitment.totalTrackedBillsInCyclePaise))
    : profile.fixedCommitmentsPaise;

  // Zero double-counting: compare planned savings allocation against actual dated goal
  // contributions inside this cycle. Contributions are NOT variable expenses.
  const cycleGoalContributionsPaise =
    goals.length > 0 ? sumContributionsInRange(goals, cycleStartDate, cycleEndDate) : asPaise(0);
  const effectiveSavingsPaise = asPaise(
    Math.max(profile.savingsAllocationPaise, cycleGoalContributionsPaise)
  );

  const committedPaise = addPaise(effectiveFixedCommitmentsPaise, effectiveSavingsPaise);
  const remainingPoolPaise = subtractPaise(
    subtractPaise(profile.monthlyBudgetPaise, committedPaise),
    variableSpentMonthPaise
  );

  const safePerDayPaise =
    remainingPoolPaise > 0 ? asPaise(floorDivInt(remainingPoolPaise, daysLeft)) : asPaise(0);
  const deficitPaise = remainingPoolPaise < 0 ? asPaise(-remainingPoolPaise) : asPaise(0);

  const budgetDenom = Math.max(1, profile.monthlyBudgetPaise);
  const fixedPctTenths = Math.min(1000, percentTenthsInt(committedPaise, budgetDenom));
  const spentPctTenths = Math.min(
    Math.max(0, 1000 - fixedPctTenths),
    percentTenthsInt(variableSpentMonthPaise, budgetDenom)
  );
  const leftPctTenths =
    remainingPoolPaise > 0 ? Math.max(0, 1000 - fixedPctTenths - spentPctTenths) : 0;

  const baseDaily = getDailyBaseAllowancePaise(profile, totalDays);
  const timeCost = calculateTimeCost(safePerDayPaise, profile, totalDays);

  let paceNote: string;
  if (deficitPaise > 0) {
    paceNote = `Above flexible pool by ${formatPaise(deficitPaise, { showSymbol: true })} — take it easy`;
  } else if (remainingPoolPaise === 0) {
    paceNote = 'Flexible pool fully used for this cycle';
  } else if (profile.mode === 'student') {
    paceNote = `Spreads evenly across ${daysLeft} remaining ${daysLeft === 1 ? 'day' : 'days'}`;
  } else if (safePerDayPaise >= baseDaily / 2) {
    paceNote = 'Comfortable pace · fixed & savings set aside';
  } else {
    paceNote = 'Tighter pace · bills & savings remain protected';
  }

  const rateNote =
    profile.mode === 'income'
      ? `Rate: ${formatPaise(getHourlyRatePaise(profile), { showSymbol: true })}/hr (${profile.monthlyWorkingHours} hrs/mo) · local data`
      : `Base pace: ${formatPaise(baseDaily, { showSymbol: true })}/day (${totalDays} days) · local data`;

  return {
    yearMonth,
    cycleStartDate,
    cycleEndDate,
    dayIndex,
    totalDays,
    daysLeft,
    monthlyBudgetPaise: profile.monthlyBudgetPaise,
    fixedCommitmentsPaise: effectiveFixedCommitmentsPaise,
    savingsAllocationPaise: effectiveSavingsPaise,
    cycleGoalContributionsPaise,
    committedPaise,
    variableSpentMonthPaise,
    recurringRecordedMonthPaise,
    spentTodayPaise,
    remainingPoolPaise,
    safePerDayPaise,
    deficitPaise,
    fixedPctTenths,
    spentPctTenths,
    leftPctTenths,
    paceNote,
    rateNote,
    timeCost,
  };
}

export interface MonthlySummary {
  totalIncomePaise: Paise;
  totalVariableExpensesPaise: Paise;
  totalRecurringExpensesPaise: Paise;
  totalExpensesPaise: Paise;
  netCashFlowPaise: Paise;
}

export function calculateMonthlySummary(
  transactions: readonly TransactionRecord[],
  yearMonth: string
): MonthlySummary {
  const monthTx = transactions.filter((t) => getYearMonth(t.date) === yearMonth);
  const totalIncomePaise = sumPaise(
    monthTx.filter((t) => t.type === 'income').map((t) => t.amountPaise)
  );
  const totalVariableExpensesPaise = sumPaise(
    monthTx.filter((t) => t.type === 'expense' && !t.isRecurringBill).map((t) => t.amountPaise)
  );
  const totalRecurringExpensesPaise = sumPaise(
    monthTx.filter((t) => t.type === 'expense' && t.isRecurringBill).map((t) => t.amountPaise)
  );
  const totalExpensesPaise = addPaise(totalVariableExpensesPaise, totalRecurringExpensesPaise);
  const netCashFlowPaise = subtractPaise(totalIncomePaise, totalExpensesPaise);

  return {
    totalIncomePaise,
    totalVariableExpensesPaise,
    totalRecurringExpensesPaise,
    totalExpensesPaise,
    netCashFlowPaise,
  };
}

export interface ValueScoreShare {
  taggedTotalPaise: Paise;
  untaggedTotalPaise: Paise;
  worthPaise: Paise;
  neutralPaise: Paise;
  regretPaise: Paise;
  worthPct: number;
  neutralPct: number;
  regretPct: number;
  worthCount: number;
  neutralCount: number;
  regretCount: number;
  reflection: string;
}

function normalizeThreeShares(
  a: number,
  b: number,
  c: number,
  total: number
): [number, number, number] {
  if (total <= 0) return [0, 0, 0];
  const raw = [a, b, c].map((val, idx) => {
    const scaled = BigInt(val) * 100n;
    const t = BigInt(total);
    return {
      idx,
      floor: Number(scaled / t),
      rem: Number(scaled % t),
    };
  });
  let sum = raw[0].floor + raw[1].floor + raw[2].floor;
  const sorted = [...raw].sort((x, y) => y.rem - x.rem);
  for (let i = 0; i < sorted.length && sum < 100; i++) {
    sorted[i].floor += 1;
    sum += 1;
  }
  return [raw[0].floor, raw[1].floor, raw[2].floor];
}

export function calculateValueScoreShare(
  transactions: readonly TransactionRecord[]
): ValueScoreShare {
  const expenses = transactions.filter((t) => t.type === 'expense');

  const bucket = (score: ValueScore) => expenses.filter((t) => t.valueScore === score);
  const worthItems = bucket('worth');
  const neutralItems = bucket('neutral');
  const regretItems = bucket('regret');
  const untaggedItems = expenses.filter((t) => t.valueScore === null);

  const worthPaise = sumPaise(worthItems.map((t) => t.amountPaise));
  const neutralPaise = sumPaise(neutralItems.map((t) => t.amountPaise));
  const regretPaise = sumPaise(regretItems.map((t) => t.amountPaise));
  const untaggedTotalPaise = sumPaise(untaggedItems.map((t) => t.amountPaise));
  const taggedTotalPaise = addPaise(addPaise(worthPaise, neutralPaise), regretPaise);

  const [worthPct, neutralPct, regretPct] = normalizeThreeShares(
    worthPaise,
    neutralPaise,
    regretPaise,
    taggedTotalPaise
  );

  let reflection: string;
  if (taggedTotalPaise === 0) {
    reflection = 'Tag a few expenses with Worth It, Neutral, or Regret to see where your money feels best spent.';
  } else if (worthPct >= 60) {
    reflection = `${worthPct}% of your tagged spending went to Worth It choices — calm, intentional momentum.`;
  } else if (regretPct >= 25) {
    reflection = `${regretPct}% of tagged rupees landed in Regret — a quiet moment to review those purchases.`;
  } else {
    reflection = `${worthPct}% Worth It, ${neutralPct}% Neutral, and ${regretPct}% Regret across ${formatPaise(taggedTotalPaise, { showSymbol: true })} tagged.`;
  }

  return {
    taggedTotalPaise,
    untaggedTotalPaise,
    worthPaise,
    neutralPaise,
    regretPaise,
    worthPct,
    neutralPct,
    regretPct,
    worthCount: worthItems.length,
    neutralCount: neutralItems.length,
    regretCount: regretItems.length,
    reflection,
  };
}

export interface CategoryBreakdownItem {
  name: string;
  amountPaise: Paise;
  percent: number;
  tone: 'primary' | 'secondary' | 'tertiary';
}

export function calculateCategoryBreakdown(
  transactions: readonly TransactionRecord[]
): { totalPaise: Paise; categories: CategoryBreakdownItem[] } {
  const expenses = transactions.filter((t) => t.type === 'expense');
  const map = new Map<string, number>();

  for (const tx of expenses) {
    map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amountPaise);
  }

  const totalPaise = sumPaise(expenses.map((t) => t.amountPaise));
  const sorted = [...map.entries()].sort((a, b) => b[1] - a[1]);

  const categories: CategoryBreakdownItem[] = sorted.map(([name, amt]) => ({
    name,
    amountPaise: asPaise(amt),
    percent: percentInt(amt, totalPaise),
    tone:
      name === 'Food' || name === 'Education'
        ? 'secondary'
        : name === 'Shopping'
          ? 'tertiary'
          : 'primary',
  }));

  return { totalPaise, categories };
}

export function buildSafeToSpendHeroProps(result: SafeToSpendResult, profile: BudgetProfile) {
  return {
    mode: profile.mode,
    eyebrow: 'Safe to spend today',
    safePerDay: formatPaise(result.safePerDayPaise),
    timeCost: `≈ ${result.timeCost.fullLabel}`,
    paceNote: result.paceNote,
    dayIndex: result.dayIndex,
    totalDays: result.totalDays,
    daysLeft: result.daysLeft,
    budgetTotal: formatPaise(result.monthlyBudgetPaise, { showSymbol: true }),
    fixedTotal: formatPaise(result.committedPaise, { showSymbol: true }),
    spentTotal: formatPaise(result.variableSpentMonthPaise, { showSymbol: true }),
    poolTotal: formatPaise(result.remainingPoolPaise, { showSymbol: true }),
    fixedPct: result.fixedPctTenths / 10,
    spentPct: result.spentPctTenths / 10,
    leftPct: result.leftPctTenths / 10,
    fixedShort: formatPaiseCompact(result.committedPaise),
    spentShort: formatPaiseCompact(result.variableSpentMonthPaise),
    leftShort: formatPaiseCompact(result.remainingPoolPaise > 0 ? result.remainingPoolPaise : asPaise(0)),
    budgetLabel: profile.mode === 'student' ? 'Monthly allowance' : 'Monthly budget',
    fixedLabel: 'Fixed',
    rateNote: result.rateNote,
  };
}
