/**
 * CashDrift — Pure Local Backup & Restore Module (JSON + CSV)
 * Zero DOM/IndexedDB dependencies — independently unit-testable.
 *
 * Security & privacy note:
 * - Exported JSON/CSV files are plain text containing sensitive financial data.
 * - CashDrift never uploads backups anywhere. Users decide where to store them.
 */

import {
  CATEGORY_ACCENTS,
  CATEGORY_ICON_KEYS,
  resolveCategoryForTransaction,
  type CategoryAccent,
  type CategoryIconKey,
  type CategoryRecord,
  type CategoryType,
} from '../finance/categories.ts';
import type { CategoryBudgetPeriod, CategoryBudgetRecord } from '../finance/categoryBudgets.ts';
import type {
  BudgetProfile,
  DateFormatPreference,
  DefaultStartScreen,
  FixedCommitmentMode,
  GoalContribution,
  GoalRecord,
  PaymentMethod,
  TimeCostMode,
  TransactionRecord,
  TransactionType,
  ValueScore,
  Weekday,
} from '../finance/models.ts';
import { asPaise, type Paise } from '../finance/money.ts';
import type { BillPaymentEntry, RecurrenceFrequency, RecurringBill } from '../finance/recurring.ts';
import {
  isValidReminderTime,
  type ReminderKind,
  type ReminderRecord,
  type ReminderSchedule,
} from '../finance/reminders.ts';
import {
  normalizeCustomization,
  type CustomizationPreset,
  type CustomizationSettings,
} from '../customization/model.ts';

export const BACKUP_FORMAT = 'cashdrift-backup' as const;
export const BACKUP_VERSION = 1 as const;
export const BACKUP_DB_SCHEMA_VERSION = 7 as const;

export interface CashDriftBackupData {
  profile: BudgetProfile;
  transactions: TransactionRecord[];
  goals: GoalRecord[];
  recurringBills: RecurringBill[];
  categories: CategoryRecord[];
  categoryBudgets: CategoryBudgetRecord[];
  reminders?: ReminderRecord[];
  customization: CustomizationSettings;
  customPresets: CustomizationPreset[];
  onboardingComplete: boolean;
}

export interface CashDriftBackupPayload {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  dbSchemaVersion: number;
  data: CashDriftBackupData;
}

export interface BackupSummary {
  version: number;
  dbSchemaVersion: number;
  exportedAt: string;
  profileMode: TimeCostMode;
  profileName: string;
  profileBudgetPaise: Paise;
  transactionCount: number;
  linkedBillPaymentCount: number;
  goalCount: number;
  recurringBillCount: number;
  categoryCount: number;
  categoryBudgetCount: number;
  reminderCount: number;
  customPresetCount: number;
  onboardingComplete: boolean;
}

export type BackupParseResult =
  | { valid: true; payload: CashDriftBackupPayload; summary: BackupSummary }
  | { valid: false; error: string };

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_TX_TYPES = new Set<TransactionType>(['expense', 'income']);
const VALID_METHODS = new Set<PaymentMethod>(['upi', 'card', 'cash', 'bank']);
const VALID_SCORES = new Set<ValueScore>(['worth', 'neutral', 'regret']);
const VALID_MODES = new Set<TimeCostMode>(['income', 'student']);
const VALID_WEEKDAYS = new Set<Weekday>(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']);
const VALID_DATE_FORMATS = new Set<DateFormatPreference>(['d-mmm', 'dd-mm-yyyy', 'mmm-d']);
const VALID_START_SCREENS = new Set<DefaultStartScreen>(['home', 'activity', 'goals', 'insights']);
const VALID_COMMIT_MODES = new Set<FixedCommitmentMode>(['baseline-max', 'baseline-plus-bills']);
const VALID_FREQUENCIES = new Set<RecurrenceFrequency>(['weekly', 'monthly', 'yearly']);
const VALID_CAT_TYPES = new Set<CategoryType>(['expense', 'income']);
const VALID_ICON_KEYS = new Set<CategoryIconKey>(CATEGORY_ICON_KEYS);
const VALID_ACCENTS = new Set<CategoryAccent>(CATEGORY_ACCENTS);
const VALID_BUDGET_PERIODS = new Set<CategoryBudgetPeriod>(['cycle', 'monthly']);
const VALID_REMINDER_KINDS = new Set<ReminderKind>(['custom', 'bill']);
const VALID_REMINDER_SCHEDULES = new Set<ReminderSchedule>([
  'once',
  'daily',
  'weekly',
  'monthly',
  'yearly',
]);

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function isSafeNonNegInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
}

function isSafePosInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
}

function isValidIsoDate(v: unknown): v is string {
  if (typeof v !== 'string' || !ISO_DATE_RE.test(v)) return false;
  const [y, m, d] = v.split('-').map((p) => Number.parseInt(p, 10));
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

function asTimestamp(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : fallback;
}

export function createBackupPayload(
  data: CashDriftBackupData,
  exportedAt = new Date().toISOString()
): CashDriftBackupPayload {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    dbSchemaVersion: BACKUP_DB_SCHEMA_VERSION,
    data: {
      ...data,
      profile: { ...data.profile, id: 'default' },
      transactions: data.transactions.map((t) => ({ ...t })),
      goals: data.goals.map((g) => ({
        ...g,
        contributions: (g.contributions ?? []).map((c) => ({ ...c })),
      })),
      recurringBills: data.recurringBills.map((b) => ({
        ...b,
        paymentHistory: (b.paymentHistory ?? []).map((h) => ({ ...h })),
      })),
      categories: data.categories.map((c) => ({ ...c })),
      categoryBudgets: data.categoryBudgets.map((cb) => ({ ...cb })),
      reminders: (data.reminders ?? []).map((r) => ({ ...r })),
      customization: normalizeCustomization(data.customization),
      customPresets: data.customPresets.map((p) => ({
        ...p,
        builtIn: false,
        settings: normalizeCustomization(p.settings),
      })),
    },
  };
}

