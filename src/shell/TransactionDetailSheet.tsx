import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Clock, IndianRupee, Pencil, Repeat, Trash2 } from 'lucide-react';
import { Amount, BottomSheet, Button, Chip, IconButton, TextField, ValueScoreChips } from '@/components';
import { calculateTimeCost } from '@/finance/calculations';
import { getVisibleCategories, resolveCategoryForTransaction } from '@/finance/categories';
import {
  type PaymentMethod,
  type TransactionRecord,
  type ValueScore,
} from '@/finance/models';
import { formatPaise, parseRupeeInputToPaise } from '@/finance/money';
import { useFinance } from '@/state/FinanceContext';

const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'upi', label: 'UPI' },
  { id: 'card', label: 'Card' },
  { id: 'cash', label: 'Cash' },
  { id: 'bank', label: 'Bank' },
];

export interface TransactionDetailSheetProps {
  transaction: TransactionRecord | null;
  onClose: () => void;
}

export function TransactionDetailSheet({ transaction, onClose }: TransactionDetailSheetProps) {
  const {
    profile,
    categories,
    safeToSpend,
    updateTransaction,
    updateTransactionScore,
    deleteTransaction,
  } = useFinance();

  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [amountInput, setAmountInput] = useState('');
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState('Food');
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [valueScore, setValueScore] = useState<ValueScore | null>(null);
  const [isRecurringBill, setIsRecurringBill] = useState(false);

  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;

  useEffect(() => {
    if (!transaction) return;
    setEditing(false);
    setConfirmDelete(false);
    setError(null);
    setAmountInput(formatPaise(transaction.amountPaise).replace(/,/g, ''));
    setMerchant(transaction.merchant);
    setCategory(transaction.category);
    if (transaction.categoryId) {
      setCategoryId(transaction.categoryId);
    } else {
      const legacyMatch = categoriesRef.current.find(
        (c) =>
          c.type === transaction.type &&
          c.name.trim().toLowerCase() === transaction.category.trim().toLowerCase()
      );
      setCategoryId(legacyMatch?.id);
    }
    setDate(transaction.date);
    setPaymentMethod(transaction.paymentMethod);
    setValueScore(transaction.valueScore);
    setIsRecurringBill(transaction.isRecurringBill);
  }, [transaction]);

  const parsedPaise = useMemo(() => parseRupeeInputToPaise(amountInput), [amountInput]);
  const liveTimeCost = useMemo(() => {
    if (!transaction || transaction.type !== 'expense' || !parsedPaise || parsedPaise <= 0) return null;
    return calculateTimeCost(parsedPaise, profile, safeToSpend.totalDays).fullLabel;
  }, [transaction, parsedPaise, profile, safeToSpend.totalDays]);

  const visibleTypeCategories = useMemo(() => {
    if (!transaction) return [];
    return getVisibleCategories(categories, transaction.type);
  }, [categories, transaction]);

  const historicalCategoryInfo = useMemo(() => {
    if (!transaction) return null;
    const byId = transaction.categoryId
      ? categories.find((c) => c.id === transaction.categoryId)
      : undefined;
    if (byId && byId.hidden) {
      return {
        id: byId.id,
        name: byId.name,
        label: `${byId.name} (hidden)`,
        accent: byId.accent,
      };
    }
    const resolved = resolveCategoryForTransaction(
      categories,
      transaction.type,
      transaction.category,
      transaction.categoryId
    );
    if (!resolved.found) {
      return {
        id: transaction.categoryId,
        name: transaction.category,
        label: `${transaction.category} (removed)`,
        accent: 'neutral' as const,
      };
    }
    const legacyMatch = categories.find(
      (c) =>
        c.type === transaction.type &&
        c.name.trim().toLowerCase() === transaction.category.trim().toLowerCase()
    );
    if (legacyMatch && legacyMatch.hidden) {
      return {
        id: legacyMatch.id,
        name: legacyMatch.name,
        label: `${legacyMatch.name} (hidden)`,
        accent: legacyMatch.accent,
      };
    }
    return null;
  }, [categories, transaction]);

  if (!transaction) return null;

  const isExpense = transaction.type === 'expense';
  const resolvedHeaderCategory = resolveCategoryForTransaction(
    categories,
    transaction.type,
    transaction.category,
    transaction.categoryId
  );
  const staticTimeCost = isExpense
    ? calculateTimeCost(transaction.amountPaise, profile, safeToSpend.totalDays).fullLabel
    : 'Income credit';

  const handleScoreChange = async (next: ValueScore | null) => {
    try {
      setBusy(true);
      await updateTransactionScore(transaction.id, next);
      setValueScore(next);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!parsedPaise || parsedPaise <= 0) {
      setError('Enter a valid positive amount in ₹ (up to 2 decimals).');
      return;
    }
    if (!merchant.trim()) {
      setError('Description cannot be empty.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Choose a valid date.');
      return;
    }

    try {
      setBusy(true);
      setError(null);
      await updateTransaction({
        ...transaction,
        amountPaise: parsedPaise,
        merchant: merchant.trim(),
        category,
        categoryId,
        date,
        paymentMethod,
        valueScore: isExpense ? valueScore : null,
        isRecurringBill: isExpense ? isRecurringBill : false,
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save changes.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      setBusy(true);
      await deleteTransaction(transaction.id);
      setConfirmDelete(false);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open={Boolean(transaction)}
      onClose={() => {
        setEditing(false);
        setConfirmDelete(false);
        setError(null);
        onClose();
      }}
      title={editing ? 'Edit Entry' : transaction.merchant}
      subtitle={
        editing
          ? 'Updates local IndexedDB & recalculates summaries'
          : `${resolvedHeaderCategory.name}${resolvedHeaderCategory.found ? '' : ' (removed)'} · ${transaction.date} · ${transaction.paymentMethod.toUpperCase()}`
      }
      leadingAction={
        !editing ? (
          <IconButton
            label="Edit transaction details"
            icon={<Pencil />}
            variant="tonal"
            size="sm"
            onClick={() => {
              setConfirmDelete(false);
              setEditing(true);
            }}
          />
        ) : undefined
      }
      footer={
        editing ? (
          <>
            <Button variant="outline" onClick={() => setEditing(false)} fullWidth>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="cd-edit-tx-form"
              disabled={busy}
              fullWidth
            >
              {busy ? 'Saving…' : 'Save Changes'}
            </Button>
          </>
        ) : (
          <>
            <Button
              variant={confirmDelete ? 'secondary' : 'outline'}
              leadingIcon={<Trash2 />}
              disabled={busy}
              onClick={handleDelete}
              fullWidth
            >
              {confirmDelete ? 'Confirm Delete' : 'Delete'}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setConfirmDelete(false);
                onClose();
              }}
              fullWidth
            >
              Done
            </Button>
          </>
        )
      }
    >
      {editing ? (
        <form id="cd-edit-tx-form" className="cd-qa-form" onSubmit={handleSaveEdit} noValidate>
          <TextField
            label="Amount (INR)"
            value={amountInput}
            onChange={(e) => {
              setAmountInput(e.target.value);
              setError(null);
            }}
            inputMode="decimal"
            leading={<IndianRupee />}
          />

          {liveTimeCost ? (
            <div className="cd-qa-timecost" role="status" aria-live="polite">
              <Clock size={14} aria-hidden="true" />
              <span>
                Time-Cost: <strong>{liveTimeCost}</strong>
              </span>
            </div>
          ) : null}

          <TextField
            label={isExpense ? 'Merchant or description' : 'Source or description'}
            value={merchant}
            onChange={(e) => {
              setMerchant(e.target.value);
              setError(null);
            }}
          />

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Category</span>
            <div className="cd-qa-chip-wrap">
              {historicalCategoryInfo ? (
                <Chip
                  key={`hist_${historicalCategoryInfo.id ?? historicalCategoryInfo.name}`}
                  tone={historicalCategoryInfo.accent}
                  selected={
                    historicalCategoryInfo.id
                      ? categoryId === historicalCategoryInfo.id
                      : !categoryId && category === historicalCategoryInfo.name
                  }
                  onClick={() => {
                    setCategory(historicalCategoryInfo.name);
                    setCategoryId(historicalCategoryInfo.id);
                  }}
                >
                  {historicalCategoryInfo.label}
                </Chip>
              ) : null}
              {visibleTypeCategories.map((cat) => (
                <Chip
                  key={cat.id}
                  tone={cat.accent}
                  selected={categoryId === cat.id || (!categoryId && category === cat.name)}
                  onClick={() => {
                    setCategory(cat.name);
                    setCategoryId(cat.id);
                  }}
                >
                  {cat.name}
                </Chip>
              ))}
            </div>
          </div>

          <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Method</span>
            <div className="cd-qa-chip-wrap">
              {PAYMENT_METHODS.map((pm) => (
                <Chip
                  key={pm.id}
                  tone="neutral"
                  selected={paymentMethod === pm.id}
                  onClick={() => setPaymentMethod(pm.id)}
                >
                  {pm.label}
                </Chip>
              ))}
            </div>
          </div>

          {isExpense ? (
            <>
              <div className="cd-qa-field-group">
                <span className="cd-qa-field-lbl">Value Score (optional)</span>
                <ValueScoreChips value={valueScore} onChange={setValueScore} />
              </div>
              <div className="cd-qa-field-group">
                <Chip
                  tone="tertiary"
                  selected={isRecurringBill}
                  leadingIcon={<Repeat />}
                  onClick={() => setIsRecurringBill((prev) => !prev)}
                >
                  Recurring fixed bill (avoid double-counting)
                </Chip>
              </div>
            </>
          ) : null}

          {error ? (
            <p className="cd-qa-error" role="alert">
              {error}
            </p>
          ) : null}
        </form>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Amount
            value={formatPaise(transaction.amountPaise)}
            sign={isExpense ? '−' : '+'}
            size="lg"
            tone={isExpense ? 'expense' : 'positive'}
            timeCost={staticTimeCost}
          />

          {transaction.isRecurringBill ? (
            <div
              className="cd-qa-timecost"
              style={{
                backgroundColor: 'var(--primary-container)',
                color: 'var(--on-primary-container)',
              }}
            >
              <Clock size={14} aria-hidden="true" />
              <span>Marked as recurring bill — excluded from variable spend</span>
            </div>
          ) : null}

          {isExpense ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <span className="cd-qa-field-lbl">Value Score (tap again to clear)</span>
              <ValueScoreChips value={transaction.valueScore} onChange={handleScoreChange} />
            </div>
          ) : null}
        </div>
      )}
    </BottomSheet>
  );
}
