import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateSafeToSpend } from './calculations.ts';
import {
  addGoalContribution,
  computeGoalStats,
  normalizeGoal,
  removeGoalContribution,
  sumContributionsInRange,
  updateGoalContribution,
} from './goals.ts';
import type { BudgetProfile, GoalRecord } from './models.ts';
import { asPaise } from './money.ts';

function makeProfile(overrides: Partial<BudgetProfile> = {}): BudgetProfile {
  return {
    id: 'default',
    name: 'Test',
    mode: 'income',
    currency: 'INR',
    monthStartDay: 1,
    monthlyBudgetPaise: asPaise(4000000), // ₹40,000
    monthlyWorkingHours: 160,
    fixedCommitmentsPaise: asPaise(1000000), // ₹10,000
    savingsAllocationPaise: asPaise(500000), // ₹5,000
    updatedAt: 1000,
    ...overrides,
  };
}

function makeLegacyGoal(): GoalRecord {
  return {
    id: 'goal_legacy',
    title: 'Emergency Fund',
    savedPaise: asPaise(300000), // ₹3,000 saved before contributions existed
    targetPaise: asPaise(1000000), // ₹10,000
    monthlyTargetPaise: asPaise(200000),
    tone: 'secondary',
    createdAt: 100,
    updatedAt: 100,
  };
}

test('legacy goal migration preserves savedPaise as openingSavedPaise without affecting Safe-to-Spend', () => {
  const migrated = normalizeGoal(makeLegacyGoal());
  assert.equal(migrated.openingSavedPaise, 300000);
  assert.equal(migrated.savedPaise, 300000);
  assert.equal(migrated.contributions?.length, 0);

  const stats = computeGoalStats(migrated);
  assert.equal(stats.remainingPaise, 700000);
  assert.equal(stats.percentRaw, 30);
  assert.equal(stats.isComplete, false);

  const sts = calculateSafeToSpend(makeProfile(), [], '2026-12-10', [], [migrated]);
  assert.equal(sts.cycleGoalContributionsPaise, 0);
  assert.equal(sts.savingsAllocationPaise, 500000);
});

test('multiple contributions, edit, undo, completion, and over-target work in exact integer paise', () => {
  let goal = normalizeGoal(makeLegacyGoal()); // opening ₹3,000 / ₹10,000

  goal = addGoalContribution(goal, {
    id: 'c1',
    amountPaise: asPaise(400000), // +₹4,000 -> ₹7,000
    date: '2026-12-05',
    note: 'Payday set-aside',
    createdAt: 200,
    updatedAt: 200,
  }, 200);
  assert.equal(goal.savedPaise, 700000);
  assert.equal(goal.completedAt, null);

  goal = addGoalContribution(goal, {
    id: 'c2',
    amountPaise: asPaise(450000), // +₹4,500 -> ₹11,500 (115% over target!)
    date: '2026-12-15',
    note: 'Bonus',
    createdAt: 300,
    updatedAt: 300,
  }, 300);
  const over = computeGoalStats(goal);
  assert.equal(over.savedPaise, 1150000);
  assert.equal(over.remainingPaise, 0);
  assert.equal(over.excessPaise, 150000);
  assert.equal(over.percentRaw, 115);
  assert.equal(over.percentClamped, 100);
  assert.equal(over.isComplete, true);
  assert.ok(goal.completedAt);

  // Edit c2 down to ₹2,000 -> ₹9,000 total (no longer complete!)
  goal = updateGoalContribution(goal, 'c2', {
    amountPaise: asPaise(200000),
    date: '2026-12-16',
    note: 'Corrected bonus',
  }, 400);
  const afterEdit = computeGoalStats(goal);
  assert.equal(afterEdit.savedPaise, 900000);
  assert.equal(afterEdit.remainingPaise, 100000);
  assert.equal(afterEdit.isComplete, false);
  assert.equal(goal.completedAt, null);

  // Undo c1 -> ₹5,000 total
  goal = removeGoalContribution(goal, 'c1', 500);
  const afterUndo = computeGoalStats(goal);
  assert.equal(afterUndo.savedPaise, 500000);
  assert.equal(afterUndo.contributionCount, 1);
});

test('Safe-to-Spend never double-counts planned savings vs cycle goal contributions', () => {
  const profile = makeProfile({ savingsAllocationPaise: asPaise(500000) }); // ₹5,000 planned
  let goal = normalizeGoal({ ...makeLegacyGoal(), savedPaise: asPaise(0), openingSavedPaise: asPaise(0) });

  // Contribute ₹3,000 (< ₹5,000 planned) -> still reserves ₹5,000, NOT ₹8,000!
  goal = addGoalContribution(goal, {
    id: 'c1',
    amountPaise: asPaise(300000),
    date: '2026-12-10',
    createdAt: 100,
    updatedAt: 100,
  });
  const stsWithin = calculateSafeToSpend(profile, [], '2026-12-15', [], [goal]);
  assert.equal(stsWithin.cycleGoalContributionsPaise, 300000);
  assert.equal(stsWithin.savingsAllocationPaise, 500000);
  assert.equal(stsWithin.remainingPoolPaise, 2500000); // 40k - 10k - 5k

  // Contribute another ₹4,000 (total ₹7,000 > ₹5,000 planned) -> protects full ₹7,000!
  goal = addGoalContribution(goal, {
    id: 'c2',
    amountPaise: asPaise(400000),
    date: '2026-12-14',
    createdAt: 200,
    updatedAt: 200,
  });
  const stsAbove = calculateSafeToSpend(profile, [], '2026-12-15', [], [goal]);
  assert.equal(stsAbove.cycleGoalContributionsPaise, 700000);
  assert.equal(stsAbove.savingsAllocationPaise, 700000);
  assert.equal(stsAbove.remainingPoolPaise, 2300000); // 40k - 10k - 7k

  // Prior-month contribution does NOT reduce current cycle Safe-to-Spend!
  assert.equal(sumContributionsInRange([goal], '2026-11-01', '2026-11-30'), 0);
  const stsUndo = calculateSafeToSpend(profile, [], '2026-12-15', [], [removeGoalContribution(goal, 'c2')]);
  assert.equal(stsUndo.savingsAllocationPaise, 500000);
  assert.equal(stsUndo.remainingPoolPaise, 2500000);
});
