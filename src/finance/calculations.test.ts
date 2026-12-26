import assert from 'node:assert/strict';
import test from 'node:test';
import {
  asPaise,
  formatIndianInteger,
  formatPaise,
  formatPaiseCompact,
  parseRupeeInputToPaise,
  rupeesToPaise,
} from './money.ts';
import {
  calculateCategoryBreakdown,
  calculateMonthlySummary,
  calculateSafeToSpend,
  calculateTimeCost,
  calculateValueScoreShare,
  getDailyBaseAllowancePaise,
  getHourlyRatePaise,
  getMonthProgress,
} from './calculations.ts';
import { shouldShowOnboarding, validateBudgetProfileInput } from './validation.ts';
import type { BudgetProfile, TransactionRecord } from './models.ts';

function makeProfile(overrides: Partial<BudgetProfile> = {}): BudgetProfile {
  return {
    id: 'default',
    name: 'Test',
    mode: 'income',
    currency: 'INR',
    monthStartDay: 1,
    monthlyBudgetPaise: rupeesToPaise(45000),
    monthlyWorkingHours: 225, // exact ₹200/hr
    fixedCommitmentsPaise: rupeesToPaise(18000),
    savingsAllocationPaise: rupeesToPaise(6500),
    updatedAt: 1,
    ...overrides,
  };
}

