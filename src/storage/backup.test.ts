import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultCustomization } from '../customization/model.ts';
import { createDefaultCategories } from '../finance/categories.ts';
import { asPaise } from '../finance/money.ts';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  createBackupPayload,
  exportTransactionsCsv,
  formatPaiseForCsv,
  serializeBackupJson,
  validateAndParseBackup,
} from './backup.ts';

function buildSampleData() {
  const categories = createDefaultCategories(1000);
  const customCat = {
    id: 'cat_exp_chai',
    type: 'expense' as const,
    name: 'Chai & Snacks',
    iconKey: 'food' as const,
    accent: 'secondary' as const,
    hidden: false,
    order: 20,
    isDefault: false,
    createdAt: 1000,
    updatedAt: 2000,
  };
  return {
    profile: {
      id: 'default' as const,
      name: 'Arjun',
      mode: 'income' as const,
      currency: 'INR' as const,
      monthStartDay: 5,
      paydayDay: 28,
      weeklyReviewDay: 'sun' as const,
      dateFormat: 'd-mmm' as const,
      defaultStartRoute: 'home' as const,
      fixedCommitmentMode: 'baseline-plus-bills' as const,
      monthlyBudgetPaise: asPaise(6000000),
      monthlyWorkingHours: 160,
      fixedCommitmentsPaise: asPaise(500000),
      savingsAllocationPaise: asPaise(1000000),
      updatedAt: 5000,
    },
    transactions: [
      {
        id: 'tx_1',
        type: 'expense' as const,
        amountPaise: asPaise(124050),
        merchant: 'Filter Coffee',
        category: 'Old Chai',
        categoryId: 'cat_exp_chai',
        date: '2026-12-20',
        paymentMethod: 'upi' as const,
        valueScore: 'worth' as const,
        isRecurringBill: false,
        createdAt: 100,
        updatedAt: 200,
      },
      {
        id: 'tx_bill_1',
        type: 'expense' as const,
        amountPaise: asPaise(79900),
        merchant: 'ACT Fibernet',
        category: 'Bills',
        categoryId: 'cat_exp_bills',
        date: '2026-12-05',
        paymentMethod: 'bank' as const,
        valueScore: null,
        isRecurringBill: true,
        recurringBillId: 'bill_wifi',
        recurringCycleKey: 'bill_wifi:2026-12-05',
        createdAt: 300,
        updatedAt: 300,
      },
    ],
    goals: [
      {
        id: 'goal_1',
        title: 'Emergency Fund',
        openingSavedPaise: asPaise(1000000),
        savedPaise: asPaise(1500000),
        targetPaise: asPaise(5000000),
        monthlyTargetPaise: asPaise(500000),
        tone: 'secondary' as const,
        contributions: [
          {
            id: 'gcon_1',
            amountPaise: asPaise(500000),
            date: '2026-12-12',
            note: 'Bonus save',
            createdAt: 150,
            updatedAt: 150,
          },
        ],
        completedAt: null,
        createdAt: 100,
        updatedAt: 200,
      },
    ],
    recurringBills: [
      {
        id: 'bill_wifi',
        name: 'ACT Fibernet',
        amountPaise: asPaise(79900),
        category: 'Bills',
        categoryId: 'cat_exp_bills',
        frequency: 'monthly' as const,
        anchorDay: 5,
        dueDate: '2027-01-05',
        active: true,
        lastPaidCycleKey: 'bill_wifi:2026-12-05',
        lastPaidDate: '2026-12-05',
        lastPaidTransactionId: 'tx_bill_1',
        paymentHistory: [
          {
            transactionId: 'tx_bill_1',
            occurrenceKey: 'bill_wifi:2026-12-05',
            paidDate: '2026-12-05',
            previousDueDate: '2026-12-05',
            amountPaise: asPaise(79900),
          },
        ],
        createdAt: 100,
        updatedAt: 300,
      },
    ],
    categories: [...categories, customCat],
    categoryBudgets: [
      {
        id: 'cb_1',
        categoryId: 'cat_exp_chai',
        categoryName: 'Chai & Snacks',
        limitPaise: asPaise(250000),
        period: 'cycle' as const,
        createdAt: 100,
        updatedAt: 100,
      },
    ],
    reminders: [
      {
        id: 'rem_wifi',
        kind: 'bill' as const,
        title: 'Pay ACT Fibernet',
        note: 'Auto-debit check',
        linkedBillId: 'bill_wifi',
        advanceDays: 1,
        schedule: 'monthly' as const,
        startDate: '2027-01-05',
        timeOfDay: '09:00',
        dayOfMonth: 5,
        enabled: true,
        createdAt: 500,
        updatedAt: 500,
      },
      {
        id: 'rem_review',
        kind: 'custom' as const,
        title: 'Review monthly spending',
        schedule: 'weekly' as const,
        startDate: '2026-12-27',
        timeOfDay: '19:00',
        dayOfWeek: 0,
        enabled: false,
        createdAt: 600,
        updatedAt: 600,
      },
    ],
    customization: {
      ...createDefaultCustomization(),
      palette: 'ocean' as const,
      density: 'compact' as const,
      promptValueScore: false,
    },
    customPresets: [
      {
        id: 'preset_custom_1',
        name: 'Night Ocean',
        description: 'Custom preset',
        builtIn: false,
        settings: {
          ...createDefaultCustomization(),
          themePreference: 'dark' as const,
          palette: 'ocean' as const,
        },
        createdAt: 400,
      },
    ],
    onboardingComplete: true,
  };
}

