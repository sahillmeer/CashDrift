import { rupeesToPaise } from '@/finance/money';
import {
  type BudgetProfile,
  type GoalRecord,
  type OnboardingDraft,
  type TransactionRecord,
} from '@/finance/models';
import { createDefaultCategories, sortCategories, type CategoryRecord } from '@/finance/categories';
import type { CategoryBudgetRecord } from '@/finance/categoryBudgets';
import { normalizeGoal } from '@/finance/goals';
import type { ReminderRecord } from '@/finance/reminders';
import type { RecurringBill } from '@/finance/recurring';
import { shouldShowOnboarding } from '@/finance/validation';
import {
  createDefaultCustomization,
  normalizeCustomization,
  type CustomizationPreset,
  type CustomizationSettings,
} from '@/customization/model';
import { openDatabase, requestToPromise, STORES, waitForTransaction } from './db';
import type { CashDriftBackupPayload } from './backup';

export interface LocalSnapshot {
  profile: BudgetProfile;
  transactions: TransactionRecord[];
  goals: GoalRecord[];
  recurringBills: RecurringBill[];
  categories: CategoryRecord[];
  categoryBudgets: CategoryBudgetRecord[];
  onboardingComplete: boolean;
  onboardingDraft: OnboardingDraft | null;
  customization: CustomizationSettings;
  customPresets: CustomizationPreset[];
}

const META_KEYS = {
  seeded: 'seeded',
  onboardingComplete: 'onboardingComplete',
  onboardingDraft: 'onboardingDraft',
  customization: 'customization',
  categoriesSeeded: 'categoriesSeeded',
  remindersSystemEnabled: 'remindersSystemEnabled',
} as const;

export function createDefaultProfile(now = Date.now()): BudgetProfile {
  return {
    id: 'default',
    name: '',
    mode: 'income',
    currency: 'INR',
    monthStartDay: 1,
    paydayDay: null,
    weeklyReviewDay: 'sun',
    dateFormat: 'd-mmm',
    defaultStartRoute: 'home',
    fixedCommitmentMode: 'baseline-max',
    monthlyBudgetPaise: rupeesToPaise(32000),
    monthlyWorkingHours: 160,
    fixedCommitmentsPaise: rupeesToPaise(0),
    savingsAllocationPaise: rupeesToPaise(0),
    updatedAt: now,
  };
}

function normalizeProfile(raw: Partial<BudgetProfile> & { id: 'default' }): BudgetProfile {
  const base = createDefaultProfile();
  return {
    ...base,
    ...raw,
    id: 'default',
    currency: 'INR',
    monthStartDay:
      typeof raw.monthStartDay === 'number' && raw.monthStartDay >= 1 && raw.monthStartDay <= 28
        ? Math.trunc(raw.monthStartDay)
        : 1,
    paydayDay:
      typeof raw.paydayDay === 'number' && raw.paydayDay >= 1 && raw.paydayDay <= 28
        ? Math.trunc(raw.paydayDay)
        : null,
    weeklyReviewDay: raw.weeklyReviewDay ?? 'sun',
    dateFormat: raw.dateFormat ?? 'd-mmm',
    defaultStartRoute: raw.defaultStartRoute ?? 'home',
    fixedCommitmentMode:
      raw.fixedCommitmentMode === 'baseline-plus-bills' ? 'baseline-plus-bills' : 'baseline-max',
  };
}

function normalizeBill(raw: RecurringBill): RecurringBill {
  return {
    ...raw,
    paymentHistory: Array.isArray(raw.paymentHistory) ? raw.paymentHistory : [],
  };
}

function sortTransactions(list: TransactionRecord[]): TransactionRecord[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt - a.createdAt;
  });
}

