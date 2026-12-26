import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultCategories } from '../finance/categories.ts';
import { asPaise } from '../finance/money.ts';
import {
  createCaptureFingerprint,
  parsePaymentScreenshotText,
} from './parseScreenshot.ts';

const CATS = createDefaultCategories(1000);
const TODAY = '2026-12-24';

test('extracts actual transaction amount and ignores balance, fee, and UTR reference numbers', () => {
  const sample = `
    Payment successful
    Paid to Swiggy
    ₹ 642.50
    24 Dec 2026, 8:15 PM
    UPI Ref No: 435912873412
    Convenience fee: ₹12.00
    Available balance: ₹18,450.00
    Powered by UPI
  `;
  const res = parsePaymentScreenshotText(sample, TODAY, CATS);
  assert.equal(res.hasNoUsableText, false);
  assert.equal(res.amountPaise, 64250);
  assert.equal(res.amountConfidence, 'high');
  assert.equal(res.merchant, 'Swiggy');
  assert.equal(res.merchantConfidence, 'high');
  assert.equal(res.date, '2026-12-24');
  assert.equal(res.dateConfidence, 'high');
  assert.equal(res.type, 'expense');
  assert.equal(res.paymentMethod, 'upi');
  assert.equal(res.suggestedCategory, 'Food');
});

test('detects received income screenshots accurately', () => {
  const sample = `
    Money received
    Received from Arjun Mehta
    Rs. 5,000
    Dec 20, 2026
    Credited to Bank A/C ending 4321
    UPI Transaction ID 876543210987
  `;
  const res = parsePaymentScreenshotText(sample, TODAY, CATS);
  assert.equal(res.amountPaise, 500000);
  assert.equal(res.type, 'income');
  assert.equal(res.merchant, 'Arjun Mehta');
  assert.equal(res.date, '2026-12-20');
  assert.equal(res.paymentMethod, 'upi');
});

test('flags uncertain/low confidence when multiple close amounts appear', () => {
  const sample = `
    Order summary
    Amazon India
    ₹1,299.00
    ₹1,499.00
  `;
  const res = parsePaymentScreenshotText(sample, TODAY, CATS);
  assert.equal(res.amountCandidates.length, 2);
  assert.equal(res.amountConfidence, 'low');
  assert.ok(res.uncertainFields.includes('amount'));
  assert.ok(res.uncertainFields.includes('date'));
  assert.equal(res.suggestedCategory, 'Shopping');
});

test('handles missing merchant/date and Indian DD/MM/YYYY format gracefully', () => {
  const sample = `
    Debited ₹250
    15/12/2026
  `;
  const res = parsePaymentScreenshotText(sample, TODAY, CATS);
  assert.equal(res.amountPaise, 25000);
  assert.equal(res.date, '2026-12-15');
  assert.equal(res.merchant, null);
  assert.equal(res.merchantConfidence, 'missing');
  assert.ok(res.uncertainFields.includes('merchant'));
});

test('handles blank/no-text screenshots without crashing or fabricating values', () => {
  const res = parsePaymentScreenshotText('   \n  ', TODAY, CATS);
  assert.equal(res.hasNoUsableText, true);
  assert.equal(res.amountPaise, null);
  assert.equal(res.merchant, null);
  assert.equal(res.date, null);
  assert.equal(res.type, null);
});

test('createCaptureFingerprint produces deterministic keys for duplicate prevention', () => {
  const a = createCaptureFingerprint('intent_42', asPaise(50000), 'Zomato ', '2026-12-24');
  const b = createCaptureFingerprint('intent_42', asPaise(50000), 'zomato', '2026-12-24');
  const c = createCaptureFingerprint('intent_43', asPaise(50000), 'Zomato', '2026-12-24');
  assert.equal(a, b);
  assert.notEqual(a, c);
});
