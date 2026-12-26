import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Clock,
  GraduationCap,
  IndianRupee,
  Laptop,
  Lock,
  Monitor,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Wallet,
} from 'lucide-react';
import { Button, Chip, IconButton, SegmentedControl, Surface, TextField } from '@/components';
import { CashDriftLogo } from '@/components/BrandMark/CashDriftLogo';
import {
  getDailyBaseAllowancePaise,
  getHourlyRatePaise,
  getMonthProgress,
} from '@/finance/calculations';
import {
  createEntityId,
  type BudgetProfile,
  type GoalRecord,
  type OnboardingDraft,
  type TimeCostMode,
} from '@/finance/models';
import { asPaise, formatPaise, parseRupeeInputToPaise } from '@/finance/money';
import { validateBudgetProfileInput, type ProfileValidationErrors } from '@/finance/validation';
import { useFinance } from '@/state/FinanceContext';
import { useTheme, type ThemePreference } from '@/theme/ThemeContext';
import './OnboardingFlow.css';

type StepNum = 1 | 2 | 3 | 4;
const START_DAY_PRESETS = [1, 5, 15, 25];

export function OnboardingFlow() {
  const { onboardingDraft, todayDate, saveOnboardingDraft, finishOnboarding } = useFinance();
  const { themePreference, setThemePreference } = useTheme();

  const [step, setStep] = useState<StepNum>(onboardingDraft?.step ?? 1);
  const [mode, setMode] = useState<TimeCostMode>(onboardingDraft?.mode ?? 'income');
  const [name, setName] = useState<string>(onboardingDraft?.name ?? '');
  const [budgetInput, setBudgetInput] = useState<string>(
    onboardingDraft?.budgetInput ?? '32000'
  );
  const [hoursInput, setHoursInput] = useState<string>(onboardingDraft?.hoursInput ?? '160');
  const [fixedInput, setFixedInput] = useState<string>(onboardingDraft?.fixedInput ?? '0');
  const [savingsInput, setSavingsInput] = useState<string>(onboardingDraft?.savingsInput ?? '0');
  const [monthStartDay, setMonthStartDay] = useState<number>(onboardingDraft?.monthStartDay ?? 1);
  const [goalTitle, setGoalTitle] = useState<string>(onboardingDraft?.goalTitle ?? '');
  const [goalTargetInput, setGoalTargetInput] = useState<string>(
    onboardingDraft?.goalTargetInput ?? ''
  );
  const [errors, setErrors] = useState<ProfileValidationErrors>({});
  const [goalError, setGoalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Restore saved theme preference from draft on first mount if present
  useEffect(() => {
    if (onboardingDraft?.themePreference) {
      setThemePreference(onboardingDraft.themePreference);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-persist interrupted onboarding draft to IndexedDB
  useEffect(() => {
    const draft: OnboardingDraft = {
      step,
      mode,
      name,
      budgetInput,
      hoursInput,
      fixedInput,
      savingsInput,
      monthStartDay,
      goalTitle,
      goalTargetInput,
      themePreference,
      updatedAt: Date.now(),
    };
    const timer = window.setTimeout(() => {
      void saveOnboardingDraft(draft);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [
    step,
    mode,
    name,
    budgetInput,
    hoursInput,
    fixedInput,
    savingsInput,
    monthStartDay,
    goalTitle,
    goalTargetInput,
    themePreference,
    saveOnboardingDraft,
  ]);

  const cycleInfo = useMemo(
    () => getMonthProgress(todayDate, monthStartDay),
    [todayDate, monthStartDay]
  );

  const liveValidation = useMemo(
    () =>
      validateBudgetProfileInput({
        mode,
        budgetInput,
        hoursInput,
        fixedInput,
        savingsInput,
        monthStartDay,
      }),
    [mode, budgetInput, hoursInput, fixedInput, savingsInput, monthStartDay]
  );

  const liveRateSummary = useMemo(() => {
    if (!liveValidation.parsed) return null;
    const p = liveValidation.parsed;
    const previewProfile: BudgetProfile = {
      id: 'default',
      name,
      mode,
      currency: 'INR',
      monthStartDay: p.monthStartDay,
      monthlyBudgetPaise: p.monthlyBudgetPaise,
      monthlyWorkingHours: p.monthlyWorkingHours,
      fixedCommitmentsPaise: p.fixedCommitmentsPaise,
      savingsAllocationPaise: p.savingsAllocationPaise,
      updatedAt: 0,
    };
    if (mode === 'income') {
      const rate = getHourlyRatePaise(previewProfile);
      return {
        label: 'Hourly earning rate',
        value: `${formatPaise(rate, { showSymbol: true })}/hr`,
        pool: formatPaise(p.flexibleBudgetPaise, { showSymbol: true }),
      };
    }
    const daily = getDailyBaseAllowancePaise(previewProfile, cycleInfo.totalDays);
    return {
      label: `Daily base (${cycleInfo.totalDays} days)`,
      value: `${formatPaise(daily, { showSymbol: true })}/day`,
      pool: formatPaise(p.flexibleBudgetPaise, { showSymbol: true }),
    };
  }, [liveValidation.parsed, mode, name, cycleInfo.totalDays]);

  const switchMode = (nextMode: TimeCostMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setErrors({});
    // Offer sensible defaults only when switching with untouched starter values
    if (nextMode === 'student' && budgetInput === '32000') {
      setBudgetInput('3000');
    } else if (nextMode === 'income' && budgetInput === '3000') {
      setBudgetInput('32000');
    }
  };

  const handleNext = () => {
    if (step === 1) {
      setStep(2);
      return;
    }
    if (step === 2) {
      setStep(3);
      return;
    }
    if (step === 3) {
      if (!liveValidation.valid) {
        setErrors(liveValidation.errors);
        return;
      }
      setErrors({});
      setStep(4);
    }
  };

  const handleBack = () => {
    setErrors({});
    setGoalError(null);
    setStep((prev) => (prev > 1 ? ((prev - 1) as StepNum) : 1));
  };

  const handleFinish = async () => {
    if (!liveValidation.valid || !liveValidation.parsed) {
      setErrors(liveValidation.errors);
      setStep(3);
      return;
    }

    let initialGoal: GoalRecord | null = null;
    if (goalTitle.trim() || goalTargetInput.trim()) {
      const targetPaise = parseRupeeInputToPaise(goalTargetInput);
      if (!goalTitle.trim()) {
        setGoalError('Give your optional goal a name, or clear both fields to skip.');
        return;
      }
      if (!targetPaise || targetPaise <= 0) {
        setGoalError('Enter a positive goal target amount, or leave goal blank to skip.');
        return;
      }
      const now = Date.now();
      initialGoal = {
        id: createEntityId('goal'),
        title: goalTitle.trim(),
        savedPaise: asPaise(0),
        targetPaise,
        monthlyTargetPaise: liveValidation.parsed.savingsAllocationPaise,
        tone: 'secondary',
        createdAt: now,
        updatedAt: now,
      };
    }

    try {
      setSubmitting(true);
      setGoalError(null);
      const profile: BudgetProfile = {
        id: 'default',
        name: name.trim() || 'CashDrift User',
        mode,
        currency: 'INR',
        monthStartDay: liveValidation.parsed.monthStartDay,
        monthlyBudgetPaise: liveValidation.parsed.monthlyBudgetPaise,
        monthlyWorkingHours: liveValidation.parsed.monthlyWorkingHours,
        fixedCommitmentsPaise: liveValidation.parsed.fixedCommitmentsPaise,
        savingsAllocationPaise: liveValidation.parsed.savingsAllocationPaise,
        updatedAt: Date.now(),
      };
      await finishOnboarding(profile, initialGoal);
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Unable to save profile locally.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cd-onb-shell">
      <div className="cd-onb-frame">
        {/* Top Progress Header */}
        <header className="cd-onb-header">
          <div className="cd-onb-header-left">
            {step > 1 ? (
              <IconButton
                label="Previous step"
                icon={<ArrowLeft />}
                variant="tonal"
                size="sm"
                onClick={handleBack}
              />
            ) : (
              <CashDriftLogo size={36} />
            )}
          </div>

          <div
            className="cd-onb-progress"
            role="progressbar"
            aria-label={`Setup step ${step} of 4`}
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={4}
          >
            {[1, 2, 3, 4].map((idx) => (
              <span
                key={idx}
                className={`cd-onb-prog-seg ${idx <= step ? 'is-filled' : ''}`}
              />
            ))}
          </div>

          <span className="cd-onb-step-num tabular-nums">{step}/4</span>
        </header>

        {/* Step Body */}
        <main className="cd-onb-body">
          {step === 1 && (
            <div className="cd-onb-step">
              <div className="cd-onb-hero-badge">
                <Sparkles size={13} aria-hidden="true" />
                <span>Offline-first finance</span>
              </div>

              <h1 className="cd-onb-title">
                Understand.
                <br />
                Personalise.
                <br />
                <span className="cd-onb-title-accent">Improve.</span>
              </h1>

              <p className="cd-onb-lead">
                A calm, local-first companion designed to make every rupee feel clear — with zero
                accounts, cloud sync, or bank logins.
              </p>

              <Surface level="lowest" bordered radius="xl" padded={false} className="cd-onb-pillars">
                <div className="cd-onb-pillar">
                  <span className="cd-onb-pillar-icon cd-onb-icon--primary" aria-hidden="true">
                    <Clock size={18} />
                  </span>
                  <div>
                    <strong>Cost in time, not just rupees</strong>
                    <span>Translate expenses into working hours or budget days.</span>
                  </div>
                </div>
                <div className="cd-onb-pillar">
                  <span className="cd-onb-pillar-icon cd-onb-icon--secondary" aria-hidden="true">
                    <Wallet size={18} />
                  </span>
                  <div>
                    <strong>Safe-to-Spend today</strong>
                    <span>One clear daily allowance with fixed commitments set aside.</span>
                  </div>
                </div>
                <div className="cd-onb-pillar">
                  <span className="cd-onb-pillar-icon cd-onb-icon--tertiary" aria-hidden="true">
                    <Target size={18} />
                  </span>
                  <div>
                    <strong>Value Score reflection</strong>
                    <span>See which spending felt Worth It — measured by money spent.</span>
                  </div>
                </div>
                <div className="cd-onb-pillar">
                  <span className="cd-onb-pillar-icon cd-onb-icon--neutral" aria-hidden="true">
                    <ShieldCheck size={18} />
                  </span>
                  <div>
                    <strong>Kept strictly on this device</strong>
                    <span>Stored locally in IndexedDB. No sign-in or uploads.</span>
                  </div>
                </div>
              </Surface>
            </div>
          )}

          {step === 2 && (
            <div className="cd-onb-step">
              <div className="cd-onb-heading">
                <h1 className="cd-onb-h1">How do you budget?</h1>
                <p className="cd-onb-lead">
                  Pick the rhythm that fits your money today. You can switch modes anytime in{' '}
                  <strong>You</strong>.
                </p>
              </div>

              <div className="cd-onb-modes" role="radiogroup" aria-label="Financial mode">
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === 'income'}
                  className={`cd-onb-mode-card ${mode === 'income' ? 'is-selected' : ''}`}
                  onClick={() => switchMode('income')}
                >
                  <div className="cd-onb-mode-top">
                    <span className="cd-onb-pillar-icon cd-onb-icon--primary" aria-hidden="true">
                      <Clock size={20} />
                    </span>
                    <span className="cd-onb-mode-radio" aria-hidden="true">
                      {mode === 'income' ? <Check size={14} strokeWidth={3} /> : null}
                    </span>
                  </div>
                  <strong className="cd-onb-mode-title">Income Mode</strong>
                  <span className="cd-onb-mode-desc">
                    For salaried or working users. Expresses every expense in hours of work.
                  </span>
                  <div className="cd-onb-mode-example tabular-nums">
                    ₹32,000 ÷ 160 hrs = <strong>₹200/hr</strong>
                  </div>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === 'student'}
                  className={`cd-onb-mode-card ${mode === 'student' ? 'is-selected' : ''}`}
                  onClick={() => switchMode('student')}
                >
                  <div className="cd-onb-mode-top">
                    <span className="cd-onb-pillar-icon cd-onb-icon--secondary" aria-hidden="true">
                      <GraduationCap size={20} />
                    </span>
                    <span className="cd-onb-mode-radio" aria-hidden="true">
                      {mode === 'student' ? <Check size={14} strokeWidth={3} /> : null}
                    </span>
                  </div>
                  <strong className="cd-onb-mode-title">Student / Budget Mode</strong>
                  <span className="cd-onb-mode-desc">
                    For allowances or fixed monthly budgets. Uses actual days in the current month.
                  </span>
                  <div className="cd-onb-mode-example tabular-nums">
                    ₹3,000 ÷ 30 days = <strong>₹100/day</strong>
                  </div>
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="cd-onb-step">
              <div className="cd-onb-heading">
                <h1 className="cd-onb-h1">
                  {mode === 'income' ? 'Your monthly numbers' : 'Your allowance & costs'}
                </h1>
                <p className="cd-onb-lead">
                  Used strictly on this device to power Time-Cost labels and Safe-to-Spend.
                </p>
              </div>

              {liveRateSummary ? (
                <Surface level="hero" radius="hero" className="cd-onb-live-card">
                  <div className="cd-onb-live-row">
                    <div>
                      <span className="cd-onb-live-lbl">{liveRateSummary.label}</span>
                      <strong className="cd-onb-live-val tabular-nums">
                        {liveRateSummary.value}
                      </strong>
                    </div>
                    <div className="cd-onb-live-right">
                      <span className="cd-onb-live-lbl">Flexible pool</span>
                      <strong className="cd-onb-live-pool tabular-nums">
                        {liveRateSummary.pool}
                      </strong>
                    </div>
                  </div>
                </Surface>
              ) : null}

              <Surface level="lowest" bordered radius="xl" className="cd-onb-form-card">
                <TextField
                  label={mode === 'income' ? 'Monthly income (INR)' : 'Monthly allowance / budget (INR)'}
                  value={budgetInput}
                  onChange={(e) => {
                    setBudgetInput(e.target.value);
                    setErrors((prev) => ({ ...prev, budget: undefined, allocation: undefined }));
                  }}
                  inputMode="decimal"
                  leading={<IndianRupee />}
                  placeholder={mode === 'income' ? '32000' : '3000'}
                  errorText={errors.budget}
                />

                {mode === 'income' ? (
                  <TextField
                    label="Average monthly working hours"
                    value={hoursInput}
                    onChange={(e) => {
                      setHoursInput(e.target.value);
                      setErrors((prev) => ({ ...prev, hours: undefined }));
                    }}
                    inputMode="numeric"
                    leading={<Clock />}
                    placeholder="160"
                    helperText="Must be greater than 0 (e.g. 160 hrs ≈ 40 hrs/week)."
                    errorText={errors.hours}
                  />
                ) : null}

                <TextField
                  label="Monthly fixed commitments (rent, bills)"
                  value={fixedInput}
                  onChange={(e) => {
                    setFixedInput(e.target.value);
                    setErrors((prev) => ({ ...prev, fixed: undefined, allocation: undefined }));
                  }}
                  inputMode="decimal"
                  leading={<IndianRupee />}
                  placeholder="0"
                  errorText={errors.fixed}
                />

                <TextField
                  label="Savings allocation (optional)"
                  value={savingsInput}
                  onChange={(e) => {
                    setSavingsInput(e.target.value);
                    setErrors((prev) => ({ ...prev, savings: undefined, allocation: undefined }));
                  }}
                  inputMode="decimal"
                  leading={<IndianRupee />}
                  placeholder="0"
                  helperText="Protected before Safe-to-Spend calculates your daily allowance."
                  errorText={errors.savings}
                />

                {errors.allocation ? (
                  <p className="cd-onb-alloc-error" role="alert">
                    {errors.allocation}
                  </p>
                ) : null}
              </Surface>
            </div>
          )}

          {step === 4 && (
            <div className="cd-onb-step">
              <div className="cd-onb-heading">
                <h1 className="cd-onb-h1">Make it yours</h1>
                <p className="cd-onb-lead">
                  Everything here is optional — tweak now or skip straight to Home.
                </p>
              </div>

              <Surface level="lowest" bordered radius="xl" className="cd-onb-form-card">
                <TextField
                  label="Display name (optional)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav"
                />

                <div className="cd-onb-field-block">
                  <span className="cd-onb-mini-lbl">Currency</span>
                  <div className="cd-onb-currency-row">
                    <span className="cd-onb-currency-pill">
                      <IndianRupee size={14} aria-hidden="true" /> INR · Indian Rupee
                    </span>
                    <span className="cd-onb-mini-hint">Default for v1</span>
                  </div>
                </div>

                <div className="cd-onb-field-block">
                  <span className="cd-onb-mini-lbl">
                    <CalendarClock size={13} aria-hidden="true" /> Month start day ({monthStartDay})
                  </span>
                  <div className="cd-onb-chip-row">
                    {START_DAY_PRESETS.map((d) => (
                      <Chip
                        key={d}
                        tone="primary"
                        selected={monthStartDay === d}
                        onClick={() => setMonthStartDay(d)}
                      >
                        {d === 1 ? '1st' : d === 5 ? '5th' : d === 15 ? '15th' : '25th'}
                      </Chip>
                    ))}
                  </div>
                  <span className="cd-onb-mini-hint tabular-nums">
                    Current cycle: {cycleInfo.cycleStartDate} → {cycleInfo.cycleEndDate} ({cycleInfo.totalDays} days)
                  </span>
                </div>

                <div className="cd-onb-field-block">
                  <span className="cd-onb-mini-lbl">Theme preference</span>
                  <SegmentedControl<ThemePreference>
                    ariaLabel="Preferred theme"
                    value={themePreference}
                    onChange={setThemePreference}
                    fullWidth
                    options={[
                      { value: 'system', label: 'System', icon: <Monitor /> },
                      { value: 'light', label: 'Light', icon: <Sun /> },
                      { value: 'dark', label: 'Dark', icon: <Moon /> },
                    ]}
                  />
                </div>
              </Surface>

              <Surface level="low" bordered radius="xl" className="cd-onb-form-card">
                <div className="cd-onb-optional-head">
                  <Laptop size={16} aria-hidden="true" style={{ color: 'var(--secondary)' }} />
                  <strong>First savings goal (optional)</strong>
                </div>
                <TextField
                  label="Goal title"
                  value={goalTitle}
                  onChange={(e) => {
                    setGoalTitle(e.target.value);
                    setGoalError(null);
                  }}
                  placeholder="e.g. Emergency cushion"
                />
                <TextField
                  label="Target amount (INR)"
                  value={goalTargetInput}
                  onChange={(e) => {
                    setGoalTargetInput(e.target.value);
                    setGoalError(null);
                  }}
                  inputMode="decimal"
                  leading={<IndianRupee />}
                  placeholder="25000"
                />
                {goalError ? (
                  <p className="cd-onb-alloc-error" role="alert">
                    {goalError}
                  </p>
                ) : null}
              </Surface>
            </div>
          )}
        </main>

        {/* Bottom Sticky Action Footer */}
        <footer className="cd-onb-footer">
          {step < 4 ? (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              trailingIcon={<ArrowRight />}
              onClick={handleNext}
            >
              {step === 1 ? 'Get started' : 'Continue'}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              disabled={submitting}
              trailingIcon={<Check />}
              onClick={handleFinish}
            >
              {submitting ? 'Saving locally…' : 'Start using CashDrift'}
            </Button>
          )}
          <span className="cd-onb-privacy-foot">
            <Lock size={12} aria-hidden="true" />
            Local-only · no account required
          </span>
        </footer>
      </div>
    </div>
  );
}