export function serializeBackupJson(payload: CashDriftBackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function summarizeBackup(payload: CashDriftBackupPayload): BackupSummary {
  return {
    version: payload.version,
    dbSchemaVersion: payload.dbSchemaVersion,
    exportedAt: payload.exportedAt,
    profileMode: payload.data.profile.mode,
    profileName: payload.data.profile.name,
    profileBudgetPaise: payload.data.profile.monthlyBudgetPaise,
    transactionCount: payload.data.transactions.length,
    linkedBillPaymentCount: payload.data.transactions.filter((t) => Boolean(t.recurringBillId)).length,
    goalCount: payload.data.goals.length,
    recurringBillCount: payload.data.recurringBills.length,
    categoryCount: payload.data.categories.length,
    categoryBudgetCount: payload.data.categoryBudgets.length,
    reminderCount: (payload.data.reminders ?? []).length,
    customPresetCount: payload.data.customPresets.length,
    onboardingComplete: payload.data.onboardingComplete,
  };
}

export function validateAndParseBackup(rawJson: string): BackupParseResult {
  if (typeof rawJson !== 'string' || !rawJson.trim()) {
    return { valid: false, error: 'The selected file is empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'The selected file is not valid JSON.' };
  }

  if (!isRecord(parsed)) {
    return { valid: false, error: 'Backup root must be a JSON object.' };
  }

  if (parsed.format !== BACKUP_FORMAT) {
    return {
      valid: false,
      error: 'Unrecognized backup format. Choose a file exported from CashDrift.',
    };
  }

  if (parsed.version !== BACKUP_VERSION) {
    return {
      valid: false,
      error: `Unsupported backup version (${String(parsed.version)}). Expected version ${BACKUP_VERSION}.`,
    };
  }

  if (typeof parsed.exportedAt !== 'string' || !parsed.exportedAt.trim()) {
    return { valid: false, error: 'Backup is missing a valid export timestamp.' };
  }

  const dbSchemaVersion = isSafePosInt(parsed.dbSchemaVersion)
    ? parsed.dbSchemaVersion
    : BACKUP_DB_SCHEMA_VERSION;

  const data = parsed.data;
  if (!isRecord(data)) {
    return { valid: false, error: 'Backup is missing the data payload.' };
  }

  // Validate profile
  const rawProfile = data.profile;
  if (!isRecord(rawProfile)) {
    return { valid: false, error: 'Backup is missing the financial profile.' };
  }
  if (!VALID_MODES.has(rawProfile.mode as TimeCostMode)) {
    return { valid: false, error: 'Backup profile has an invalid Time-Cost mode.' };
  }
  if (rawProfile.currency !== 'INR') {
    return { valid: false, error: `Unsupported currency "${String(rawProfile.currency)}" in backup.` };
  }
  if (
    !isSafeNonNegInt(rawProfile.monthlyBudgetPaise) ||
    !isSafeNonNegInt(rawProfile.fixedCommitmentsPaise) ||
    !isSafeNonNegInt(rawProfile.savingsAllocationPaise)
  ) {
    return { valid: false, error: 'Backup profile contains invalid non-integer monetary values.' };
  }
  if (!isSafePosInt(rawProfile.monthlyWorkingHours)) {
    return { valid: false, error: 'Backup profile must have positive integer working hours.' };
  }
  if (
    typeof rawProfile.monthStartDay !== 'number' ||
    !Number.isSafeInteger(rawProfile.monthStartDay) ||
    rawProfile.monthStartDay < 1 ||
    rawProfile.monthStartDay > 28
  ) {
    return { valid: false, error: 'Backup profile has an invalid budget cycle start day (1–28).' };
  }

  const nowTs = Date.now();
  const profile: BudgetProfile = {
    id: 'default',
    name: typeof rawProfile.name === 'string' ? rawProfile.name : '',
    mode: rawProfile.mode as TimeCostMode,
    currency: 'INR',
    monthStartDay: rawProfile.monthStartDay,
    paydayDay:
      typeof rawProfile.paydayDay === 'number' &&
      Number.isSafeInteger(rawProfile.paydayDay) &&
      rawProfile.paydayDay >= 1 &&
      rawProfile.paydayDay <= 28
        ? rawProfile.paydayDay
        : null,
    weeklyReviewDay: VALID_WEEKDAYS.has(rawProfile.weeklyReviewDay as Weekday)
      ? (rawProfile.weeklyReviewDay as Weekday)
      : 'sun',
    dateFormat: VALID_DATE_FORMATS.has(rawProfile.dateFormat as DateFormatPreference)
      ? (rawProfile.dateFormat as DateFormatPreference)
      : 'd-mmm',
    defaultStartRoute: VALID_START_SCREENS.has(rawProfile.defaultStartRoute as DefaultStartScreen)
      ? (rawProfile.defaultStartRoute as DefaultStartScreen)
      : 'home',
    fixedCommitmentMode: VALID_COMMIT_MODES.has(rawProfile.fixedCommitmentMode as FixedCommitmentMode)
      ? (rawProfile.fixedCommitmentMode as FixedCommitmentMode)
      : 'baseline-max',
    monthlyBudgetPaise: asPaise(rawProfile.monthlyBudgetPaise),
    monthlyWorkingHours: rawProfile.monthlyWorkingHours,
    fixedCommitmentsPaise: asPaise(rawProfile.fixedCommitmentsPaise),
    savingsAllocationPaise: asPaise(rawProfile.savingsAllocationPaise),
    updatedAt: asTimestamp(rawProfile.updatedAt, nowTs),
  };

  // Validate required arrays
  const arrayKeys = [
    'transactions',
    'goals',
    'recurringBills',
    'categories',
    'categoryBudgets',
    'customPresets',
  ] as const;
  for (const key of arrayKeys) {
    if (!Array.isArray(data[key])) {
      return { valid: false, error: `Backup is missing or has invalid "${key}" list.` };
    }
  }

  // Transactions
  const transactions: TransactionRecord[] = [];
  for (let i = 0; i < (data.transactions as unknown[]).length; i++) {
    const item = (data.transactions as unknown[])[i];
    if (!isRecord(item) || typeof item.id !== 'string' || !item.id.trim()) {
      return { valid: false, error: `Transaction #${i + 1} is missing a valid id.` };
    }
    if (!VALID_TX_TYPES.has(item.type as TransactionType)) {
      return { valid: false, error: `Transaction "${item.id}" has an invalid type.` };
    }
    if (!isSafePosInt(item.amountPaise)) {
      return {
        valid: false,
        error: `Transaction "${item.id}" has an invalid amount (must be positive integer paise).`,
      };
    }
    if (typeof item.merchant !== 'string' || typeof item.category !== 'string') {
      return { valid: false, error: `Transaction "${item.id}" is missing merchant or category.` };
    }
    if (!isValidIsoDate(item.date)) {
      return { valid: false, error: `Transaction "${item.id}" has an invalid date.` };
    }
    if (!VALID_METHODS.has(item.paymentMethod as PaymentMethod)) {
      return { valid: false, error: `Transaction "${item.id}" has an invalid payment method.` };
    }
    const score =
      item.valueScore === null || item.valueScore === undefined
        ? null
        : VALID_SCORES.has(item.valueScore as ValueScore)
          ? (item.valueScore as ValueScore)
          : undefined;
    if (score === undefined) {
      return { valid: false, error: `Transaction "${item.id}" has an invalid Value Score.` };
    }
    if (typeof item.isRecurringBill !== 'boolean') {
      return { valid: false, error: `Transaction "${item.id}" is missing isRecurringBill flag.` };
    }
    transactions.push({
      id: item.id,
      type: item.type as TransactionType,
      amountPaise: asPaise(item.amountPaise),
      merchant: item.merchant,
      category: item.category,
      ...(typeof item.categoryId === 'string' && item.categoryId.trim()
        ? { categoryId: item.categoryId }
        : {}),
      date: item.date,
      paymentMethod: item.paymentMethod as PaymentMethod,
      valueScore: item.type === 'expense' ? score : null,
      isRecurringBill: item.type === 'expense' ? item.isRecurringBill : false,
      ...(typeof item.recurringBillId === 'string' && item.recurringBillId.trim()
        ? { recurringBillId: item.recurringBillId }
        : {}),
      ...(typeof item.recurringCycleKey === 'string' && item.recurringCycleKey.trim()
        ? { recurringCycleKey: item.recurringCycleKey }
        : {}),
      createdAt: asTimestamp(item.createdAt, nowTs),
      updatedAt: asTimestamp(item.updatedAt, nowTs),
    });
  }

  // Goals
  const goals: GoalRecord[] = [];
  for (let i = 0; i < (data.goals as unknown[]).length; i++) {
    const item = (data.goals as unknown[])[i];
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.title !== 'string') {
      return { valid: false, error: `Goal #${i + 1} is invalid.` };
    }
    if (
      !isSafeNonNegInt(item.savedPaise) ||
      !isSafePosInt(item.targetPaise) ||
      !isSafeNonNegInt(item.monthlyTargetPaise)
    ) {
      return { valid: false, error: `Goal "${item.title || item.id}" has invalid paise amounts.` };
    }
    const contributions: GoalContribution[] = [];
    if (Array.isArray(item.contributions)) {
      for (const c of item.contributions) {
        if (
          !isRecord(c) ||
          typeof c.id !== 'string' ||
          !c.id.trim() ||
          !isSafePosInt(c.amountPaise) ||
          !isValidIsoDate(c.date)
        ) {
          return {
            valid: false,
            error: `Goal "${item.title || item.id}" contains an invalid contribution entry.`,
          };
        }
        contributions.push({
          id: c.id,
          amountPaise: asPaise(c.amountPaise),
          date: c.date,
          ...(typeof c.note === 'string' && c.note.trim() ? { note: c.note.trim() } : {}),
          createdAt: asTimestamp(c.createdAt, nowTs),
          updatedAt: asTimestamp(c.updatedAt, nowTs),
        });
      }
    }

    const openingSavedPaise =
      item.openingSavedPaise !== undefined && isSafeNonNegInt(item.openingSavedPaise)
        ? asPaise(item.openingSavedPaise)
        : undefined;

    goals.push({
      id: item.id,
      title: item.title,
      ...(openingSavedPaise !== undefined ? { openingSavedPaise } : {}),
      savedPaise: asPaise(item.savedPaise),
      targetPaise: asPaise(item.targetPaise),
      monthlyTargetPaise: asPaise(item.monthlyTargetPaise),
      tone: item.tone === 'secondary' ? 'secondary' : 'primary',
      contributions,
      completedAt:
        typeof item.completedAt === 'number' && Number.isFinite(item.completedAt)
          ? Math.trunc(item.completedAt)
          : null,
      createdAt: asTimestamp(item.createdAt, nowTs),
      updatedAt: asTimestamp(item.updatedAt, nowTs),
    });
  }

  // Recurring bills
  const recurringBills: RecurringBill[] = [];
  for (let i = 0; i < (data.recurringBills as unknown[]).length; i++) {
    const item = (data.recurringBills as unknown[])[i];
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.name !== 'string' ||
      typeof item.category !== 'string'
    ) {
      return { valid: false, error: `Recurring bill #${i + 1} is invalid.` };
    }
    if (!isSafePosInt(item.amountPaise)) {
      return { valid: false, error: `Recurring bill "${item.name}" has an invalid amount.` };
    }
    if (!VALID_FREQUENCIES.has(item.frequency as RecurrenceFrequency)) {
      return { valid: false, error: `Recurring bill "${item.name}" has an invalid frequency.` };
    }
    if (!isValidIsoDate(item.dueDate)) {
      return { valid: false, error: `Recurring bill "${item.name}" has an invalid due date.` };
    }
    if (
      typeof item.anchorDay !== 'number' ||
      !Number.isSafeInteger(item.anchorDay) ||
      item.anchorDay < 1 ||
      item.anchorDay > 31
    ) {
      return { valid: false, error: `Recurring bill "${item.name}" has an invalid anchor day.` };
    }
    if (typeof item.active !== 'boolean') {
      return { valid: false, error: `Recurring bill "${item.name}" is missing active flag.` };
    }

    const history: BillPaymentEntry[] = [];
    if (Array.isArray(item.paymentHistory)) {
      for (const h of item.paymentHistory) {
        if (
          !isRecord(h) ||
          typeof h.transactionId !== 'string' ||
          typeof h.occurrenceKey !== 'string' ||
          !isValidIsoDate(h.paidDate) ||
          !isValidIsoDate(h.previousDueDate) ||
          !isSafePosInt(h.amountPaise)
        ) {
          return {
            valid: false,
            error: `Recurring bill "${item.name}" contains an invalid payment history entry.`,
          };
        }
        history.push({
          transactionId: h.transactionId,
          occurrenceKey: h.occurrenceKey,
          previousDueDate: h.previousDueDate,
          paidDate: h.paidDate,
          amountPaise: asPaise(h.amountPaise),
        });
      }
    }

    recurringBills.push({
      id: item.id,
      name: item.name,
      amountPaise: asPaise(item.amountPaise),
      category: item.category,
      ...(typeof item.categoryId === 'string' && item.categoryId.trim()
        ? { categoryId: item.categoryId }
        : {}),
      frequency: item.frequency as RecurrenceFrequency,
      anchorDay: item.anchorDay,
      dueDate: item.dueDate,
      active: item.active,
      lastPaidCycleKey: typeof item.lastPaidCycleKey === 'string' ? item.lastPaidCycleKey : null,
      lastPaidDate: typeof item.lastPaidDate === 'string' ? item.lastPaidDate : null,
      lastPaidTransactionId:
        typeof item.lastPaidTransactionId === 'string' ? item.lastPaidTransactionId : null,
      paymentHistory: history,
      createdAt: asTimestamp(item.createdAt, nowTs),
      updatedAt: asTimestamp(item.updatedAt, nowTs),
    });
  }

  // Categories
  const categories: CategoryRecord[] = [];
  for (let i = 0; i < (data.categories as unknown[]).length; i++) {
    const item = (data.categories as unknown[])[i];
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.name !== 'string' ||
      !item.name.trim()
    ) {
      return { valid: false, error: `Category #${i + 1} is invalid.` };
    }
    if (!VALID_CAT_TYPES.has(item.type as CategoryType)) {
      return { valid: false, error: `Category "${item.name}" has an invalid type.` };
    }
    categories.push({
      id: item.id,
      type: item.type as CategoryType,
      name: item.name,
      iconKey: VALID_ICON_KEYS.has(item.iconKey as CategoryIconKey)
        ? (item.iconKey as CategoryIconKey)
        : 'tag',
      accent: VALID_ACCENTS.has(item.accent as CategoryAccent)
        ? (item.accent as CategoryAccent)
        : 'neutral',
      hidden: Boolean(item.hidden),
      order: typeof item.order === 'number' && Number.isFinite(item.order) ? item.order : i,
      isDefault: Boolean(item.isDefault),
      createdAt: asTimestamp(item.createdAt, nowTs),
      updatedAt: asTimestamp(item.updatedAt, nowTs),
    });
  }

  // Category Budgets
  const categoryBudgets: CategoryBudgetRecord[] = [];
  for (let i = 0; i < (data.categoryBudgets as unknown[]).length; i++) {
    const item = (data.categoryBudgets as unknown[])[i];
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.categoryId !== 'string' ||
      typeof item.categoryName !== 'string'
    ) {
      return { valid: false, error: `Category budget #${i + 1} is invalid.` };
    }
    if (!isSafePosInt(item.limitPaise)) {
      return {
        valid: false,
        error: `Category budget "${item.categoryName}" has an invalid limit amount.`,
      };
    }
    if (!VALID_BUDGET_PERIODS.has(item.period as CategoryBudgetPeriod)) {
      return {
        valid: false,
        error: `Category budget "${item.categoryName}" has an invalid period.`,
      };
    }
    categoryBudgets.push({
      id: item.id,
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      limitPaise: asPaise(item.limitPaise),
      period: item.period as CategoryBudgetPeriod,
      createdAt: asTimestamp(item.createdAt, nowTs),
      updatedAt: asTimestamp(item.updatedAt, nowTs),
    });
  }

  // Reminders (optional for backward compatibility with older backups exported before schema v7)
  const reminders: ReminderRecord[] = [];
  if (data.reminders !== undefined) {
    if (!Array.isArray(data.reminders)) {
      return { valid: false, error: 'Backup has an invalid "reminders" list.' };
    }
    const billIds = new Set(recurringBills.map((b) => b.id));
    for (let i = 0; i < data.reminders.length; i++) {
      const item = data.reminders[i];
      if (!isRecord(item) || typeof item.id !== 'string' || !item.id.trim()) {
        return { valid: false, error: `Reminder #${i + 1} is missing a valid id.` };
      }
      if (!VALID_REMINDER_KINDS.has(item.kind as ReminderKind)) {
        return { valid: false, error: `Reminder "${item.id}" has an invalid type.` };
      }
      if (typeof item.title !== 'string' || !item.title.trim()) {
        return { valid: false, error: `Reminder "${item.id}" is missing a title.` };
      }
      if (!VALID_REMINDER_SCHEDULES.has(item.schedule as ReminderSchedule)) {
        return { valid: false, error: `Reminder "${item.title}" has an invalid schedule.` };
      }
      if (typeof item.startDate !== 'string' || !isValidIsoDate(item.startDate)) {
        return { valid: false, error: `Reminder "${item.title}" has an invalid start date.` };
      }
      if (typeof item.timeOfDay !== 'string' || !isValidReminderTime(item.timeOfDay)) {
        return { valid: false, error: `Reminder "${item.title}" has an invalid time (expected HH:MM).` };
      }
      if (typeof item.enabled !== 'boolean') {
        return { valid: false, error: `Reminder "${item.title}" is missing an enabled flag.` };
      }
      const kind = item.kind as ReminderKind;
      let linkedBillId: string | undefined;
      let advanceDays: number | undefined;
      if (kind === 'bill') {
        if (typeof item.linkedBillId !== 'string' || !item.linkedBillId.trim()) {
          return { valid: false, error: `Bill reminder "${item.title}" is missing its linked bill id.` };
        }
        if (!billIds.has(item.linkedBillId)) {
          return {
            valid: false,
            error: `Bill reminder "${item.title}" references missing recurring bill "${item.linkedBillId}".`,
          };
        }
        linkedBillId = item.linkedBillId;
        if (item.advanceDays !== undefined) {
          if (
            typeof item.advanceDays !== 'number' ||
            !Number.isSafeInteger(item.advanceDays) ||
            item.advanceDays < 0 ||
            item.advanceDays > 30
          ) {
            return { valid: false, error: `Bill reminder "${item.title}" has invalid advance days (0–30).` };
          }
          advanceDays = item.advanceDays;
        }
      }
      let dayOfMonth: number | undefined;
      if (item.dayOfMonth !== undefined) {
        if (
          typeof item.dayOfMonth !== 'number' ||
          !Number.isSafeInteger(item.dayOfMonth) ||
          item.dayOfMonth < 1 ||
          item.dayOfMonth > 31
        ) {
          return { valid: false, error: `Reminder "${item.title}" has invalid day of month (1–31).` };
        }
        dayOfMonth = item.dayOfMonth;
      }
      let dayOfWeek: number | undefined;
      if (item.dayOfWeek !== undefined) {
        if (
          typeof item.dayOfWeek !== 'number' ||
          !Number.isSafeInteger(item.dayOfWeek) ||
          item.dayOfWeek < 0 ||
          item.dayOfWeek > 6
        ) {
          return { valid: false, error: `Reminder "${item.title}" has invalid day of week (0–6).` };
        }
        dayOfWeek = item.dayOfWeek;
      }
      reminders.push({
        id: item.id,
        kind,
        title: item.title,
        note: typeof item.note === 'string' && item.note.trim() ? item.note : undefined,
        linkedBillId,
        advanceDays,
        schedule: item.schedule as ReminderSchedule,
        startDate: item.startDate,
        timeOfDay: item.timeOfDay,
        dayOfMonth,
        dayOfWeek,
        enabled: item.enabled,
        createdAt: asTimestamp(item.createdAt, nowTs),
        updatedAt: asTimestamp(item.updatedAt, nowTs),
      });
    }
  }

  // Custom Presets
  const customPresets: CustomizationPreset[] = [];
  for (let i = 0; i < (data.customPresets as unknown[]).length; i++) {
    const item = (data.customPresets as unknown[])[i];
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') {
      return { valid: false, error: `Custom preset #${i + 1} is invalid.` };
    }
    customPresets.push({
      id: item.id,
      name: item.name,
      description: typeof item.description === 'string' ? item.description : 'Saved custom preset',
      builtIn: false,
      settings: normalizeCustomization(item.settings),
      createdAt: asTimestamp(item.createdAt, nowTs),
    });
  }

  if (typeof data.onboardingComplete !== 'boolean') {
    return { valid: false, error: 'Backup is missing onboarding completion state.' };
  }

  const payload: CashDriftBackupPayload = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: parsed.exportedAt,
    dbSchemaVersion,
    data: {
      profile,
      transactions,
      goals,
      recurringBills,
      categories,
      categoryBudgets,
      reminders,
      customization: normalizeCustomization(data.customization),
      customPresets,
      onboardingComplete: data.onboardingComplete,
    },
  };

  return {
    valid: true,
    payload,
    summary: summarizeBackup(payload),
  };
}

