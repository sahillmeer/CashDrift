import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  IndianRupee,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  BottomSheet,
  Button,
  Chip,
  IconButton,
  SegmentedControl,
  Surface,
  TextField,
} from '@/components';
import { getVisibleCategories } from '@/finance/categories';
import type { PaymentMethod } from '@/finance/models';
import { formatPaise, parseRupeeInputToPaise } from '@/finance/money';
import type { BillStatus, RecurrenceFrequency, RecurringBill } from '@/finance/recurring';
import { useRouter } from '@/navigation/RouterContext';
import { useFinance } from '@/state/FinanceContext';
import './RecurringBillsScreen.css';

const STATUS_LABEL: Record<BillStatus, string> = {
  overdue: 'Overdue',
  'due-today': 'Due today',
  upcoming: 'Upcoming',
  paid: 'Paid',
  paused: 'Paused',
};

const FREQ_LABEL: Record<RecurrenceFrequency, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

export function RecurringBillsScreen() {
  const { navigate } = useRouter();
  const {
    todayDate,
    profile,
    categories,
    evaluatedBills,
    billsCommitment,
    safeToSpend,
    addRecurringBill,
    updateRecurringBill,
    deleteRecurringBill,
    markBillPaid,
    undoBillPayment,
  } = useFinance();

  const visibleExpenseCats = getVisibleCategories(categories, 'expense');

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<RecurringBill | null>(null);
  const [name, setName] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<string>('Bills');
  const [categoryId, setCategoryId] = useState<string | undefined>('cat_exp_bills');
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const [dueDate, setDueDate] = useState(todayDate);
  const [active, setActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openCreate = () => {
    const def = visibleExpenseCats.find((c) => c.name === 'Bills') ?? visibleExpenseCats[0];
    setEditingBill(null);
    setName('');
    setAmountInput('');
    setCategory(def?.name ?? 'Bills');
    setCategoryId(def?.id);
    setFrequency('monthly');
    setDueDate(todayDate);
    setActive(true);
    setError(null);
    setConfirmDeleteId(null);
    setSheetOpen(true);
  };

  const openEdit = (bill: RecurringBill) => {
    setEditingBill(bill);
    setName(bill.name);
    setAmountInput(formatPaise(bill.amountPaise).replace(/,/g, ''));
    setCategory(bill.category);
    setCategoryId(bill.categoryId);
    setFrequency(bill.frequency);
    setDueDate(bill.dueDate);
    setActive(bill.active);
    setError(null);
    setConfirmDeleteId(null);
    setSheetOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const amountPaise = parseRupeeInputToPaise(amountInput);
    if (!name.trim()) {
      setError('Enter a bill name.');
      return;
    }
    if (!amountPaise || amountPaise <= 0) {
      setError('Enter a positive bill amount in ₹.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      setError('Choose a valid due date.');
      return;
    }

    if (editingBill) {
      const anchorDay = Number.parseInt(dueDate.split('-')[2] ?? '1', 10) || editingBill.anchorDay;
      await updateRecurringBill({
        ...editingBill,
        name: name.trim(),
        amountPaise,
        category,
        categoryId,
        frequency,
        dueDate,
        anchorDay,
        active,
      });
    } else {
      await addRecurringBill({
        name: name.trim(),
        amountPaise,
        category,
        categoryId,
        frequency,
        dueDate,
        active,
      });
    }
    setSheetOpen(false);
  };

  const handleMarkPaid = async (bill: RecurringBill, method: PaymentMethod = 'bank') => {
    const res = await markBillPaid(bill.id, todayDate, method);
    if (res.status === 'paid') {
      setNotice(`Marked "${bill.name}" paid and linked transaction — Safe-to-Spend was not double-counted.`);
    } else if (res.status === 'already-paid') {
      setNotice(`"${bill.name}" is already paid for this scheduled occurrence.`);
    }
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleUndoPayment = async (bill: RecurringBill, txId: string) => {
    const res = await undoBillPayment(bill.id, txId);
    if (res.status === 'undone') {
      setNotice(`Undid payment for "${bill.name}" — due date restored and linked transaction removed.`);
    }
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleDelete = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    await deleteRecurringBill(id);
    setConfirmDeleteId(null);
    setSheetOpen(false);
  };

  return (
    <div className="cd-bills-shell">
      <header className="cd-studio-topbar">
        <div className="cd-studio-topbar-inner">
          <div className="cd-studio-topbar-left">
            <IconButton
              label="Back to You"
              icon={<ArrowLeft />}
              variant="tonal"
              size="sm"
              onClick={() => navigate('you')}
            />
            <div>
              <h1 className="cd-studio-title">Recurring Bills</h1>
              <span className="cd-studio-subtitle">
                Cycle: {safeToSpend.cycleStartDate} → {safeToSpend.cycleEndDate}
              </span>
            </div>
          </div>
          <IconButton
            label="Add recurring bill"
            icon={<Plus />}
            variant="filled"
            size="sm"
            onClick={openCreate}
          />
        </div>
      </header>

      <main className="cd-studio-main">
        <Surface level="container" radius="xl" className="cd-bills-summary">
          <div className="cd-bills-stat">
            <span>Paid this cycle</span>
            <strong className="tabular-nums">
              {formatPaise(billsCommitment.paidBillsInCyclePaise, { showSymbol: true })}
            </strong>
          </div>
          <div className="cd-bills-stat">
            <span>Unpaid / Overdue</span>
            <strong className="tabular-nums">
              {formatPaise(billsCommitment.unpaidBillsInCyclePaise, { showSymbol: true })}
            </strong>
          </div>
          <div className="cd-bills-stat">
            <span>Protected total</span>
            <strong className="tabular-nums">
              {formatPaise(safeToSpend.fixedCommitmentsPaise, { showSymbol: true })}
            </strong>
          </div>
        </Surface>

        <p className="cd-studio-hint">
          Mode:{' '}
          <strong>
            {profile.fixedCommitmentMode === 'baseline-plus-bills'
              ? 'Legacy fixed reserve + tracked bills'
              : 'Max(baseline reserve, tracked bills)'}
          </strong>{' '}
          (baseline: {formatPaise(profile.fixedCommitmentsPaise, { showSymbol: true })}). Switchable inside You → Budget & Time-Cost profile.
        </p>

        {notice ? (
          <div className="cd-bills-notice" role="status">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{notice}</span>
          </div>
        ) : null}

        {evaluatedBills.length === 0 ? (
          <Surface level="low" bordered radius="xl" className="cd-goal-empty">
            <span className="cd-goal-empty-icon" aria-hidden="true">
              <CalendarClock size={22} />
            </span>
            <h3>No recurring bills yet</h3>
            <p>
              Track rent, Wi-Fi, subscriptions, or tuition so Safe-to-Spend protects them cleanly without double-counting.
            </p>
            <Button variant="primary" size="sm" leadingIcon={<Plus />} onClick={openCreate}>
              Add first bill
            </Button>
          </Surface>
        ) : (
          <div className="cd-bills-list">
            {evaluatedBills.map((item) => {
              const { bill, status, daysUntilDue, isPaidThisCycle, unpaidOccurrencesInCycle, latestUndoablePayment } = item;
              const dueCopy =
                status === 'paused'
                  ? 'Paused · not reserved'
                  : status === 'overdue'
                    ? `${Math.abs(daysUntilDue)}d overdue (${bill.dueDate})`
                    : status === 'due-today'
                      ? `Due today (${bill.dueDate})`
                      : `Next due in ${daysUntilDue}d (${bill.dueDate})`;

              return (
                <Surface key={bill.id} level="lowest" bordered radius="xl" className="cd-bill-card">
                  <div className="cd-bill-top">
                    <div className="cd-bill-meta">
                      <div className="cd-bill-title-row">
                        <strong>{bill.name}</strong>
                        <span className={`cd-bill-badge cd-bill-badge--${status}`}>
                          {status === 'overdue' ? <AlertCircle size={11} aria-hidden="true" /> : null}
                          {STATUS_LABEL[status]}
                        </span>
                        {isPaidThisCycle && status !== 'paid' ? (
                          <span className="cd-bill-badge cd-bill-badge--paid">Paid this cycle</span>
                        ) : null}
                      </div>
                      <span className="cd-bill-sub">
                        {FREQ_LABEL[bill.frequency]} · {bill.category} · {dueCopy}
                        {unpaidOccurrencesInCycle > 1 ? ` · ${unpaidOccurrencesInCycle}× in cycle` : ''}
                      </span>
                    </div>
                    <strong className="cd-bill-amt tabular-nums">
                      {formatPaise(bill.amountPaise, { showSymbol: true })}
                    </strong>
                  </div>

                  <div className="cd-bill-actions">
                    {bill.active && status !== 'paid' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        leadingIcon={<CheckCircle2 />}
                        onClick={() => handleMarkPaid(bill)}
                      >
                        Mark paid
                      </Button>
                    ) : null}
                    {latestUndoablePayment ? (
                      <Button
                        variant="outline"
                        size="sm"
                        leadingIcon={<RotateCcw />}
                        onClick={() => handleUndoPayment(bill, latestUndoablePayment.transactionId)}
                      >
                        Undo payment
                      </Button>
                    ) : null}
                    <IconButton
                      label={bill.active ? `Pause ${bill.name}` : `Resume ${bill.name}`}
                      icon={bill.active ? <Pause /> : <Play />}
                      size="sm"
                      variant="tonal"
                      onClick={() => updateRecurringBill({ ...bill, active: !bill.active })}
                    />
                    <IconButton
                      label={`Edit ${bill.name}`}
                      icon={<Pencil />}
                      size="sm"
                      variant="outlined"
                      onClick={() => openEdit(bill)}
                    />
                  </div>
                </Surface>
              );
            })}
          </div>
        )}
      </main>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingBill ? 'Edit Recurring Bill' : 'New Recurring Bill'}
        subtitle="Stored locally in IndexedDB · protects Safe-to-Spend"
        footer={
          editingBill ? (
            <>
              <Button
                variant={confirmDeleteId === editingBill.id ? 'secondary' : 'outline'}
                leadingIcon={<Trash2 />}
                onClick={() => handleDelete(editingBill.id)}
                fullWidth
              >
                {confirmDeleteId === editingBill.id ? 'Confirm Delete' : 'Delete'}
              </Button>
              <Button variant="primary" type="submit" form="cd-bill-form" fullWidth>
                Save Bill
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setSheetOpen(false)} fullWidth>
                Cancel
              </Button>
              <Button variant="primary" type="submit" form="cd-bill-form" fullWidth>
                Add Bill
              </Button>
            </>
          )
        }
      >
        <form id="cd-bill-form" className="cd-qa-form" onSubmit={handleSave} noValidate>
          <TextField
            label="Bill name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Apartment Rent, Broadband"
          />
          <TextField
            label="Amount (INR)"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            inputMode="decimal"
            leading={<IndianRupee />}
            placeholder="999"
          />
          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Recurrence</span>
            <SegmentedControl<RecurrenceFrequency>
              ariaLabel="Recurrence frequency"
              value={frequency}
              onChange={setFrequency}
              fullWidth
              options={[
                { value: 'weekly', label: 'Weekly' },
                { value: 'monthly', label: 'Monthly' },
                { value: 'yearly', label: 'Yearly' },
              ]}
            />
          </div>
          <TextField
            label="Next due date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Category</span>
            <div className="cd-qa-chip-wrap">
              {visibleExpenseCats.map((cat) => (
                <Chip
                  key={cat.id}
                  tone={cat.accent}
                  selected={categoryId === cat.id || category === cat.name}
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
          <div className="cd-qa-field-group">
            <Chip tone="secondary" selected={active} onClick={() => setActive((prev) => !prev)}>
              {active ? 'Active (reserves Safe-to-Spend)' : 'Paused (excluded from commitments)'}
            </Chip>
          </div>
          {error ? <p className="cd-qa-error" role="alert">{error}</p> : null}
        </form>
      </BottomSheet>
    </div>
  );
}
