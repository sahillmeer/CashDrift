import assert from 'node:assert/strict';
import test from 'node:test';
import { asPaise, rupeesToPaise } from './money.ts';
import type { BudgetProfile, TransactionRecord } from './models.ts';
import { calculateSafeToSpend } from './calculations.ts';
import {
  advanceDueDate,
  buildPaidBillUpdate,
  calculateCycleBillsCommitment,
  countUnpaidOccurrencesInCycle,
  evaluateRecurringBills,
  getBillOccurrenceKey,
  hasLinkedPaymentForOccurrence,
  restoreBillAfterPaymentRemoval,
  type RecurringBill,
} from './recurring.ts';

function makeBill(overrides: Partial<RecurringBill> = {}): RecurringBill {
  return {
    id: 'bill_rent',
    name: 'Rent',
    amountPaise: rupeesToPaise(10000),
    category: 'Bills',
    frequency: 'monthly',
    anchorDay: 1,
    dueDate: '2026-12-28',
    active: true,
    lastPaidCycleKey: null,
    lastPaidDate: null,
    lastPaidTransactionId: null,
    paymentHistory: [],
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

function makeProfile(overrides: Partial<BudgetProfile> = {}): BudgetProfile {
  return {
    id: 'default',
    name: 'Test',
    mode: 'income',
    currency: 'INR',
    monthStartDay: 1,
    monthlyBudgetPaise: rupeesToPaise(40000),
    monthlyWorkingHours: 200,
    fixedCommitmentsPaise: rupeesToPaise(8000),
    savingsAllocationPaise: rupeesToPaise(4000),
    updatedAt: 1,
    ...overrides,
  };
}

test('advanceDueDate handles month-end clamping, leap years, weekly, and yearly', () => {
  assert.equal(advanceDueDate('2026-01-31', 'monthly', 31), '2026-02-28');
  assert.equal(advanceDueDate('2026-02-28', 'monthly', 31), '2026-03-31');
  assert.equal(advanceDueDate('2028-01-31', 'monthly', 31), '2028-02-29');
  assert.equal(advanceDueDate('2028-02-29', 'yearly', 29), '2029-02-28');
  assert.equal(advanceDueDate('2026-12-15', 'monthly', 15), '2027-01-15');
  assert.equal(advanceDueDate('2026-12-28', 'weekly', 28), '2027-01-04');
});

test('weekly bill counts ALL unpaid occurrences inside custom budget cycle', () => {
  const weeklyMilk = makeBill({
    id: 'milk',
    name: 'Milk',
    frequency: 'weekly',
    amountPaise: rupeesToPaise(500),
    dueDate: '2026-12-03',
  });
  // Dec 3, 10, 17, 24, 31 = 5 occurrences in Dec 1..31!
  assert.equal(countUnpaidOccurrencesInCycle(weeklyMilk, '2026-12-31', []), 5);
  const commit = calculateCycleBillsCommitment(
    [weeklyMilk],
    [],
    '2026-12-01',
    '2026-12-01',
    '2026-12-31'
  );
  assert.equal(commit.unpaidBillsInCyclePaise, rupeesToPaise(2500));
});

test('marking a recurring bill PAID and UNDOING restores exact prior bill state & Safe-to-Spend', () => {
  const profile = makeProfile({ fixedCommitmentsPaise: rupeesToPaise(8000) });
  const rentBill = makeBill({ id: 'rent', name: 'Rent', amountPaise: rupeesToPaise(10000), dueDate: '2026-12-28', anchorDay: 28 });
  const wifiBill = makeBill({ id: 'wifi', name: 'Wi-Fi', amountPaise: rupeesToPaise(1000), dueDate: '2026-12-20' });

  const before = calculateSafeToSpend(profile, [], '2026-12-24', [rentBill, wifiBill]);
  assert.equal(before.fixedCommitmentsPaise, rupeesToPaise(11000));
  assert.equal(before.remainingPoolPaise, rupeesToPaise(25000));

  const occKey = getBillOccurrenceKey(rentBill, '2026-12-28');
  const paidTx: TransactionRecord = {
    id: 'tx_rent_dec',
    type: 'expense',
    amountPaise: rupeesToPaise(10000),
    merchant: 'Rent',
    category: 'Bills',
    date: '2026-12-24',
    paymentMethod: 'bank',
    valueScore: null,
    isRecurringBill: true,
    recurringBillId: 'rent',
    recurringCycleKey: occKey,
    createdAt: 2,
    updatedAt: 2,
  };
  const rentAfter = buildPaidBillUpdate(rentBill, occKey, paidTx.id, '2026-12-24', 2);
  assert.equal(rentAfter.dueDate, '2027-01-28');

  const afterPaid = calculateSafeToSpend(profile, [paidTx], '2026-12-24', [rentAfter, wifiBill]);
  assert.equal(afterPaid.fixedCommitmentsPaise, rupeesToPaise(11000));
  assert.equal(afterPaid.remainingPoolPaise, before.remainingPoolPaise);

  // UNDO / delete linked transaction restores exact prior due date & payment metadata!
  const restoredRent = restoreBillAfterPaymentRemoval(rentAfter, 'tx_rent_dec');
  assert.equal(restoredRent.dueDate, '2026-12-28');
  assert.equal(restoredRent.lastPaidTransactionId, null);
  assert.equal(restoredRent.lastPaidCycleKey, null);
  const afterUndo = calculateSafeToSpend(profile, [], '2026-12-24', [restoredRent, wifiBill]);
  assert.equal(afterUndo.remainingPoolPaise, before.remainingPoolPaise);
});

test('fixedCommitmentMode baseline-plus-bills adds legacy reserve + tracked bills without hiding either', () => {
  const bill = makeBill({ id: 'wifi', name: 'Wi-Fi', amountPaise: rupeesToPaise(1000), dueDate: '2026-12-28' });
  const maxProfile = makeProfile({ fixedCommitmentsPaise: rupeesToPaise(5000), fixedCommitmentMode: 'baseline-max' });
  const plusProfile = makeProfile({ fixedCommitmentsPaise: rupeesToPaise(5000), fixedCommitmentMode: 'baseline-plus-bills' });

  assert.equal(calculateSafeToSpend(maxProfile, [], '2026-12-24', [bill]).fixedCommitmentsPaise, rupeesToPaise(5000));
  assert.equal(calculateSafeToSpend(plusProfile, [], '2026-12-24', [bill]).fixedCommitmentsPaise, rupeesToPaise(6000));
});

test('duplicate payment prevention blocks paying the same occurrence twice and detects orphaned deletion', () => {
  const bill = makeBill({ id: 'b1', dueDate: '2026-12-24' });
  const occKey = getBillOccurrenceKey(bill, '2026-12-24');
  const linkedTx: TransactionRecord = {
    id: 'tx1',
    type: 'expense',
    amountPaise: bill.amountPaise,
    merchant: 'Rent',
    category: 'Bills',
    date: '2026-12-24',
    paymentMethod: 'upi',
    valueScore: null,
    isRecurringBill: true,
    recurringBillId: 'b1',
    recurringCycleKey: occKey,
    createdAt: 1,
    updatedAt: 1,
  };

  assert.equal(hasLinkedPaymentForOccurrence(bill, occKey, []), false);
  assert.equal(hasLinkedPaymentForOccurrence(bill, occKey, [linkedTx]), true);
  // If linked tx was deleted, bill is NOT falsely locked!
  assert.equal(
    hasLinkedPaymentForOccurrence({ ...bill, lastPaidCycleKey: occKey, lastPaidTransactionId: 'tx1' }, occKey, []),
    false
  );
});

test('paused bills do not reserve Safe-to-Spend; overdue bills remain protected', () => {
  const overdue = makeBill({ id: 'b_ov', name: 'Power', amountPaise: asPaise(150000), dueDate: '2026-12-10' });
  const paused = makeBill({ id: 'b_pa', name: 'Gym', amountPaise: asPaise(200000), dueDate: '2026-12-15', active: false });
  const dueToday = makeBill({ id: 'b_td', name: 'Phone', amountPaise: asPaise(50000), dueDate: '2026-12-24' });

  const evaluated = evaluateRecurringBills([overdue, paused, dueToday], [], '2026-12-24', '2026-12-01', '2026-12-31');
  assert.equal(evaluated[0].status, 'overdue');
  assert.equal(evaluated[1].status, 'due-today');
  assert.equal(evaluated[2].status, 'paused');

  const commit = calculateCycleBillsCommitment([overdue, paused, dueToday], [], '2026-12-24', '2026-12-01', '2026-12-31');
  assert.equal(commit.unpaidBillsInCyclePaise, rupeesToPaise(2000));
});
