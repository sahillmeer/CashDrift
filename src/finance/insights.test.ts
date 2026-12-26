import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultCategories } from './categories.ts';
import {
  buildCategoryDonutSeries,
  buildGoalsInsights,
  buildTimeSeries,
  resolveInsightsDateRange,
} from './insights.ts';
import type { GoalRecord, TransactionRecord } from './models.ts';
import { asPaise } from './money.ts';

function tx(overrides: Partial<TransactionRecord> & { id: string; date: string; amountPaise: number }): TransactionRecord {
  return {
    type: 'expense',
    merchant: 'Test',
    category: 'Food',
    paymentMethod: 'upi',
    valueScore: null,
    isRecurringBill: false,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
    amountPaise: asPaise(overrides.amountPaise),
  };
}

test('resolveInsightsDateRange resolves week, month, last-month (incl. year rollover), and custom', () => {
  const wk = resolveInsightsDateRange('week', '2026-12-24');
  assert.equal(wk.startDate, '2026-12-18');
  assert.equal(wk.endDate, '2026-12-24');
  assert.equal(wk.dayCount, 7);

  const lm = resolveInsightsDateRange('last-month', '2027-01-10');
  assert.equal(lm.startDate, '2026-12-01');
  assert.equal(lm.endDate, '2026-12-31');

  // Reversed custom dates swap automatically
  const cu = resolveInsightsDateRange('custom', '2026-12-24', '2026-12-20', '2026-12-05');
  assert.equal(cu.startDate, '2026-12-05');
  assert.equal(cu.endDate, '2026-12-20');
  assert.equal(cu.dayCount, 16);
});

test('buildTimeSeries aggregates daily, weekly, and monthly accurately with zero-filled gaps', () => {
  const list = [
    tx({ id: 't1', date: '2026-12-02', amountPaise: 50000, type: 'expense' }),
    tx({ id: 't2', date: '2026-12-02', amountPaise: 20000, type: 'expense' }),
    tx({ id: 't3', date: '2026-12-04', amountPaise: 150000, type: 'income' }),
    tx({ id: 't4', date: '2026-11-15', amountPaise: 99999, type: 'expense' }), // outside Dec
  ];

  const daily = buildTimeSeries(list, '2026-12-01', '2026-12-05', 'daily');
  assert.equal(daily.buckets.length, 5);
  assert.equal(daily.totalExpensePaise, 70000);
  assert.equal(daily.totalIncomePaise, 150000);
  assert.equal(daily.netPaise, 80000);
  assert.equal(daily.maxExpensePaise, 70000);
  assert.equal(daily.buckets[1].expensePaise, 70000);
  assert.equal(daily.buckets[0].expensePaise, 0);

  const monthly = buildTimeSeries(list, '2026-11-01', '2026-12-31', 'monthly');
  assert.equal(monthly.buckets.length, 2);
  assert.equal(monthly.buckets[0].expensePaise, 99999);
  assert.equal(monthly.buckets[1].expensePaise, 70000);
});

test('buildCategoryDonutSeries sums cleanly to 100%, resolves renamed categories, and handles zero data', () => {
  const cats = createDefaultCategories(100).map((c) =>
    c.id === 'cat_exp_food' ? { ...c, name: 'Dining' } : c
  );

  const empty = buildCategoryDonutSeries([], cats, '2026-12-01', '2026-12-31');
  assert.equal(empty.totalPaise, 0);
  assert.equal(empty.slices.length, 0);

  const list = [
    tx({ id: 'a', date: '2026-12-01', amountPaise: 10000, category: 'Food', categoryId: 'cat_exp_food' }),
    tx({ id: 'b', date: '2026-12-02', amountPaise: 10000, category: 'Transit', categoryId: 'cat_exp_transit' }),
    tx({ id: 'c', date: '2026-12-03', amountPaise: 10000, category: 'Bills', categoryId: 'cat_exp_bills' }),
  ];
  const donut = buildCategoryDonutSeries(list, cats, '2026-12-01', '2026-12-31');
  assert.equal(donut.totalPaise, 30000);
  assert.equal(donut.slices.reduce((s, x) => s + x.percent, 0), 100);
  assert.ok(donut.slices.some((s) => s.name === 'Dining'));
});

test('buildGoalsInsights summarizes active/completed goals and monthly contribution trends', () => {
  const goals: GoalRecord[] = [
    {
      id: 'g1',
      title: 'Trip',
      openingSavedPaise: asPaise(0),
      savedPaise: asPaise(600000),
      targetPaise: asPaise(500000),
      monthlyTargetPaise: asPaise(100000),
      tone: 'secondary',
      contributions: [
        { id: 'c1', amountPaise: asPaise(200000), date: '2026-11-10', createdAt: 1, updatedAt: 1 },
        { id: 'c2', amountPaise: asPaise(400000), date: '2026-12-10', createdAt: 2, updatedAt: 2 },
      ],
      completedAt: 2,
      createdAt: 1,
      updatedAt: 2,
    },
    {
      id: 'g2',
      title: 'Laptop',
      openingSavedPaise: asPaise(100000),
      savedPaise: asPaise(100000),
      targetPaise: asPaise(500000),
      monthlyTargetPaise: asPaise(50000),
      tone: 'primary',
      contributions: [],
      createdAt: 1,
      updatedAt: 1,
    },
  ];

  const summary = buildGoalsInsights(goals, '2026-12-01', '2026-12-31');
  assert.equal(summary.totalSavedPaise, 700000);
  assert.equal(summary.totalTargetPaise, 1000000);
  assert.equal(summary.overallPercent, 70);
  assert.equal(summary.activeCount, 1);
  assert.equal(summary.completedCount, 1);
  assert.equal(summary.rangeContributedPaise, 400000);
  assert.equal(summary.trendBuckets.length, 2);
  assert.equal(summary.trendBuckets[1].amountPaise, 400000);
});
