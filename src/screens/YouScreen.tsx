import { useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  ChevronRight,
  Clock,
  Code2,
  Database,
  Download,
  FileSpreadsheet,
  GraduationCap,
  IndianRupee,
  Monitor,
  Moon,
  Palette,
  Sun,
  Tags,
  Trash2,
  Upload,
  UserCircle2,
} from 'lucide-react';
import { BottomSheet, Button, Chip, SegmentedControl, Surface, TextField } from '@/components';
import { PALETTE_CATALOG } from '@/customization/model';
import type {
  DateFormatPreference,
  DefaultStartScreen,
  FixedCommitmentMode,
  TimeCostMode,
  Weekday,
} from '@/finance/models';
import { formatPaise } from '@/finance/money';
import { validateBudgetProfileInput, type ProfileValidationErrors } from '@/finance/validation';
import { IS_DEV } from '@/navigation/routes';
import { useRouter } from '@/navigation/RouterContext';
import { useFinance } from '@/state/FinanceContext';
import {
  exportTransactionsCsv,
  serializeBackupJson,
  validateAndParseBackup,
  type BackupSummary,
  type CashDriftBackupPayload,
} from '@/storage/backup';
import { useTheme, type ThemePreference } from '@/theme/ThemeContext';

const START_DAY_PRESETS = [1, 5, 15, 25];
const PAYDAY_PRESETS: Array<number | null> = [null, 1, 5, 15, 25, 28];
const WEEKDAYS: { id: Weekday; label: string }[] = [
  { id: 'sun', label: 'Sun' },
  { id: 'mon', label: 'Mon' },
  { id: 'wed', label: 'Wed' },
  { id: 'fri', label: 'Fri' },
  { id: 'sat', label: 'Sat' },
];

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function YouScreen() {
  const { themePreference, setThemePreference, palette, density, fontPair, customization, customPresets } =
    useTheme();
  const { navigate } = useRouter();
  const {
    profile,
    todayDate,
    transactions,
    goals,
    recurringBills,
    categories,
    reminders,
    updateProfile,
    buildBackupPayload,
    restoreFromBackup,
    clearAllRecords,
  } = useFinance();

  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    payload: CashDriftBackupPayload;
    summary: BackupSummary;
  } | null>(null);
  const [restoring, setRestoring] = useState(false);

  const [profileOpen, setProfileOpen] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const [modeInput, setModeInput] = useState<TimeCostMode>(profile.mode);
  const [budgetInput, setBudgetInput] = useState(formatPaise(profile.monthlyBudgetPaise).replace(/,/g, ''));
  const [hoursInput, setHoursInput] = useState(String(profile.monthlyWorkingHours));
  const [fixedInput, setFixedInput] = useState(formatPaise(profile.fixedCommitmentsPaise).replace(/,/g, ''));
  const [savingsInput, setSavingsInput] = useState(formatPaise(profile.savingsAllocationPaise).replace(/,/g, ''));
  const [startDayInput, setStartDayInput] = useState<number>(profile.monthStartDay ?? 1);
  const [paydayInput, setPaydayInput] = useState<number | null>(profile.paydayDay ?? null);
  const [reviewDayInput, setReviewDayInput] = useState<Weekday>(profile.weeklyReviewDay ?? 'sun');
  const [dateFormatInput, setDateFormatInput] = useState<DateFormatPreference>(profile.dateFormat ?? 'd-mmm');
  const [startRouteInput, setStartRouteInput] = useState<DefaultStartScreen>(profile.defaultStartRoute ?? 'home');
  const [commitModeInput, setCommitModeInput] = useState<FixedCommitmentMode>(
    profile.fixedCommitmentMode ?? 'baseline-max'
  );
  const [profileErrors, setProfileErrors] = useState<ProfileValidationErrors>({});
  const [confirmClear, setConfirmClear] = useState(false);

  const openProfileEditor = () => {
    setNameInput(profile.name);
    setModeInput(profile.mode);
    setBudgetInput(formatPaise(profile.monthlyBudgetPaise).replace(/,/g, ''));
    setHoursInput(String(profile.monthlyWorkingHours));
    setFixedInput(formatPaise(profile.fixedCommitmentsPaise).replace(/,/g, ''));
    setSavingsInput(formatPaise(profile.savingsAllocationPaise).replace(/,/g, ''));
    setStartDayInput(profile.monthStartDay ?? 1);
    setPaydayInput(profile.paydayDay ?? null);
    setReviewDayInput(profile.weeklyReviewDay ?? 'sun');
    setDateFormatInput(profile.dateFormat ?? 'd-mmm');
    setStartRouteInput(profile.defaultStartRoute ?? 'home');
    setCommitModeInput(profile.fixedCommitmentMode ?? 'baseline-max');
    setProfileErrors({});
    setProfileOpen(true);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const res = validateBudgetProfileInput({
      mode: modeInput,
      budgetInput,
      hoursInput,
      fixedInput,
      savingsInput,
      monthStartDay: startDayInput,
    });

    if (!res.valid || !res.parsed) {
      setProfileErrors(res.errors);
      return;
    }

    await updateProfile({
      ...profile,
      name: nameInput.trim() || 'CashDrift User',
      mode: modeInput,
      currency: 'INR',
      monthStartDay: res.parsed.monthStartDay,
      paydayDay: paydayInput,
      weeklyReviewDay: reviewDayInput,
      dateFormat: dateFormatInput,
      defaultStartRoute: startRouteInput,
      fixedCommitmentMode: commitModeInput,
      monthlyBudgetPaise: res.parsed.monthlyBudgetPaise,
      monthlyWorkingHours:
        modeInput === 'income' ? res.parsed.monthlyWorkingHours : profile.monthlyWorkingHours,
      fixedCommitmentsPaise: res.parsed.fixedCommitmentsPaise,
      savingsAllocationPaise: res.parsed.savingsAllocationPaise,
    });
    setProfileOpen(false);
  };

  const handleClearData = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    await clearAllRecords();
    setConfirmClear(false);
  };

  const handleExportJson = () => {
    setBackupError(null);
    const payload = buildBackupPayload(customization, customPresets);
    const json = serializeBackupJson(payload);
    downloadTextFile(`cashdrift-backup-${todayDate}.json`, json, 'application/json;charset=utf-8');
    setBackupNotice(`Exported JSON backup (${transactions.length} transactions, ${recurringBills.length} bills).`);
  };

  const handleExportCsv = () => {
    setBackupError(null);
    const csv = exportTransactionsCsv(transactions, categories);
    downloadTextFile(`cashdrift-transactions-${todayDate}.csv`, csv, 'text/csv;charset=utf-8');
    setBackupNotice(`Exported CSV (${transactions.length} transactions).`);
  };

  const handleSelectBackupFile = async (file: File | undefined) => {
    if (!file) return;
    setBackupError(null);
    setBackupNotice(null);
    try {
      const text = await file.text();
      const res = validateAndParseBackup(text);
      if (!res.valid) {
        setBackupError(res.error);
        setPendingRestore(null);
        return;
      }
      setPendingRestore({ payload: res.payload, summary: res.summary });
    } catch {
      setBackupError('Could not read the selected backup file.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    try {
      setRestoring(true);
      setBackupError(null);
      await restoreFromBackup(pendingRestore.payload);
      setBackupNotice(
        `Restored ${pendingRestore.summary.transactionCount} transactions, ${pendingRestore.summary.recurringBillCount} bills, ${pendingRestore.summary.reminderCount} reminders & preferences.`
      );
      setPendingRestore(null);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Restore failed; existing data was kept.');
    } finally {
      setRestoring(false);
    }
  };

  const avatarInitial = (profile.name.trim()[0] ?? 'C').toUpperCase();
  const activePaletteName = PALETTE_CATALOG.find((p) => p.id === palette)?.name ?? 'Lagoon';

  return (
    <div className="cd-screen-pane">
      <header className="cd-screen-header">
        <div className="cd-screen-title-group">
          <h1 className="cd-screen-title">You</h1>
          <span className="cd-screen-subtitle">Profile, appearance & local-first controls</span>
        </div>
      </header>

      <Surface level="lowest" bordered radius="xl" className="cd-profile-banner">
        <div className="cd-profile-avatar" aria-hidden="true">{avatarInitial}</div>
        <div className="cd-profile-info">
          <strong>{profile.name || 'CashDrift User'}</strong>
          <span>
            {profile.mode === 'income' ? 'Income Mode' : 'Student Mode'} ·{' '}
            {formatPaise(profile.monthlyBudgetPaise, { showSymbol: true })}/mo
            {profile.paydayDay ? ` · Payday ${profile.paydayDay}` : ''}
          </span>
        </div>
        <span className="cd-preview-pill">INR</span>
      </Surface>

      {/* Featured Customization Studio Entry Point */}
      <Surface level="container" radius="xl" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <div className="cd-studio-tile">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1875rem' }}>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-title-md)', color: 'var(--ink-primary)' }}>
              Customization Studio
            </strong>
            <span style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-secondary)' }}>
              {activePaletteName} · {density} · {fontPair.replace('-only', '').replace('-', ' + ')}
            </span>
          </div>
          <div className="cd-studio-swatches" aria-hidden="true">
            <i style={{ backgroundColor: 'var(--primary)' }} />
            <i style={{ backgroundColor: 'var(--secondary)' }} />
            <i style={{ backgroundColor: 'var(--tertiary)' }} />
          </div>
        </div>

        <SegmentedControl<ThemePreference>
          ariaLabel="Theme preference"
          value={themePreference}
          onChange={setThemePreference}
          fullWidth
          options={[
            { value: 'system', label: 'System', icon: <Monitor /> },
            { value: 'light', label: 'Light', icon: <Sun /> },
            { value: 'dark', label: 'Dark', icon: <Moon /> },
          ]}
        />

        <Button
          variant="primary"
          size="sm"
          leadingIcon={<Palette />}
          trailingIcon={<ChevronRight />}
          onClick={() => navigate('studio')}
          fullWidth
        >
          Open Customization Studio
        </Button>
      </Surface>

      <section className="cd-settings-group" aria-label="Financial profile settings">
        <span className="cd-settings-label">Financial Profile & Organization</span>
        <Surface level="lowest" bordered radius="lg" padded={false}>
          <button type="button" className="cd-setting-row" onClick={openProfileEditor}>
            <span className="cd-setting-icon" aria-hidden="true"><UserCircle2 /></span>
            <div className="cd-setting-body">
              <span className="cd-setting-title">Budget & Time-Cost preferences</span>
              <span className="cd-setting-sub">
                {profile.mode === 'income' ? `Income · ${profile.monthlyWorkingHours}h/mo` : 'Student'} · cycle day {profile.monthStartDay ?? 1} · {profile.dateFormat ?? 'd-mmm'}
              </span>
            </div>
            <ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--ink-muted)' }} />
          </button>
          <button type="button" className="cd-setting-row" onClick={() => navigate('categories')}>
            <span className="cd-setting-icon" aria-hidden="true"><Tags /></span>
            <div className="cd-setting-body">
              <span className="cd-setting-title">Categories & Budgets</span>
              <span className="cd-setting-sub">{categories.length} labels · optional spending limits</span>
            </div>
            <ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--ink-muted)' }} />
          </button>
          <button type="button" className="cd-setting-row" onClick={() => navigate('bills')}>
            <span className="cd-setting-icon" aria-hidden="true"><CalendarClock /></span>
            <div className="cd-setting-body">
              <span className="cd-setting-title">Recurring bills</span>
              <span className="cd-setting-sub">Schedule, due dates, mark paid & undo</span>
            </div>
            <ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--ink-muted)' }} />
          </button>
        </Surface>
      </section>

      <section className="cd-settings-group" aria-label="Privacy and on-device data">
        <span className="cd-settings-label">Privacy & Local Data</span>
        <Surface level="lowest" bordered radius="lg" padded={false}>
          <div className="cd-setting-row">
            <span className="cd-setting-icon" aria-hidden="true"><Database /></span>
            <div className="cd-setting-body">
              <span className="cd-setting-title">On-device IndexedDB</span>
              <span className="cd-setting-sub tabular-nums">
                {transactions.length} transactions · {recurringBills.length} bills · {goals.length} goals
              </span>
            </div>
            <span className="cd-setting-value">Active</span>
          </div>
          <button type="button" className="cd-setting-row" onClick={() => navigate('reminders')}>
            <span className="cd-setting-icon" aria-hidden="true"><BellRing /></span>
            <div className="cd-setting-body">
              <span className="cd-setting-title">Reminders</span>
              <span className="cd-setting-sub">
                Bill nudges &amp; custom schedules (optional alerts)
              </span>
            </div>
            <span className="cd-setting-value tabular-nums">
              {reminders.filter((r) => r.enabled).length > 0
                ? `${reminders.filter((r) => r.enabled).length} active`
                : 'Manage'}
            </span>
            <ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--ink-muted)' }} />
          </button>
          <button type="button" className="cd-setting-row" onClick={handleExportJson}>
            <span className="cd-setting-icon" aria-hidden="true"><Download /></span>
            <div className="cd-setting-body">
              <span className="cd-setting-title">Export JSON backup</span>
              <span className="cd-setting-sub">Full offline snapshot (profile, bills, categories, presets)</span>
            </div>
            <ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--ink-muted)' }} />
          </button>
          <button type="button" className="cd-setting-row" onClick={handleExportCsv}>
            <span className="cd-setting-icon" aria-hidden="true"><FileSpreadsheet /></span>
            <div className="cd-setting-body">
              <span className="cd-setting-title">Export transactions CSV</span>
              <span className="cd-setting-sub">Spreadsheet-ready ledger with exact paise column</span>
            </div>
            <ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--ink-muted)' }} />
          </button>
          <button
            type="button"
            className="cd-setting-row"
            onClick={() => {
              if (backupInputRef.current) backupInputRef.current.value = '';
              backupInputRef.current?.click();
            }}
          >
            <span className="cd-setting-icon" aria-hidden="true"><Upload /></span>
            <div className="cd-setting-body">
              <span className="cd-setting-title">Restore from JSON backup</span>
              <span className="cd-setting-sub">Validates schema & previews before replacing data</span>
            </div>
            <ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--ink-muted)' }} />
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-label="Choose CashDrift JSON backup file"
            onChange={(e) => void handleSelectBackupFile(e.target.files?.[0])}
          />
          <button type="button" className="cd-setting-row" onClick={handleClearData}>
            <span className="cd-setting-icon" aria-hidden="true"><Trash2 /></span>
            <div className="cd-setting-body">
              <span className="cd-setting-title" style={{ color: confirmClear ? 'var(--status-danger)' : undefined }}>
                {confirmClear ? 'Tap again to clear all local records' : 'Clear local transactions & goals'}
              </span>
              <span className="cd-setting-sub">
                {confirmClear ? 'Removes transactions, bills, budgets & goals' : 'Keeps profile, categories & appearance'}
              </span>
            </div>
          </button>
        </Surface>
        <p
          style={{
            margin: 0,
            padding: '0 var(--space-1)',
            fontSize: 'var(--text-label-sm)',
            color: 'var(--ink-muted)',
            lineHeight: 1.45,
          }}
        >
          Exported backups are unencrypted files containing sensitive financial information. Store them privately — CashDrift never uploads data to any server.
        </p>
        {backupNotice ? (
          <p
            role="status"
            style={{
              margin: 0,
              padding: 'var(--space-2) var(--space-3)',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--secondary-container)',
              color: 'var(--on-secondary-container)',
              fontSize: 'var(--text-body-sm)',
            }}
          >
            {backupNotice}
          </p>
        ) : null}
        {backupError ? (
          <p className="cd-qa-error" role="alert" style={{ margin: 0 }}>
            {backupError}
          </p>
        ) : null}
      </section>

      {IS_DEV ? (
        <section className="cd-settings-group" aria-label="Developer tools">
          <span className="cd-settings-label">Developer Only</span>
          <Surface level="lowest" bordered radius="lg" padded={false}>
            <button
              type="button"
              className="cd-setting-row"
              onClick={() => navigate('design-system')}
            >
              <span className="cd-setting-icon" aria-hidden="true"><Code2 /></span>
              <div className="cd-setting-body">
                <span className="cd-setting-title">Design System Showcase</span>
                <span className="cd-setting-sub">Inspect tokens, components & motion (#/design-system)</span>
              </div>
              <ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--ink-muted)' }} />
            </button>
          </Surface>
        </section>
      ) : null}

      <BottomSheet
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title="Budget & Financial Preferences"
        subtitle="Currency: INR ₹ only (multi-currency not enabled yet)"
        footer={
          <>
            <Button variant="outline" onClick={() => setProfileOpen(false)} fullWidth>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="cd-profile-form" fullWidth>
              Save Preferences
            </Button>
          </>
        }
      >
        <form id="cd-profile-form" className="cd-qa-form" onSubmit={handleSaveProfile} noValidate>
          <SegmentedControl<TimeCostMode>
            ariaLabel="Time-Cost mode"
            value={modeInput}
            onChange={(next) => {
              setModeInput(next);
              setProfileErrors({});
            }}
            fullWidth
            options={[
              { value: 'income', label: 'Income Mode', icon: <Clock /> },
              { value: 'student', label: 'Student Mode', icon: <GraduationCap /> },
            ]}
          />
          <TextField label="Display name" value={nameInput} onChange={(e) => setNameInput(e.target.value)} />
          <TextField
            label={modeInput === 'income' ? 'Monthly income (INR)' : 'Monthly allowance (INR)'}
            value={budgetInput}
            onChange={(e) => setBudgetInput(e.target.value)}
            inputMode="decimal"
            leading={<IndianRupee />}
            errorText={profileErrors.budget}
          />
          {modeInput === 'income' ? (
            <TextField
              label="Monthly working hours"
              value={hoursInput}
              onChange={(e) => setHoursInput(e.target.value)}
              inputMode="numeric"
              helperText="Used to compute hourly rate for Time-Cost labels."
              errorText={profileErrors.hours}
            />
          ) : null}
          <TextField
            label="Fixed commitments baseline"
            value={fixedInput}
            onChange={(e) => setFixedInput(e.target.value)}
            inputMode="decimal"
            leading={<IndianRupee />}
            errorText={profileErrors.fixed}
          />
          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">How baseline combines with Recurring Bills</span>
            <SegmentedControl<FixedCommitmentMode>
              ariaLabel="Fixed commitment calculation mode"
              value={commitModeInput}
              onChange={setCommitModeInput}
              fullWidth
              options={[
                { value: 'baseline-max', label: 'Max (default)' },
                { value: 'baseline-plus-bills', label: 'Add tracked' },
              ]}
            />
          </div>
          <TextField
            label="Savings allocation"
            value={savingsInput}
            onChange={(e) => setSavingsInput(e.target.value)}
            inputMode="decimal"
            leading={<IndianRupee />}
            errorText={profileErrors.savings}
          />

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Budget cycle start day ({startDayInput})</span>
            <div className="cd-qa-chip-wrap">
              {START_DAY_PRESETS.map((d) => (
                <Chip key={d} tone="primary" selected={startDayInput === d} onClick={() => setStartDayInput(d)}>
                  {d === 1 ? '1st' : d === 5 ? '5th' : d === 15 ? '15th' : '25th'}
                </Chip>
              ))}
            </div>
          </div>

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Payday day (planning only — never logs income)</span>
            <div className="cd-qa-chip-wrap">
              {PAYDAY_PRESETS.map((d) => (
                <Chip
                  key={d ?? 'none'}
                  tone="secondary"
                  selected={paydayInput === d}
                  onClick={() => setPaydayInput(d)}
                >
                  {d === null ? 'Not set' : `${d}`}
                </Chip>
              ))}
            </div>
          </div>

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Preferred weekly review day</span>
            <div className="cd-qa-chip-wrap">
              {WEEKDAYS.map((wd) => (
                <Chip
                  key={wd.id}
                  tone="neutral"
                  selected={reviewDayInput === wd.id}
                  onClick={() => setReviewDayInput(wd.id)}
                >
                  {wd.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Date format</span>
            <SegmentedControl<DateFormatPreference>
              ariaLabel="Date format"
              value={dateFormatInput}
              onChange={setDateFormatInput}
              fullWidth
              options={[
                { value: 'd-mmm', label: '24 Dec' },
                { value: 'mmm-d', label: 'Dec 24' },
                { value: 'dd-mm-yyyy', label: '24/12/26' },
              ]}
            />
          </div>

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Preferred first screen</span>
            <SegmentedControl<DefaultStartScreen>
              ariaLabel="Default start screen"
              value={startRouteInput}
              onChange={setStartRouteInput}
              fullWidth
              options={[
                { value: 'home', label: 'Home' },
                { value: 'activity', label: 'Activity' },
                { value: 'insights', label: 'Insights' },
              ]}
            />
          </div>

          {profileErrors.allocation ? (
            <p className="cd-qa-error" role="alert">{profileErrors.allocation}</p>
          ) : null}
        </form>
      </BottomSheet>

      <BottomSheet
        open={Boolean(pendingRestore)}
        onClose={() => {
          if (!restoring) setPendingRestore(null);
        }}
        title="Review Backup Restore"
        subtitle={
          pendingRestore
            ? `CashDrift backup v${pendingRestore.summary.version} · schema v${pendingRestore.summary.dbSchemaVersion}`
            : ''
        }
        footer={
          <>
            <Button
              variant="outline"
              disabled={restoring}
              onClick={() => setPendingRestore(null)}
              fullWidth
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={restoring}
              onClick={() => void handleConfirmRestore()}
              fullWidth
            >
              {restoring ? 'Restoring…' : 'Replace & Restore'}
            </Button>
          </>
        }
      >
        {pendingRestore ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <Surface level="container" radius="lg" style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
              <strong style={{ fontSize: 'var(--text-body-md)', color: 'var(--ink-primary)' }}>
                {pendingRestore.summary.profileName || 'CashDrift User'} ·{' '}
                {pendingRestore.summary.profileMode === 'income' ? 'Income Mode' : 'Student Mode'}
              </strong>
              <span className="tabular-nums" style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-secondary)' }}>
                Monthly budget: {formatPaise(pendingRestore.summary.profileBudgetPaise, { showSymbol: true })}
              </span>
              <span style={{ fontSize: 'var(--text-label-sm)', color: 'var(--ink-muted)' }}>
                Exported: {pendingRestore.summary.exportedAt.slice(0, 19).replace('T', ' ')} UTC
              </span>
            </Surface>

            <div
              className="tabular-nums"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 'var(--space-2)',
                fontSize: 'var(--text-body-sm)',
                color: 'var(--ink-primary)',
              }}
            >
              <Surface level="low" radius="md">
                <strong>{pendingRestore.summary.transactionCount}</strong> transactions
              </Surface>
              <Surface level="low" radius="md">
                <strong>{pendingRestore.summary.linkedBillPaymentCount}</strong> linked bill payments
              </Surface>
              <Surface level="low" radius="md">
                <strong>{pendingRestore.summary.recurringBillCount}</strong> recurring bills
              </Surface>
              <Surface level="low" radius="md">
                <strong>{pendingRestore.summary.goalCount}</strong> goals
              </Surface>
              <Surface level="low" radius="md">
                <strong>{pendingRestore.summary.categoryCount}</strong> categories
              </Surface>
              <Surface level="low" radius="md">
                <strong>{pendingRestore.summary.categoryBudgetCount}</strong> category budgets
              </Surface>
              <Surface level="low" radius="md">
                <strong>{pendingRestore.summary.reminderCount}</strong> reminders
              </Surface>
              <Surface level="low" radius="md">
                <strong>{pendingRestore.summary.customPresetCount}</strong> custom presets &amp; appearance
              </Surface>
            </div>

            <div
              role="alert"
              style={{
                display: 'flex',
                gap: '0.5rem',
                padding: 'var(--space-3)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--tertiary-container)',
                color: 'var(--on-tertiary-container)',
                fontSize: 'var(--text-body-sm)',
                lineHeight: 1.4,
              }}
            >
              <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                Restoring atomically replaces all current on-device data. Cancel to keep your existing records untouched.
              </span>
            </div>
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}
