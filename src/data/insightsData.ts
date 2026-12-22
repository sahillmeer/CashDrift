/**
 * Insights calculations over stored transactions.
 * All money math is integer paise internally; conversion to rupees
 * happens only at display formatting, so totals never drift by fractions.
 * (The former seeded fixture generator was retired in Phase 2 Step 4 —
 * sample records now live in IndexedDB via db/seed.ts.)
 */
import { formatINR } from "./mock";
import { todayISO, type TransactionRecord } from "../db/models";
import type { CategoryKey } from "../theme/themes";

export type InsightsPeriod = "week" | "month" | "year";

/** Analytics view of a stored transaction: signed paise (+income / −expense). */
export interface AnalyticsTx {
  id: string;
  dateISO: string;
  categoryKey: CategoryKey;
  name: string;
  amountPaise: number;
}

export function toAnalyticsTx(record: TransactionRecord): AnalyticsTx {
  return {
    id: record.id,
    dateISO: record.dateISO,
    categoryKey: record.categoryId,
    name: record.name,
    amountPaise: record.type === "income" ? record.amountPaise : -record.amountPaise,
  };
}

function isoPlusDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function dayOfWeek(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 Sun … 6 Sat
}

export function diffDays(aISO: string, bISO: string): number {
  const a = new Date(`${aISO}T00:00:00Z`).getTime();
  const b = new Date(`${bISO}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

/* ── Period windows ─────────────────────────────────────────────────── */
export interface PeriodWindow {
  start: string;
  end: string;
  days: number;
  prevStart: string | null;
  prevEnd: string | null;
}

/**
 * Windows are trailing periods ending at `endISO` (today by default);
 * "previous" is the equally-sized window immediately before. Future-dated
 * records are excluded everywhere because windows end at `endISO`.
 * Year starts at the earliest available record when provided.
 */
export function periodWindow(
  period: InsightsPeriod,
  endISO: string = todayISO(),
  dataStartISO?: string,
): PeriodWindow {
  if (period === "week") {
    return { start: isoPlusDays(endISO, -6), end: endISO, days: 7, prevStart: isoPlusDays(endISO, -13), prevEnd: isoPlusDays(endISO, -7) };
  }
  if (period === "month") {
    return { start: isoPlusDays(endISO, -29), end: endISO, days: 30, prevStart: isoPlusDays(endISO, -59), prevEnd: isoPlusDays(endISO, -30) };
  }
  const start = dataStartISO ?? isoPlusDays(endISO, -364);
  return { start, end: endISO, days: diffDays(start, endISO) + 1, prevStart: null, prevEnd: null };
}

export function inWindow(txns: AnalyticsTx[], start: string | null, end: string | null): AnalyticsTx[] {
  if (!start || !end) return [];
  return txns.filter((t) => t.dateISO >= start && t.dateISO <= end);
}

/* ── Summaries (all paise) ──────────────────────────────────────────── */
export interface PeriodSummary {
  incomePaise: number;
  expensePaise: number; // absolute
  netPaise: number;
  count: number;
  savingsRate: number; // % of income
}

export function summarize(txns: AnalyticsTx[]): PeriodSummary {
  let incomePaise = 0;
  let expensePaise = 0;
  for (const t of txns) {
    if (t.amountPaise >= 0) incomePaise += t.amountPaise;
    else expensePaise += Math.abs(t.amountPaise);
  }
  return {
    incomePaise,
    expensePaise,
    netPaise: incomePaise - expensePaise,
    count: txns.length,
    savingsRate: incomePaise > 0 ? Math.round(((incomePaise - expensePaise) / incomePaise) * 100) : 0,
  };
}

/** Percentage change from previous to current; null when not computable. */
export function deltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export interface CategorySlice {
  key: CategoryKey;
  totalPaise: number; // absolute expense
  pct: number; // share of period expense
  count: number;
  averagePaise: number;
  largest: AnalyticsTx | null;
}

export function categoryBreakdown(txns: AnalyticsTx[]): CategorySlice[] {
  const expenses = txns.filter((t) => t.amountPaise < 0);
  const totalExpense = expenses.reduce((s, t) => s + Math.abs(t.amountPaise), 0);
  const byKey = new Map<CategoryKey, AnalyticsTx[]>();
  for (const t of expenses) {
    const list = byKey.get(t.categoryKey) ?? [];
    list.push(t);
    byKey.set(t.categoryKey, list);
  }
  return [...byKey.entries()]
    .map(([key, list]) => {
      const totalPaise = list.reduce((s, t) => s + Math.abs(t.amountPaise), 0);
      const largest = list.reduce<AnalyticsTx | null>(
        (best, t) => (best === null || Math.abs(t.amountPaise) > Math.abs(best.amountPaise) ? t : best),
        null,
      );
      return {
        key,
        totalPaise,
        pct: totalExpense > 0 ? Math.round((totalPaise / totalExpense) * 100) : 0,
        count: list.length,
        averagePaise: list.length ? Math.round(totalPaise / list.length) : 0,
        largest,
      };
    })
    .sort((a, b) => b.totalPaise - a.totalPaise);
}

/* ── Patterns ───────────────────────────────────────────────────────── */
export interface PatternStats {
  weekday: { totalPaise: number; days: number; avgPerDayPaise: number };
  weekend: { totalPaise: number; days: number; avgPerDayPaise: number };
  highestDay: { dateISO: string; totalPaise: number } | null;
  avgDailyExpensePaise: number;
  largestExpense: AnalyticsTx | null;
}

export function patternStats(txns: AnalyticsTx[], window: PeriodWindow): PatternStats {
  const expenses = txns.filter((t) => t.amountPaise < 0);
  let weekdayDays = 0;
  let weekendDays = 0;
  for (let i = 0; i < window.days; i += 1) {
    const dow = dayOfWeek(isoPlusDays(window.start, i));
    if (dow === 0 || dow === 6) weekendDays += 1;
    else weekdayDays += 1;
  }
  let weekdayTotal = 0;
  let weekendTotal = 0;
  const byDay = new Map<string, number>();
  for (const t of expenses) {
    const dow = dayOfWeek(t.dateISO);
    if (dow === 0 || dow === 6) weekendTotal += Math.abs(t.amountPaise);
    else weekdayTotal += Math.abs(t.amountPaise);
    byDay.set(t.dateISO, (byDay.get(t.dateISO) ?? 0) + Math.abs(t.amountPaise));
  }
  let highestDay: PatternStats["highestDay"] = null;
  for (const [dateISO, totalPaise] of byDay) {
    if (!highestDay || totalPaise > highestDay.totalPaise) highestDay = { dateISO, totalPaise };
  }
  const largestExpense = expenses.reduce<AnalyticsTx | null>(
    (best, t) => (best === null || Math.abs(t.amountPaise) > Math.abs(best.amountPaise) ? t : best),
    null,
  );
  const totalExpense = weekdayTotal + weekendTotal;
  return {
    weekday: { totalPaise: weekdayTotal, days: weekdayDays, avgPerDayPaise: weekdayDays ? Math.round(weekdayTotal / weekdayDays) : 0 },
    weekend: { totalPaise: weekendTotal, days: weekendDays, avgPerDayPaise: weekendDays ? Math.round(weekendTotal / weekendDays) : 0 },
    highestDay,
    avgDailyExpensePaise: window.days ? Math.round(totalExpense / window.days) : 0,
    largestExpense,
  };
}

/* ── Trend buckets ──────────────────────────────────────────────────── */
export interface TrendBucket {
  label: string;
  incomePaise: number;
  expensePaise: number;
}

export function trendBuckets(txns: AnalyticsTx[], period: InsightsPeriod, window: PeriodWindow): TrendBucket[] {
  const buckets: TrendBucket[] = [];
  const addDay = (iso: string, label: string) => {
    const dayTx = txns.filter((t) => t.dateISO === iso);
    const s = summarize(dayTx);
    buckets.push({ label, incomePaise: s.incomePaise, expensePaise: s.expensePaise });
  };

  if (period === "week") {
    for (let i = 0; i < 7; i += 1) {
      const iso = isoPlusDays(window.start, i);
      const d = new Date(`${iso}T00:00:00Z`);
      addDay(iso, d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" }));
    }
  } else if (period === "month") {
    for (let i = 0; i < 30; i += 1) {
      const iso = isoPlusDays(window.start, i);
      const d = new Date(`${iso}T00:00:00Z`);
      addDay(iso, d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }));
    }
  } else {
    const startMonth = window.start.slice(0, 7);
    const endMonth = window.end.slice(0, 7);
    let cursor = `${startMonth}-01`;
    while (cursor.slice(0, 7) <= endMonth) {
      const ym = cursor.slice(0, 7);
      const monthTx = txns.filter((t) => t.dateISO.slice(0, 7) === ym);
      const s = summarize(monthTx);
      const d = new Date(`${ym}-01T00:00:00Z`);
      buckets.push({
        label: d.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }),
        incomePaise: s.incomePaise,
        expensePaise: s.expensePaise,
      });
      const next = new Date(`${cursor}T00:00:00Z`);
      next.setUTCMonth(next.getUTCMonth() + 1);
      cursor = next.toISOString().slice(0, 10);
    }
  }
  return buckets;
}

/* ── Rule-based observations (all numbers computed above) ───────────── */
export type ObservationTone = "good" | "warn" | "info";

export interface Observation {
  kind: "trend" | "category" | "pattern" | "savings" | "coverage";
  tone: ObservationTone;
  title: string;
  body: string;
}

const inr = (paise: number) => formatINR(paise / 100);

export function buildObservations(args: {
  period: InsightsPeriod;
  current: PeriodSummary;
  previous: PeriodSummary | null;
  breakdown: CategorySlice[];
  patterns: PatternStats;
  categoryLabel: (key: CategoryKey) => string;
}): Observation[] {
  const { period, current, previous, breakdown, patterns, categoryLabel } = args;
  const out: Observation[] = [];
  const periodName = period === "week" ? "week" : period === "month" ? "month" : "period";

  const expDelta = previous ? deltaPct(current.expensePaise, previous.expensePaise) : null;
  if (expDelta !== null && previous) {
    out.push({
      kind: "trend",
      tone: expDelta > 5 ? "warn" : expDelta < -5 ? "good" : "info",
      title:
        expDelta > 0
          ? `Spending is up ${expDelta}% from last ${periodName}`
          : expDelta < 0
            ? `Spending is down ${Math.abs(expDelta)}% from last ${periodName}`
            : `Spending is steady vs last ${periodName}`,
      body: `${inr(current.expensePaise)} spent, compared with ${inr(previous.expensePaise)} in the previous ${periodName}.`,
    });
  }

  const top = breakdown[0];
  if (top) {
    out.push({
      kind: "category",
      tone: "info",
      title: `${categoryLabel(top.key)} leads your spending`,
      body: `${inr(top.totalPaise)} — ${top.pct}% of all expenses this ${periodName}, across ${top.count} transactions.`,
    });
  }

  const { weekday, weekend } = patterns;
  if (weekday.avgPerDayPaise > 0 && weekend.avgPerDayPaise > 0) {
    const diff = Math.round(((weekend.avgPerDayPaise - weekday.avgPerDayPaise) / weekday.avgPerDayPaise) * 100);
    out.push({
      kind: "pattern",
      tone: diff > 15 ? "warn" : "info",
      title:
        diff > 0
          ? `Weekends run ${diff}% heavier`
          : diff < 0
            ? `Weekdays run ${Math.abs(diff)}% heavier than weekends`
            : "Weekday and weekend spending are balanced",
      body: `Weekend days average ${inr(weekend.avgPerDayPaise)} vs ${inr(weekday.avgPerDayPaise)} on weekdays.`,
    });
  }

  if (previous && current.incomePaise > 0) {
    const rateDelta = current.savingsRate - previous.savingsRate;
    out.push({
      kind: "savings",
      tone: rateDelta > 0 ? "good" : rateDelta < 0 ? "warn" : "info",
      title:
        rateDelta > 0
          ? `Savings rate improved to ${current.savingsRate}%`
          : rateDelta < 0
            ? `Savings rate eased to ${current.savingsRate}%`
            : `Savings rate steady at ${current.savingsRate}%`,
      body: `You kept ${inr(current.netPaise)} of ${inr(current.incomePaise)} earned (was ${previous.savingsRate}% last ${periodName}).`,
    });
  }

  if (current.incomePaise > 0 && current.expensePaise > 0) {
    const cover = (current.incomePaise / current.expensePaise).toFixed(1);
    out.push({
      kind: "coverage",
      tone: current.netPaise >= 0 ? "good" : "warn",
      title: `Income covers spending ${cover}×`,
      body: `Daily average spend is ${inr(patterns.avgDailyExpensePaise)} across this ${periodName}.`,
    });
  }

  return out.slice(0, 4);
}

/** Compact paise formatter for chart axes (₹45k / ₹1.8L). */
export function formatCompactINR(paise: number): string {
  const abs = Math.abs(paise) / 100;
  if (abs >= 100000) return `₹${(abs / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (abs >= 1000) return `₹${(abs / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return formatINR(abs);
}

/* ── Journey (derived only from stored records) ─────────────────────── */
export type JourneyKind = "start" | "month" | "lakh" | "goal" | "today";

export interface JourneyItem {
  dateISO: string;
  kind: JourneyKind;
  title: string;
  body: string;
}

export interface JourneyGoalInput {
  name: string;
  targetPaise: number;
  contributions: { dateISO: string; amountPaise: number }[];
}

/**
 * Builds the You journey timeline purely from stored records dated on or
 * before today. Returns [] when there is genuinely nothing to show —
 * milestones are never invented.
 */
/** Distinct calendar months (yyyy-mm) containing at least one transaction or contribution. */
export function activeMonths(txns: AnalyticsTx[], extraDates: string[] = []): number {
  const months = new Set<string>();
  for (const t of txns) months.add(t.dateISO.slice(0, 7));
  for (const d of extraDates) months.add(d.slice(0, 7));
  return months.size;
}

export function buildJourney(
  txns: AnalyticsTx[],
  goals: JourneyGoalInput[],
  endISO: string = todayISO(),
): JourneyItem[] {
  const visible = txns.filter((t) => t.dateISO <= endISO).sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  const visibleGoals = goals
    .map((g) => ({
      ...g,
      savedPaise: g.contributions.reduce((s, c) => s + c.amountPaise, 0),
      contributions: g.contributions.filter((c) => c.dateISO <= endISO),
    }))
    .filter((g) => g.contributions.length > 0 || g.savedPaise > 0);

  if (visible.length === 0 && visibleGoals.length === 0) return [];

  const items: JourneyItem[] = [];
  const monthLabel = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

  const goalDates = visibleGoals.flatMap((g) => g.contributions.map((c) => c.dateISO));
  const startISO =
    visible.length && goalDates.length
      ? visible[0].dateISO < goalDates.sort()[0]
        ? visible[0].dateISO
        : goalDates[0]
      : visible[0]?.dateISO ?? goalDates.sort()[0];
  items.push({
    dateISO: startISO,
    kind: "start",
    title: "Tracking began",
    body: `Your CashDrift journey started in ${monthLabel(startISO)}.`,
  });

  // First calendar month with positive net savings.
  const byMonth = new Map<string, AnalyticsTx[]>();
  for (const tx of visible) {
    const ym = tx.dateISO.slice(0, 7);
    const list = byMonth.get(ym) ?? [];
    list.push(tx);
    byMonth.set(ym, list);
  }
  for (const [ym, list] of byMonth) {
    const net = summarize(list).netPaise;
    if (net > 0) {
      items.push({
        // Dated at the month's first actual transaction (not the 1st),
        // so it can never sort before records that happened earlier.
        dateISO: list[0].dateISO,
        kind: "month",
        title: "First positive-saving month",
        body: `You saved ${inr(net)} net in ${monthLabel(`${ym}-01`)}.`,
      });
      break;
    }
  }

  // First date cumulative net savings crossed ₹1,00,000.
  let cumulative = 0;
  for (const tx of visible) {
    cumulative += tx.amountPaise;
    if (cumulative >= 10000000) {
      items.push({
        dateISO: tx.dateISO,
        kind: "lakh",
        title: "₹1 lakh net saved",
        body: "Cumulative savings crossed ₹1,00,000 for the first time.",
      });
      break;
    }
  }

  for (const goal of visibleGoals) {
    const saved = goal.contributions.reduce((s, c) => s + c.amountPaise, 0);
    if (goal.targetPaise > 0 && saved >= goal.targetPaise) {
      const lastDate = goal.contributions.reduce((max, c) => (c.dateISO > max ? c.dateISO : max), "");
      if (lastDate) {
        items.push({
          dateISO: lastDate,
          kind: "goal",
          title: `“${goal.name}” completed`,
          body: `${inr(goal.targetPaise)} goal fully funded.`,
        });
      }
    }
  }

  const totalNet = summarize(visible).netPaise;
  items.push({
    dateISO: endISO,
    kind: "today",
    title: "Today",
    body: `${totalNet < 0 ? `−${inr(Math.abs(totalNet))}` : inr(totalNet)} net saved across the tracked period.`,
  });

  return items.sort((a, b) => a.dateISO.localeCompare(b.dateISO));
}