function makeTx(overrides: Partial<TransactionRecord> = {}): TransactionRecord {
  return {
    id: 't1',
    type: 'expense',
    amountPaise: rupeesToPaise(500),
    merchant: 'Coffee',
    category: 'Food',
    date: '2026-12-23',
    paymentMethod: 'upi',
    valueScore: 'worth',
    isRecurringBill: false,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

test('parseRupeeInputToPaise avoids floating-point bugs completely', () => {
  assert.equal(parseRupeeInputToPaise('19.99'), 1999);
  assert.equal(parseRupeeInputToPaise('0.1'), 10);
  assert.equal(parseRupeeInputToPaise('0.2'), 20);
  assert.equal(parseRupeeInputToPaise('₹1,25,000.50'), 12500050);
  assert.equal(parseRupeeInputToPaise('600'), 60000);
  assert.equal(parseRupeeInputToPaise('12.345'), null);
  assert.equal(parseRupeeInputToPaise('-10'), null);
  assert.equal(parseRupeeInputToPaise('abc'), null);
  assert.equal(parseRupeeInputToPaise(''), null);
});

test('formatPaise formats Indian numbering system exactly', () => {
  assert.equal(formatIndianInteger(125000), '1,25,000');
  assert.equal(formatPaise(asPaise(118000), { showSymbol: true }), '₹1,180');
  assert.equal(formatPaise(asPaise(124050), { showSymbol: true }), '₹1,240.50');
  assert.equal(formatPaise(asPaise(-25000), { showSymbol: true }), '−₹250');
  assert.equal(formatPaiseCompact(asPaise(2450000)), '₹24.5k');
  assert.equal(formatPaiseCompact(asPaise(12000000)), '₹1.2L');
});

test('getMonthProgress handles month lengths, leap years, and custom monthStartDay', () => {
  assert.deepEqual(getMonthProgress('2026-12-23', 1), {
    yearMonth: '2026-12',
    cycleStartDate: '2026-12-01',
    cycleEndDate: '2026-12-31',
    dayIndex: 23,
    totalDays: 31,
    daysLeft: 9,
  });

  // Leap year Feb 2028
  const febLeap = getMonthProgress('2028-02-28', 1);
  assert.equal(febLeap.totalDays, 29);
  assert.equal(febLeap.daysLeft, 2);

  // Non-leap Feb 2026
  const febNormal = getMonthProgress('2026-02-28', 1);
  assert.equal(febNormal.totalDays, 28);
  assert.equal(febNormal.daysLeft, 1);

  // Custom cycle starting on 25th across Dec -> Jan rollover
  const rollover = getMonthProgress('2027-01-03', 25);
  assert.equal(rollover.cycleStartDate, '2026-12-25');
  assert.equal(rollover.cycleEndDate, '2027-01-24');
  assert.equal(rollover.totalDays, 31);
  assert.equal(rollover.dayIndex, 10);
  assert.equal(rollover.daysLeft, 22);

  // Custom cycle starting on 5th spanning 30-day April
  const aprilCycle = getMonthProgress('2026-04-10', 5);
  assert.equal(aprilCycle.cycleStartDate, '2026-04-05');
  assert.equal(aprilCycle.cycleEndDate, '2026-05-04');
  assert.equal(aprilCycle.totalDays, 30);
  assert.equal(aprilCycle.dayIndex, 6);
  assert.equal(aprilCycle.daysLeft, 25);
});

test('Income Mode & Student Mode prompt examples produce exact rates and Time-Cost', () => {
  const incomeProfile = makeProfile({
    mode: 'income',
    monthlyBudgetPaise: rupeesToPaise(32000),
    monthlyWorkingHours: 160,
  });
  assert.equal(getHourlyRatePaise(incomeProfile), rupeesToPaise(200));
  assert.equal(calculateTimeCost(rupeesToPaise(600), incomeProfile, 31).fullLabel, '3 hrs of work');

  const studentProfile = makeProfile({
    mode: 'student',
    monthlyBudgetPaise: rupeesToPaise(3000),
  });
  assert.equal(getDailyBaseAllowancePaise(studentProfile, 30), rupeesToPaise(100));
  assert.equal(calculateTimeCost(rupeesToPaise(500), studentProfile, 30).fullLabel, '5 days of budget');
});

test('calculateSafeToSpend avoids double-counting recurring bills and respects custom cycle start', () => {
  const profile = makeProfile({ monthStartDay: 1 });
  const txs: TransactionRecord[] = [
    makeTx({ id: '1', amountPaise: rupeesToPaise(9560), date: '2026-12-10', isRecurringBill: false }),
    makeTx({ id: '2', amountPaise: rupeesToPaise(320), date: '2026-12-23', isRecurringBill: false }),
    makeTx({ id: '3', amountPaise: rupeesToPaise(15000), date: '2026-12-02', category: 'Bills', isRecurringBill: true }),
    makeTx({ id: '4', amountPaise: rupeesToPaise(8000), date: '2026-11-29', isRecurringBill: false }),
  ];

  const res = calculateSafeToSpend(profile, txs, '2026-12-23');
  assert.equal(res.daysLeft, 9);
  assert.equal(res.committedPaise, rupeesToPaise(24500));
  assert.equal(res.variableSpentMonthPaise, rupeesToPaise(9880));
  assert.equal(res.recurringRecordedMonthPaise, rupeesToPaise(15000));
  assert.equal(res.remainingPoolPaise, rupeesToPaise(10620));
  assert.equal(res.safePerDayPaise, rupeesToPaise(1180));

  // Changing monthStartDay to 25 includes Nov 29 inside the Nov 25..Dec 24 cycle!
  const shifted = calculateSafeToSpend(makeProfile({ monthStartDay: 25 }), txs, '2026-12-23');
  assert.equal(shifted.cycleStartDate, '2026-11-25');
  assert.equal(shifted.cycleEndDate, '2026-12-24');
  assert.equal(shifted.daysLeft, 2);
  assert.equal(shifted.variableSpentMonthPaise, rupeesToPaise(17880));
});

test('validateBudgetProfileInput enforces all boundary and negative rules', () => {
  const negBudget = validateBudgetProfileInput({
    mode: 'income',
    budgetInput: '-5000',
    hoursInput: '160',
    fixedInput: '0',
    savingsInput: '0',
    monthStartDay: 1,
  });
  assert.equal(negBudget.valid, false);
  assert.ok(negBudget.errors.budget);

  const zeroHours = validateBudgetProfileInput({
    mode: 'income',
    budgetInput: '32000',
    hoursInput: '0',
    fixedInput: '0',
    savingsInput: '0',
    monthStartDay: 1,
  });
  assert.equal(zeroHours.valid, false);
  assert.ok(zeroHours.errors.hours);

  const floatHours = validateBudgetProfileInput({
    mode: 'income',
    budgetInput: '32000',
    hoursInput: '160.5',
    fixedInput: '0',
    savingsInput: '0',
    monthStartDay: 1,
  });
  assert.equal(floatHours.valid, false);
  assert.ok(floatHours.errors.hours);

  const overAllocated = validateBudgetProfileInput({
    mode: 'student',
    budgetInput: '3000',
    hoursInput: '0', // ignored in Student Mode!
    fixedInput: '2000',
    savingsInput: '1500',
    monthStartDay: 1,
  });
  assert.equal(overAllocated.valid, false);
  assert.equal(overAllocated.errors.hours, undefined);
  assert.ok(overAllocated.errors.allocation?.includes('exceed'));

  // Exact equality fixed + savings === budget is valid with ₹0 flexible pool
  const exactEdge = validateBudgetProfileInput({
    mode: 'student',
    budgetInput: '3000',
    hoursInput: '0',
    fixedInput: '2000',
    savingsInput: '1000',
    monthStartDay: 1,
  });
  assert.equal(exactEdge.valid, true);
  assert.equal(exactEdge.parsed?.flexibleBudgetPaise, 0);

  // Negative fixed or savings blocked
  const negFixed = validateBudgetProfileInput({
    mode: 'income',
    budgetInput: '32000',
    hoursInput: '160',
    fixedInput: '-100',
    savingsInput: '-50',
    monthStartDay: 1,
  });
  assert.equal(negFixed.valid, false);
  assert.ok(negFixed.errors.fixed);
  assert.ok(negFixed.errors.savings);
});

test('shouldShowOnboarding migrates existing users without resetting them', () => {
  // Fresh install
  assert.equal(
    shouldShowOnboarding({
      onboardingCompleteFlag: false,
      hasExistingProfile: false,
      legacySeededFlag: false,
      transactionCount: 0,
      goalCount: 0,
    }),
    true
  );

  // Completed user
  assert.equal(
    shouldShowOnboarding({
      onboardingCompleteFlag: true,
      hasExistingProfile: true,
      legacySeededFlag: false,
      transactionCount: 0,
      goalCount: 0,
    }),
    false
  );

  // Existing Phase 3 user with seeded DB and transactions
  assert.equal(
    shouldShowOnboarding({
      onboardingCompleteFlag: false,
      hasExistingProfile: true,
      legacySeededFlag: true,
      transactionCount: 7,
      goalCount: 2,
    }),
    false
  );

  // Existing user who cleared records but was already seeded previously
  assert.equal(
    shouldShowOnboarding({
      onboardingCompleteFlag: false,
      hasExistingProfile: true,
      legacySeededFlag: true,
      transactionCount: 0,
      goalCount: 0,
    }),
    false
  );
});

test('calculateSafeToSpend handles overspent pool calmly with zero daily allowance', () => {
  const profile = makeProfile({
    monthlyBudgetPaise: rupeesToPaise(10000),
    fixedCommitmentsPaise: rupeesToPaise(6000),
    savingsAllocationPaise: rupeesToPaise(1000),
  });
  const txs = [makeTx({ amountPaise: rupeesToPaise(4500), date: '2026-12-20' })];
  const res = calculateSafeToSpend(profile, txs, '2026-12-23');
  assert.equal(res.remainingPoolPaise, asPaise(-150000));
  assert.equal(res.safePerDayPaise, 0);
  assert.equal(res.deficitPaise, rupeesToPaise(1500));
});

test('calculateValueScoreShare weights by MONEY spent and sums cleanly to 100%', () => {
  const weighted = calculateValueScoreShare([
    makeTx({ id: 'a', amountPaise: rupeesToPaise(9000), valueScore: 'worth' }),
    makeTx({ id: 'b', amountPaise: rupeesToPaise(500), valueScore: 'regret' }),
    makeTx({ id: 'c', amountPaise: rupeesToPaise(500), valueScore: 'regret' }),
  ]);
  assert.equal(weighted.worthPct, 90);
  assert.equal(weighted.regretPct, 10);
  assert.equal(weighted.worthCount, 1);
  assert.equal(weighted.regretCount, 2);
});

test('calculateMonthlySummary and calculateCategoryBreakdown stay exact in paise', () => {
  const txs: TransactionRecord[] = [
    makeTx({ id: 'i1', type: 'income', amountPaise: rupeesToPaise(50000), date: '2026-12-01', category: 'Salary' }),
    makeTx({ id: 'e1', type: 'expense', amountPaise: asPaise(1999), date: '2026-12-12', category: 'Food' }),
    makeTx({ id: 'e2', type: 'expense', amountPaise: asPaise(1001), date: '2026-12-13', category: 'Food' }),
    makeTx({ id: 'e3', type: 'expense', amountPaise: rupeesToPaise(1000), date: '2026-12-14', category: 'Bills', isRecurringBill: true }),
  ];

  const sum = calculateMonthlySummary(txs, '2026-12');
  assert.equal(sum.totalIncomePaise, 5000000);
  assert.equal(sum.totalVariableExpensesPaise, 3000);
  assert.equal(sum.totalRecurringExpensesPaise, 100000);
  assert.equal(sum.netCashFlowPaise, 4897000);

  const cats = calculateCategoryBreakdown(txs);
  assert.equal(cats.categories[0].name, 'Bills');
  assert.equal(cats.categories[1].name, 'Food');
  assert.equal(cats.categories[1].amountPaise, 3000);
});
