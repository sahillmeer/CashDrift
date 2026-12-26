import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  calculateCategoryBreakdown,
  calculateMonthlySummary,
  calculateSafeToSpend,
  calculateValueScoreShare,
  getMonthProgress,
  type CategoryBreakdownItem,
  type MonthlySummary,
  type SafeToSpendResult,
  type ValueScoreShare,
} from '@/finance/calculations';
import {
  createDefaultCategories,
  isDuplicateCategoryName,
  reorderCategoryInList,
  restoreDefaultCategories,
  sortCategories,
  type CategoryAccent,
  type CategoryIconKey,
  type CategoryRecord,
  type CategoryType,
} from '@/finance/categories';
import {
  calculateCategoryBudgetProgress,
  type CategoryBudgetPeriod,
  type CategoryBudgetProgress,
  type CategoryBudgetRecord,
} from '@/finance/categoryBudgets';
import {
  addGoalContribution as applyAddGoalContribution,
  normalizeGoal,
  removeGoalContribution as applyRemoveGoalContribution,
  updateGoalContribution as applyUpdateGoalContribution,
} from '@/finance/goals';
import {
  createEntityId,
  getTodayLocalDate,
  offsetLocalDate,
  type BudgetProfile,
  type GoalContribution,
  type GoalRecord,
  type OnboardingDraft,
  type PaymentMethod,
  type TransactionRecord,
  type TransactionType,
  type ValueScore,
} from '@/finance/models';
import {
  buildPaidBillUpdate,
  calculateCycleBillsCommitment,
  evaluateRecurringBills,
  getBillOccurrenceKey,
  hasLinkedPaymentForOccurrence,
  restoreBillAfterPaymentRemoval,
  type CycleBillsCommitment,
  type EvaluatedBill,
  type RecurrenceFrequency,
  type RecurringBill,
} from '@/finance/recurring';
import type { Paise } from '@/finance/money';
import {
  clearTransactionsAndGoals,
  commitBillPayment,
  completeOnboarding as repoCompleteOnboarding,
  createDefaultProfile,
  loadReminders,
  loadRemindersSystemEnabled,
  loadSnapshot,
  putCategory,
  putCategoryBudget,
  putGoal,
  putProfile,
  putRecurringBill,
  putReminder,
  putRemindersSystemEnabled,
  putTransaction,
  removeCategory,
  removeCategoryBudget,
  removeGoal,
  removeRecurringBill,
  removeReminder,
  removeTransaction,
  replaceAllCategories,
  restoreBackupAtomic,
  saveOnboardingDraft as repoSaveOnboardingDraft,
  undoBillPaymentAtomic,
} from '@/storage/repository';
import {
  buildNativeReminderPayloads,
  type ReminderKind,
  type ReminderRecord,
  type ReminderSchedule,
} from '@/finance/reminders';
import { cancelAllNativeReminders, syncNativeReminders } from '@/native/reminders';
import { createBackupPayload, type CashDriftBackupPayload } from '@/storage/backup';
import type { CustomizationPreset, CustomizationSettings } from '@/customization/model';

export interface NewTransactionInput {
  type: TransactionType;
  amountPaise: Paise;
  merchant: string;
  category: string;
  categoryId?: string;
  date: string;
  paymentMethod: PaymentMethod;
  valueScore: ValueScore | null;
  isRecurringBill: boolean;
}

export interface NewRecurringBillInput {
  name: string;
  amountPaise: Paise;
  category: string;
  categoryId?: string;
  frequency: RecurrenceFrequency;
  dueDate: string;
  active: boolean;
}

export interface NewCategoryInput {
  type: CategoryType;
  name: string;
  iconKey: CategoryIconKey;
  accent: CategoryAccent;
}