test('backup JSON round-trip preserves relationships, preferences, and exact integer paise', () => {
  const payload = createBackupPayload(buildSampleData(), '2026-12-24T12:00:00.000Z');
  const raw = serializeBackupJson(payload);
  const parsed = validateAndParseBackup(raw);

  assert.equal(parsed.valid, true);
  if (!parsed.valid) return;

  assert.equal(parsed.summary.transactionCount, 2);
  assert.equal(parsed.summary.linkedBillPaymentCount, 1);
  assert.equal(parsed.summary.recurringBillCount, 1);
  assert.equal(parsed.summary.goalCount, 1);
  assert.equal(parsed.summary.categoryBudgetCount, 1);
  assert.equal(parsed.summary.reminderCount, 2);
  assert.equal(parsed.summary.customPresetCount, 1);
  assert.equal(parsed.payload.data.reminders?.length, 2);
  assert.equal(parsed.payload.data.reminders?.[0].linkedBillId, 'bill_wifi');
  assert.equal(parsed.payload.data.reminders?.[0].advanceDays, 1);
  assert.equal(parsed.payload.data.reminders?.[1].enabled, false);

  assert.equal(parsed.payload.data.transactions[0].amountPaise, 124050);
  assert.equal(parsed.payload.data.transactions[0].categoryId, 'cat_exp_chai');
  assert.equal(parsed.payload.data.transactions[1].recurringBillId, 'bill_wifi');
  assert.equal(parsed.payload.data.transactions[1].recurringCycleKey, 'bill_wifi:2026-12-05');
  assert.equal(parsed.payload.data.recurringBills[0].paymentHistory.length, 1);
  assert.equal(parsed.payload.data.profile.fixedCommitmentMode, 'baseline-plus-bills');
  assert.equal(parsed.payload.data.profile.paydayDay, 28);
  assert.equal(parsed.payload.data.customization.palette, 'ocean');
  assert.equal(parsed.payload.data.customization.promptValueScore, false);
  assert.equal(parsed.payload.data.customPresets[0].name, 'Night Ocean');
  assert.equal(parsed.payload.data.goals[0].openingSavedPaise, 1000000);
  assert.equal(parsed.payload.data.goals[0].contributions?.length, 1);
  assert.equal(parsed.payload.data.goals[0].contributions?.[0].amountPaise, 500000);
  assert.equal(parsed.payload.data.goals[0].contributions?.[0].note, 'Bonus save');
});

