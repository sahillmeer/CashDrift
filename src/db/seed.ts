import { MOCK_GOALS, MOCK_TODAY_ISO, GOAL_ICON_IDS, GOAL_ICON_OPTIONS } from "../data/mock";
import type { CategoryKey } from "../theme/themes";
import { assertDateISO, nowISO, todayISO, type ContributionRecord, type GoalRecord, type TransactionRecord } from "./models";
import type { Repositories } from "./repositories";

/**
 * Sample-data seeding. One unified fixture dataset (the generated
 * ~6-month transaction history) is written with source:"sample" through
 * the repositories' atomic replaceSource(), so enabling sample mode is
 * idempotent and can never duplicate or touch personal records.
 * Clearing deletes only source:"sample" rows.
 */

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
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

function diffDays(aISO: string, bISO: string): number {
  const a = new Date(`${aISO}T00:00:00Z`).getTime();
  const b = new Date(`${bISO}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

const SINGLES: Record<Exclude<CategoryKey, "income">, string[]> = {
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

function timeFromRng(rng: () => number): string {
  const mins = Math.floor(rng() * 14 * 60) + 6 * 60; // 06:00–20:00
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const m = String(mins % 60).padStart(2, "0");
  return `${h}:${m}`;
}

/** Generates the unified sample transaction set ending today (deterministic per seed day). */
export function generateSampleTransactions(today: string = todayISO()): TransactionRecord[] {
  assertDateISO(today);
  const rng = mulberry32(20261221);
  const txs: TransactionRecord[] = [];
  let seq = 0;
  const now = nowISO();
  const push = (
    dateISO: string,
    categoryId: CategoryKey,
    name: string,
    type: "income" | "expense",
    rupees: number,
    recurring: boolean,
  ) => {
    seq += 1;
    txs.push({
      id: `sample-tx-${seq}`,
      amountPaise: round10(rupees) * 100,
      type,
      categoryId,
      name,
      note: "",
      dateISO,
      timeHHMM: timeFromRng(rng),
      recurring,
      source: "sample",
      createdAt: now,
      updatedAt: now,
    });
  };

  const start = isoPlusDays(today, -173);
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  // Monthly anchors over the trailing ~6 months: salary 1st, rent 15th, electricity 20th, interest 13th.
  for (let offset = 0; offset < 7; offset += 1) {
    const anchor = isoPlusDays(start, 0);
    const y = Number(anchor.slice(0, 4));
    const m0 = Number(anchor.slice(5, 7)) - 1 + offset;
    const year = y + Math.floor(m0 / 12);
    const monthIdx = ((m0 % 12) + 12) % 12;
    const ym = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
    if (`${ym}-01` > today) break;
    push(`${ym}-01`, "income", `Salary — ${monthNames[monthIdx]}`, "income", 92400, true);
    if (`${ym}-13` <= today) push(`${ym}-13`, "income", "Interest Credited", "income", round10(350 + rng() * 200), true);
    if (`${ym}-15` <= today) push(`${ym}-15`, "home", "Rent", "expense", 32000, true);
    if (`${ym}-20` <= today) push(`${ym}-20`, "home", "Electricity Bill", "expense", round10(1200 + rng() * 1100), true);
    const freelanceDay = `${ym}-${String(8 + Math.floor(rng() * 14)).padStart(2, "0")}`;
    if (rng() > 0.35 && freelanceDay <= today) {
      push(freelanceDay, "income", "Freelance Payment", "income", round10(6000 + rng() * 7000), false);
    }
  }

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

  for (let day = start; day <= today; day = isoPlusDays(day, 1)) {
    const dow = dayOfWeek(day);
    const weekend = dow === 0 || dow === 6;
    const rolls = rng();
    const count = rolls < 0.18 ? 0 : rolls < 0.62 ? 1 : rolls < 0.88 ? 2 : 3;
    for (let i = 0; i < count; i += 1) {
      const cat = pickCategory();
      const [lo, hi] = ranges[cat];
      const amount = round10((lo + rng() * (hi - lo)) * (weekend ? 1.3 : 1));
      push(day, cat, pick(rng, SINGLES[cat]), "expense", amount, false);
    }
  }

  return txs;
}

/** Shifts a fixture date by the same offset the seed day has moved from the fixture anchor. */
function shiftDate(iso: string, today: string): string {
  return isoPlusDays(iso, diffDays(MOCK_TODAY_ISO, today));
}

export function generateSampleGoals(today: string = todayISO()): { goals: GoalRecord[]; contributions: ContributionRecord[] } {
  const now = nowISO();
  const goals: GoalRecord[] = [];
  const contributions: ContributionRecord[] = [];

  for (const fixture of MOCK_GOALS) {
    const iconIdx = GOAL_ICON_OPTIONS.findIndex((o) => o.icon === fixture.icon);
    const iconId = iconIdx >= 0 ? GOAL_ICON_IDS[iconIdx] : "piggy-bank";
    goals.push({
      id: `sample-${fixture.id}`,
      name: fixture.name,
      iconId,
      colorKey: fixture.colorKey,
      viz: fixture.viz,
      targetPaise: Math.round(fixture.targetAmount * 100),
      targetDate: fixture.targetDate ? shiftDate(fixture.targetDate, today) : undefined,
      source: "sample",
      createdAt: now,
      updatedAt: now,
    });
    fixture.contributions.forEach((c, i) => {
      contributions.push({
        id: `sample-${fixture.id}-c${i + 1}`,
        goalId: `sample-${fixture.id}`,
        amountPaise: Math.round(c.amount * 100),
        dateISO: shiftDate(c.dateISO, today),
        note: c.note,
        source: "sample",
        createdAt: now,
        updatedAt: now,
      });
    });
  }
  return { goals, contributions };
}

/** Idempotently (re)seeds sample records. Personal records are never touched. */
export async function seedSampleData(repos: Repositories, today: string = todayISO()): Promise<void> {
  const transactions = generateSampleTransactions(today);
  const { goals, contributions } = generateSampleGoals(today);
  await repos.transactions.replaceSource("sample", transactions);
  await repos.goals.replaceSource("sample", goals, contributions);
}

/** Deletes ONLY sample records. Personal records are never touched. */
export async function clearSampleData(repos: Repositories): Promise<void> {
  await repos.transactions.clearSource("sample");
  await repos.goals.clearSource("sample");
}

/**
 * Serializes sample lifecycle operations. Rapid ON/OFF/ON toggling while
 * an operation is still pending enqueues behind it, so the final database
 * state always matches the last requested preference — stale operations
 * can never resurrect or wipe data out of order.
 */
export interface SampleLifecycle {
  sync(enabled: boolean): Promise<void>;
}

export function createSampleLifecycle(repos: Repositories): SampleLifecycle {
  let chain: Promise<void> = Promise.resolve();
  return {
    sync(enabled: boolean): Promise<void> {
      const run = chain.then(() => (enabled ? seedSampleData(repos) : clearSampleData(repos)));
      // Keep the chain alive for later syncs even if this run fails.
      chain = run.catch(() => {});
      return run;
    },
  };
}
