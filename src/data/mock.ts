/**
 * Shared labels/formatters and the sample-goal fixtures.
 * Transaction fixtures were retired in Phase 2 Step 4 — records now live
 * in IndexedDB (src/db/); sample goals remain as seed source material.
 */
import {
  CarFront,
  GraduationCap,
  HeartPulse,
  House,
  PiggyBank,
  Plane,
  ShieldCheck,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";
import type { CategoryKey } from "../theme/themes";
import { todayISO } from "../db/models";

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  food: "Food & dining",
  shopping: "Shopping",
  transport: "Transport",
  home: "Home & bills",
  leisure: "Fun & leisure",
  income: "Income",
};

export interface ActivityTransaction {
  id: string;
  name: string;
  categoryKey: CategoryKey;
  icon: LucideIcon;
  /** Signed: positive = income, negative = expense. */
  amount: number;
  dateISO: string; // yyyy-mm-dd
  time: string; // hh:mm (24h label)
  recurring: boolean;
  note: string;
}

/** "Today" anchor for the visual prototype datasets. */
export const MOCK_TODAY_ISO = "2026-12-21";

export interface Contribution {
  id: string;
  amount: number;
  dateISO: string;
  note: string;
}

export type GoalViz = "segments" | "bar" | "ring" | "dots";

export interface GoalItem {
  id: string;
  name: string;
  icon: LucideIcon;
  colorKey: CategoryKey;
  viz: GoalViz;
  targetAmount: number;
  targetDate?: string; // yyyy-mm-dd
  contributions: Contribution[];
}

export function goalSaved(goal: GoalItem): number {
  // Future-dated contributions stay recorded but don't count toward current progress.
  const today = todayISO();
  return goal.contributions
    .filter((c) => c.dateISO <= today)
    .reduce((sum, c) => sum + c.amount, 0);
}

export function goalPct(goal: GoalItem): number {
  if (goal.targetAmount <= 0) return 0;
  return Math.min(100, Math.round((goalSaved(goal) / goal.targetAmount) * 100));
}

export function goalCompleted(goal: GoalItem): boolean {
  return goalSaved(goal) >= goal.targetAmount && goal.targetAmount > 0;
}

/** Stable serialisable ids aligned by index with GOAL_ICON_OPTIONS below. */
export const GOAL_ICON_IDS = [
  "shield",
  "plane",
  "house",
  "graduation-cap",
  "car-front",
  "shopping-bag",
  "heart-pulse",
  "piggy-bank",
] as const;

export const GOAL_ICON_OPTIONS: { icon: LucideIcon; label: string }[] = [
  { icon: ShieldCheck, label: "Shield" },
  { icon: Plane, label: "Travel" },
  { icon: House, label: "Home" },
  { icon: GraduationCap, label: "Study" },
  { icon: CarFront, label: "Car" },
  { icon: ShoppingBag, label: "Shopping" },
  { icon: HeartPulse, label: "Health" },
  { icon: PiggyBank, label: "Savings" },
];

export const MOCK_GOALS: GoalItem[] = [
  {
    id: "g1",
    name: "Emergency fund",
    icon: ShieldCheck,
    colorKey: "home",
    viz: "segments",
    targetAmount: 100000,
    targetDate: "2026-12-31",
    contributions: [
      { id: "g1c1", amount: 12000, dateISO: "2026-03-01", note: "First month of saving" },
      { id: "g1c2", amount: 15000, dateISO: "2026-05-10", note: "Bonus top-up" },
      { id: "g1c3", amount: 20000, dateISO: "2026-08-18", note: "Freelance payout" },
      { id: "g1c4", amount: 15000, dateISO: "2026-11-02", note: "Diwali bonus" },
      { id: "g1c5", amount: 10000, dateISO: "2026-12-05", note: "December contribution" },
    ],
  },
  {
    id: "g2",
    name: "Japan trip",
    icon: Plane,
    colorKey: "leisure",
    viz: "bar",
    targetAmount: 150000,
    targetDate: "2027-06-15",
    contributions: [
      { id: "g2c1", amount: 20000, dateISO: "2026-06-20", note: "Trip fund started" },
      { id: "g2c2", amount: 17500, dateISO: "2026-09-14", note: "Flight fund" },
      { id: "g2c3", amount: 15000, dateISO: "2026-11-30", note: "November saving" },
      { id: "g2c4", amount: 15000, dateISO: "2026-12-18", note: "December saving" },
    ],
  },
  {
    id: "g3",
    name: "Home deposit",
    icon: House,
    colorKey: "transport",
    viz: "ring",
    targetAmount: 500000,
    targetDate: "2027-12-01",
    contributions: [
      { id: "g3c1", amount: 25000, dateISO: "2026-02-01", note: "Deposit fund started" },
      { id: "g3c2", amount: 40000, dateISO: "2026-06-01", note: "Mid-year top-up" },
      { id: "g3c3", amount: 30000, dateISO: "2026-10-01", note: "October contribution" },
      { id: "g3c4", amount: 30000, dateISO: "2026-12-01", note: "December contribution" },
    ],
  },
  {
    id: "g4",
    name: "iPhone 17 Pro",
    icon: ShoppingBag,
    colorKey: "shopping",
    viz: "dots",
    targetAmount: 149900,
    contributions: [
      { id: "g4c1", amount: 15000, dateISO: "2026-10-05", note: "First instalment saved" },
      { id: "g4c2", amount: 15000, dateISO: "2026-11-12", note: "November saving" },
      { id: "g4c3", amount: 15000, dateISO: "2026-12-15", note: "December saving" },
    ],
  },
  {
    id: "g5",
    name: "Pixel Watch",
    icon: HeartPulse,
    colorKey: "food",
    viz: "bar",
    targetAmount: 35000,
    contributions: [
      { id: "g5c1", amount: 10000, dateISO: "2026-07-10", note: "Watch fund started" },
      { id: "g5c2", amount: 25000, dateISO: "2026-11-20", note: "Completed!" },
    ],
  },
];

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function formatINR(amount: number): string {
  return `₹${inr.format(Math.abs(amount))}`;
}

export function formatSignedINR(amount: number): string {
  return `${amount >= 0 ? "+" : "-"}${formatINR(amount)}`;
}