test('backup validation rejects malformed, wrong format, unsupported version, and bad paise', () => {
  assert.equal(validateAndParseBackup('').valid, false);
  assert.equal(validateAndParseBackup('{not json').valid, false);
  assert.equal(validateAndParseBackup(JSON.stringify({ format: 'other', version: 1 })).valid, false);

  const validObj = createBackupPayload(buildSampleData(), '2026-12-24T12:00:00.000Z');
  assert.equal(
    validateAndParseBackup(JSON.stringify({ ...validObj, format: BACKUP_FORMAT, version: 99 }))
      .valid,
    false
  );

  const floatAmount = structuredClone(validObj) as unknown as {
    data: { transactions: Array<{ amountPaise: number }> };
  };
  floatAmount.data.transactions[0].amountPaise = 12.5;
  assert.equal(validateAndParseBackup(JSON.stringify(floatAmount)).valid, false);

  const negAmount = structuredClone(validObj) as unknown as {
    data: { transactions: Array<{ amountPaise: number }> };
  };
  negAmount.data.transactions[0].amountPaise = -500;
  assert.equal(validateAndParseBackup(JSON.stringify(negAmount)).valid, false);

  const badDate = structuredClone(validObj);
  badDate.data.transactions[0].date = '2026-02-30';
  assert.equal(validateAndParseBackup(JSON.stringify(badDate)).valid, false);

  const missingProfile = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: '2026-12-24T12:00:00.000Z',
    data: { transactions: [] },
  };
  assert.equal(validateAndParseBackup(JSON.stringify(missingProfile)).valid, false);
});

test('backup accepts legacy backups without reminders and rejects invalid or dangling reminders', () => {
  const validObj = createBackupPayload(buildSampleData(), '2026-12-24T12:00:00.000Z');
  const legacyObj = structuredClone(validObj) as unknown as {
    dbSchemaVersion: number;
    data: { reminders?: unknown };
  };
  legacyObj.dbSchemaVersion = 5;
  delete legacyObj.data.reminders;
  const legacyParsed = validateAndParseBackup(JSON.stringify(legacyObj));
  assert.equal(legacyParsed.valid, true);
  if (legacyParsed.valid) {
    assert.equal(legacyParsed.summary.reminderCount, 0);
    assert.deepEqual(legacyParsed.payload.data.reminders, []);
  }

  // Dangling linked bill id
  const dangling = structuredClone(validObj);
  dangling.data.reminders![0].linkedBillId = 'bill_does_not_exist';
  assert.equal(validateAndParseBackup(JSON.stringify(dangling)).valid, false);

  // Invalid timeOfDay
  const badTime = structuredClone(validObj);
  badTime.data.reminders![0].timeOfDay = '25:99';
  assert.equal(validateAndParseBackup(JSON.stringify(badTime)).valid, false);

  // Invalid advanceDays
  const badAdv = structuredClone(validObj);
  badAdv.data.reminders![0].advanceDays = 99;
  assert.equal(validateAndParseBackup(JSON.stringify(badAdv)).valid, false);

  // Invalid startDate
  const badStart = structuredClone(validObj);
  badStart.data.reminders![1].startDate = '2026-02-30';
  assert.equal(validateAndParseBackup(JSON.stringify(badStart)).valid, false);
});

test('CSV export formats exact INR decimals, resolves renamed categories, and neutralizes formulas', () => {
  assert.equal(formatPaiseForCsv(asPaise(124050)), '1240.50');
  assert.equal(formatPaiseForCsv(asPaise(5)), '0.05');

  const data = buildSampleData();
  data.transactions.push({
    id: 'tx_formula',
    type: 'expense',
    amountPaise: asPaise(10000),
    merchant: '=SUM(A1:A2), "Cafe"',
    category: 'Food',
    categoryId: 'cat_exp_food',
    date: '2026-12-21',
    paymentMethod: 'cash',
    valueScore: 'neutral',
    isRecurringBill: false,
    createdAt: 400,
    updatedAt: 400,
  });

  const csv = exportTransactionsCsv(data.transactions, data.categories);
  const lines = csv.split('\n');
  assert.equal(lines.length, 4);
  assert.ok(lines[1].includes('Chai & Snacks'));
  assert.ok(lines[1].includes('1240.50'));
  assert.ok(lines[1].includes('124050'));
  assert.ok(lines[2].includes('bill_wifi'));
  assert.ok(lines[3].includes(`"'=SUM(A1:A2), ""Cafe"""`));
});
