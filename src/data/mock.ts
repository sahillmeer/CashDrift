/**
 * Visual-prototype datasets only. These are static display values for the
 * Phase 1B mockup — no financial logic reads or persists them. A future
 * data layer (IndexedDB repositories) will replace this module wholesale.
 */
import {
  Car,
  CarFront,
  Coffee,
  GraduationCap,
  HeartPulse,
  House,
  IndianRupee,
  Landmark,
  PiggyBank,
  Plane,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { CategoryKey } from "../theme/themes";

export interface MockCategory {
  key: Exclude<CategoryKey, "income">;
  name: string;
  amount: string;
  pct: number;
}

export const MOCK_CATEGORIES: MockCategory[] = [
  { key: "food", name: "Food & dining", amount: "₹13,240", pct: 28 },
  { key: "shopping", name: "Shopping", amount: "₹11,360", pct: 24 },
  { key: "transport", name: "Transport", amount: "₹8,520", pct: 18 },
  { key: "home", name: "Home & bills", amount: "₹7,580", pct: 16 },
  { key: "leisure", name: "Fun & leisure", amount: "₹6,620", pct: 14 },
];

export interface MockTransaction {
  name: string;
  detail: string;
  amount: string;
  positive: boolean;
  icon: LucideIcon;
  colorKey: CategoryKey;
}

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

export const ACTIVITY_TRANSACTIONS: ActivityTransaction[] = [
  { id: "a01", name: "Salary — December", categoryKey: "income", icon: IndianRupee, amount: 92400, dateISO: "2026-12-21", time: "09:00", recurring: true, note: "Monthly salary, credited by Acme Labs" },
  { id: "a02", name: "Swiggy", categoryKey: "food", icon: UtensilsCrossed, amount: -640, dateISO: "2026-12-21", time: "13:24", recurring: false, note: "Lunch order" },
  { id: "a03", name: "Blue Tokai Coffee", categoryKey: "food", icon: Coffee, amount: -340, dateISO: "2026-12-21", time: "17:10", recurring: false, note: "Flat white, with Aisha" },
  { id: "a04", name: "Metro Card", categoryKey: "transport", icon: Car, amount: -200, dateISO: "2026-12-20", time: "18:02", recurring: false, note: "Weekend travel card top-up" },
  { id: "a05", name: "Electricity Bill", categoryKey: "home", icon: Zap, amount: -1840, dateISO: "2026-12-20", time: "11:40", recurring: true, note: "Tata Power — November bill" },
  { id: "a06", name: "BigBasket", categoryKey: "shopping", icon: ShoppingBag, amount: -1250, dateISO: "2026-12-19", time: "19:26", recurring: false, note: "Groceries for the month" },
  { id: "a07", name: "Cafe Crust", categoryKey: "food", icon: Coffee, amount: -240, dateISO: "2026-12-19", time: "08:45", recurring: false, note: "Morning filter coffee" },
  { id: "a08", name: "Petrol — IOCL", categoryKey: "transport", icon: Car, amount: -1500, dateISO: "2026-12-18", time: "07:58", recurring: false, note: "Full tank" },
  { id: "a09", name: "Pharmacy", categoryKey: "shopping", icon: HeartPulse, amount: -860, dateISO: "2026-12-17", time: "20:15", recurring: false, note: "Monthly medicines" },
  { id: "a10", name: "Freelance Payment", categoryKey: "income", icon: Wallet, amount: 8500, dateISO: "2026-12-17", time: "15:30", recurring: false, note: "Logo design project, invoice #42" },
  { id: "a11", name: "Rent — December", categoryKey: "home", icon: Zap, amount: -32000, dateISO: "2026-12-15", time: "10:00", recurring: true, note: "1BHK rent, Koramangala" },
  { id: "a12", name: "Movie Night", categoryKey: "leisure", icon: Sparkles, amount: -890, dateISO: "2026-12-15", time: "21:40", recurring: false, note: "PVR tickets + popcorn" },
  { id: "a13", name: "IndiGo Flight to Goa", categoryKey: "leisure", icon: Plane, amount: -11400, dateISO: "2026-12-14", time: "12:05", recurring: false, note: "New Year trip, booked early" },
  { id: "a14", name: "Dinner with Friends", categoryKey: "food", icon: UtensilsCrossed, amount: -1680, dateISO: "2026-12-13", time: "20:30", recurring: false, note: "You treated this time" },
  { id: "a15", name: "Interest Credited", categoryKey: "income", icon: Landmark, amount: 412, dateISO: "2026-12-13", time: "00:10", recurring: true, note: "Savings account interest" },
  { id: "a16", name: "Gym Membership", categoryKey: "leisure", icon: HeartPulse, amount: -1500, dateISO: "2026-12-12", time: "06:30", recurring: true, note: "Cultpass monthly" },
  { id: "a17", name: "Bookstore", categoryKey: "shopping", icon: ShoppingBag, amount: -799, dateISO: "2026-12-11", time: "17:52", recurring: false, note: "Two novels + a journal" },
  { id: "a18", name: "Freelance Payment", categoryKey: "income", icon: Wallet, amount: 8500, dateISO: "2026-12-10", time: "16:20", recurring: false, note: "Brand illustration, invoice #41" },
  { id: "a19", name: "Gas Bill", categoryKey: "home", icon: Zap, amount: -640, dateISO: "2026-12-09", time: "09:15", recurring: true, note: "Indane cylinder refill" },
  { id: "a20", name: "Weekend Fuel", categoryKey: "transport", icon: Car, amount: -2100, dateISO: "2026-12-08", time: "08:20", recurring: false, note: "Drive to Nandi Hills" },
];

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
  return goal.contributions.reduce((sum, c) => sum + c.amount, 0);
}

export function goalPct(goal: GoalItem): number {
  if (goal.targetAmount <= 0) return 0;
  return Math.min(100, Math.round((goalSaved(goal) / goal.targetAmount) * 100));
}

export function goalCompleted(goal: GoalItem): boolean {
  return goalSaved(goal) >= goal.targetAmount && goal.targetAmount > 0;
}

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

let contributionSeq = 100;
export function makeContribution(amount: number, dateISO: string, note: string): Contribution {
  contributionSeq += 1;
  return { id: `c${contributionSeq}`, amount, dateISO, note };
}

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

export const MOCK_TRANSACTIONS: MockTransaction[] = [
  { name: "Swiggy", detail: "Food & dining · Today", amount: "-₹640", positive: false, icon: UtensilsCrossed, colorKey: "food" },
  { name: "Salary — December", detail: "Income · Today", amount: "+₹92,400", positive: true, icon: IndianRupee, colorKey: "income" },
  { name: "Metro Card", detail: "Transport · Yesterday", amount: "-₹200", positive: false, icon: Car, colorKey: "transport" },
  { name: "Electricity Bill", detail: "Home & bills · Yesterday", amount: "-₹1,840", positive: false, icon: Zap, colorKey: "home" },
  { name: "Blue Tokai Coffee", detail: "Food & dining · Monday", amount: "-₹340", positive: false, icon: Coffee, colorKey: "food" },
];