function readLegacyLocalStorageTheme(): 'system' | 'light' | 'dark' | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem('cashdrift-preview-theme');
    if (val === 'system' || val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export async function loadSnapshot(): Promise<LocalSnapshot> {
  const db = await openDatabase();
  const readTx = db.transaction(
    [
      STORES.meta,
      STORES.profile,
      STORES.transactions,
      STORES.goals,
      STORES.presets,
      STORES.recurringBills,
      STORES.categories,
      STORES.categoryBudgets,
    ],
    'readonly'
  );

  const [
    onboardingMeta,
    seededMeta,
    draftMeta,
    customMeta,
    catsSeededMeta,
    rawProfile,
    transactions,
    goals,
    rawPresets,
    rawBills,
    rawCategories,
    rawBudgets,
  ] = await Promise.all([
    requestToPromise<{ key: string; value: boolean } | undefined>(
      readTx.objectStore(STORES.meta).get(META_KEYS.onboardingComplete)
    ),
    requestToPromise<{ key: string; value: boolean } | undefined>(
      readTx.objectStore(STORES.meta).get(META_KEYS.seeded)
    ),
    requestToPromise<{ key: string; value: OnboardingDraft } | undefined>(
      readTx.objectStore(STORES.meta).get(META_KEYS.onboardingDraft)
    ),
    requestToPromise<{ key: string; value: CustomizationSettings } | undefined>(
      readTx.objectStore(STORES.meta).get(META_KEYS.customization)
    ),
    requestToPromise<{ key: string; value: boolean } | undefined>(
      readTx.objectStore(STORES.meta).get(META_KEYS.categoriesSeeded)
    ),
    requestToPromise<(Partial<BudgetProfile> & { id: 'default' }) | undefined>(
      readTx.objectStore(STORES.profile).get('default')
    ),
    requestToPromise<TransactionRecord[]>(readTx.objectStore(STORES.transactions).getAll()),
    requestToPromise<GoalRecord[]>(readTx.objectStore(STORES.goals).getAll()),
    requestToPromise<CustomizationPreset[]>(readTx.objectStore(STORES.presets).getAll()),
    requestToPromise<RecurringBill[]>(readTx.objectStore(STORES.recurringBills).getAll()),
    requestToPromise<CategoryRecord[]>(readTx.objectStore(STORES.categories).getAll()),
    requestToPromise<CategoryBudgetRecord[]>(readTx.objectStore(STORES.categoryBudgets).getAll()),
  ]);

  let customization: CustomizationSettings;
  if (customMeta?.value) {
    customization = normalizeCustomization(customMeta.value);
  } else {
    const def = createDefaultCustomization();
    const legacyTheme = readLegacyLocalStorageTheme();
    customization = legacyTheme ? { ...def, themePreference: legacyTheme } : def;
    const custTx = db.transaction([STORES.meta], 'readwrite');
    custTx.objectStore(STORES.meta).put({ key: META_KEYS.customization, value: customization });
    await waitForTransaction(custTx);
  }

  let categories = rawCategories ?? [];
  if (!catsSeededMeta?.value && categories.length === 0) {
    categories = createDefaultCategories();
    const catTx = db.transaction([STORES.categories, STORES.meta], 'readwrite');
    for (const c of categories) {
      catTx.objectStore(STORES.categories).put(c);
    }
    catTx.objectStore(STORES.meta).put({ key: META_KEYS.categoriesSeeded, value: true });
    await waitForTransaction(catTx);
  }

  const customPresets = (rawPresets ?? []).map((p) => ({
    ...p,
    builtIn: false,
    settings: normalizeCustomization(p.settings),
  }));

  const recurringBills = (rawBills ?? []).map(normalizeBill);
  const categoryBudgets = rawBudgets ?? [];
  const normalizedGoals = (goals ?? []).map(normalizeGoal);

  const needsOnboarding = shouldShowOnboarding({
    onboardingCompleteFlag: Boolean(onboardingMeta?.value),
    hasExistingProfile: Boolean(rawProfile),
    legacySeededFlag: Boolean(seededMeta?.value),
    transactionCount: transactions.length,
    goalCount: goals.length,
  });

  if (!needsOnboarding && !onboardingMeta?.value) {
    const normalized = rawProfile ? normalizeProfile(rawProfile) : createDefaultProfile();
    const migrateTx = db.transaction([STORES.meta, STORES.profile], 'readwrite');
    migrateTx.objectStore(STORES.meta).put({ key: META_KEYS.onboardingComplete, value: true });
    migrateTx.objectStore(STORES.profile).put(normalized);
    await waitForTransaction(migrateTx);
    return {
      profile: normalized,
      transactions: sortTransactions(transactions),
      goals: normalizedGoals,
      recurringBills,
      categories: sortCategories(categories),
      categoryBudgets,
      onboardingComplete: true,
      onboardingDraft: null,
      customization,
      customPresets,
    };
  }

  return {
    profile: rawProfile ? normalizeProfile(rawProfile) : createDefaultProfile(),
    transactions: sortTransactions(transactions),
    goals: normalizedGoals,
    recurringBills,
    categories: sortCategories(categories),
    categoryBudgets,
    onboardingComplete: !needsOnboarding,
    onboardingDraft: needsOnboarding ? (draftMeta?.value ?? null) : null,
    customization,
    customPresets,
  };
}

export async function putCustomization(settings: CustomizationSettings): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.meta], 'readwrite');
  tx.objectStore(STORES.meta).put({
    key: META_KEYS.customization,
    value: normalizeCustomization(settings),
  });
  await waitForTransaction(tx);
}

