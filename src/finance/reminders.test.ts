import assert from 'node:assert/strict';
import test from 'node:test';
import { asPaise } from './money.ts';
import type { RecurringBill } from './recurring.ts';
import {
  buildNativeReminderPayloads,
  buildReminderSummaryLine,
  clampDayToMonth,
  deriveReminderRequestCode,
  getNextReminderOccurrence,
  type ReminderRecord,
} from './reminders.ts';

function makeBill(overrides: Partial<RecurringBill> = {}): RecurringBill {
  return {
    id: 'bill-internet',
    name: 'Internet',
    amountPaise: asPaise(49900),
    category: 'Bills',
    dueDate: '2026-01-05',
    anchorDay: 5,
    frequency: 'monthly',
    active: true,
    lastPaidCycleKey: null,
    lastPaidDate: null,
    lastPaidTransactionId: null,
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

function makeReminder(overrides: Partial<ReminderRecord> = {}): ReminderRecord {
  return {
    id: 'rem-1',
    kind: 'custom',
    title: 'Review monthly spending',
    schedule: 'weekly',
    startDate: '2026-12-27', // Sunday
    timeOfDay: '19:00',
    dayOfWeek: 0,
    enabled: true,
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

test('monthly reminder clamps 31st cleanly in February (non-leap & leap) and April', () => {
  assert.equal(clampDayToMonth(2026, 2, 31), 28);
  assert.equal(clampDayToMonth(2028, 2, 31), 29);
  assert.equal(clampDayToMonth(2026, 4, 31), 30);

  const rem = makeReminder({
    id: 'rem-31',
    schedule: 'monthly',
    startDate: '2026-01-31',
    dayOfMonth: 31,
    timeOfDay: '09:00',
  });
  const afterJan = new Date(2026, 0, 31, 10, 0).getTime();
  const febOcc = getNextReminderOccurrence(rem, [], afterJan);
  assert.ok(febOcc);
  assert.equal(febOcc.isoDate, '2026-02-28');
  assert.equal(febOcc.wasClamped, true);

  // Advances back to 31st in March!
  const afterFeb = new Date(2026, 1, 28, 10, 0).getTime();
  const marOcc = getNextReminderOccurrence(rem, [], afterFeb);
  assert.ok(marOcc);
  assert.equal(marOcc.isoDate, '2026-03-31');
  assert.equal(marOcc.wasClamped, false);
});

test('weekly and daily custom reminders compute accurate next occurrences', () => {
  const sun = makeReminder({ dayOfWeek: 0, timeOfDay: '19:00' });
  const fri = new Date(2026, 11, 25, 10, 0).getTime(); // Fri Dec 25, 2026
  const occ = getNextReminderOccurrence(sun, [], fri);
  assert.ok(occ);
  assert.equal(occ.isoDate, '2026-12-27');
  assert.equal(buildReminderSummaryLine(sun, null), 'Every Sunday at 7:00 PM');

  const daily = makeReminder({ schedule: 'daily', startDate: '2026-12-25', timeOfDay: '21:30' });
  const late = new Date(2026, 11, 25, 22, 0).getTime();
  const dailyOcc = getNextReminderOccurrence(daily, [], late);
  assert.ok(dailyOcc);
  assert.equal(dailyOcc.isoDate, '2026-12-26');
});

test('recurring bill reminder respects advance days and skips paused bills', () => {
  const bill = makeBill({ dueDate: '2026-12-05', anchorDay: 5 });
  const rem = makeReminder({
    id: 'rem-bill',
    kind: 'bill',
    title: 'Pay internet bill',
    linkedBillId: bill.id,
    advanceDays: 1,
    schedule: 'monthly',
    startDate: '2026-12-05',
    timeOfDay: '09:00',
  });

  // Before Dec 4 09:00 -> fires Dec 4
  const before = new Date(2026, 11, 1, 8, 0).getTime();
  const occ1 = getNextReminderOccurrence(rem, [bill], before);
  assert.ok(occ1);
  assert.equal(occ1.isoDate, '2026-12-04');
  assert.equal(buildReminderSummaryLine(rem, bill), '₹499 · 5th of every month · 1 day before at 9:00 AM');

  // After Dec 4 09:00 -> rolls to Jan 4, 2027
  const after = new Date(2026, 11, 4, 10, 0).getTime();
  const occ2 = getNextReminderOccurrence(rem, [bill], after);
  assert.ok(occ2);
  assert.equal(occ2.isoDate, '2027-01-04');

  // Paused bill -> null
  assert.equal(getNextReminderOccurrence(rem, [{ ...bill, active: false }], before), null);
});

test('disabled and past one-time reminders do not schedule', () => {
  const now = new Date(2026, 11, 25, 10, 0).getTime();
  const disabled = makeReminder({ enabled: false });
  assert.equal(getNextReminderOccurrence(disabled, [], now), null);

  const pastOnce = makeReminder({ schedule: 'once', startDate: '2026-12-20', timeOfDay: '08:00' });
  assert.equal(getNextReminderOccurrence(pastOnce, [], now), null);
});

test('native payload builder prevents duplicate request codes and sets deep-link routes', () => {
  const bill = makeBill({ dueDate: '2026-12-30', anchorDay: 30 });
  const r1 = makeReminder({
    id: 'r-bill',
    kind: 'bill',
    title: 'Pay internet bill',
    linkedBillId: bill.id,
    advanceDays: 1,
    schedule: 'monthly',
    startDate: '2026-12-30',
    timeOfDay: '09:00',
  });
  const r2 = makeReminder({
    id: 'r-custom',
    kind: 'custom',
    title: 'Check budget',
    schedule: 'weekly',
    startDate: '2026-12-27',
    dayOfWeek: 0,
    timeOfDay: '19:00',
  });
  const now = new Date(2026, 11, 25, 10, 0).getTime();
  const payloads = buildNativeReminderPayloads([r1, r2], [bill], now);
  assert.equal(payloads.length, 2);
  assert.equal(deriveReminderRequestCode('r-bill'), deriveReminderRequestCode('r-bill'));
  assert.notEqual(payloads[0].requestCode, payloads[1].requestCode);

  const billPayload = payloads.find((p) => p.id === 'r-bill');
  const customPayload = payloads.find((p) => p.id === 'r-custom');
  assert.equal(billPayload?.route, 'bills');
  assert.equal(billPayload?.targetId, bill.id);
  assert.ok(billPayload?.body.includes('₹499'));
  assert.equal(customPayload?.route, 'reminders');
});

test('yearly bill reminders recur yearly (not monthly), handle leap years and year-boundary advance days', () => {
  // 1. Standard yearly bill with 1-day advance across year boundary (Jan 1 -> Dec 31 prior year)
  const annualBill = makeBill({
    id: 'bill-domain',
    name: 'Domain Renewal',
    amountPaise: asPaise(99900),
    dueDate: '2027-01-01',
    anchorDay: 1,
    frequency: 'yearly',
  });
  const rem = makeReminder({
    id: 'rem-yearly',
    kind: 'bill',
    title: 'Renew domain',
    linkedBillId: annualBill.id,
    advanceDays: 1,
    // Even if legacy stored schedule said 'monthly', bill.frequency ('yearly') wins
    schedule: 'monthly',
    startDate: '2027-01-01',
    timeOfDay: '09:00',
  });

  const before2027 = new Date(2026, 11, 25, 10, 0).getTime();
  const occ1 = getNextReminderOccurrence(rem, [annualBill], before2027);
  assert.ok(occ1);
  assert.equal(occ1.isoDate, '2026-12-31');

  // After Dec 31, 2026 09:00 -> next trigger MUST be Dec 31, 2027 (NOT Jan 31, 2027!)
  const afterDec31 = new Date(2026, 11, 31, 10, 0).getTime();
  const occ2 = getNextReminderOccurrence(rem, [annualBill], afterDec31);
  assert.ok(occ2);
  assert.equal(occ2.isoDate, '2027-12-31');

  const payloads = buildNativeReminderPayloads([rem], [annualBill], afterDec31);
  assert.equal(payloads.length, 1);
  assert.equal(payloads[0].schedule, 'yearly');
  assert.equal(payloads[0].linkedBillFrequency, 'yearly');
  assert.equal(payloads[0].linkedBillAnchorDay, 1);
  assert.equal(payloads[0].linkedBillDueDate, '2027-01-01');
  assert.equal(payloads[0].triggerAtMs, occ2.triggerAtMs);

  // 2. Leap-year yearly bill (Feb 29 -> 2028 leap -> 2029 clamped Feb 28 -> 2032 Feb 29)
  const leapBill = makeBill({
    id: 'bill-leap',
    name: 'Leap Policy',
    dueDate: '2028-02-29',
    anchorDay: 29,
    frequency: 'yearly',
  });
  const leapRem = makeReminder({
    id: 'rem-leap',
    kind: 'bill',
    title: 'Leap Policy',
    linkedBillId: leapBill.id,
    advanceDays: 0,
    schedule: 'yearly',
    startDate: '2028-02-29',
    timeOfDay: '09:00',
  });
  const occ2028 = getNextReminderOccurrence(leapRem, [leapBill], new Date(2028, 0, 1, 0, 0).getTime());
  assert.equal(occ2028?.isoDate, '2028-02-29');
  assert.equal(occ2028?.wasClamped, false);

  const occ2029 = getNextReminderOccurrence(leapRem, [leapBill], new Date(2028, 1, 29, 10, 0).getTime());
  assert.equal(occ2029?.isoDate, '2029-02-28');
  assert.equal(occ2029?.wasClamped, true);

  const occ2032 = getNextReminderOccurrence(leapRem, [leapBill], new Date(2031, 2, 1, 10, 0).getTime());
  assert.equal(occ2032?.isoDate, '2032-02-29');
  assert.equal(occ2032?.wasClamped, false);
});

