/**
 * Insights prototype dataset + calculations.
 * The dataset is generated deterministically (seeded PRNG) so every chart,
 * delta and observation on screen is arithmetically derived from the same
 * transactions — nothing on the Insights screen is hand-claimed.
 * A later IndexedDB layer will replace the generator with real rows.
 */
import { MOCK_TODAY_ISO, formatINR, type ActivityTransaction } from "./mock";
import type { CategoryKey } from "../theme/themes";

export type InsightsPeriod = "week" | "month" | "year";

export interface InsightTx {
  id: string;
  dateISO: string;
  categoryKey: CategoryKey;
  name: string;
  /** Signed: positive = income, negative = expense. */
  amount: number;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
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

const MERCHANTS: Record<Exclude<CategoryKey, "income">, string[]> = {
  food: ["Swiggy", "Zomato", "Blue Tokai Coffee", "Cafe Crust", "BigBasket Fresh"],
  shopping: ["Amazon", "Myntra", "Bookstore", "IKEA", "Decathlon"],
  transport: ["Metro Card", "IOCL Petrol", "Uber", "Rapido", "Fastag Toll"],
  home: ["Electricity Bill", "Gas Bill", "Mr DIY Store", "Urban Company"],
  leisure: ["PVR Cinemas", "Cultpass Gym", "Steam Games", "Concert Tickets"],
};

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function round10(n: number): number {
  return Math.round(n / 10) * 10;
}

function generateDataset(): InsightTx[] {
  const rng = mulberry32(20261221);
  const txs: InsightTx[] = [];
  let seq = 0;
  const push = (dateISO: string, categoryKey: CategoryKey, name: string, amount: number) => {
    seq += 1;
    txs.push({ id: `i${seq}`, dateISO, categoryKey, name, amount });
  };

  const start = "2026-07-01";
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  // Monthly anchors: salary (1st), rent (15th), electricity (20th), interest (13th), freelance (mid-month)
  for (let year = 2026, month = 7; year <= 2026; ) {
    const ym = `${year}-${String(month).padStart(2, "0")}`;
    if (`${ym}-01` > MOCK_TODAY_ISO) break;
    const monthIdx = month - 1;
    push(`${ym}-01`, "income", `Salary — ${monthNames[monthIdx]}`, 92400);
    push(`${ym}-13`, "income", "Interest Credited", round10(350 + rng() * 200));
    push(`${ym}-15`, "home", "Rent", -32000);
    push(`${ym}-20`, "home", "Electricity Bill", -round10(1200 + rng() * 1100));
    if (rng() > 0.35) {
      const day = String(8 + Math.floor(rng() * 14)).padStart(2, "0");
      push(`${ym}-${day}`, "income", "Freelance Payment", round10(6000 + rng() * 7000));
    }
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  // Daily discretionary spending, weekends busier & pricier
  const ranges: Record<Exclude<CategoryKey, "income">, [number, number]> = {
    food: [150, 900],
    shopping: [300, 2500],
    transport: [150, 1600],
    home: [200, 1800],
    leisure: [250, 1800],
  };
  const weights: [Exclude<CategoryKey, "income">, number][] = [
    ["food", 0.34],
    ["shopping", 0.18],
    ["transport", 0.16],
    ["home", 0.12],
    ["leisure", 0.2],
  ];
  const pickCategory = (): Exclude<CategoryKey, "income"> => {
    let r = rng();
    for (const [key, w] of weights) {
      if (r < w) return key;
      r -= w;
    }
    return "food";
  };

  for (let day = start; day <= MOCK_TODAY_ISO; day = isoPlusDays(day, 1)) {
    const dow = dayOfWeek(day);
    const weekend = dow === 0 || dow === 6;
    // Skip the seeded monthly-anchor days for discretionary noise on the 1st/15th sometimes
    const rolls = rng();
    const count = rolls < 0.18 ? 0 : rolls < 0.62 ? 1 : rolls < 0.88 ? 2 : 3;
    for (let i = 0; i < count; i += 1) {
      const cat = pickCategory();
      const [lo, hi] = ranges[cat];
      const amount = round10((lo + rng() * (hi - lo)) * (weekend ? 1.3 : 1));
      push(day, cat, pick(rng, MERCHANTS[cat]), -amount);
    }
  }

  return txs.sort((a, b) => a.dateISO.localeCompare(b.dateISO));
}

export const INSIGHT_TRANSACTIONS: InsightTx[] = generateDataset();
export const INSIGHT_DATA_START = INSIGHT_TRANSACTIONS[0].dateISO;

/* ── Period windows ─────────────────────────────────────────────────── */
export interface PeriodWindow {
  start: string;
  end: string;
  days: number;
  prevStart: string | null;
  prevEnd: string | null;
}

export function periodWindow(period: InsightsPeriod, endISO: string = MOCK_TODAY_ISO): PeriodWindow {
  if (period === "week") {
    return { start: isoPlusDays(endISO, -6), end: endISO, days: 7, prevStart: isoPlusDays(endISO, -13), prevEnd: isoPlusDays(endISO, -7) };
  }
  if (period === "month") {
    return { start: isoPlusDays(endISO, -29), end: endISO, days: 30, prevStart: isoPlusDays(endISO, -59), prevEnd: isoPlusDays(endISO, -30) };
  }
  return { start: INSIGHT_DATA_START, end: endISO, days: diffDays(INSIGHT_DATA_START, endISO) + 1, prevStart: null, prevEnd: null };
}

export function diffDays(aISO: string, bISO: string): number {
  const a = new Date(`${aISO}T00:00:00Z`).getTime();
  const b = new Date(`${bISO}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

export function inWindow(txns: InsightTx[], start: string | null, end: string | null): InsightTx[] {
  if (!start || !end) return [];
  return txns.filter((t) => t.dateISO >= start && t.dateISO <= end);
}

/* ── Summaries ──────────────────────────────────────────────────────── */
export interface PeriodSummary {
  income: number;
  expense: number; // absolute
  net: number;
  count: number;
  savingsRate: number; // % of income
}

export function summarize(txns: InsightTx[]): PeriodSummary {
  let income = 0;
  let expense = 0;
  for (const t of txns) {
    if (t.amount >= 0) income += t.amount;
    else expense += Math.abs(t.amount);
  }
  return {
    income,
    expense,
    net: income - expense,
    count: txns.length,
    savingsRate: income > 0 ? Math.round(((income - expense) / income) * 100) : 0,
  };
}

/** Percentage change from previous to current; null when not computable. */
export function deltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export interface CategorySlice {
  key: CategoryKey;
  total: number; // absolute expense
  pct: number; // share of period expense
  count: number;
  average: number;
  largest: InsightTx | null;
}

export function categoryBreakdown(txns: InsightTx[]): CategorySlice[] {
  const expenses = txns.filter((t) => t.amount < 0);
  const totalExpense = expenses.reduce((s, t) => s + Math.abs(t.amount), 0);
  const byKey = new Map<CategoryKey, InsightTx[]>();
  for (const t of expenses) {
    const list = byKey.get(t.categoryKey) ?? [];
    list.push(t);
    byKey.set(t.categoryKey, list);
  }
  return [...byKey.entries()]
    .map(([key, list]) => {
      const total = list.reduce((s, t) => s + Math.abs(t.amount), 0);
      const largest = list.reduce<InsightTx | null>((best, t) => (best === null || Math.abs(t.amount) > Math.abs(best.amount) ? t : best), null);
      return {
        key,
        total,
        pct: totalExpense > 0 ? Math.round((total / totalExpense) * 100) : 0,
        count: list.length,
        average: list.length ? Math.round(total / list.length) : 0,
        largest,
      };
    })
    .sort((a, b) => b.total - a.total);
}

/* ── Patterns ───────────────────────────────────────────────────────── */
export interface PatternStats {
  weekday: { total: number; days: number; avgPerDay: number };
  weekend: { total: number; days: number; avgPerDay: number };
  highestDay: { dateISO: string; total: number } | null;
  avgDailyExpense: number;
  largestExpense: InsightTx | null;
}

export function patternStats(txns: InsightTx[], window: PeriodWindow): PatternStats {
  const expenses = txns.filter((t) => t.amount < 0);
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
    if (dow === 0 || dow === 6) weekendTotal += Math.abs(t.amount);
    else weekdayTotal += Math.abs(t.amount);
    byDay.set(t.dateISO, (byDay.get(t.dateISO) ?? 0) + Math.abs(t.amount));
  }
  let highestDay: PatternStats["highestDay"] = null;
  for (const [dateISO, total] of byDay) {
    if (!highestDay || total > highestDay.total) highestDay = { dateISO, total };
  }
  const largestExpense = expenses.reduce<InsightTx | null>(
    (best, t) => (best === null || Math.abs(t.amount) > Math.abs(best.amount) ? t : best),
    null,
  );
  const totalExpense = weekdayTotal + weekendTotal;
  return {
    weekday: { total: weekdayTotal, days: weekdayDays, avgPerDay: weekdayDays ? Math.round(weekdayTotal / weekdayDays) : 0 },
    weekend: { total: weekendTotal, days: weekendDays, avgPerDay: weekendDays ? Math.round(weekendTotal / weekendDays) : 0 },
    highestDay,
    avgDailyExpense: window.days ? Math.round(totalExpense / window.days) : 0,
    largestExpense,
  };
}

/* ── Trend buckets ──────────────────────────────────────────────────── */
export interface TrendBucket {
  label: string;
  income: number;
  expense: number;
}

export function trendBuckets(txns: InsightTx[], period: InsightsPeriod, window: PeriodWindow): TrendBucket[] {
  const buckets: TrendBucket[] = [];
  const addDay = (iso: string, label: string) => {
    const dayTx = txns.filter((t) => t.dateISO === iso);
    const s = summarize(dayTx);
    buckets.push({ label, income: s.income, expense: s.expense });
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
    // Monthly buckets Jul → Dec (dataset span)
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
        income: s.income,
        expense: s.expense,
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

  // 1. Spending trend vs previous equivalent period
  const expDelta = previous ? deltaPct(current.expense, previous.expense) : null;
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
      body: `${formatINR(current.expense)} spent, compared with ${formatINR(previous.expense)} in the previous ${periodName}.`,
    });
  }

  // 2. Largest category
  const top = breakdown[0];
  if (top) {
    out.push({
      kind: "category",
      tone: "info",
      title: `${categoryLabel(top.key)} leads your spending`,
      body: `${formatINR(top.total)} — ${top.pct}% of all expenses this ${periodName}, across ${top.count} transactions.`,
    });
  }

  // 3. Weekend vs weekday rhythm
  const { weekday, weekend } = patterns;
  if (weekday.avgPerDay > 0 && weekend.avgPerDay > 0) {
    const diff = Math.round(((weekend.avgPerDay - weekday.avgPerDay) / weekday.avgPerDay) * 100);
    out.push({
      kind: "pattern",
      tone: diff > 15 ? "warn" : "info",
      title:
        diff > 0
          ? `Weekends run ${diff}% heavier`
          : diff < 0
            ? `Weekdays run ${Math.abs(diff)}% heavier than weekends`
            : "Weekday and weekend spending are balanced",
      body: `Weekend days average ${formatINR(weekend.avgPerDay)} vs ${formatINR(weekday.avgPerDay)} on weekdays.`,
    });
  }

  // 4. Savings-rate movement
  if (previous && current.income > 0) {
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
      body: `You kept ${formatINR(current.net)} of ${formatINR(current.income)} earned (was ${previous.savingsRate}% last ${periodName}).`,
    });
  }

  // 5. Coverage (income vs expenses), only when data supports a claim
  if (current.income > 0 && current.expense > 0) {
    const cover = (current.income / current.expense).toFixed(1);
    out.push({
      kind: "coverage",
      tone: current.net >= 0 ? "good" : "warn",
      title: `Income covers spending ${cover}×`,
      body: `Daily average spend is ${formatINR(patterns.avgDailyExpense)} across this ${periodName}.`,
    });
  }

  return out.slice(0, 4);
}

/** Display formatters (shared by charts and readouts). */
export function formatCompactINR(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 100000) return `₹${(abs / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (abs >= 1000) return `₹${(abs / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return formatINR(value);
}

export type { ActivityTransaction };