export async function putPreset(preset: CustomizationPreset): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.presets], 'readwrite');
  tx.objectStore(STORES.presets).put({ ...preset, builtIn: false });
  await waitForTransaction(tx);
}

export async function removePreset(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.presets], 'readwrite');
  tx.objectStore(STORES.presets).delete(id);
  await waitForTransaction(tx);
}

export async function saveOnboardingDraft(draft: OnboardingDraft): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.meta], 'readwrite');
  tx.objectStore(STORES.meta).put({ key: META_KEYS.onboardingDraft, value: draft });
  await waitForTransaction(tx);
}

export async function completeOnboarding(
  profile: BudgetProfile,
  initialGoal?: GoalRecord | null
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.profile, STORES.goals, STORES.meta], 'readwrite');
  tx.objectStore(STORES.profile).put({ ...profile, id: 'default' });
  if (initialGoal) {
    tx.objectStore(STORES.goals).put(initialGoal);
  }
  tx.objectStore(STORES.meta).put({ key: META_KEYS.onboardingComplete, value: true });
  tx.objectStore(STORES.meta).delete(META_KEYS.onboardingDraft);
  await waitForTransaction(tx);
}

export async function putTransaction(record: TransactionRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.transactions], 'readwrite');
  tx.objectStore(STORES.transactions).put(record);
  await waitForTransaction(tx);
}

export async function removeTransaction(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.transactions], 'readwrite');
  tx.objectStore(STORES.transactions).delete(id);
  await waitForTransaction(tx);
}

/** Atomic delete of a linked bill transaction + lossless restoration of its RecurringBill */
export async function undoBillPaymentAtomic(
  restoredBill: RecurringBill,
  transactionId: string
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.recurringBills, STORES.transactions], 'readwrite');
  tx.objectStore(STORES.recurringBills).put(restoredBill);
  tx.objectStore(STORES.transactions).delete(transactionId);
  await waitForTransaction(tx);
}

export async function putProfile(profile: BudgetProfile): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.profile], 'readwrite');
  tx.objectStore(STORES.profile).put({ ...profile, id: 'default' });
  await waitForTransaction(tx);
}

export async function putGoal(goal: GoalRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.goals], 'readwrite');
  tx.objectStore(STORES.goals).put(goal);
  await waitForTransaction(tx);
}

export async function removeGoal(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.goals], 'readwrite');
  tx.objectStore(STORES.goals).delete(id);
  await waitForTransaction(tx);
}

export async function putRecurringBill(bill: RecurringBill): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.recurringBills], 'readwrite');
  tx.objectStore(STORES.recurringBills).put(bill);
  await waitForTransaction(tx);
}

export async function removeRecurringBill(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.recurringBills], 'readwrite');
  tx.objectStore(STORES.recurringBills).delete(id);
  await waitForTransaction(tx);
}

export async function commitBillPayment(
  updatedBill: RecurringBill,
  paymentTx: TransactionRecord
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.recurringBills, STORES.transactions], 'readwrite');
  tx.objectStore(STORES.recurringBills).put(updatedBill);
  tx.objectStore(STORES.transactions).put(paymentTx);
  await waitForTransaction(tx);
}

export async function putCategory(category: CategoryRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.categories], 'readwrite');
  tx.objectStore(STORES.categories).put(category);
  await waitForTransaction(tx);
}

export async function replaceAllCategories(categories: readonly CategoryRecord[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.categories, STORES.meta], 'readwrite');
  const store = tx.objectStore(STORES.categories);
  store.clear();
  for (const c of categories) {
    store.put(c);
  }
  tx.objectStore(STORES.meta).put({ key: META_KEYS.categoriesSeeded, value: true });
  await waitForTransaction(tx);
}

export async function removeCategory(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.categories], 'readwrite');
  tx.objectStore(STORES.categories).delete(id);
  await waitForTransaction(tx);
}

export async function putCategoryBudget(budget: CategoryBudgetRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.categoryBudgets], 'readwrite');
  tx.objectStore(STORES.categoryBudgets).put(budget);
  await waitForTransaction(tx);
}

