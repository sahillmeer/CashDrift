import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDefaultCategories,
  getVisibleCategories,
  isDuplicateCategoryName,
  reorderCategoryInList,
  resolveCategoryForTransaction,
  restoreDefaultCategories,
} from './categories.ts';

test('default categories include separate expense and income sets', () => {
  const all = createDefaultCategories(1);
  const exp = getVisibleCategories(all, 'expense');
  const inc = getVisibleCategories(all, 'income');
  assert.ok(exp.some((c) => c.name === 'Food'));
  assert.ok(inc.some((c) => c.name === 'Salary'));
});

test('resolveCategoryForTransaction preserves history across renames and deletions', () => {
  const cats = createDefaultCategories(1);
  const renamed = cats.map((c) => (c.id === 'cat_exp_food' ? { ...c, name: 'Dining & Coffee' } : c));

  // Linked transaction by categoryId resolves to new name cleanly without mutating transaction
  const byId = resolveCategoryForTransaction(renamed, 'expense', 'Food', 'cat_exp_food');
  assert.equal(byId.name, 'Dining & Coffee');
  assert.equal(byId.found, true);

  // Deleted custom category falls back safely retaining original transaction category text
  const deleted = resolveCategoryForTransaction(renamed, 'expense', 'Old Hobby', 'cat_deleted_99');
  assert.equal(deleted.name, 'Old Hobby');
  assert.equal(deleted.found, false);
  assert.equal(deleted.iconKey, 'tag');
});

test('reorderCategoryInList reorders only within the matching type', () => {
  const cats = createDefaultCategories(1);
  const next = reorderCategoryInList(cats, 'cat_exp_transit', 'up');
  const expNames = getVisibleCategories(next, 'expense').map((c) => c.name);
  assert.equal(expNames[0], 'Transit');
  assert.equal(expNames[1], 'Food');
  // Income order unchanged
  assert.equal(getVisibleCategories(next, 'income')[0].name, 'Salary');
});

test('isDuplicateCategoryName checks case-insensitively within same type', () => {
  const cats = createDefaultCategories(1);
  assert.equal(isDuplicateCategoryName(cats, 'expense', ' food '), true);
  assert.equal(isDuplicateCategoryName(cats, 'income', 'food'), false);
  assert.equal(isDuplicateCategoryName(cats, 'expense', 'Food', 'cat_exp_food'), false);
});

test('restoreDefaultCategories recovers hidden defaults while preserving custom categories', () => {
  const cats = createDefaultCategories(1).filter((c) => c.id !== 'cat_exp_bills');
  const withCustom = [
    ...cats.map((c) => (c.id === 'cat_exp_food' ? { ...c, hidden: true } : c)),
    {
      id: 'cat_exp_gym',
      type: 'expense' as const,
      name: 'Gym',
      iconKey: 'health' as const,
      accent: 'primary' as const,
      hidden: false,
      order: 99,
      isDefault: false,
      createdAt: 1,
      updatedAt: 1,
    },
  ];

  const restored = restoreDefaultCategories(withCustom, 2);
  assert.ok(restored.some((c) => c.id === 'cat_exp_bills' && !c.hidden));
  assert.ok(restored.some((c) => c.id === 'cat_exp_food' && !c.hidden));
  assert.ok(restored.some((c) => c.id === 'cat_exp_gym' && c.name === 'Gym'));
});
