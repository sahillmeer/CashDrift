/**
 * CashDrift — Pure Local Reminders Engine
 * Zero DOM/Android/network dependencies — independently unit-testable.
 *
 * Guarantees:
 * - Reminders NEVER auto-create transactions or mark recurring bills paid.
 * - Handles monthly dates that don't exist in every month (e.g. 31st -> Feb 28/29, Apr 30).
 * - Generates deterministic 31-bit Android requestCodes to prevent duplicate alarms.
 * - Formats clear, calm human descriptions using integer-paise INR amounts.
 */

import { formatPaise } from './money.ts';
import { advanceDueDate, type RecurrenceFrequency, type RecurringBill } from './recurring.ts';

export type ReminderKind = 'custom' | 'bill';
export type ReminderSchedule = 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface ReminderRecord {
  id: string;
  kind: ReminderKind;
  title: string;
  note?: string;
  linkedBillId?: string;
  /** Days before a linked bill's due date (0 = on due date, 1 = 1 day before, etc.) */
  advanceDays?: number;
  schedule: ReminderSchedule;
  /** Anchor ISO date YYYY-MM-DD */
  startDate: string;
  /** 24-hour local wall-clock time "HH:MM" */
  timeOfDay: string;
  /** Preserved desired day-of-month (1..31) for monthly reminders */
  dayOfMonth?: number;
  /** 0 = Sunday .. 6 = Saturday for weekly reminders */
  dayOfWeek?: number;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ReminderOccurrence {
  triggerAtMs: number;
  isoDate: string;
  timeOfDay: string;
  wasClamped: boolean;
  linkedBill: RecurringBill | null;
}

export interface ScheduledReminderPayload {
  id: string;
  requestCode: number;
  kind: ReminderKind;
  title: string;
  body: string;
  triggerAtMs: number;
  schedule: ReminderSchedule;
  timeOfDay: string;
  startDate: string;
  dayOfMonth: number;
  dayOfWeek: number;
  advanceDays: number;
  linkedBillId: string;
  linkedBillFrequency: RecurrenceFrequency | '';
  linkedBillDueDate: string;
  linkedBillAnchorDay: number;
  route: 'bills' | 'reminders';
  targetId: string;
}

export const ADVANCE_DAY_OPTIONS = [
  { value: 0, label: 'On due date' },
  { value: 1, label: '1 day before' },
  { value: 2, label: '2 days before' },
  { value: 3, label: '3 days before' },
  { value: 7, label: '1 week before' },
] as const;

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidReminderTime(timeOfDay: string): boolean {
  return TIME_RE.test(timeOfDay.trim());
}

export function isValidIsoDate(iso: string): boolean {
  const m = ISO_DATE_RE.exec(iso);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

export function clampDayToMonth(year: number, month1: number, desiredDay: number): number {
  const maxDay = daysInMonth(year, month1);
  return Math.max(1, Math.min(desiredDay, maxDay));
}

export function isMonthlyDayClamped(year: number, month1: number, desiredDay: number): boolean {
  return desiredDay > daysInMonth(year, month1);
}

function toIsoDate(year: number, month1: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseIsoDateParts(iso: string): { year: number; month1: number; day: number } {
  const m = ISO_DATE_RE.exec(iso);
  if (!m) return { year: 2026, month1: 1, day: 1 };
  return { year: Number(m[1]), month1: Number(m[2]), day: Number(m[3]) };
}

export function parseTimeParts(timeOfDay: string): { hour: number; minute: number } {
  const m = TIME_RE.exec(timeOfDay.trim());
  if (!m) return { hour: 9, minute: 0 };
  return { hour: Number(m[1]), minute: Number(m[2]) };
}

export function addDaysToIsoDate(iso: string, deltaDays: number): string {
  const { year, month1, day } = parseIsoDateParts(iso);
  const dt = new Date(Date.UTC(year, month1 - 1, day + deltaDays));
  return toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function getIsoWeekday(iso: string): number {
  const { year, month1, day } = parseIsoDateParts(iso);
  return new Date(Date.UTC(year, month1 - 1, day)).getUTCDay();
}

/** Build local epoch-ms timestamp for an ISO date and HH:MM wall-clock time */
export function localDateTimeMs(isoDate: string, timeOfDay: string): number {
  const { year, month1, day } = parseIsoDateParts(isoDate);
  const { hour, minute } = parseTimeParts(timeOfDay);
  return new Date(year, month1 - 1, day, hour, minute, 0, 0).getTime();
}

export function ordinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function formatTime12h(timeOfDay: string): string {
  const { hour, minute } = parseTimeParts(timeOfDay);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/**
 * Deterministic positive 31-bit integer request code from reminder ID.
 * Prevents duplicate PendingIntent scheduling on Android.
 */
export function deriveReminderRequestCode(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const positive = hash & 0x7fffffff;
  return positive === 0 ? 1 : positive;
}

/**
 * Compute next upcoming occurrence for a custom or bill-linked reminder.
 * Returns null if disabled, one-time already passed, or linked bill is missing/paused.
 */
export function getNextReminderOccurrence(
  reminder: ReminderRecord,
  bills: readonly RecurringBill[],
  nowMs: number
): ReminderOccurrence | null {
  if (!reminder.enabled) return null;

  const { hour, minute } = parseTimeParts(reminder.timeOfDay);

  if (reminder.kind === 'bill') {
    const bill = bills.find((b) => b.id === reminder.linkedBillId);
    if (!bill || !bill.active) return null;

    const advance = Math.max(0, Math.min(30, reminder.advanceDays ?? 0));
    let dueCursor = bill.dueDate;
    const anchorDay = bill.anchorDay ?? parseIsoDateParts(bill.dueDate).day;

    for (let guard = 0; guard < 120; guard++) {
      const remindDate = addDaysToIsoDate(dueCursor, -advance);
      const triggerMs = localDateTimeMs(remindDate, reminder.timeOfDay);
      if (triggerMs > nowMs) {
        const dueParts = parseIsoDateParts(dueCursor);
        const clamped =
          (bill.frequency === 'monthly' || bill.frequency === 'yearly') &&
          isMonthlyDayClamped(dueParts.year, dueParts.month1, anchorDay);
        return {
          triggerAtMs: triggerMs,
          isoDate: remindDate,
          timeOfDay: reminder.timeOfDay,
          wasClamped: clamped,
          linkedBill: bill,
        };
      }
      dueCursor = advanceDueDate(dueCursor, bill.frequency, anchorDay);
    }
    return null;
  }

  const now = new Date(nowMs);
  const anchorParts = parseIsoDateParts(reminder.startDate);

  if (reminder.schedule === 'once') {
    const triggerMs = localDateTimeMs(reminder.startDate, reminder.timeOfDay);
    if (triggerMs <= nowMs) return null;
    return {
      triggerAtMs: triggerMs,
      isoDate: reminder.startDate,
      timeOfDay: reminder.timeOfDay,
      wasClamped: false,
      linkedBill: null,
    };
  }

  if (reminder.schedule === 'daily') {
    const startMs = localDateTimeMs(reminder.startDate, reminder.timeOfDay);
    if (startMs > nowMs) {
      return {
        triggerAtMs: startMs,
        isoDate: reminder.startDate,
        timeOfDay: reminder.timeOfDay,
        wasClamped: false,
        linkedBill: null,
      };
    }
    const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
    if (candidate.getTime() <= nowMs) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return {
      triggerAtMs: candidate.getTime(),
      isoDate: toIsoDate(candidate.getFullYear(), candidate.getMonth() + 1, candidate.getDate()),
      timeOfDay: reminder.timeOfDay,
      wasClamped: false,
      linkedBill: null,
    };
  }

  if (reminder.schedule === 'weekly') {
    const targetDow =
      reminder.dayOfWeek !== undefined ? reminder.dayOfWeek : getIsoWeekday(reminder.startDate);
    const startMs = localDateTimeMs(reminder.startDate, reminder.timeOfDay);
    if (startMs > nowMs && getIsoWeekday(reminder.startDate) === targetDow) {
      return {
        triggerAtMs: startMs,
        isoDate: reminder.startDate,
        timeOfDay: reminder.timeOfDay,
        wasClamped: false,
        linkedBill: null,
      };
    }
    const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
    const delta = (targetDow - candidate.getDay() + 7) % 7;
    candidate.setDate(candidate.getDate() + delta);
    if (candidate.getTime() <= nowMs) {
      candidate.setDate(candidate.getDate() + 7);
    }
    return {
      triggerAtMs: candidate.getTime(),
      isoDate: toIsoDate(candidate.getFullYear(), candidate.getMonth() + 1, candidate.getDate()),
      timeOfDay: reminder.timeOfDay,
      wasClamped: false,
      linkedBill: null,
    };
  }

  if (reminder.schedule === 'yearly') {
    const desiredDay = Math.max(1, Math.min(31, reminder.dayOfMonth ?? anchorParts.day));
    const anchorMonth1 = anchorParts.month1;
    let year = Math.max(now.getFullYear(), anchorParts.year);
    for (let i = 0; i < 16; i++) {
      const clampedDay = clampDayToMonth(year, anchorMonth1, desiredDay);
      const iso = toIsoDate(year, anchorMonth1, clampedDay);
      const triggerMs = localDateTimeMs(iso, reminder.timeOfDay);
      if (triggerMs > nowMs) {
        return {
          triggerAtMs: triggerMs,
          isoDate: iso,
          timeOfDay: reminder.timeOfDay,
          wasClamped: isMonthlyDayClamped(year, anchorMonth1, desiredDay),
          linkedBill: null,
        };
      }
      year += 1;
    }
    return null;
  }

  // Monthly — preserve desired day-of-month across shorter months (e.g. 31st -> Feb 28/29 -> Mar 31)
  const desiredDay = Math.max(1, Math.min(31, reminder.dayOfMonth ?? anchorParts.day));
  let year = Math.max(now.getFullYear(), anchorParts.year);
  let month1 =
    year === anchorParts.year
      ? Math.max(now.getMonth() + 1, anchorParts.month1)
      : now.getMonth() + 1;

  for (let i = 0; i < 36; i++) {
    const clampedDay = clampDayToMonth(year, month1, desiredDay);
    const iso = toIsoDate(year, month1, clampedDay);
    const triggerMs = localDateTimeMs(iso, reminder.timeOfDay);
    if (triggerMs > nowMs) {
      return {
        triggerAtMs: triggerMs,
        isoDate: iso,
        timeOfDay: reminder.timeOfDay,
        wasClamped: isMonthlyDayClamped(year, month1, desiredDay),
        linkedBill: null,
      };
    }
    month1 += 1;
    if (month1 > 12) {
      month1 = 1;
      year += 1;
    }
  }
  return null;
}

export function buildReminderSummaryLine(
  reminder: ReminderRecord,
  linkedBill: RecurringBill | null
): string {
  const timeLabel = formatTime12h(reminder.timeOfDay);

  if (reminder.kind === 'bill' && linkedBill) {
    const amt = formatPaise(linkedBill.amountPaise, { showSymbol: true });
    const advance = reminder.advanceDays ?? 0;
    const timing =
      advance === 0
        ? `Due day at ${timeLabel}`
        : `${advance} day${advance === 1 ? '' : 's'} before at ${timeLabel}`;
    if (linkedBill.frequency === 'monthly') {
      const day = linkedBill.anchorDay ?? parseIsoDateParts(linkedBill.dueDate).day;
      return `${amt} · ${ordinalDay(day)} of every month · ${timing}`;
    }
    if (linkedBill.frequency === 'weekly') {
      const dow = getIsoWeekday(linkedBill.dueDate);
      return `${amt} · Every ${WEEKDAY_NAMES[dow]} · ${timing}`;
    }
    return `${amt} · Yearly · ${timing}`;
  }

  if (reminder.schedule === 'daily') return `Every day at ${timeLabel}`;
  if (reminder.schedule === 'weekly') {
    const dow = reminder.dayOfWeek ?? getIsoWeekday(reminder.startDate);
    return `Every ${WEEKDAY_NAMES[dow]} at ${timeLabel}`;
  }
  if (reminder.schedule === 'monthly') {
    const day = reminder.dayOfMonth ?? parseIsoDateParts(reminder.startDate).day;
    return `${ordinalDay(day)} of every month at ${timeLabel}`;
  }
  if (reminder.schedule === 'yearly') {
    const { month1, day: anchorDay } = parseIsoDateParts(reminder.startDate);
    const day = reminder.dayOfMonth ?? anchorDay;
    return `Every year on ${ordinalDay(day)} of month ${month1} at ${timeLabel}`;
  }
  return `Once on ${reminder.startDate} at ${timeLabel}`;
}

export function buildNativeReminderPayloads(
  reminders: readonly ReminderRecord[],
  bills: readonly RecurringBill[],
  nowMs: number
): ScheduledReminderPayload[] {
  const out: ScheduledReminderPayload[] = [];
  const seenCodes = new Set<number>();

  for (const r of reminders) {
    if (!r.enabled) continue;
    const occ = getNextReminderOccurrence(r, bills, nowMs);
    if (!occ) continue;

    let requestCode = deriveReminderRequestCode(r.id);
    while (seenCodes.has(requestCode)) {
      requestCode = ((requestCode + 1) & 0x7fffffff) || 1;
    }
    seenCodes.add(requestCode);

    const bill = occ.linkedBill;
    const body = bill
      ? `${formatPaise(bill.amountPaise, { showSymbol: true })}${
          r.advanceDays && r.advanceDays > 0
            ? ` · Due in ${r.advanceDays} day${r.advanceDays === 1 ? '' : 's'}`
            : ' · Due today'
        }${r.note ? ` · ${r.note}` : ''}`
      : r.note?.trim() || 'Open CashDrift to review.';

    const effectiveSchedule: ReminderSchedule = bill ? bill.frequency : r.schedule;
    const effectiveAnchorDay = bill
      ? bill.anchorDay ?? parseIsoDateParts(bill.dueDate).day
      : r.dayOfMonth ?? parseIsoDateParts(r.startDate).day;

    out.push({
      id: r.id,
      requestCode,
      kind: r.kind,
      title: r.title.trim() || (bill ? `Pay ${bill.name}` : 'CashDrift reminder'),
      body,
      triggerAtMs: occ.triggerAtMs,
      schedule: effectiveSchedule,
      timeOfDay: r.timeOfDay,
      startDate: r.startDate,
      dayOfMonth: effectiveAnchorDay,
      dayOfWeek: bill ? getIsoWeekday(bill.dueDate) : r.dayOfWeek ?? getIsoWeekday(r.startDate),
      advanceDays: r.advanceDays ?? 0,
      linkedBillId: bill?.id ?? '',
      linkedBillFrequency: bill?.frequency ?? '',
      linkedBillDueDate: bill?.dueDate ?? '',
      linkedBillAnchorDay: bill ? effectiveAnchorDay : 0,
      route: bill ? 'bills' : 'reminders',
      targetId: bill ? bill.id : r.id,
    });
  }

  return out.sort((a, b) => a.triggerAtMs - b.triggerAtMs);
}
