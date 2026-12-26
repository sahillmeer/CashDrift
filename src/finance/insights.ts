/**
 * CashDrift — Pure Expanded Insights Analytics Engine
 *
 * Integer-paise math only, zero DOM/chart-library/network dependencies.
 * Feeds the local SVG bar, donut, line, budget-comparison, and goal-trend charts.
 */

import { resolveCategoryForTransaction, type CategoryRecord } from './categories.ts';
import { getDaysInMonth, parseDateParts, formatIsoDate } from './calculations.ts';
import { computeGoalStats } from './goals.ts';
import type { GoalRecord, TransactionRecord } from './models.ts';
import { asPaise, subtractPaise, sumPaise, type Paise } from './money.ts';

export type InsightsRangePreset = 'week' | 'month' | 'last-month' | 'custom';
export type BarGranularity = 'daily' | 'weekly' | 'monthly';

export interface ResolvedDateRange {
  preset: InsightsRangePreset;
  startDate: string;
  endDate: string;
  label: string;
  dayCount: number;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function addDaysUtc(iso: string, delta: number): string {
  const { year, month, day } = parseDateParts(iso);
  const dt = new Date(Date.UTC(year, month - 1, day + delta));
  return formatIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function diffDaysInclusive(startIso: string, endIso: string): number {
  const s = parseDateParts(startIso);
  const e = parseDateParts(endIso);
  const ms = Date.UTC(e.year, e.month - 1, e.day) - Date.UTC(s.year, s.month - 1, s.day);
  return Math.max(1, Math.round(ms / 86_400_000) + 1);
}

export function formatShortDate(iso: string): string {
  const { month, day } = parseDateParts(iso);
  return `${day} ${SHORT_MONTHS[month - 1] ?? ''}`;
}

export function resolveInsightsDateRange(
  preset: InsightsRangePreset,
  todayDate: string,
  customStart?: string,
  customEnd?: string
): ResolvedDateRange {
  const { year, month } = parseDateParts(todayDate);

  if (preset === 'week') {
    const startDate = addDaysUtc(todayDate, -6);
    return {
      preset,
      startDate,
      endDate: todayDate,
      label: `${formatShortDate(startDate)} – ${formatShortDate(todayDate)}`,
      dayCount: 7,
    };
  }

  if (preset === 'last-month') {
    let lmYear = year;
    let lmMonth = month - 1;
    if (lmMonth < 1) {
      lmMonth = 12;
      lmYear -= 1;
    }
    const total = getDaysInMonth(lmYear, lmMonth - 1);
    const startDate = formatIsoDate(lmYear, lmMonth, 1);
    const endDate = formatIsoDate(lmYear, lmMonth, total);
    return {
      preset,
      startDate,
      endDate,
      label: `${SHORT_MONTHS[lmMonth - 1]} ${lmYear}`,
      dayCount: total,
    };
  }

  if (preset === 'custom' && customStart && customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customStart) && /^\d{4}-\d{2}-\d{2}$/.test(customEnd)) {
    const [startDate, endDate] = customStart <= customEnd ? [customStart, customEnd] : [customEnd, customStart];
    return {
      preset,
      startDate,
      endDate,
      label: `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`,
      dayCount: diffDaysInclusive(startDate, endDate),
    };
  }

  // Default: 'month' (calendar month 1..end)
  const total = getDaysInMonth(year, month - 1);
  const startDate = formatIsoDate(year, month, 1);
  const endDate = formatIsoDate(year, month, total);
  return {
    preset: 'month',
    startDate,
    endDate,
    label: `${SHORT_MONTHS[month - 1]} ${year}`,
    dayCount: total,
  };
}

export interface TimeSeriesBucket {
  key: string;
  label: string;
  fullLabel: string;
  expensePaise: Paise;
  incomePaise: Paise;
  netPaise: Paise;
}

export interface TimeSeriesResult {
  buckets: TimeSeriesBucket[];
  maxExpensePaise: Paise;
  maxCombinedPaise: Paise;
  totalExpensePaise: Paise;
  totalIncomePaise: Paise;
  netPaise: Paise;
}

function weekStartMonday(iso: string): string {
  const { year, month, day } = parseDateParts(iso);
  const dt = new Date(Date.UTC(year, month - 1, day));
  const dow = dt.getUTCDay(); // 0=Sun..6=Sat
  const offset = dow === 0 ? -6 : 1 - dow;
  return addDaysUtc(iso, offset);
}

/**
 * Pure spending & income time-series aggregator supporting daily, weekly, and monthly buckets.
 * Honest zero-filled gaps across the selected range so trends are never distorted.
 */
export function buildTimeSeries(
  transactions: readonly TransactionRecord[],
  startDate: string,
  endDate: string,
  granularity: BarGranularity
): TimeSeriesResult {
  const map = new Map<string, { label: string; fullLabel: string; expense: number; income: number }>();

  if (granularity === 'daily') {
    const days = Math.min(92, diffDaysInclusive(startDate, endDate));
    const clampedStart = days === 92 && diffDaysInclusive(startDate, endDate) > 92 ? addDaysUtc(endDate, -91) : startDate;
    for (let i = 0; i < days; i++) {
      const d = addDaysUtc(clampedStart, i);
      const { day } = parseDateParts(d);
      map.set(d, {
        label: String(day),
        fullLabel: formatShortDate(d),
        expense: 0,
        income: 0,
      });
    }
  } else if (granularity === 'weekly') {
    let cursor = weekStartMonday(startDate);
    let safety = 0;
    while (cursor <= endDate && safety < 54) {
      const wEnd = addDaysUtc(cursor, 6);
      map.set(cursor, {
        label: formatShortDate(cursor).replace(' ', '\u00A0').slice(0, 5),
        fullLabel: `${formatShortDate(cursor)} – ${formatShortDate(wEnd > endDate ? endDate : wEnd)}`,
        expense: 0,
        income: 0,
      });
      cursor = addDaysUtc(cursor, 7);
      safety++;
    }
  } else {
    const s = parseDateParts(startDate);
    const e = parseDateParts(endDate);
    let y = s.year;
    let m = s.month;
    let safety = 0;
    while ((y < e.year || (y === e.year && m <= e.month)) && safety < 36) {
      const key = `${y}-${String(m).padStart(2, '0')}`;
      map.set(key, {
        label: SHORT_MONTHS[m - 1] ?? key,
        fullLabel: `${SHORT_MONTHS[m - 1]} ${y}`,
        expense: 0,
        income: 0,
      });
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      safety++;
    }
  }

  for (const tx of transactions) {
    if (tx.date < startDate || tx.date > endDate) continue;
    const key =
      granularity === 'daily'
        ? tx.date
        : granularity === 'weekly'
          ? weekStartMonday(tx.date)
          : tx.date.slice(0, 7);

    let bucket = map.get(key);
    if (!bucket) {
      bucket = {
        label: key.slice(-2),
        fullLabel: formatShortDate(tx.date),
        expense: 0,
        income: 0,
      };
      map.set(key, bucket);
    }

    if (tx.type === 'expense') bucket.expense += tx.amountPaise;
    else bucket.income += tx.amountPaise;
  }

  const orderedKeys = [...map.keys()].sort();
  let maxExp = 0;
  let maxComb = 0;
  let totalExp = 0;
  let totalInc = 0;

  const buckets: TimeSeriesBucket[] = orderedKeys.map((key) => {
    const b = map.get(key)!;
    maxExp = Math.max(maxExp, b.expense);
    maxComb = Math.max(maxComb, b.expense, b.income);
    totalExp += b.expense;
    totalInc += b.income;
    return {
      key,
      label: b.label,
      fullLabel: b.fullLabel,
      expensePaise: asPaise(b.expense),
      incomePaise: asPaise(b.income),
      netPaise: subtractPaise(asPaise(b.income), asPaise(b.expense)),
    };
  });

  return {
    buckets,
    maxExpensePaise: asPaise(maxExp),
    maxCombinedPaise: asPaise(maxComb),
    totalExpensePaise: asPaise(totalExp),
    totalIncomePaise: asPaise(totalInc),
    netPaise: subtractPaise(asPaise(totalInc), asPaise(totalExp)),
  };
}

export interface DonutSlice {
  id: string;
  name: string;
  amountPaise: Paise;
  percent: number;
  colorVar: string;
}

const DONUT_COLORS = [
  'var(--primary)',
  'var(--secondary)',
  'var(--tertiary)',
  'color-mix(in srgb, var(--primary) 62%, var(--secondary))',
  'color-mix(in srgb, var(--secondary) 65%, var(--ink-muted))',
  'var(--ink-muted)',
];

/**
 * Largest-remainder rounded category distribution summing cleanly to 100%.
 * Uses `resolveCategoryForTransaction` so renamed categories stay grouped by identity.
 */
export function buildCategoryDonutSeries(
  transactions: readonly TransactionRecord[],
  categories: readonly CategoryRecord[],
  startDate: string,
  endDate: string
): { totalPaise: Paise; slices: DonutSlice[] } {
  const expenses = transactions.filter(
    (t) => t.type === 'expense' && t.date >= startDate && t.date <= endDate
  );

  const grouped = new Map<string, { id: string; name: string; amount: number }>();
  for (const tx of expenses) {
    const resolved = resolveCategoryForTransaction(categories, 'expense', tx.category, tx.categoryId);
    const key = tx.categoryId || resolved.name.toLowerCase();
    const prev = grouped.get(key);
    if (prev) {
      prev.amount += tx.amountPaise;
    } else {
      grouped.set(key, { id: key, name: resolved.name, amount: tx.amountPaise });
    }
  }

  const totalPaise = sumPaise(expenses.map((t) => t.amountPaise));
  if (totalPaise <= 0) return { totalPaise: asPaise(0), slices: [] };

  const sorted = [...grouped.values()].sort((a, b) => b.amount - a.amount);
  const top = sorted.slice(0, 5);
  const tail = sorted.slice(5);
  if (tail.length > 0) {
    top.push({
      id: '__other_tail__',
      name: `Other (${tail.length})`,
      amount: tail.reduce((acc, x) => acc + x.amount, 0),
    });
  }

  // Exact largest-remainder percentage rounding summing to 100%
  const raw = top.map((item) => {
    const scaled = BigInt(item.amount) * 100n;
    const totalBig = BigInt(totalPaise);
    return {
      ...item,
      floor: Number(scaled / totalBig),
      rem: Number(scaled % totalBig),
    };
  });
  let sumPct = raw.reduce((s, x) => s + x.floor, 0);
  const byRem = [...raw].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < byRem.length && sumPct < 100; i++) {
    byRem[i].floor += 1;
    sumPct += 1;
  }

