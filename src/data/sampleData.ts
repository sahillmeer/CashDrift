import type { SafeToSpendHeroData, SafeToSpendMode } from '@/components';
import type { ValueScore } from '@/components';

export const HERO_SAMPLE_DATA: Record<SafeToSpendMode, SafeToSpendHeroData> = {
  income: {
    mode: 'income',
    eyebrow: 'Safe to spend today',
    safePerDay: '1,180',
    timeCost: '≈ 5.9 hrs of work',
    paceNote: 'Comfortable pace · bills set aside',
    dayIndex: 22,
    totalDays: 31,
    daysLeft: 9,
    budgetTotal: '₹45,000',
    fixedTotal: '₹24,500',
    spentTotal: '₹9,880',
    poolTotal: '₹10,620',
    fixedPct: 54.4,
    spentPct: 22.0,
    leftPct: 23.6,
    fixedShort: '₹24.5k',
    spentShort: '₹9.9k',
    leftShort: '₹10.6k',
    budgetLabel: 'Monthly budget',
    fixedLabel: 'Fixed',
    rateNote: 'Sample rate: ₹200/hr · static preview data',
  },
  student: {
    mode: 'student',
    eyebrow: 'Safe to spend today',
    safePerDay: '320',
    timeCost: '≈ 1.0 day of budget',
    paceNote: 'Steady pace · spreads over 9 days',
    dayIndex: 22,
    totalDays: 31,
    daysLeft: 9,
    budgetTotal: '₹10,000',
    fixedTotal: '₹3,200',
    spentTotal: '₹3,920',
    poolTotal: '₹2,880',
    fixedPct: 32.0,
    spentPct: 39.2,
    leftPct: 28.8,
    fixedShort: '₹3.2k',
    spentShort: '₹3.9k',
    leftShort: '₹2.9k',
    budgetLabel: 'Monthly allowance',
    fixedLabel: 'Fixed',
    rateNote: 'Base pace: ₹323/day · static preview data',
  },
};

export interface SampleTransaction {
  id: string;
  merchant: string;
  category: string;
  meta: string;
  dateGroup: 'Today · 24 Dec' | 'Yesterday · 23 Dec' | 'Earlier this week';
  amount: string;
  sign: '+' | '−';
  timeCost: string;
  score: ValueScore | null;
  iconKey: 'coffee' | 'transit' | 'shopping' | 'book' | 'utensils' | 'income' | 'wifi';
  iconTone: 'primary' | 'secondary' | 'tertiary';
}

export const SAMPLE_TRANSACTIONS: SampleTransaction[] = [
  {
    id: 'tx-1',
    merchant: 'Third Wave Coffee',
    category: 'Food',
    meta: '10:15 AM · UPI',
    dateGroup: 'Today · 24 Dec',
    amount: '320',
    sign: '−',
    timeCost: '1.6 hrs of work',
    score: 'worth',
    iconKey: 'coffee',
    iconTone: 'secondary',
  },
  {
    id: 'tx-2',
    merchant: 'Delhi Metro Recharge',
    category: 'Transit',
    meta: 'Yesterday · Commute',
    dateGroup: 'Yesterday · 23 Dec',
    amount: '500',
    sign: '−',
    timeCost: '5 days of budget',
    score: 'neutral',
    iconKey: 'transit',
    iconTone: 'primary',
  },
  {
    id: 'tx-3',
    merchant: 'Freelance UI Review',
    category: 'Income',
    meta: 'Yesterday · Bank transfer',
    dateGroup: 'Yesterday · 23 Dec',
    amount: '4,200',
    sign: '+',
    timeCost: 'Credit received',
    score: null,
    iconKey: 'income',
    iconTone: 'secondary',
  },
  {
    id: 'tx-4',
    merchant: 'Late-night Impulse Order',
    category: 'Shopping',
    meta: '22 Dec · Online',
    dateGroup: 'Earlier this week',
    amount: '1,499',
    sign: '−',
    timeCost: '7.5 hrs of work',
    score: 'regret',
    iconKey: 'shopping',
    iconTone: 'tertiary',
  },
  {
    id: 'tx-5',
    merchant: 'Course Reference Book',
    category: 'Education',
    meta: '21 Dec · Bookstore',
    dateGroup: 'Earlier this week',
    amount: '600',
    sign: '−',
    timeCost: '3 hours of work',
    score: 'worth',
    iconKey: 'book',
    iconTone: 'secondary',
  },
  {
    id: 'tx-6',
    merchant: 'Homestyle Tiffin Plan',
    category: 'Food',
    meta: '20 Dec · Monthly share',
    dateGroup: 'Earlier this week',
    amount: '2,400',
    sign: '−',
    timeCost: '12 hrs of work',
    score: 'worth',
    iconKey: 'utensils',
    iconTone: 'primary',
  },
  {
    id: 'tx-7',
    merchant: 'Broadband Fiber Bill',
    category: 'Bills',
    meta: '19 Dec · Recurring',
    dateGroup: 'Earlier this week',
    amount: '999',
    sign: '−',
    timeCost: '5 hrs of work',
    score: 'neutral',
    iconKey: 'wifi',
    iconTone: 'primary',
  },
];

