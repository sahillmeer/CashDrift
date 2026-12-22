import { useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronRight,
  Download,
  Flag,
  Lock,
  Pencil,
  PiggyBank,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Upload,
  User,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import { activeMonths, buildJourney, summarize, toAnalyticsTx, type JourneyKind } from "../data/insightsData";
import { useGoals, useTransactions } from "../hooks/useFinancialData";
import { todayISO } from "../db/models";
import { formatINR, goalCompleted } from "../data/mock";
import { bestForeground, type CategoryKey } from "../theme/themes";
import { parseBudgetInput, validatePreferences } from "../theme/preferences";
import { applyRestore, buildBackup, parseBackup, saveBackupFile, BACKUP_FILENAME, type BackupData } from "../db/backup";
import { saveBackupViaSaf } from "../db/backupSaver";
import { dbAdapter, repositories } from "../db/repositories";
import { useTheme } from "../theme/ThemeProvider";
import { BottomSheet } from "../ui/BottomSheet";

/* ── Option vocabularies (stored values are these ids/labels) ───────── */
const LIFE_STAGES: { id: string; label: string }[] = [
  { id: "student", label: "Student" },
  { id: "employed", label: "Employed" },
  { id: "self-employed", label: "Self-employed" },
  { id: "business", label: "Business owner" },
  { id: "other", label: "Other" },
];

const INCOME_SOURCES: { id: string; label: string }[] = [
  { id: "salary", label: "Salary" },
  { id: "business", label: "Business" },
  { id: "freelance", label: "Freelance" },
  { id: "allowance", label: "Allowance" },
  { id: "multiple", label: "Multiple sources" },
  { id: "other", label: "Other" },
];

const INCOME_PATTERNS: { id: string; label: string }[] = [
  { id: "fixed", label: "Fixed" },
  { id: "variable", label: "Variable" },
  { id: "irregular", label: "Irregular" },
];

const INCOME_FREQUENCIES: { id: string; label: string }[] = [
  { id: "weekly", label: "Weekly" },
  { id: "fortnightly", label: "Fortnightly" },
  { id: "monthly", label: "Monthly" },
  { id: "irregular", label: "Irregular" },
];

const BUDGETING_STYLES: { id: string; label: string }[] = [
  { id: "strict", label: "Strict" },
  { id: "flexible", label: "Flexible" },
  { id: "relaxed", label: "Relaxed" },
];

const SAVINGS_STYLES: { id: string; label: string }[] = [
  { id: "steady", label: "Steady saver" },
  { id: "balanced", label: "Balanced" },
  { id: "spontaneous", label: "Spontaneous" },
];

/**
 * Priority options. Stored selections are these label strings; legacy
 * selections from earlier versions (e.g. "Travel", "Security") are
 * preserved verbatim and shown alongside as custom entries.
 */
const PRIORITY_OPTIONS = [
  "Emergency savings",
  "Controlling spending",
  "Major purchases",
  "Paying off debt",
  "Financial stability",
  "Travel and experiences",
  "Long-term savings",
];

const AVATAR_TONES: { key: string; label: string }[] = [
  { key: "", label: "Gradient" },
  { key: "home", label: "Violet" },
  { key: "leisure", label: "Teal" },
  { key: "food", label: "Amber" },
  { key: "transport", label: "Azure" },
  { key: "shopping", label: "Rose" },
  { key: "income", label: "Mint" },
];

function labelOf(options: { id: string; label: string }[], id: string): string {
  return options.find((o) => o.id === id)?.label ?? "";
}

function fmtDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("")
  );
}

/* ── Journey icons (kinds come from data/insightsData buildJourney) ─── */
const JOURNEY_ICONS: Record<JourneyKind, LucideIcon> = {
  start: Flag,
  month: PiggyBank,
  lakh: Sparkles,
  goal: Trophy,
  today: CalendarDays,
};