  return {
    totalPaise,
    slices: raw.map((item, idx) => ({
      id: item.id,
      name: item.name,
      amountPaise: asPaise(item.amount),
      percent: item.floor,
      colorVar: DONUT_COLORS[idx % DONUT_COLORS.length],
    })),
  };
}

export interface GoalInsightsSummary {
  totalSavedPaise: Paise;
  totalTargetPaise: Paise;
  overallPercent: number;
  activeCount: number;
  completedCount: number;
  rangeContributedPaise: Paise;
  trendBuckets: { key: string; label: string; fullLabel: string; amountPaise: Paise }[];
  maxTrendPaise: Paise;
}

export function buildGoalsInsights(
  goals: readonly GoalRecord[],
  startDate: string,
  endDate: string
): GoalInsightsSummary {
  let totalSaved = 0;
  let totalTarget = 0;
  let activeCount = 0;
  let completedCount = 0;
  const byMonth = new Map<string, number>();
  let rangeContributed = 0;

  for (const g of goals) {
    const stats = computeGoalStats(g);
    totalSaved += stats.savedPaise;
    totalTarget += g.targetPaise;
    if (stats.isComplete) completedCount += 1;
    else activeCount += 1;

    for (const c of g.contributions ?? []) {
      if (c.date >= startDate && c.date <= endDate) {
        rangeContributed += c.amountPaise;
      }
      const ym = c.date.slice(0, 7);
      byMonth.set(ym, (byMonth.get(ym) ?? 0) + c.amountPaise);
    }
  }

  const keys = [...byMonth.keys()].sort().slice(-6);
  let maxTrend = 0;
  const trendBuckets = keys.map((ym) => {
    const amt = byMonth.get(ym) ?? 0;
    maxTrend = Math.max(maxTrend, amt);
    const [y, m] = ym.split('-');
    const mi = Number.parseInt(m, 10) - 1;
    return {
      key: ym,
      label: SHORT_MONTHS[mi] ?? ym,
      fullLabel: `${SHORT_MONTHS[mi] ?? m} ${y}`,
      amountPaise: asPaise(amt),
    };
  });

  return {
    totalSavedPaise: asPaise(totalSaved),
    totalTargetPaise: asPaise(totalTarget),
    overallPercent: totalTarget > 0 ? Math.min(100, Math.round((totalSaved * 100) / totalTarget)) : 0,
    activeCount,
    completedCount,
    rangeContributedPaise: asPaise(rangeContributed),
    trendBuckets,
    maxTrendPaise: asPaise(maxTrend),
  };
}
