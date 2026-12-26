import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  BellOff,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Pencil,
  Plus,
  ShieldCheck,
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
import { formatPaise } from '@/finance/money';
import {
  ADVANCE_DAY_OPTIONS,
  buildReminderSummaryLine,
  formatTime12h,
  getIsoWeekday,
  getNextReminderOccurrence,
  isValidIsoDate,
  isValidReminderTime,
  parseIsoDateParts,
  WEEKDAY_NAMES,
  type ReminderKind,
  type ReminderRecord,
  type ReminderSchedule,
} from '@/finance/reminders';
import {
  getReminderNativeStatus,
  isRemindersNative,
  requestReminderPermission,
  type ReminderStatusResult,
} from '@/native/reminders';
import { useRouter } from '@/navigation/RouterContext';
import { useFinance } from '@/state/FinanceContext';

const SCHEDULE_OPTIONS: Array<{ value: ReminderSchedule; label: string }> = [
  { value: 'once', label: 'Once' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

const KIND_OPTIONS: Array<{ value: ReminderKind; label: string }> = [
  { value: 'custom', label: 'Custom' },
  { value: 'bill', label: 'Bill link' },
];

function formatNextDateLabel(isoDate: string, todayDate: string, timeOfDay: string): string {
  const time = formatTime12h(timeOfDay);
  if (isoDate === todayDate) return `Today, ${time}`;
  const { year, month1, day } = parseIsoDateParts(isoDate);
  const dt = new Date(year, month1 - 1, day);
  const label = dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: dt.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
  return `${label}, ${time}`;
}

export function RemindersScreen() {
  const { navigate } = useRouter();
  const {
    reminders,
    recurringBills,
    remindersSystemEnabled,
    todayDate,
    saveReminder,
    toggleReminderEnabled,
    deleteReminder,
    setRemindersSystemEnabled,
    resyncReminderSchedules,
  } = useFinance();

  const [nativeStatus, setNativeStatus] = useState<ReminderStatusResult>({
    supported: isRemindersNative(),
    permission: isRemindersNative() ? 'prompt' : 'unsupported',
    enabled: false,
    scheduledCount: 0,
  });
  const [busyPerm, setBusyPerm] = useState(false);

  // Add / Edit bottom sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kind, setKind] = useState<ReminderKind>('custom');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [linkedBillId, setLinkedBillId] = useState('');
  const [advanceDays, setAdvanceDays] = useState(1);
  const [schedule, setSchedule] = useState<ReminderSchedule>('monthly');
  const [startDate, setStartDate] = useState(todayDate);
  const [timeOfDay, setTimeOfDay] = useState('09:00');
  const [dayOfMonth, setDayOfMonth] = useState(() => parseIsoDateParts(todayDate).day);
  const [dayOfWeek, setDayOfWeek] = useState(() => getIsoWeekday(todayDate));
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeBills = useMemo(
    () => recurringBills.filter((b) => b.active),
    [recurringBills]
  );

  const refreshNativeStatus = useCallback(async () => {
    const next = await getReminderNativeStatus();
    setNativeStatus(next);
  }, []);

  useEffect(() => {
    void refreshNativeStatus();
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshNativeStatus();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshNativeStatus]);

  const nowMs = Date.now();
  const enrichedReminders = useMemo(() => {
    return reminders
      .map((rem) => {
        const linkedBill = rem.linkedBillId
          ? recurringBills.find((b) => b.id === rem.linkedBillId) ?? null
          : null;
        const nextOcc = getNextReminderOccurrence(rem, recurringBills, nowMs);
        return { rem, linkedBill, nextOcc };
      })
      .sort((a, b) => {
        if (a.rem.enabled !== b.rem.enabled) return a.rem.enabled ? -1 : 1;
        if (a.nextOcc && b.nextOcc) return a.nextOcc.triggerAtMs - b.nextOcc.triggerAtMs;
        if (a.nextOcc) return -1;
        if (b.nextOcc) return 1;
        return a.rem.createdAt - b.rem.createdAt;
      });
  }, [reminders, recurringBills, nowMs]);

  const handleEnableSystemReminders = async () => {
    if (busyPerm) return;
    setBusyPerm(true);
    try {
      if (!nativeStatus.supported) {
        await setRemindersSystemEnabled(!remindersSystemEnabled);
        return;
      }
      if (remindersSystemEnabled) {
        await setRemindersSystemEnabled(false);
        await refreshNativeStatus();
        return;
      }
      let perm = nativeStatus.permission;
      if (perm !== 'granted') {
        perm = await requestReminderPermission();
      }
      if (perm === 'granted') {
        await setRemindersSystemEnabled(true);
        await resyncReminderSchedules();
      } else {
        await setRemindersSystemEnabled(false);
      }
      await refreshNativeStatus();
    } finally {
      setBusyPerm(false);
    }
  };

  const openCreateSheet = (presetKind: ReminderKind = 'custom') => {
    setEditingId(null);
    setKind(presetKind);
    setFormError(null);
    if (presetKind === 'bill' && activeBills.length > 0) {
      const b = activeBills[0];
      setLinkedBillId(b.id);
      setTitle(`Pay ${b.name}`);
      setAdvanceDays(1);
      setSchedule(b.frequency);
      setStartDate(b.dueDate);
      setDayOfMonth(b.anchorDay ?? parseIsoDateParts(b.dueDate).day);
      setDayOfWeek(getIsoWeekday(b.dueDate));
    } else {
      setLinkedBillId(activeBills[0]?.id ?? '');
      setTitle('');
      setAdvanceDays(1);
      setSchedule('monthly');
      setStartDate(todayDate);
      setDayOfMonth(parseIsoDateParts(todayDate).day);
      setDayOfWeek(getIsoWeekday(todayDate));
    }
    setNote('');
    setTimeOfDay('09:00');
    setSheetOpen(true);
  };

  const openEditSheet = (rem: ReminderRecord) => {
    setEditingId(rem.id);
    setKind(rem.kind);
    setTitle(rem.title);
    setNote(rem.note ?? '');
    setLinkedBillId(rem.linkedBillId ?? activeBills[0]?.id ?? '');
    setAdvanceDays(rem.advanceDays ?? 0);
    setSchedule(rem.schedule);
    setStartDate(rem.startDate);
    setTimeOfDay(rem.timeOfDay);
    setDayOfMonth(rem.dayOfMonth ?? parseIsoDateParts(rem.startDate).day);
    setDayOfWeek(rem.dayOfWeek ?? getIsoWeekday(rem.startDate));
    setFormError(null);
    setSheetOpen(true);
  };

  const handleBillChange = (billId: string) => {
    setLinkedBillId(billId);
    const b = activeBills.find((x) => x.id === billId);
    if (b && !editingId) {
      setTitle(`Pay ${b.name}`);
      setSchedule(b.frequency);
      setStartDate(b.dueDate);
      setDayOfMonth(b.anchorDay ?? parseIsoDateParts(b.dueDate).day);
      setDayOfWeek(getIsoWeekday(b.dueDate));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Enter a short reminder title.');
      return;
    }
    if (!isValidReminderTime(timeOfDay)) {
      setFormError('Enter a valid time (HH:MM, 24-hour format).');
      return;
    }
    if (kind === 'bill') {
      if (!linkedBillId || !recurringBills.some((b) => b.id === linkedBillId)) {
        setFormError('Choose an existing recurring bill to link.');
        return;
      }
    } else if (schedule === 'once' || schedule === 'daily') {
      if (!isValidIsoDate(startDate)) {
        setFormError('Enter a valid date (YYYY-MM-DD).');
        return;
      }
    } else if (schedule === 'monthly' && (dayOfMonth < 1 || dayOfMonth > 31)) {
      setFormError('Day of month must be between 1 and 31.');
      return;
    }

    const linkedBill = kind === 'bill' ? recurringBills.find((b) => b.id === linkedBillId) : undefined;
    const effectiveSchedule: ReminderSchedule =
      kind === 'bill' && linkedBill ? linkedBill.frequency : schedule;

    setSaving(true);
    try {
      await saveReminder({
        id: editingId ?? undefined,
        kind,
        title: cleanTitle,
        note,
        linkedBillId: kind === 'bill' ? linkedBillId : undefined,
        advanceDays: kind === 'bill' ? advanceDays : undefined,
        schedule: effectiveSchedule,
        startDate: kind === 'bill' && linkedBill ? linkedBill.dueDate : startDate,
        timeOfDay,
        dayOfMonth:
          effectiveSchedule === 'monthly' || effectiveSchedule === 'yearly'
            ? kind === 'bill' && linkedBill
              ? linkedBill.anchorDay ?? parseIsoDateParts(linkedBill.dueDate).day
              : dayOfMonth
            : undefined,
        dayOfWeek:
          effectiveSchedule === 'weekly'
            ? kind === 'bill' && linkedBill
              ? getIsoWeekday(linkedBill.dueDate)
              : dayOfWeek
            : undefined,
        enabled: true,
      });
      setSheetOpen(false);
    } catch {
      setFormError('Could not save reminder. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const permDenied = nativeStatus.supported && nativeStatus.permission === 'denied';
  const systemActive = nativeStatus.supported && remindersSystemEnabled && nativeStatus.permission === 'granted';

  const statusPill = !nativeStatus.supported
    ? 'In-app'
    : permDenied
      ? 'Permission off'
      : systemActive
        ? 'System on'
        : 'Off';

  return (
    <div className="cd-studio-shell">
      <header className="cd-studio-header">
        <div className="cd-studio-header-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <IconButton
              label="Back to You"
              icon={<ArrowLeft />}
              variant="standard"
              size="sm"
              onClick={() => navigate('you')}
            />
            <div>
              <h1 className="cd-studio-title">Reminders</h1>
              <span className="cd-studio-subtitle">Bill nudges &amp; custom schedules</span>
            </div>
          </div>
          <span className="cd-preview-pill">{statusPill}</span>
        </div>
      </header>

      <main className="cd-studio-main">
        {/* Android system notification toggle card */}
        <Surface
          level="lowest"
          bordered
          radius="xl"
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        >
          <div className="cd-sec-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {systemActive ? (
                <Bell size={17} aria-hidden="true" style={{ color: 'var(--secondary)' }} />
              ) : (
                <BellOff size={17} aria-hidden="true" style={{ color: 'var(--ink-muted)' }} />
              )}
              <h2 className="cd-sec-heading">Device notifications</h2>
            </div>
            <span className="cd-preview-pill">Optional</span>
          </div>

          <p style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-secondary)', margin: 0, lineHeight: 1.5 }}>
            Enabling notifications lets CashDrift <strong>send</strong> reminders to you. CashDrift never reads other apps&apos; notifications, SMS, or messages.
          </p>

          {permDenied ? (
            <div className="cd-qa-honest-note" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <div>
                <strong>Notification permission denied</strong>
                <p>In-app reminders still work below. Allow notifications for CashDrift in Android Settings anytime to receive alerts.</p>
              </div>
            </div>
          ) : systemActive ? (
            <div
              role="status"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: 'var(--space-2) var(--space-3)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--secondary-container)',
                color: 'var(--on-secondary-container)',
                fontSize: 'var(--text-body-sm)',
              }}
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>Scheduled on-device using battery-friendly delivery.</span>
            </div>
          ) : null}

          {!nativeStatus.supported ? (
            <div className="cd-qa-honest-note" role="status">
              <ShieldCheck size={16} aria-hidden="true" />
              <div>
                <strong>In-app reminders active</strong>
                <p>Android system alerts are available when running the CashDrift APK. Your reminders are saved locally here.</p>
              </div>
            </div>
          ) : (
            <Button
              variant={systemActive ? 'outline' : 'primary'}
              size="sm"
              leadingIcon={systemActive ? <BellOff /> : <Bell />}
              disabled={busyPerm}
              onClick={() => void handleEnableSystemReminders()}
              fullWidth
            >
              {systemActive ? 'Disable system reminders' : 'Enable system reminders'}
            </Button>
          )}

          <p style={{ fontSize: 'var(--text-label-sm)', color: 'var(--ink-muted)', margin: 0, lineHeight: 1.45 }}>
            To protect battery life, Android may delay scheduled notifications slightly. No exact-alarm permission is requested.
          </p>
        </Surface>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Button
            variant="primary"
            size="sm"
            leadingIcon={<Plus />}
            onClick={() => openCreateSheet('custom')}
            fullWidth
          >
            New reminder
          </Button>
          {activeBills.length > 0 ? (
            <Button
              variant="tonal"
              size="sm"
              leadingIcon={<CalendarClock />}
              onClick={() => openCreateSheet('bill')}
              fullWidth
            >
              Bill reminder
            </Button>
          ) : null}
        </div>

        {/* Upcoming Reminders List */}
        <Surface
          level="lowest"
          bordered
          radius="xl"
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        >
          <div className="cd-sec-row">
            <h2 className="cd-sec-heading">Upcoming reminders</h2>
            <span className="cd-preview-pill tabular-nums">{reminders.length}</span>
          </div>

          {enrichedReminders.length === 0 ? (
            <p style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-muted)', margin: 0 }}>
              No reminders yet. Add a monthly bill nudge like &ldquo;Pay internet bill — ₹499 — 5th of every month&rdquo; or a weekly review like &ldquo;Review monthly spending — Sunday at 7 PM&rdquo;.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
              {enrichedReminders.map(({ rem, linkedBill, nextOcc }) => (
                <Surface
                  key={rem.id}
                  level="low"
                  radius="lg"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem',
                    opacity: rem.enabled ? 1 : 0.65,
                  }}
                >
                  <div className="cd-sec-row" style={{ alignItems: 'flex-start', gap: '0.5rem' }}>
                    <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <strong style={{ color: 'var(--ink-primary)', fontSize: 'var(--text-body)' }}>
                        {rem.title}
                      </strong>
                      <span style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-secondary)' }}>
                        {buildReminderSummaryLine(rem, linkedBill)}
                      </span>
                      {rem.note ? (
                        <span style={{ fontSize: 'var(--text-label-sm)', color: 'var(--ink-muted)' }}>
                          {rem.note}
                        </span>
                      ) : null}
                      <span
                        className="tabular-nums"
                        style={{
                          fontSize: 'var(--text-label-sm)',
                          color: rem.enabled && nextOcc ? 'var(--secondary)' : 'var(--ink-muted)',
                        }}
                      >
                        {!rem.enabled
                          ? 'Paused'
                          : nextOcc
                            ? `Next: ${formatNextDateLabel(nextOcc.isoDate, todayDate, nextOcc.timeOfDay)}${nextOcc.wasClamped ? ' (adjusted for shorter month)' : ''}`
                            : rem.kind === 'bill' && linkedBill && !linkedBill.active
                              ? 'Linked bill is paused'
                              : rem.kind === 'bill' && !linkedBill
                                ? 'Linked bill removed'
                                : 'Completed'}
                      </span>
                    </div>
                    <Chip
                      tone={rem.enabled ? 'secondary' : 'neutral'}
                      selected={rem.enabled}
                      onClick={() => void toggleReminderEnabled(rem.id)}
                    >
                      {rem.enabled ? 'On' : 'Off'}
                    </Chip>
                  </div>

                  <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                    {rem.kind === 'bill' && linkedBill ? (
                      <Button
                        variant="tonal"
                        size="sm"
                        leadingIcon={<ExternalLink />}
                        onClick={() => navigate('bills')}
                      >
                        Open bill
                      </Button>
                    ) : null}
                    <Button
                      variant="outline"
                      size="sm"
                      leadingIcon={<Pencil />}
                      onClick={() => openEditSheet(rem)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      leadingIcon={<Trash2 />}
                      onClick={() => void deleteReminder(rem.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </Surface>
              ))}
            </div>
          )}

          <p style={{ fontSize: 'var(--text-label-sm)', color: 'var(--ink-muted)', margin: 0 }}>
            Reminders never automatically create transactions or mark bills as paid.
          </p>
        </Surface>
      </main>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingId ? 'Edit reminder' : 'New reminder'}
        subtitle="Saved locally — never auto-commits transactions"
        footer={
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <Button variant="outline" size="md" onClick={() => setSheetOpen(false)} fullWidth>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="cd-reminder-form"
              disabled={saving}
              fullWidth
            >
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Save reminder'}
            </Button>
          </div>
        }
      >
        <form
          id="cd-reminder-form"
          onSubmit={(e) => void handleSubmit(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        >
          {activeBills.length > 0 ? (
            <SegmentedControl<ReminderKind>
              ariaLabel="Reminder type"
              options={KIND_OPTIONS}
              value={kind}
              onChange={(val) => {
                setKind(val);
                if (val === 'bill' && activeBills.length > 0) {
                  handleBillChange(linkedBillId || activeBills[0].id);
                }
              }}
              fullWidth
            />
          ) : null}

          {kind === 'bill' && activeBills.length > 0 ? (
            <div className="cd-qa-field-group">
              <span className="cd-qa-field-lbl">Recurring bill</span>
              <div className="cd-qa-chip-wrap">
                {activeBills.map((b) => (
                  <Chip
                    key={b.id}
                    tone="primary"
                    selected={linkedBillId === b.id}
                    onClick={() => handleBillChange(b.id)}
                  >
                    {b.name} · {formatPaise(b.amountPaise, { showSymbol: true })}
                  </Chip>
                ))}
              </div>
            </div>
          ) : null}

          <TextField
            label="Title"
            placeholder={kind === 'bill' ? 'Pay internet bill' : 'Review monthly spending'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            required
          />

          <TextField
            label="Note (optional)"
            placeholder="Add context or checklist item"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={120}
          />

          {kind === 'bill' ? (
            <div className="cd-qa-field-group">
              <span className="cd-qa-field-lbl">When to remind</span>
              <div className="cd-qa-chip-wrap">
                {ADVANCE_DAY_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    tone="secondary"
                    selected={advanceDays === opt.value}
                    onClick={() => setAdvanceDays(opt.value)}
                  >
                    {opt.label}
                  </Chip>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="cd-qa-field-group">
                <span className="cd-qa-field-lbl">Repeat</span>
                <SegmentedControl<ReminderSchedule>
                  ariaLabel="Schedule frequency"
                  options={SCHEDULE_OPTIONS}
                  value={schedule}
                  onChange={setSchedule}
                  fullWidth
                />
              </div>

              {schedule === 'once' || schedule === 'daily' ? (
                <TextField
                  label={schedule === 'once' ? 'Date' : 'Start date'}
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              ) : null}

              {schedule === 'weekly' ? (
                <div className="cd-qa-field-group">
                  <span className="cd-qa-field-lbl">Day of week</span>
                  <div className="cd-qa-chip-wrap">
                    {WEEKDAY_NAMES.map((name, idx) => (
                      <Chip
                        key={name}
                        tone="primary"
                        selected={dayOfWeek === idx}
                        onClick={() => setDayOfWeek(idx)}
                      >
                        {name.slice(0, 3)}
                      </Chip>
                    ))}
                  </div>
                </div>
              ) : null}

              {schedule === 'monthly' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <TextField
                    label="Day of month (1–31)"
                    type="number"
                    min={1}
                    max={31}
                    value={String(dayOfMonth)}
                    onChange={(e) => setDayOfMonth(Number(e.target.value) || 1)}
                    inputMode="numeric"
                    required
                  />
                  {dayOfMonth >= 29 ? (
                    <span style={{ fontSize: 'var(--text-label-sm)', color: 'var(--ink-muted)' }}>
                      In shorter months (like February or April), this reminder automatically runs on the last day of the month.
                    </span>
                  ) : null}
                </div>
              ) : null}
            </>
          )}

          <TextField
            label="Time"
            type="time"
            value={timeOfDay}
            onChange={(e) => setTimeOfDay(e.target.value)}
            required
          />

          {formError ? (
            <p role="alert" style={{ margin: 0, color: 'var(--danger)', fontSize: 'var(--text-body-sm)' }}>
              {formError}
            </p>
          ) : null}
        </form>
      </BottomSheet>
    </div>
  );
}