/* ── Switch ─────────────────────────────────────────────────────────── */
function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`switch${checked ? " is-on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-thumb" />
    </button>
  );
}

/* ── Picker helpers for the edit sheet ──────────────────────────────── */
function ChipPicker({
  label,
  options,
  value,
  onPick,
  allowClear = false,
}: {
  label: string;
  options: { id: string; label: string }[];
  value: string;
  onPick: (id: string) => void;
  allowClear?: boolean;
}) {
  return (
    <div className="field">
      <span>{label}</span>
      <div className="chip-wrap">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`chip${value === opt.id ? " is-active" : ""}`}
            aria-pressed={value === opt.id}
            onClick={() => onPick(value === opt.id && allowClear ? "" : opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Profile edit sheet ─────────────────────────────────────────────── */
function ProfileEditSheet({ onClose }: { onClose: () => void }) {
  const { prefs, updatePrefs, theme } = useTheme();
  const [name, setName] = useState(prefs.profile.name);
  const [occupation, setOccupation] = useState(prefs.profile.occupation);
  const [lifestyle, setLifestyle] = useState(prefs.profile.lifestyle);
  const [bio, setBio] = useState(prefs.profile.bio);
  const [lifeStage, setLifeStage] = useState(prefs.profile.lifeStage);
  const [avatarTone, setAvatarTone] = useState(prefs.profile.avatarTone);
  const [incomeStr, setIncomeStr] = useState(
    prefs.financial.monthlyIncome ? String(prefs.financial.monthlyIncome) : "",
  );
  const activeBudgetPaise = prefs.sampleData ? prefs.sampleMonthlyBudgetPaise : prefs.monthlyBudgetPaise;
  const [budgetStr, setBudgetStr] = useState(
    activeBudgetPaise !== null ? String(activeBudgetPaise / 100) : "",
  );
  const budgetParsed = parseBudgetInput(budgetStr);
  const [incomeSource, setIncomeSource] = useState(prefs.financial.incomeSource);
  const [incomePattern, setIncomePattern] = useState(prefs.financial.incomePattern);
  const [incomeFrequency, setIncomeFrequency] = useState(prefs.financial.incomeFrequency);
  const [paydayStr, setPaydayStr] = useState(prefs.financial.paydayDay ? String(prefs.financial.paydayDay) : "");
  const [budgetingStyle, setBudgetingStyle] = useState(prefs.financial.budgetingStyle);
  const [priorities, setPriorities] = useState<string[]>(prefs.financial.priorities);
  const [savingsStyle, setSavingsStyle] = useState(prefs.financial.savingsStyle);

  const togglePriority = (p: string) =>
    setPriorities((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));

  // Legacy selections not in the new option list stay visible and removable.
  const allPriorityChoices = [
    ...PRIORITY_OPTIONS,
    ...priorities.filter((p) => !PRIORITY_OPTIONS.includes(p)),
  ];

  const handleSave = () => {
    if (!budgetParsed.ok) return;
    const income = parseInt(incomeStr.replace(/[^0-9]/g, ""), 10);
    const payday = parseInt(paydayStr.replace(/[^0-9]/g, ""), 10);
    updatePrefs({
      profile: {
        name: name.trim(),
        occupation: occupation.trim(),
        lifestyle: lifestyle.trim(),
        bio: bio.trim().slice(0, 160),
        lifeStage,
        avatarTone,
      },
      financial: {
        priorities,
        monthlyIncome: Number.isFinite(income) && income > 0 ? income : null,
        savingsStyle,
        incomeSource,
        incomePattern,
        incomeFrequency,
        paydayDay: Number.isFinite(payday) && payday >= 1 && payday <= 31 ? payday : null,
        budgetingStyle,
      },
      // Writes only the active mode's budget; the other mode's is untouched.
      ...(prefs.sampleData
        ? { sampleMonthlyBudgetPaise: budgetParsed.paise }
        : { monthlyBudgetPaise: budgetParsed.paise }),
      presetId: null,
    });
    onClose();
  };

  return (
    <BottomSheet open onClose={onClose} label="Edit profile">
      <h2 className="sheet-title">Your profile</h2>
      <div className="edit-form">
        <h3 className="sheet-subhead">Personal</h3>
        <label className="field">
          <span>Display name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
        </label>
        <label className="field">
          <span>Occupation (optional)</span>
          <input value={occupation} onChange={(e) => setOccupation(e.target.value)} placeholder="e.g. Product designer" />
        </label>
        <label className="field">
          <span>Lifestyle (optional)</span>
          <input value={lifestyle} onChange={(e) => setLifestyle(e.target.value)} placeholder="e.g. Bengaluru · loves travel" />
        </label>
        <label className="field">
          <span>Short bio (optional)</span>
          <input
            value={bio}
            onChange={(e) => setBio(e.target.value.slice(0, 160))}
            placeholder="One line about you…"
            maxLength={160}
          />
          <small className="field-hint">{bio.length}/160</small>
        </label>
        <ChipPicker label="Life stage" options={LIFE_STAGES} value={lifeStage} onPick={setLifeStage} allowClear />
        <div className="field">
          <span>Avatar colour</span>
          <div className="avatar-tone-row">
            {AVATAR_TONES.map((tone) => {
              const active = avatarTone === tone.key;
              return (
                <button
                  key={tone.key || "gradient"}
                  type="button"
                  className={`avatar-tone${active ? " is-active" : ""}`}
                  aria-label={`${tone.label} avatar`}
                  aria-pressed={active}
                  onClick={() => setAvatarTone(tone.key)}
                  style={
                    tone.key
                      ? { background: theme.categories[tone.key as CategoryKey] }
                      : { background: "var(--hero-grad)" }
                  }
                >
                  {tone.key === "" ? "Aa" : initialsOf(name) || "?"}
                </button>
              );
            })}
          </div>
        </div>

        <h3 className="sheet-subhead">Financial identity</h3>
        <ChipPicker label="Main income source" options={INCOME_SOURCES} value={incomeSource} onPick={setIncomeSource} allowClear />
        <ChipPicker label="Income pattern — how predictable?" options={INCOME_PATTERNS} value={incomePattern} onPick={setIncomePattern} allowClear />
        <ChipPicker label="Income frequency — how often?" options={INCOME_FREQUENCIES} value={incomeFrequency} onPick={setIncomeFrequency} allowClear />
        <label className="field">
          <span>Payday — day of the month (optional)</span>
          <input
            value={paydayStr}
            onChange={(e) => setPaydayStr(e.target.value)}
            inputMode="numeric"
            placeholder="e.g. 1"
          />
          <small className="field-hint">1–31, leave blank to skip</small>
        </label>
        <label className="field">
          <span>Monthly income, optional (₹)</span>
          <input value={incomeStr} onChange={(e) => setIncomeStr(e.target.value)} inputMode="numeric" placeholder="Skip if you prefer" />
        </label>
        <label className="field">
          <span>{prefs.sampleData ? "Sample monthly budget (₹)" : "Monthly budget (₹)"}</span>
          <input value={budgetStr} onChange={(e) => setBudgetStr(e.target.value)} inputMode="decimal" placeholder="e.g. 30000" />
          {!budgetParsed.ok ? (
            <small className="field-hint field-error">Use rupees with up to 2 decimals, e.g. 30000 or 1500.50</small>
          ) : (
            <small className="field-hint">
              {prefs.sampleData
                ? "Used only while sample data is on. Your personal budget is stored separately."
                : "Powers Safe-to-spend on Home. Sample mode keeps its own separate budget."}
            </small>
          )}
        </label>
        <ChipPicker label="Budgeting style" options={BUDGETING_STYLES} value={budgetingStyle} onPick={setBudgetingStyle} allowClear />
        <div className="field">
          <span>Saving style</span>
          <div className="seg-control">
            {SAVINGS_STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                className={savingsStyle === s.id ? "is-active" : ""}
                aria-pressed={savingsStyle === s.id}
                onClick={() => setSavingsStyle(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <h3 className="sheet-subhead">Financial priorities</h3>
        <div className="field">
          <span>Tap in order of importance — first tapped ranks first</span>
          {priorities.length > 0 && (
            <ol className="priority-rank-preview">
              {priorities.map((p, i) => (
                <li key={p}>
                  <span className="priority-rank-num">{i + 1}</span> {p}
                </li>
              ))}
            </ol>
          )}
          <div className="chip-wrap">
            {allPriorityChoices.map((p) => (
              <button
                key={p}
                type="button"
                className={`chip${priorities.includes(p) ? " is-active" : ""}`}
                aria-pressed={priorities.includes(p)}
                onClick={() => togglePriority(p)}
              >
                {priorities.includes(p) ? `${priorities.indexOf(p) + 1}. ` : ""}{p}
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-actions">
          <button type="button" className="m3-btn m3-btn-tonal" onClick={onClose}>
            Skip for now
          </button>
          <button type="button" className="m3-btn m3-btn-filled" disabled={!budgetParsed.ok} onClick={handleSave}>
            Save profile
          </button>
        </div>
        <p className="edit-note">Stored only on this device. Leaving fields blank is always fine.</p>
      </div>
    </BottomSheet>
  );
}

/* ── Backup sheet (v2 financial records; legacy v1 preferences import) ── */
type PendingRestore =
  | { kind: "v2"; data: BackupData }
  | { kind: "v1"; preferences: unknown };

function BackupSheet({ onClose }: { onClose: () => void }) {
  const { updatePrefs } = useTheme();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [pending, setPending] = useState<PendingRestore | null>(null);
  const [busy, setBusy] = useState(false);

  const handleExport = async () => {
    try {
      const [transactions, goals] = await Promise.all([
        repositories.transactions.listBySource("personal"),
        repositories.goals.listBySource("personal"),
      ]);
      const contributions = (
        await Promise.all(goals.map((g) => repositories.goals.listContributions(g.id)))
      ).flat();
      const payload = buildBackup({ transactions, goals, contributions });
      const counts = `${transactions.length} transactions, ${goals.length} goals, ${contributions.length} contributions.`;
      const result = await saveBackupFile(JSON.stringify(payload, null, 2), {
        saveViaPicker: (json, filename) => saveBackupViaSaf(json, filename),
      });
      if (result.saved) {
        setMessage({
          tone: "ok",
          text: `${counts} Saved as ${result.name ?? BACKUP_FILENAME} in the location you chose. Sample records, profile and appearance settings are never included.`,
        });
      } else {
        setMessage({
          tone: "ok",
          text: "Save cancelled — no backup was written. Your data is unchanged; export again whenever you're ready.",
        });
      }
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      setMessage({ tone: "err", text: `Export failed${detail} — your data is unchanged. Try again.` });
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setMessage(null);
    setPending(null);
    try {
      const parsed = parseBackup(await file.text());
      if (!parsed.ok) {
        setMessage({ tone: "err", text: parsed.error });
        return;
      }
      if (parsed.kind === "v1") {
        setPending({ kind: "v1", preferences: parsed.preferences });
      } else {
        setPending({ kind: "v2", data: parsed.data });
      }
    } catch {
      setMessage({ tone: "err", text: "That file could not be read — nothing was changed." });
    }
  };

  const confirmRestore = async () => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      if (pending.kind === "v2") {
        const summary = await applyRestore(dbAdapter, pending.data);
        window.dispatchEvent(new Event("cashdrift:data-restored"));
        setMessage({
          tone: "ok",
          text: `Restored ${summary.transactions} transactions, ${summary.goals} goals and ${summary.contributions} contributions. Sample records and all preferences are untouched.`,
        });
      } else {
        // v1: apply only the preference keys actually present in the backup,
        // so settings the backup predates (budgets, sample mode) survive.
        const raw = pending.preferences as Record<string, unknown>;
        const validated = validatePreferences(raw);
        const patch: Record<string, unknown> = {};
        for (const key of Object.keys(raw)) {
          if (key in validated) patch[key] = (validated as unknown as Record<string, unknown>)[key];
        }
        updatePrefs(patch as Parameters<typeof updatePrefs>[0]);
        setMessage({
          tone: "ok",
          text: "Preferences restored from your v1 backup. Your financial records were not changed.",
        });
      }
      setPending(null);
    } catch {
      setMessage({ tone: "err", text: "Restore failed — your existing data is unchanged." });
      setPending(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet open onClose={onClose} label="Backup and restore">
      <h2 className="sheet-title">Backup & restore</h2>
      <p className="sheet-blurb">
        Export saves your <strong>personal</strong> transactions, goals and contributions
        as a JSON file — Android will ask where to save it (Downloads or any folder).
        Sample records, your profile, themes and budgets are never included.
        Restoring replaces your personal records atomically — sample records and
        preferences stay untouched.
      </p>
      <div className="backup-actions">
        <button type="button" className="backup-btn" onClick={() => void handleExport()}>
          <span className="backup-btn-icon"><Download size={20} /></span>
          <span>
            <strong>Export backup (v2)</strong>
            <small>Choose where to save — personal records only</small>
          </span>
        </button>
        <button type="button" className="backup-btn" onClick={() => fileRef.current?.click()}>
          <span className="backup-btn-icon"><Upload size={20} /></span>
          <span>
            <strong>Restore backup</strong>
            <small>Choose a v2 backup file (v1 preference backups still work)</small>
          </span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {pending && (
        <div className="restore-confirm" role="alertdialog" aria-label="Confirm restore">
          {pending.kind === "v2" ? (
            <>
              <p>
                <strong>Replace your personal data?</strong> This backup contains{" "}
                {pending.data.transactions.length} transactions, {pending.data.goals.length} goals and{" "}
                {pending.data.contributions.length} contributions. Your current personal
                records will be replaced in one atomic step. Sample records, profile and
                appearance settings are not affected.
              </p>
              <div className="sheet-actions">
                <button type="button" className="m3-btn m3-btn-tonal" onClick={() => setPending(null)} disabled={busy}>
                  Cancel
                </button>
                <button type="button" className="m3-btn m3-btn-filled" onClick={() => void confirmRestore()} disabled={busy}>
                  {busy ? "Restoring…" : "Replace personal data"}
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                <strong>Restore preferences from a v1 backup?</strong> Only settings stored
                in that file will be applied — your financial records, budgets and sample
                mode stay exactly as they are.
              </p>
              <div className="sheet-actions">
                <button type="button" className="m3-btn m3-btn-tonal" onClick={() => setPending(null)} disabled={busy}>
                  Cancel
                </button>
                <button type="button" className="m3-btn m3-btn-filled" onClick={() => void confirmRestore()} disabled={busy}>
                  {busy ? "Restoring…" : "Restore preferences"}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {message && (
        <p className={`backup-message${message.tone === "err" ? " is-error" : ""}`} role={message.tone === "err" ? "alert" : "status"}>
          {message.text}
        </p>
      )}
      <p className="edit-note" style={{ marginTop: 10 }}>
        Backups are plain JSON files stored wherever you save them — keep them somewhere private.
      </p>
    </BottomSheet>
  );
}

/* ── Privacy sheet ──────────────────────────────────────────────────── */
function PrivacySheet({ onClose }: { onClose: () => void }) {
  const { prefs, updatePrefs } = useTheme();
  return (
    <BottomSheet open onClose={onClose} label="Privacy controls">
      <h2 className="sheet-title">Privacy</h2>
      <div className="privacy-rows">
        <div className="privacy-row">
          <span className="privacy-main">
            <strong>Usage analytics</strong>
            <small>CashDrift contains no analytics or tracking — this stays off.</small>
          </span>
          <Switch
            label="Usage analytics"
            checked={prefs.privacy.analytics}
            onChange={(v) => updatePrefs({ privacy: { analytics: v } })}
          />
        </div>
        <div className="privacy-row">
          <span className="privacy-main">
            <strong>Crash reports</strong>
            <small>No crash reporting is configured in this build.</small>
          </span>
          <Switch
            label="Crash reports"
            checked={prefs.privacy.crashReports}
            onChange={(v) => updatePrefs({ privacy: { crashReports: v } })}
          />
        </div>
        <div className="privacy-note">
          <Lock size={16} />
          <p>
            No account, no cloud, no ads. Your financial data stays in this app on
            this device — export a backup to move it.
          </p>
        </div>
      </div>
    </BottomSheet>
  );
}

/* ── You screen ─────────────────────────────────────────────────────── */
export function YouScreen({
  onOpenStudio,
  sampleData = false,
  ready = true,
}: {
  onOpenStudio: () => void;
  sampleData?: boolean;
  ready?: boolean;
}) {
  const { prefs, theme, updatePrefs } = useTheme();
  const [sheet, setSheet] = useState<null | "profile" | "backup" | "privacy">(null);

  const source = sampleData ? "sample" : "personal";
  const {
    records,
    loading: txLoading,
    error: txError,
    reload: reloadTx,
  } = useTransactions(source, ready);
  const {
    goals: goalViews,
    loading: goalsLoading,
    error: goalsError,
    reload: reloadGoals,
  } = useGoals(source, ready);
  const dbLoading = txLoading || goalsLoading;
  const dbError = txError || goalsError;

  const analytics = useMemo(() => records.map(toAnalyticsTx), [records]);
  const yearSummary = useMemo(() => summarize(analytics.filter((t) => t.dateISO <= todayISO())), [analytics]);
  const completedCount = goalViews.filter(goalCompleted).length;

  const journey = useMemo(
    () =>
      buildJourney(
        analytics,
        goalViews.map((g) => ({
          name: g.name,
          targetPaise: Math.round(g.targetAmount * 100),
          contributions: g.contributions.map((c) => ({
            dateISO: c.dateISO,
            amountPaise: Math.round(c.amount * 100),
          })),
        })),
        todayISO(),
      ),
    [analytics, goalViews],
  );

  // Distinct calendar months with at least one transaction or contribution (<= today).
  const monthsTracked = useMemo(() => {
    const t = todayISO();
    return activeMonths(
      analytics.filter((tx) => tx.dateISO <= t),
      goalViews.flatMap((g) => g.contributions.map((c) => c.dateISO)).filter((d) => d <= t),
    );
  }, [analytics, goalViews]);

  const profile = prefs.profile;
  const financial = prefs.financial;
  const roleLine = [profile.occupation, profile.lifestyle].filter(Boolean).join(" · ");
  const avatarColor = profile.avatarTone ? theme.categories[profile.avatarTone as CategoryKey] : undefined;

  const savingsLabel = labelOf(SAVINGS_STYLES, financial.savingsStyle) || "Balanced";
  const incomeSummary = [
    labelOf(INCOME_FREQUENCIES, financial.incomeFrequency),
    labelOf(INCOME_PATTERNS, financial.incomePattern),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="screen you-screen">
      {/* ── Identity hero ──────────────────────────── */}
      <header className="you-hero rise">
        <div className="you-hero-blob" aria-hidden="true" />
        <div className="you-hero-top">
          <div
            className="you-avatar"
            aria-hidden="true"
            style={avatarColor ? { background: avatarColor, color: bestForeground([avatarColor]) } : undefined}
          >
            {initialsOf(profile.name) || <User size={28} />}
          </div>
          <button type="button" className="you-edit-btn" onClick={() => setSheet("profile")}>
            <Pencil size={15} /> Edit profile
          </button>
        </div>
        <h1>{profile.name.trim() || "Your profile"}</h1>
        <p className="you-hero-sub">
          {roleLine || "Your personal financial space — make it yours."}
        </p>
        {profile.bio && <p className="you-bio">{profile.bio}</p>}
        {profile.lifeStage && (
          <span className="you-lifestage-chip">{labelOf(LIFE_STAGES, profile.lifeStage)}</span>
        )}
        <div className="you-stats">
          <span><strong>{yearSummary.netPaise < 0 ? `−${formatINR(Math.abs(yearSummary.netPaise) / 100)}` : formatINR(yearSummary.netPaise / 100)}</strong><small>Net saved</small></span>
          <span><strong>{completedCount}</strong><small>Goals done</small></span>
          <span><strong>{monthsTracked}</strong><small>Months tracked</small></span>
        </div>
      </header>

      {/* ── Studio banner ──────────────────────────── */}
      <button type="button" className="studio-banner rise" style={{ animationDelay: "70ms" }} onClick={onOpenStudio}>
        <span className="studio-banner-icon"><WandSparkles size={26} /></span>
        <span className="studio-banner-text">
          <strong>CashDrift Studio</strong>
          <small>Themes, accents, typography, layout — make CashDrift unmistakably yours.</small>
        </span>
        <ChevronRight size={20} className="studio-banner-chevron" />
      </button>

      {/* ── Financial identity ─────────────────────── */}
      <section className="panel you-panel rise" style={{ animationDelay: "140ms" }} aria-label="Financial identity">
        <div className="section-head">
          <h2>Financial identity</h2>
          <button type="button" className="section-link section-link-btn" onClick={() => setSheet("profile")}>
            Edit
          </button>
        </div>
        <dl className="you-rows">
          <div>
            <dt>Income source</dt>
            <dd>{labelOf(INCOME_SOURCES, financial.incomeSource) || "Not set"}</dd>
          </div>
          <div>
            <dt>Income rhythm</dt>
            <dd>{incomeSummary || "Not set"}</dd>
          </div>
          <div>
            <dt>Payday</dt>
            <dd>{financial.paydayDay ? `On the ${financial.paydayDay}${financial.paydayDay === 1 ? "st" : financial.paydayDay === 2 ? "nd" : financial.paydayDay === 3 ? "rd" : "th"}` : "Not set"}</dd>
          </div>
          <div>
            <dt>Monthly income</dt>
            <dd>{financial.monthlyIncome ? `${formatINR(financial.monthlyIncome)} (optional)` : "Not set"}</dd>
          </div>
          <div>
            <dt>{prefs.sampleData ? "Sample monthly budget" : "Monthly budget"}</dt>
            <dd>
              {(prefs.sampleData ? prefs.sampleMonthlyBudgetPaise : prefs.monthlyBudgetPaise) !== null
                ? formatINR(((prefs.sampleData ? prefs.sampleMonthlyBudgetPaise : prefs.monthlyBudgetPaise) as number) / 100)
                : "Not set"}
            </dd>
          </div>
          <div>
            <dt>Budgeting style</dt>
            <dd>{labelOf(BUDGETING_STYLES, financial.budgetingStyle) || "Not set"}</dd>
          </div>
          <div>
            <dt>Saving style</dt>
            <dd>{savingsLabel}</dd>
          </div>
          <div>
            <dt>Theme</dt>
            <dd>{theme.label} · {prefs.mode === "light" ? "Light" : "Dark"}</dd>
          </div>
        </dl>
      </section>

      {/* ── Sample data switch ─────────────────────── */}
      <section className="panel you-panel rise" style={{ animationDelay: "160ms" }} aria-label="Sample data">
        <div className="privacy-row" style={{ borderBottom: 0, paddingTop: 0 }}>
          <span className="privacy-main">
            <strong>Sample data</strong>
            <small>
              {prefs.sampleData
                ? "Demo figures are loaded across Home, Activity, Goals and Insights. Turning this off clears them instantly — your profile and preferences are never touched."
                : "Off — your workspace starts empty. Turn on to explore with clearly-labelled demo figures."}
            </small>
          </span>
          <Switch
            label="Sample data"
            checked={prefs.sampleData}
            onChange={(v) => updatePrefs({ sampleData: v })}
          />
        </div>
      </section>

      {/* ── Ranked priorities ──────────────────────── */}
      <section className="panel you-panel rise" style={{ animationDelay: "180ms" }} aria-label="Financial priorities">
        <div className="section-head">
          <h2>What matters most</h2>
          <button type="button" className="section-link section-link-btn" onClick={() => setSheet("profile")}>
            {financial.priorities.length ? "Reorder" : "Add"}
          </button>
        </div>
        {financial.priorities.length === 0 ? (
          <p className="you-empty-note">
            No priorities yet — tell CashDrift what you're saving for, in the order it matters to you.
          </p>
        ) : (
          <ol className="priority-ranked">
            {financial.priorities.map((p, i) => (
              <li key={`${p}-${i}`}>
                <span className="priority-rank-num">{i + 1}</span>
                <span>{p}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* ── Journey ────────────────────────────────── */}
      <section className="rise" style={{ animationDelay: "240ms" }} aria-label="Financial journey">
        <div className="section-head">
          <h2>Your journey</h2>
          {journey.length > 0 && (
            <span className="section-link">since {fmtDate(journey[0].dateISO).split(" ").slice(1).join(" ")}</span>
          )}
        </div>
        {dbLoading ? (
          <p className="you-empty-note" aria-live="polite">Loading your journey…</p>
        ) : dbError && journey.length === 0 ? (
          <div className="db-banner" role="alert">
            <span>{dbError}</span>
            <button
              type="button"
              className="db-banner-btn"
              onClick={() => {
                void reloadTx();
                void reloadGoals();
              }}
            >
              Retry
            </button>
          </div>
        ) : journey.length === 0 ? (
          <p className="you-empty-note">
            Your journey begins with your first transaction — milestones will appear here as they happen.
          </p>
        ) : (
        <ol className="journey-timeline">
          {journey.map((item, i) => {
            const Icon = JOURNEY_ICONS[item.kind];
            return (
              <li key={`${item.dateISO}-${item.title}`} className="journey-item">
                <span className="journey-node"><Icon size={15} /></span>
                {i < journey.length - 1 && <span className="journey-line" aria-hidden="true" />}
                <span className="journey-body">
                  <small>{fmtDate(item.dateISO)}</small>
                  <strong>{item.title}</strong>
                  <p>{item.body}</p>
                </span>
              </li>
            );
          })}
        </ol>
        )}
      </section>

      {/* ── Quick access ───────────────────────────── */}
      <section className="panel you-panel rise" style={{ animationDelay: "300ms" }} aria-label="Quick access">
        <h2 className="you-quick-title">Quick access</h2>
        <ul className="quick-list">
          <li>
            <button type="button" className="quick-row" onClick={onOpenStudio}>
              <span className="quick-row-icon" style={{ background: "var(--primary-container)", color: "var(--on-primary-container)" }}>
                <WandSparkles size={19} />
              </span>
              <span className="quick-row-main">
                <strong>CashDrift Studio</strong>
                <small>Themes, accents, dashboard layout & presets</small>
              </span>
              <ChevronRight size={18} className="tx-chevron" />
            </button>
          </li>
          <li>
            <button type="button" className="quick-row" onClick={() => setSheet("backup")}>
              <span className="quick-row-icon" style={{ background: "color-mix(in srgb, var(--accent-teal) 16%, var(--surface))", color: "var(--accent-teal)" }}>
                <Download size={19} />
              </span>
              <span className="quick-row-main">
                <strong>Backup & restore</strong>
                <small>Keep a copy of your preferences & profile</small>
              </span>
              <ChevronRight size={18} className="tx-chevron" />
            </button>
          </li>
          <li>
            <button type="button" className="quick-row" onClick={() => setSheet("privacy")}>
              <span className="quick-row-icon" style={{ background: "color-mix(in srgb, var(--accent-green) 16%, var(--surface))", color: "var(--accent-green)" }}>
                <ShieldCheck size={19} />
              </span>
              <span className="quick-row-main">
                <strong>Privacy controls</strong>
                <small>Analytics & crash reports — both off, always yours</small>
              </span>
              <ChevronRight size={18} className="tx-chevron" />
            </button>
          </li>
          <li>
            <button type="button" className="quick-row" onClick={onOpenStudio}>
              <span className="quick-row-icon" style={{ background: "color-mix(in srgb, var(--accent-amber) 18%, var(--surface))", color: "var(--accent-amber)" }}>
                <SlidersHorizontal size={19} />
              </span>
              <span className="quick-row-main">
                <strong>App settings</strong>
                <small>Density, motion, typography & surfaces in Studio</small>
              </span>
              <ChevronRight size={18} className="tx-chevron" />
            </button>
          </li>
        </ul>
      </section>

      <p className="you-version rise" style={{ animationDelay: "340ms" }}>
        CashDrift 0.1.0 · offline-first · no account needed
      </p>

      {sheet === "profile" && <ProfileEditSheet onClose={() => setSheet(null)} />}
      {sheet === "backup" && <BackupSheet onClose={() => setSheet(null)} />}
      {sheet === "privacy" && <PrivacySheet onClose={() => setSheet(null)} />}
    </div>
  );
}