export async function removeCategoryBudget(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.categoryBudgets], 'readwrite');
  tx.objectStore(STORES.categoryBudgets).delete(id);
  await waitForTransaction(tx);
}

export async function loadReminders(): Promise<ReminderRecord[]> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.reminders], 'readonly');
  const items = await requestToPromise<ReminderRecord[]>(
    tx.objectStore(STORES.reminders).getAll()
  );
  return (items ?? []).sort((a, b) => a.createdAt - b.createdAt);
}

export async function putReminder(record: ReminderRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.reminders], 'readwrite');
  tx.objectStore(STORES.reminders).put(record);
  await waitForTransaction(tx);
}

export async function removeReminder(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.reminders], 'readwrite');
  tx.objectStore(STORES.reminders).delete(id);
  await waitForTransaction(tx);
}

export async function loadRemindersSystemEnabled(): Promise<boolean> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.meta], 'readonly');
  const entry = await requestToPromise<{ key: string; value: boolean } | undefined>(
    tx.objectStore(STORES.meta).get(META_KEYS.remindersSystemEnabled)
  );
  return Boolean(entry?.value);
}

export async function putRemindersSystemEnabled(enabled: boolean): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.meta], 'readwrite');
  tx.objectStore(STORES.meta).put({ key: META_KEYS.remindersSystemEnabled, value: enabled });
  await waitForTransaction(tx);
}

export async function clearTransactionsAndGoals(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [
      STORES.transactions,
      STORES.goals,
      STORES.recurringBills,
      STORES.categoryBudgets,
      STORES.reminders,
      STORES.meta,
    ],
    'readwrite'
  );
  tx.objectStore(STORES.transactions).clear();
  tx.objectStore(STORES.goals).clear();
  tx.objectStore(STORES.recurringBills).clear();
  tx.objectStore(STORES.categoryBudgets).clear();
  tx.objectStore(STORES.reminders).clear();
  tx.objectStore(STORES.meta).put({ key: META_KEYS.onboardingComplete, value: true });
  await waitForTransaction(tx);
}

/**
 * Atomic full restore across all 9 IndexedDB object stores in ONE transaction.
 * If any put fails, the entire transaction aborts and existing data remains untouched.
 */
export async function restoreBackupAtomic(payload: CashDriftBackupPayload): Promise<void> {
  const db = await openDatabase();
  const { data } = payload;
  const tx = db.transaction(
    [
      STORES.transactions,
      STORES.profile,
      STORES.goals,
      STORES.recurringBills,
      STORES.categories,
      STORES.categoryBudgets,
      STORES.reminders,
      STORES.presets,
      STORES.meta,
    ],
    'readwrite'
  );

  const txStore = tx.objectStore(STORES.transactions);
  const profileStore = tx.objectStore(STORES.profile);
  const goalsStore = tx.objectStore(STORES.goals);
  const billsStore = tx.objectStore(STORES.recurringBills);
  const catsStore = tx.objectStore(STORES.categories);
  const budgetsStore = tx.objectStore(STORES.categoryBudgets);
  const remindersStore = tx.objectStore(STORES.reminders);
  const presetsStore = tx.objectStore(STORES.presets);
  const metaStore = tx.objectStore(STORES.meta);

  txStore.clear();
  profileStore.clear();
  goalsStore.clear();
  billsStore.clear();
  catsStore.clear();
  budgetsStore.clear();
  remindersStore.clear();
  presetsStore.clear();

  profileStore.put({ ...normalizeProfile(data.profile), id: 'default' });

  for (const record of data.transactions) {
    txStore.put(record);
  }
  for (const goal of data.goals) {
    goalsStore.put(normalizeGoal(goal));
  }
  for (const bill of data.recurringBills) {
    billsStore.put(normalizeBill(bill));
  }
  for (const cat of data.categories) {
    catsStore.put(cat);
  }
  for (const budget of data.categoryBudgets) {
    budgetsStore.put(budget);
  }
  for (const reminder of data.reminders ?? []) {
    remindersStore.put(reminder);
  }
  for (const preset of data.customPresets) {
    presetsStore.put({
      ...preset,
      builtIn: false,
      settings: normalizeCustomization(preset.settings),
    });
  }

  metaStore.put({ key: META_KEYS.customization, value: normalizeCustomization(data.customization) });
  metaStore.put({ key: META_KEYS.onboardingComplete, value: data.onboardingComplete });
  metaStore.put({ key: META_KEYS.categoriesSeeded, value: true });
  metaStore.delete(META_KEYS.onboardingDraft);

  await waitForTransaction(tx);
}
