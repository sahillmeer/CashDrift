import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultCategories } from './categories.ts';
import { calculateCategoryBudgetProgress, type CategoryBudgetRecord } from './categoryBudgets.ts';
import { calculateSafeToSpend } from './calculations.ts';
import { asPaise, rupeesToPaise } from './money.ts';
import type { BudgetProfile, TransactionRecord } from './models.ts';

test('category budgets compute spent, remaining, statuses, and never alter Safe-to-Spend', () => {
  const cats = createDefaultCategories(1);
  const budgets: CategoryBudgetRecord[] = [
    {
      id: 'b_food',
      categoryId: 'cat_exp_food',
      categoryName: 'Food',
      limitPaise: rupeesToPaise(3000),
      period: 'cycle',
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 'b_transit',
      categoryId: 'cat_exp_transit',
      categoryName: 'Transit',
      limitPaise: rupeesToPaise(1000),
      period: 'monthly',
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 'b_shop',
      categoryId: 'cat_exp_shopping',
      categoryName: 'Shopping',
      limitPaise: rupeesToPaise(500),
      period: 'monthly',
      createdAt: 1,
      updatedAt: 1,
    },
  ];

  const txs: TransactionRecord[] = [
    // Food: ₹2,400 = 80% => approaching
    {
      id: 't1',
      type: 'expense',
      amountPaise: rupeesToPaise(2400),
      merchant: 'Groceries',
      category: 'Food',
      categoryId: 'cat_exp_food',
      date: '2026-12-12',
      paymentMethod: 'upi',
      valueScore: 'worth',
      isRecurringBill: false,
      createdAt: 1,
      updatedAt: 1,
    },
    // Transit: ₹300 = 30% => calm (Nov 28 excluded from monthly Dec window!)
    {
      id: 't2',
      type: 'expense',
      amountPaise: rupeesToPaise(300),
      merchant: 'Metro',
      category: 'Transit',
      date: '2026-12-10',
      paymentMethod: 'upi',
      valueScore: 'neutral',
      isRecurringBill: false,
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 't_nov',
      type: 'expense',
      amountPaise: rupeesToPaise(600),
      merchant: 'Old Cab',
      category: 'Transit',
      date: '2026-11-28',
      paymentMethod: 'upi',
      valueScore: 'neutral',
      isRecurringBill: false,
      createdAt: 1,
      updatedAt: 1,
    },
    // Shopping: ₹750.50 = 150% => exceeded
    {
      id: 't3',
      type: 'expense',
      amountPaise: asPaise(75050),
      merchant: 'Gadget',
      category: 'Shopping',
      categoryId: 'cat_exp_shopping',
      date: '2026-12-18',
      paymentMethod: 'card',
      valueScore: 'regret',
      isRecurringBill: false,
      createdAt: 1,
      updatedAt: 1,
    },
  ];

  // Custom cycle starts 25th -> Nov 28 IS inside Nov 25..Dec 24 cycle for 'cycle' budgets, NOT 'monthly'
  const progress = calculateCategoryBudgetProgress(budgets, txs, cats, { monthStartDay: 25 }, '2026-12-23');
  const food = progress.find((p) => p.budget.id === 'b_food')!;
  const transit = progress.find((p) => p.budget.id === 'b_transit')!;
  const shop = progress.find((p) => p.budget.id === 'b_shop')!;

  assert.equal(food.status, 'approaching');
  assert.equal(food.percentUsed, 80);
  assert.equal(food.remainingPaise, rupeesToPaise(600));

  assert.equal(transit.status, 'calm');
  assert.equal(transit.spentPaise, rupeesToPaise(300)); // Nov 28 excluded because period='monthly'!

  assert.equal(shop.status, 'exceeded');
  assert.equal(shop.remainingPaise, asPaise(-25050));

  // Verify Safe-to-Spend does NOT subtract category budget limits!
  const profile: BudgetProfile = {
    id: 'default',
    name: 'Test',
    mode: 'income',
    currency: 'INR',
    monthStartDay: 1,
    monthlyBudgetPaise: rupeesToPaise(20000),
    monthlyWorkingHours: 100,
    fixedCommitmentsPaise: rupeesToPaise(5000),
    savingsAllocationPaise: rupeesToPaise(2000),
    updatedAt: 1,
  };
  const s = calculateSafeToSpend(profile, txs, '2026-12-23');
  // Pool = 20000 - 5000 - 2000 - (2400 + 300 + 750.50) = 9549.50 exact
  assert.equal(s.remainingPoolPaise, asPaise(954950));
});
