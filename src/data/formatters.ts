import { calculateTimeCost } from '@/finance/calculations';
import { resolveCategoryForTransaction, type CategoryRecord } from '@/finance/categories';
import {
  offsetLocalDate,
  type BudgetProfile,
  type DateFormatPreference,
  type TransactionRecord,
} from '@/finance/models';
import { formatPaise } from '@/finance/money';
import type { TransactionRowItem } from '@/components/TransactionRow/TransactionRow';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatShortDay(dateStr: string, fmt: DateFormatPreference = 'd-mmm'): string {
  const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return dateStr;
  const mon = MONTHS[m - 1] ?? '';
  if (fmt === 'dd-mm-yyyy') {
    return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  }
  if (fmt === 'mmm-d') {
    return `${mon} ${d}`;
  }
  return `${d} ${mon}`;
}

export function formatFriendlyDate(
  dateStr: string,
  todayDate: string,
  fmt: DateFormatPreference = 'd-mmm'
): string {
  if (dateStr === todayDate) return `Today · ${formatShortDay(dateStr, fmt)}`;
  if (dateStr === offsetLocalDate(todayDate, -1)) return `Yesterday · ${formatShortDay(dateStr, fmt)}`;
  return formatShortDay(dateStr, fmt);
}

export function formatMonthHeading(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map((n) => Number.parseInt(n, 10));
  const names = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return `${names[(m ?? 1) - 1] ?? ''} ${y ?? ''}`.trim();
}

export function toTransactionRowItem(
  tx: TransactionRecord,
  profile: BudgetProfile,
  totalDaysInMonth: number,
  todayDate: string,
  categories?: readonly CategoryRecord[]
): TransactionRowItem {
  const isIncome = tx.type === 'income';
  const resolved = categories
    ? resolveCategoryForTransaction(categories, tx.type, tx.category, tx.categoryId)
    : {
        name: tx.category,
        iconKey: (isIncome ? 'wallet' : 'tag') as TransactionRowItem['iconKey'],
        accent: (isIncome ? 'secondary' : 'primary') as TransactionRowItem['iconTone'],
      };

  const timeCost = isIncome
    ? 'Credit received'
    : tx.isRecurringBill
      ? 'Recurring bill'
      : calculateTimeCost(tx.amountPaise, profile, totalDaysInMonth).fullLabel;

  const datePart =
    tx.date === todayDate
      ? 'Today'
      : tx.date === offsetLocalDate(todayDate, -1)
        ? 'Yesterday'
        : formatShortDay(tx.date, profile.dateFormat ?? 'd-mmm');

  return {
    id: tx.id,
    merchant: tx.merchant,
    meta: `${datePart} · ${resolved.name} · ${tx.paymentMethod.toUpperCase()}`,
    amount: formatPaise(tx.amountPaise),
    sign: isIncome ? '+' : '−',
    timeCost,
    score: tx.valueScore,
    iconKey: resolved.iconKey,
    iconTone: resolved.accent,
  };
}