/** Exact integer-paise to decimal INR string (e.g. 124050 -> "1240.50") without floating-point math */
export function formatPaiseForCsv(paise: Paise): string {
  const negative = paise < 0;
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.trunc(abs / 100);
  const rem = String(abs % 100).padStart(2, '0');
  return `${negative ? '-' : ''}${rupees}.${rem}`;
}

function csvCell(raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  let s = String(raw);
  // Prevent CSV formula injection when opened in spreadsheet software
  if (typeof raw === 'string' && /^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportTransactionsCsv(
  transactions: readonly TransactionRecord[],
  categories: readonly CategoryRecord[]
): string {
  const header = [
    'id',
    'date',
    'type',
    'merchant',
    'category',
    'categoryId',
    'amountINR',
    'amountPaise',
    'paymentMethod',
    'valueScore',
    'isRecurringBill',
    'recurringBillId',
    'recurringCycleKey',
  ].join(',');

  const rows = transactions.map((tx) => {
    const resolved = resolveCategoryForTransaction(
      categories,
      tx.type,
      tx.category,
      tx.categoryId
    );
    return [
      csvCell(tx.id),
      csvCell(tx.date),
      csvCell(tx.type),
      csvCell(tx.merchant),
      csvCell(resolved.name),
      csvCell(tx.categoryId ?? ''),
      csvCell(formatPaiseForCsv(tx.amountPaise)),
      csvCell(tx.amountPaise),
      csvCell(tx.paymentMethod),
      csvCell(tx.valueScore ?? ''),
      csvCell(tx.isRecurringBill),
      csvCell(tx.recurringBillId ?? ''),
      csvCell(tx.recurringCycleKey ?? ''),
    ].join(',');
  });

  return [header, ...rows].join('\n');
}