interface FinanceContextValue {
  ready: boolean;
  onboardingComplete: boolean;
  onboardingDraft: OnboardingDraft | null;
  storageError: string | null;
  todayDate: string;
  profile: BudgetProfile;
  transactions: TransactionRecord[];
  goals: GoalRecord[];
  recurringBills: RecurringBill[];
  categories: CategoryRecord[];
  categoryBudgets: CategoryBudgetRecord[];
  reminders: ReminderRecord[];
  remindersSystemEnabled: boolean;
  categoryBudgetProgress: CategoryBudgetProgress[];
  evaluatedBills: EvaluatedBill[];
  billsCommitment: CycleBillsCommitment;
  safeToSpend: SafeToSpendResult;
  monthlySummary: MonthlySummary;
  dayValueShare: ValueScoreShare;
  weeklyValueShare: ValueScoreShare;
  monthlyValueShare: ValueScoreShare;
  dayCategories: { totalPaise: Paise; categories: CategoryBreakdownItem[] };
  weeklyCategories: { totalPaise: Paise; categories: CategoryBreakdownItem[] };
  monthlyCategories: { totalPaise: Paise; categories: CategoryBreakdownItem[] };
  saveOnboardingDraft: (draft: OnboardingDraft) => Promise<void>;
  finishOnboarding: (profile: BudgetProfile, initialGoal?: GoalRecord | null) => Promise<void>;
  addTransaction: (input: NewTransactionInput) => Promise<TransactionRecord>;
  updateTransactionScore: (id: string, score: ValueScore | null) => Promise<void>;
  updateTransaction: (record: TransactionRecord) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  updateProfile: (next: BudgetProfile) => Promise<void>;
  addGoal: (input: Omit<GoalRecord, 'id' | 'createdAt' | 'updatedAt'>) => Promise<GoalRecord>;
  addGoalContribution: (
    goalId: string,
    input: { amountPaise: Paise; date: string; note?: string }
  ) => Promise<void>;
  updateGoalContribution: (
    goalId: string,
    contributionId: string,
    input: { amountPaise: Paise; date: string; note?: string }
  ) => Promise<void>;
  deleteGoalContribution: (goalId: string, contributionId: string) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  addRecurringBill: (input: NewRecurringBillInput) => Promise<RecurringBill>;
  updateRecurringBill: (bill: RecurringBill) => Promise<void>;
  deleteRecurringBill: (id: string) => Promise<void>;
  markBillPaid: (
    billId: string,
    paidDate?: string,
    method?: PaymentMethod
  ) => Promise<{ status: 'paid' | 'already-paid' | 'not-found' }>;
  undoBillPayment: (
    billId: string,
    transactionId: string
  ) => Promise<{ status: 'undone' | 'not-found' }>;
  addCategory: (input: NewCategoryInput) => Promise<{ category?: CategoryRecord; error?: string }>;
  updateCategory: (
    id: string,
    patch: Partial<Pick<CategoryRecord, 'name' | 'iconKey' | 'accent' | 'hidden'>>
  ) => Promise<{ error?: string }>;
  reorderCategory: (id: string, direction: 'up' | 'down') => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  restoreDefaultCats: () => Promise<void>;
  saveCategoryBudget: (input: {
    categoryId: string;
    categoryName: string;
    limitPaise: Paise;
    period: CategoryBudgetPeriod;
  }) => Promise<CategoryBudgetRecord>;
  deleteCategoryBudget: (id: string) => Promise<void>;
  saveReminder: (input: {
    id?: string;
    kind: ReminderKind;
    title: string;
    note?: string;
    linkedBillId?: string;
    advanceDays?: number;
    schedule: ReminderSchedule;
    startDate: string;
    timeOfDay: string;
    dayOfMonth?: number;
    dayOfWeek?: number;
    enabled: boolean;
  }) => Promise<ReminderRecord>;
  toggleReminderEnabled: (id: string) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  setRemindersSystemEnabled: (enabled: boolean) => Promise<void>;
  resyncReminderSchedules: () => Promise<number>;
  buildBackupPayload: (
    customization: CustomizationSettings,
    customPresets: CustomizationPreset[]
  ) => CashDriftBackupPayload;
  restoreFromBackup: (payload: CashDriftBackupPayload) => Promise<void>;
  clearAllRecords: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function sortTx(list: TransactionRecord[]): TransactionRecord[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt - a.createdAt;
  });
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [onboardingDraft, setOnboardingDraft] = useState<OnboardingDraft | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [todayDate] = useState<string>(() => getTodayLocalDate());
  const [profile, setProfile] = useState<BudgetProfile>(() => createDefaultProfile());
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [goals, setGoals] = useState<GoalRecord[]>([]);
  const [recurringBills, setRecurringBills] = useState<RecurringBill[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>(() => createDefaultCategories());
  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudgetRecord[]>([]);
  const [reminders, setReminders] = useState<ReminderRecord[]>([]);
  const [remindersSystemEnabled, setRemindersSystemEnabledState] = useState(false);

  useEffect(() => {
    let active = true;
    loadSnapshot()
      .then(async (snap) => {
        if (!active) return;
        setProfile(snap.profile);
        setTransactions(snap.transactions);
        setGoals(snap.goals);
        setRecurringBills(snap.recurringBills);
        setCategories(snap.categories);
        setCategoryBudgets(snap.categoryBudgets);
        setOnboardingComplete(snap.onboardingComplete);
        setOnboardingDraft(snap.onboardingDraft);
        try {
          const [loadedReminders, sysEnabled] = await Promise.all([
            loadReminders(),
            loadRemindersSystemEnabled(),
          ]);
          if (active) {
            setReminders(loadedReminders);
            setRemindersSystemEnabledState(sysEnabled);
          }
        } catch {
          // Non-fatal
        }
        setReady(true);
      })
      .catch((err) => {
        if (!active) return;
        setStorageError(err instanceof Error ? err.message : 'Unable to access local storage.');
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const saveOnboardingDraft = useCallback(async (draft: OnboardingDraft) => {
    setOnboardingDraft(draft);
    try {
      await repoSaveOnboardingDraft(draft);
    } catch {
      // Non-fatal
    }
  }, []);

  const finishOnboarding = useCallback(
    async (nextProfile: BudgetProfile, initialGoal?: GoalRecord | null) => {
      const finalized: BudgetProfile = { ...nextProfile, id: 'default', updatedAt: Date.now() };
      await repoCompleteOnboarding(finalized, initialGoal ?? null);
      setProfile(finalized);
      if (initialGoal) setGoals((prev) => [initialGoal, ...prev]);
      setOnboardingDraft(null);
      setOnboardingComplete(true);
      setStorageError(null);
    },
    []
  );

  const addTransaction = useCallback(
    async (input: NewTransactionInput) => {
      const matchedCat =
        input.categoryId
          ? categories.find((c) => c.id === input.categoryId)
          : categories.find(
              (c) => c.type === input.type && c.name.toLowerCase() === input.category.trim().toLowerCase()
            );

      const now = Date.now();
      const record: TransactionRecord = {
        id: createEntityId('tx'),
        type: input.type,
        amountPaise: input.amountPaise,
        merchant: input.merchant.trim(),
        category: matchedCat?.name ?? input.category,
        categoryId: matchedCat?.id ?? input.categoryId,
        date: input.date,
        paymentMethod: input.paymentMethod,
        valueScore: input.type === 'expense' ? input.valueScore : null,
        isRecurringBill: input.type === 'expense' ? input.isRecurringBill : false,
        createdAt: now,
        updatedAt: now,
      };
      await putTransaction(record);
      setTransactions((prev) => sortTx([record, ...prev]));
      setStorageError(null);
      return record;
    },
    [categories]
  );

  const updateTransaction = useCallback(async (record: TransactionRecord) => {
    const updated: TransactionRecord = { ...record, updatedAt: Date.now() };
    await putTransaction(updated);
    setTransactions((prev) => sortTx(prev.map((item) => (item.id === updated.id ? updated : item))));
    setStorageError(null);
  }, []);

  const updateTransactionScore = useCallback(
    async (id: string, score: ValueScore | null) => {
      const existing = transactions.find((t) => t.id === id);
      if (!existing || existing.type !== 'expense') return;
      await updateTransaction({ ...existing, valueScore: score });
    },
    [transactions, updateTransaction]
  );

  // Safe delete: if deleting a transaction linked to a recurring bill,
  // atomically restore that bill's dueDate & payment metadata so state never drifts!
  const deleteTransaction = useCallback(
    async (id: string) => {
      const target = transactions.find((t) => t.id === id);
      if (target?.recurringBillId) {
        const bill = recurringBills.find((b) => b.id === target.recurringBillId);
        if (bill) {
          const restored = restoreBillAfterPaymentRemoval(bill, id);
          await undoBillPaymentAtomic({ ...restored, updatedAt: Date.now() }, id);
          setRecurringBills((prev) => prev.map((b) => (b.id === restored.id ? restored : b)));
          setTransactions((prev) => prev.filter((item) => item.id !== id));
          setStorageError(null);
          return;
        }
      }
      await removeTransaction(id);
      setTransactions((prev) => prev.filter((item) => item.id !== id));
      setStorageError(null);
    },
    [transactions, recurringBills]
  );

  const updateProfile = useCallback(async (next: BudgetProfile) => {
    const updated: BudgetProfile = { ...next, id: 'default', updatedAt: Date.now() };
    await putProfile(updated);
    setProfile(updated);
    setStorageError(null);
  }, []);

  const addGoal = useCallback(
    async (input: Omit<GoalRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = Date.now();
      const record = normalizeGoal({
        ...input,
        id: createEntityId('goal'),
        openingSavedPaise: input.openingSavedPaise ?? input.savedPaise,
        contributions: input.contributions ?? [],
        createdAt: now,
        updatedAt: now,
      });
      await putGoal(record);
      setGoals((prev) => [record, ...prev]);
      setStorageError(null);
      return record;
    },
    []
  );

  const addGoalContribution = useCallback(
    async (goalId: string, input: { amountPaise: Paise; date: string; note?: string }) => {
      const target = goals.find((g) => g.id === goalId);
      if (!target) return;
      const now = Date.now();
      const entry: GoalContribution = {
        id: createEntityId('gcon'),
        amountPaise: input.amountPaise,
        date: input.date,
        note: input.note?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      const updated = applyAddGoalContribution(target, entry, now);
      await putGoal(updated);
      setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      setStorageError(null);
    },
    [goals]
  );

  const updateGoalContribution = useCallback(
    async (
      goalId: string,
      contributionId: string,
      input: { amountPaise: Paise; date: string; note?: string }
    ) => {
      const target = goals.find((g) => g.id === goalId);
      if (!target) return;
      const updated = applyUpdateGoalContribution(target, contributionId, input, Date.now());
      await putGoal(updated);
      setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      setStorageError(null);
    },
    [goals]
  );

  const deleteGoalContribution = useCallback(
    async (goalId: string, contributionId: string) => {
      const target = goals.find((g) => g.id === goalId);
      if (!target) return;
      const updated = applyRemoveGoalContribution(target, contributionId, Date.now());
      await putGoal(updated);
      setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      setStorageError(null);
    },
    [goals]
  );

  const deleteGoal = useCallback(async (id: string) => {
    await removeGoal(id);
    setGoals((prev) => prev.filter((g) => g.id !== id));
    setStorageError(null);
  }, []);

  const addRecurringBill = useCallback(async (input: NewRecurringBillInput) => {
    const now = Date.now();
    const anchorDay = Number.parseInt(input.dueDate.split('-')[2] ?? '1', 10) || 1;
    const bill: RecurringBill = {
      id: createEntityId('bill'),
      name: input.name.trim(),
      amountPaise: input.amountPaise,
      category: input.category,
      categoryId: input.categoryId,
      frequency: input.frequency,
      anchorDay,
      dueDate: input.dueDate,
      active: input.active,
      lastPaidCycleKey: null,
      lastPaidDate: null,
      lastPaidTransactionId: null,
      paymentHistory: [],
      createdAt: now,
      updatedAt: now,
    };
    await putRecurringBill(bill);
    setRecurringBills((prev) => [...prev, bill]);
    setStorageError(null);
    return bill;
  }, []);

  const updateRecurringBill = useCallback(async (bill: RecurringBill) => {
    const updated: RecurringBill = { ...bill, updatedAt: Date.now() };
    await putRecurringBill(updated);
    setRecurringBills((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setStorageError(null);
  }, []);

  const deleteRecurringBill = useCallback(async (id: string) => {
    await removeRecurringBill(id);
    setRecurringBills((prev) => prev.filter((b) => b.id !== id));
    setStorageError(null);
  }, []);

  const markBillPaid = useCallback(
    async (
      billId: string,
      paidDate = todayDate,
      method: PaymentMethod = 'bank'
    ): Promise<{ status: 'paid' | 'already-paid' | 'not-found' }> => {
      const bill = recurringBills.find((b) => b.id === billId);
      if (!bill) return { status: 'not-found' };

      const occurrenceKey = getBillOccurrenceKey(bill, bill.dueDate);
      if (hasLinkedPaymentForOccurrence(bill, occurrenceKey, transactions)) {
        return { status: 'already-paid' };
      }

      const now = Date.now();
      const paymentTx: TransactionRecord = {
        id: createEntityId('tx'),
        type: 'expense',
        amountPaise: bill.amountPaise,
        merchant: bill.name,
        category: bill.category,
        categoryId: bill.categoryId,
        date: paidDate,
        paymentMethod: method,
        valueScore: null,
        isRecurringBill: true,
        recurringBillId: bill.id,
        recurringCycleKey: occurrenceKey,
        createdAt: now,
        updatedAt: now,
      };

      const updatedBill = buildPaidBillUpdate(bill, occurrenceKey, paymentTx.id, paidDate, now);
      await commitBillPayment(updatedBill, paymentTx);
      setTransactions((prev) => sortTx([paymentTx, ...prev]));
      setRecurringBills((prev) => prev.map((b) => (b.id === updatedBill.id ? updatedBill : b)));
      setStorageError(null);
      return { status: 'paid' };
    },
    [recurringBills, transactions, todayDate]
  );

  const undoBillPayment = useCallback(
    async (
      billId: string,
      transactionId: string
    ): Promise<{ status: 'undone' | 'not-found' }> => {
      const bill = recurringBills.find((b) => b.id === billId);
      if (!bill) return { status: 'not-found' };

      const restored = { ...restoreBillAfterPaymentRemoval(bill, transactionId), updatedAt: Date.now() };
      await undoBillPaymentAtomic(restored, transactionId);
      setRecurringBills((prev) => prev.map((b) => (b.id === restored.id ? restored : b)));
      setTransactions((prev) => prev.filter((t) => t.id !== transactionId));
      setStorageError(null);
      return { status: 'undone' };
    },
    [recurringBills]
  );

  // Custom Categories CRUD
  const addCategory = useCallback(
    async (input: NewCategoryInput) => {
      const trimmed = input.name.trim();
      if (!trimmed) return { error: 'Enter a category name.' };
      if (isDuplicateCategoryName(categories, input.type, trimmed)) {
        return { error: `A category named "${trimmed}" already exists.` };
      }
      const sameType = categories.filter((c) => c.type === input.type);
      const maxOrder = sameType.reduce((m, c) => Math.max(m, c.order), -1);
      const now = Date.now();
      const category: CategoryRecord = {
        id: createEntityId(input.type === 'expense' ? 'cat_exp' : 'cat_inc'),
        type: input.type,
        name: trimmed,
        iconKey: input.iconKey,
        accent: input.accent,
        hidden: false,
        order: maxOrder + 1,
        isDefault: false,
        createdAt: now,
        updatedAt: now,
      };
      await putCategory(category);
      setCategories((prev) => sortCategories([...prev, category]));
      return { category };
    },
    [categories]
  );

  const updateCategory = useCallback(
    async (
      id: string,
      patch: Partial<Pick<CategoryRecord, 'name' | 'iconKey' | 'accent' | 'hidden'>>
    ) => {
      const target = categories.find((c) => c.id === id);
      if (!target) return { error: 'Category not found.' };

      const nextName = patch.name !== undefined ? patch.name.trim() : target.name;
      if (!nextName) return { error: 'Category name cannot be empty.' };
      if (isDuplicateCategoryName(categories, target.type, nextName, id)) {
        return { error: `A category named "${nextName}" already exists.` };
      }

      const updated: CategoryRecord = {
        ...target,
        ...patch,
        name: nextName,
        updatedAt: Date.now(),
      };
      await putCategory(updated);
      setCategories((prev) => sortCategories(prev.map((c) => (c.id === id ? updated : c))));
      return {};
    },
    [categories]
  );

  const reorderCategory = useCallback(
    async (id: string, direction: 'up' | 'down') => {
      const next = reorderCategoryInList(categories, id, direction);
      await replaceAllCategories(next);
      setCategories(sortCategories(next));
    },
    [categories]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      await removeCategory(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
    },
    []
  );

  const restoreDefaultCats = useCallback(async () => {
    const next = restoreDefaultCategories(categories);
    await replaceAllCategories(next);
    setCategories(sortCategories(next));
  }, [categories]);

  // Category Budgets CRUD
  const saveCategoryBudget = useCallback(
    async (input: {
      categoryId: string;
      categoryName: string;
      limitPaise: Paise;
      period: CategoryBudgetPeriod;
    }) => {
      const existing = categoryBudgets.find((b) => b.categoryId === input.categoryId);
      const now = Date.now();
      const record: CategoryBudgetRecord = {
        id: existing?.id ?? createEntityId('cbudget'),
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        limitPaise: input.limitPaise,
        period: input.period,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putCategoryBudget(record);
      setCategoryBudgets((prev) =>
        existing
          ? prev.map((b) => (b.id === record.id ? record : b))
          : [...prev, record]
      );
      return record;
    },
    [categoryBudgets]
  );

  const deleteCategoryBudget = useCallback(async (id: string) => {
    await removeCategoryBudget(id);
    setCategoryBudgets((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const resyncWithList = useCallback(
    async (
      nextReminders: readonly ReminderRecord[],
      nextBills: readonly RecurringBill[],
      enabled: boolean
    ): Promise<number> => {
      if (!enabled) {
        await cancelAllNativeReminders();
        return 0;
      }
      const payloads = buildNativeReminderPayloads(nextReminders, nextBills, Date.now());
      return syncNativeReminders(true, payloads);
    },
    []
  );

  // Keep native Android alarms in sync whenever reminders, bills, or toggle change
  useEffect(() => {
    if (!ready) return;
    void resyncWithList(reminders, recurringBills, remindersSystemEnabled);
  }, [ready, reminders, recurringBills, remindersSystemEnabled, resyncWithList]);

  const resyncReminderSchedules = useCallback(async () => {
    return resyncWithList(reminders, recurringBills, remindersSystemEnabled);
  }, [reminders, recurringBills, remindersSystemEnabled, resyncWithList]);

  const saveReminder = useCallback(
    async (input: {
      id?: string;
      kind: ReminderKind;
      title: string;
      note?: string;
      linkedBillId?: string;
      advanceDays?: number;
      schedule: ReminderSchedule;
      startDate: string;
      timeOfDay: string;
      dayOfMonth?: number;
      dayOfWeek?: number;
      enabled: boolean;
    }) => {
      const now = Date.now();
      const existing = input.id ? reminders.find((r) => r.id === input.id) : undefined;
      const record: ReminderRecord = {
        id: existing?.id ?? `rem_${now}_${Math.random().toString(36).slice(2, 8)}`,
        kind: input.kind,
        title: input.title.trim(),
        note: input.note?.trim() || undefined,
        linkedBillId: input.kind === 'bill' ? input.linkedBillId : undefined,
        advanceDays: input.kind === 'bill' ? Math.max(0, input.advanceDays ?? 0) : undefined,
        schedule: input.schedule,
        startDate: input.startDate,
        timeOfDay: input.timeOfDay,
        dayOfMonth: input.schedule === 'monthly' ? input.dayOfMonth : undefined,
        dayOfWeek: input.schedule === 'weekly' ? input.dayOfWeek : undefined,
        enabled: input.enabled,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putReminder(record);
      setReminders((prev) => {
        const next = existing
          ? prev.map((r) => (r.id === record.id ? record : r))
          : [...prev, record];
        return next;
      });
      return record;
    },
    [reminders]
  );

  const toggleReminderEnabled = useCallback(
    async (id: string) => {
      const target = reminders.find((r) => r.id === id);
      if (!target) return;
      const updated: ReminderRecord = {
        ...target,
        enabled: !target.enabled,
        updatedAt: Date.now(),
      };
      await putReminder(updated);
      setReminders((prev) => prev.map((r) => (r.id === id ? updated : r)));
    },
    [reminders]
  );

  const deleteReminder = useCallback(async (id: string) => {
    await removeReminder(id);
    setReminders((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const setRemindersSystemEnabled = useCallback(async (enabled: boolean) => {
    await putRemindersSystemEnabled(enabled);
    setRemindersSystemEnabledState(enabled);
    if (!enabled) {
      await cancelAllNativeReminders();
    }
  }, []);

  const buildBackupPayload = useCallback(
    (customization: CustomizationSettings, customPresets: CustomizationPreset[]) =>
      createBackupPayload({
        profile,
        transactions,
        goals,
        recurringBills,
        categories,
        categoryBudgets,
        reminders,
        customization,
        customPresets,
        onboardingComplete,
      }),
    [profile, transactions, goals, recurringBills, categories, categoryBudgets, reminders, onboardingComplete]
  );

  const restoreFromBackup = useCallback(async (payload: CashDriftBackupPayload) => {
    await restoreBackupAtomic(payload);
    const { data } = payload;
    const restoredReminders = data.reminders ?? [];
    setProfile(data.profile);
    setTransactions(sortTx(data.transactions));
    setGoals(data.goals);
    setRecurringBills(data.recurringBills);
    setCategories(sortCategories(data.categories));
    setCategoryBudgets(data.categoryBudgets);
    setReminders(restoredReminders);
    setOnboardingComplete(data.onboardingComplete);
    setOnboardingDraft(null);
    setStorageError(null);
    // Explicitly resync native alarms once (cancels prior alarms first -> zero duplicates)
    await resyncWithList(restoredReminders, data.recurringBills, remindersSystemEnabled);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('cashdrift:snapshot-restored', {
          detail: {
            customization: data.customization,
            customPresets: data.customPresets,
          },
        })
      );
    }
  }, [resyncWithList, remindersSystemEnabled]);

  const clearAllRecords = useCallback(async () => {
    await clearTransactionsAndGoals();
    setTransactions([]);
    setGoals([]);
    setRecurringBills([]);
    setCategoryBudgets([]);
    setReminders([]);
    await cancelAllNativeReminders();
    setStorageError(null);
  }, []);

  const safeToSpend = useMemo(
    () => calculateSafeToSpend(profile, transactions, todayDate, recurringBills, goals),
    [profile, transactions, todayDate, recurringBills, goals]
  );

  const { yearMonth, cycleStartDate, cycleEndDate } = useMemo(
    () => getMonthProgress(todayDate, profile.monthStartDay ?? 1),
    [todayDate, profile.monthStartDay]
  );
  const weekStartDate = useMemo(() => offsetLocalDate(todayDate, -6), [todayDate]);

  const evaluatedBills = useMemo(
    () => evaluateRecurringBills(recurringBills, transactions, todayDate, cycleStartDate, cycleEndDate),
    [recurringBills, transactions, todayDate, cycleStartDate, cycleEndDate]
  );

  const billsCommitment = useMemo(
    () =>
      calculateCycleBillsCommitment(
        recurringBills,
        transactions,
        todayDate,
        cycleStartDate,
        cycleEndDate
      ),
    [recurringBills, transactions, todayDate, cycleStartDate, cycleEndDate]
  );

  const categoryBudgetProgress = useMemo(
    () =>
      calculateCategoryBudgetProgress(
        categoryBudgets,
        transactions,
        categories,
        profile,
        todayDate
      ),
    [categoryBudgets, transactions, categories, profile, todayDate]
  );

  const dayTransactions = useMemo(
    () => transactions.filter((t) => t.date === todayDate),
    [transactions, todayDate]
  );

  const cycleTransactions = useMemo(
    () => transactions.filter((t) => t.date >= cycleStartDate && t.date <= cycleEndDate),
    [transactions, cycleStartDate, cycleEndDate]
  );

  const weekTransactions = useMemo(
    () => transactions.filter((t) => t.date >= weekStartDate && t.date <= todayDate),
    [transactions, weekStartDate, todayDate]
  );

  const monthlySummary = useMemo(
    () => calculateMonthlySummary(transactions, yearMonth),
    [transactions, yearMonth]
  );

  const dayValueShare = useMemo(() => calculateValueScoreShare(dayTransactions), [dayTransactions]);
  const weeklyValueShare = useMemo(() => calculateValueScoreShare(weekTransactions), [weekTransactions]);
  const monthlyValueShare = useMemo(() => calculateValueScoreShare(cycleTransactions), [cycleTransactions]);

  const dayCategories = useMemo(() => calculateCategoryBreakdown(dayTransactions), [dayTransactions]);
  const weeklyCategories = useMemo(() => calculateCategoryBreakdown(weekTransactions), [weekTransactions]);
  const monthlyCategories = useMemo(() => calculateCategoryBreakdown(cycleTransactions), [cycleTransactions]);

  const value = useMemo<FinanceContextValue>(
    () => ({
      ready,
      onboardingComplete,
      onboardingDraft,
      storageError,
      todayDate,
      profile,
      transactions,
      goals,
      recurringBills,
      categories,
      categoryBudgets,
      reminders,
      remindersSystemEnabled,
      categoryBudgetProgress,
      evaluatedBills,
      billsCommitment,
      safeToSpend,
      monthlySummary,
      dayValueShare,
      weeklyValueShare,
      monthlyValueShare,
      dayCategories,
      weeklyCategories,
      monthlyCategories,
      saveOnboardingDraft,
      finishOnboarding,
      addTransaction,
      updateTransactionScore,
      updateTransaction,
      deleteTransaction,
      updateProfile,
      addGoal,
      addGoalContribution,
      updateGoalContribution,
      deleteGoalContribution,
      deleteGoal,
      addRecurringBill,
      updateRecurringBill,
      deleteRecurringBill,
      markBillPaid,
      undoBillPayment,
      addCategory,
      updateCategory,
      reorderCategory,
      deleteCategory,
      restoreDefaultCats,
      saveCategoryBudget,
      deleteCategoryBudget,
      saveReminder,
      toggleReminderEnabled,
      deleteReminder,
      setRemindersSystemEnabled,
      resyncReminderSchedules,
      buildBackupPayload,
      restoreFromBackup,
      clearAllRecords,
    }),
    [
      ready,
      onboardingComplete,
      onboardingDraft,
      storageError,
      todayDate,
      profile,
      transactions,
      goals,
      recurringBills,
      categories,
      categoryBudgets,
      reminders,
      remindersSystemEnabled,
      categoryBudgetProgress,
      evaluatedBills,
      billsCommitment,
      safeToSpend,
      monthlySummary,
      dayValueShare,
      weeklyValueShare,
      monthlyValueShare,
      dayCategories,
      weeklyCategories,
      monthlyCategories,
      saveOnboardingDraft,
      finishOnboarding,
      addTransaction,
      updateTransactionScore,
      updateTransaction,
      deleteTransaction,
      updateProfile,
      addGoal,
      addGoalContribution,
      updateGoalContribution,
      deleteGoalContribution,
      deleteGoal,
      addRecurringBill,
      updateRecurringBill,
      deleteRecurringBill,
      markBillPaid,
      undoBillPayment,
      addCategory,
      updateCategory,
      reorderCategory,
      deleteCategory,
      restoreDefaultCats,
      saveCategoryBudget,
      deleteCategoryBudget,
      saveReminder,
      toggleReminderEnabled,
      deleteReminder,
      setRemindersSystemEnabled,
      resyncReminderSchedules,
      buildBackupPayload,
      restoreFromBackup,
      clearAllRecords,
    ]
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used within FinanceProvider');
  return ctx;
}