export interface SampleGoal {
  id: string;
  title: string;
  saved: string;
  target: string;
  percent: number;
  paceNote: string;
  tone: 'primary' | 'secondary';
}

export const SAMPLE_GOALS: SampleGoal[] = [
  {
    id: 'goal-1',
    title: 'Emergency Cushion',
    saved: '₹34,000',
    target: '₹50,000',
    percent: 68,
    paceNote: 'On track · ₹4,000/month sample target',
    tone: 'secondary',
  },
  {
    id: 'goal-2',
    title: 'Laptop Upgrade Fund',
    saved: '₹18,500',
    target: '₹65,000',
    percent: 28,
    paceNote: 'Flexible · ₹3,500/month sample pace',
    tone: 'primary',
  },
];

export interface InsightSnapshot {
  periodLabel: string;
  totalSpent: string;
  categories: { name: string; amount: string; percent: number; tone: 'primary' | 'secondary' | 'tertiary' }[];
  valueShare: {
    worthPct: number;
    worthAmount: string;
    neutralPct: number;
    neutralAmount: string;
    regretPct: number;
    regretAmount: string;
  };
  reflection: string;
}

export const INSIGHT_SNAPSHOTS: Record<'week' | 'month', InsightSnapshot> = {
  week: {
    periodLabel: '18 – 24 Dec (sample)',
    totalSpent: '₹6,318',
    categories: [
      { name: 'Food & Dining', amount: '₹2,720', percent: 43, tone: 'secondary' },
      { name: 'Shopping', amount: '₹1,499', percent: 24, tone: 'tertiary' },
      { name: 'Bills & Wi-Fi', amount: '₹999', percent: 16, tone: 'primary' },
      { name: 'Transit & Books', amount: '₹1,100', percent: 17, tone: 'primary' },
    ],
    valueShare: {
      worthPct: 58,
      worthAmount: '₹3,664',
      neutralPct: 24,
      neutralAmount: '₹1,516',
      regretPct: 18,
      regretAmount: '₹1,138',
    },
    reflection: 'Most money spent this week felt worthwhile — one impulse order made up nearly all Regret spend.',
  },
  month: {
    periodLabel: 'December 2026 (sample)',
    totalSpent: '₹18,450',
    categories: [
      { name: 'Food & Dining', amount: '₹6,820', percent: 37, tone: 'secondary' },
      { name: 'Bills & Utilities', amount: '₹4,980', percent: 27, tone: 'primary' },
      { name: 'Transit', amount: '₹3,690', percent: 20, tone: 'primary' },
      { name: 'Shopping', amount: '₹2,960', percent: 16, tone: 'tertiary' },
    ],
    valueShare: {
      worthPct: 68,
      worthAmount: '₹12,546',
      neutralPct: 22,
      neutralAmount: '₹4,059',
      regretPct: 10,
      regretAmount: '₹1,845',
    },
    reflection: '68% of tagged rupees went to Worth It choices — calm momentum compared to typical impulse peaks.',
  },
};
