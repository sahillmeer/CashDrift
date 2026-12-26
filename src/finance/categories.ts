/**
 * CashDrift — Pure Custom Categories Model & Helpers
 * Zero React/DOM/IndexedDB dependencies — independently testable.
 */

export type CategoryType = 'expense' | 'income';

export type CategoryIconKey =
  | 'food'
  | 'transit'
  | 'bills'
  | 'shopping'
  | 'education'
  | 'health'
  | 'gamepad'
  | 'home'
  | 'gift'
  | 'briefcase'
  | 'wallet'
  | 'sparkles'
  | 'tag';

export type CategoryAccent = 'primary' | 'secondary' | 'tertiary' | 'neutral';

export interface CategoryRecord {
  id: string;
  type: CategoryType;
  name: string;
  iconKey: CategoryIconKey;
  accent: CategoryAccent;
  hidden: boolean;
  order: number;
  isDefault: boolean;
  createdAt: number;
  updatedAt: number;
}

export const CATEGORY_ICON_KEYS: readonly CategoryIconKey[] = [
  'food',
  'transit',
  'bills',
  'shopping',
  'education',
  'health',
  'gamepad',
  'home',
  'gift',
  'briefcase',
  'wallet',
  'sparkles',
  'tag',
] as const;

export const CATEGORY_ACCENTS: readonly CategoryAccent[] = [
  'primary',
  'secondary',
  'tertiary',
  'neutral',
] as const;

export function createDefaultCategories(now = Date.now()): CategoryRecord[] {
  const expenseDefaults: Array<{ name: string; iconKey: CategoryIconKey; accent: CategoryAccent }> = [
    { name: 'Food', iconKey: 'food', accent: 'secondary' },
    { name: 'Transit', iconKey: 'transit', accent: 'primary' },
    { name: 'Bills', iconKey: 'bills', accent: 'primary' },
    { name: 'Shopping', iconKey: 'shopping', accent: 'tertiary' },
    { name: 'Education', iconKey: 'education', accent: 'secondary' },
    { name: 'Health', iconKey: 'health', accent: 'secondary' },
    { name: 'Other', iconKey: 'tag', accent: 'neutral' },
  ];

  const incomeDefaults: Array<{ name: string; iconKey: CategoryIconKey; accent: CategoryAccent }> = [
    { name: 'Salary', iconKey: 'briefcase', accent: 'secondary' },
    { name: 'Allowance', iconKey: 'wallet', accent: 'primary' },
    { name: 'Freelance', iconKey: 'sparkles', accent: 'secondary' },
    { name: 'Refund', iconKey: 'gift', accent: 'primary' },
    { name: 'Other', iconKey: 'tag', accent: 'neutral' },
  ];

  return [
    ...expenseDefaults.map((item, idx) => ({
      id: `cat_exp_${item.name.toLowerCase()}`,
      type: 'expense' as const,
      name: item.name,
      iconKey: item.iconKey,
      accent: item.accent,
      hidden: false,
      order: idx,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    })),
    ...incomeDefaults.map((item, idx) => ({
      id: `cat_inc_${item.name.toLowerCase()}`,
      type: 'income' as const,
      name: item.name,
      iconKey: item.iconKey,
      accent: item.accent,
      hidden: false,
      order: idx,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    })),
  ];
}

export function sortCategories(list: readonly CategoryRecord[], type?: CategoryType): CategoryRecord[] {
  return [...list]
    .filter((c) => (type ? c.type === type : true))
    .sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.name.localeCompare(b.name);
    });
}

export function getVisibleCategories(
  list: readonly CategoryRecord[],
  type: CategoryType
): CategoryRecord[] {
  return sortCategories(list, type).filter((c) => !c.hidden);
}

/**
 * Resolve display metadata for a transaction's category WITHOUT mutating history.
 * Matches by explicit `categoryId` first (survives renames!), then exact name
 * (case-insensitive) for legacy records, and falls back gracefully if deleted.
 */
export function resolveCategoryForTransaction(
  categories: readonly CategoryRecord[],
  type: CategoryType,
  categoryName: string,
  categoryId?: string
): { name: string; iconKey: CategoryIconKey; accent: CategoryAccent; found: boolean } {
  if (categoryId) {
    const byId = categories.find((c) => c.id === categoryId);
    if (byId) {
      return {
        name: byId.name,
        iconKey: byId.iconKey,
        accent: byId.accent,
        found: true,
      };
    }
  }

  const lower = categoryName.trim().toLowerCase();
  const byName = categories.find((c) => c.type === type && c.name.trim().toLowerCase() === lower);
  if (byName) {
    return {
      name: byName.name,
      iconKey: byName.iconKey,
      accent: byName.accent,
      found: true,
    };
  }

  // Safe fallback for historical transactions whose category was removed
  return {
    name: categoryName || 'Other',
    iconKey: type === 'income' ? 'wallet' : 'tag',
    accent: 'neutral',
    found: false,
  };
}

/** Reorder categories within a single type immutably and reassign sequential order numbers */
export function reorderCategoryInList(
  allCategories: readonly CategoryRecord[],
  id: string,
  direction: 'up' | 'down'
): CategoryRecord[] {
  const target = allCategories.find((c) => c.id === id);
  if (!target) return [...allCategories];

  const sameType = sortCategories(allCategories, target.type);
  const idx = sameType.findIndex((c) => c.id === id);
  const nextIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (idx === -1 || nextIdx < 0 || nextIdx >= sameType.length) return [...allCategories];

  const reordered = [...sameType];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(nextIdx, 0, moved);

  const orderMap = new Map<string, number>();
  reordered.forEach((cat, i) => orderMap.set(cat.id, i));

  return allCategories.map((c) =>
    orderMap.has(c.id) ? { ...c, order: orderMap.get(c.id)! } : c
  );
}

/**
 * Restore default categories safely:
 * - Brings back any missing default categories and resets their visibility & order.
 * - Preserves all user-created custom categories intact.
 */
export function restoreDefaultCategories(
  existing: readonly CategoryRecord[],
  now = Date.now()
): CategoryRecord[] {
  const defaults = createDefaultCategories(now);
  const defaultIds = new Set(defaults.map((d) => d.id));
  const customOnly = existing.filter((c) => !defaultIds.has(c.id));

  const nextExpenseCustom = customOnly
    .filter((c) => c.type === 'expense')
    .map((c, i) => ({ ...c, order: 100 + i }));
  const nextIncomeCustom = customOnly
    .filter((c) => c.type === 'income')
    .map((c, i) => ({ ...c, order: 100 + i }));

  return [...defaults, ...nextExpenseCustom, ...nextIncomeCustom];
}

export function isDuplicateCategoryName(
  categories: readonly CategoryRecord[],
  type: CategoryType,
  name: string,
  excludeId?: string
): boolean {
  const norm = name.trim().toLowerCase();
  if (!norm) return false;
  return categories.some(
    (c) => c.type === type && c.id !== excludeId && c.name.trim().toLowerCase() === norm
  );
}
