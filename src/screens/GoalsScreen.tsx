import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  History,
  IndianRupee,
  Pencil,
  Plus,
  Target,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  BottomSheet,
  Button,
  CircularProgress,
  IconButton,
  LinearProgress,
  Surface,
  TextField,
} from '@/components';
import { computeGoalStats } from '@/finance/goals';
import type { GoalContribution, GoalRecord } from '@/finance/models';
import { asPaise, formatPaise, parseRupeeInputToPaise } from '@/finance/money';
import { useFinance } from '@/state/FinanceContext';
import { useTheme } from '@/theme/ThemeContext';

export function GoalsScreen() {
  const {
    goals,
    todayDate,
    safeToSpend,
    addGoal,
    addGoalContribution,
    updateGoalContribution,
    deleteGoalContribution,
    deleteGoal,
  } = useFinance();
  const { customization, updatePreferences } = useTheme();

  // New goal sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [savedInput, setSavedInput] = useState('0');
  const [targetInput, setTargetInput] = useState('');
  const [monthlyInput, setMonthlyInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Add / Edit contribution sheet
  const [contribGoalId, setContribGoalId] = useState<string | null>(null);
  const [editingContrib, setEditingContrib] = useState<GoalContribution | null>(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribDate, setContribDate] = useState(todayDate);
  const [contribNote, setContribNote] = useState('');
  const [contribError, setContribError] = useState<string | null>(null);

  // History sheet
  const [historyGoalId, setHistoryGoalId] = useState<string | null>(null);

  const featured = goals[0] ?? null;
  const secondary = goals.slice(1);
  const contribGoal: GoalRecord | null = goals.find((g) => g.id === contribGoalId) ?? null;
  const historyGoal: GoalRecord | null = goals.find((g) => g.id === historyGoalId) ?? null;

  const openAddContribution = (goal: GoalRecord) => {
    setContribGoalId(goal.id);
    setEditingContrib(null);
    setContribAmount('');
    setContribDate(todayDate);
    setContribNote('');
    setContribError(null);
  };

  const openEditContribution = (goalId: string, entry: GoalContribution) => {
    setHistoryGoalId(null);
    setContribGoalId(goalId);
    setEditingContrib(entry);
    setContribAmount(formatPaise(entry.amountPaise).replace(/,/g, ''));
    setContribDate(entry.date);
    setContribNote(entry.note ?? '');
    setContribError(null);
  };

  const handleSaveContribution = async (e: FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    const amountPaise = parseRupeeInputToPaise(contribAmount);
    if (!amountPaise || amountPaise <= 0) {
      setContribError('Enter a positive amount in ₹ (up to 2 decimals).');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(contribDate)) {
      setContribError('Choose a valid date.');
      return;
    }

    if (editingContrib) {
      await updateGoalContribution(contribGoal.id, editingContrib.id, {
        amountPaise,
        date: contribDate,
        note: contribNote.trim() || undefined,
      });
    } else {
      await addGoalContribution(contribGoal.id, {
        amountPaise,
        date: contribDate,
        note: contribNote.trim() || undefined,
      });
    }
    setContribGoalId(null);
    setEditingContrib(null);
    setContribError(null);
  };

  const handleAddGoal = async (e: FormEvent) => {
    e.preventDefault();
    const targetPaise = parseRupeeInputToPaise(targetInput);
    const savedPaise = parseRupeeInputToPaise(savedInput || '0') ?? asPaise(0);
    const monthlyTargetPaise = parseRupeeInputToPaise(monthlyInput || '0') ?? asPaise(0);

    if (!title.trim()) {
      setError('Enter a goal name.');
      return;
    }
    if (!targetPaise || targetPaise <= 0) {
      setError('Enter a positive target amount.');
      return;
    }

    await addGoal({
      title: title.trim(),
      openingSavedPaise: savedPaise,
      savedPaise,
      targetPaise,
      monthlyTargetPaise,
      tone: goals.length % 2 === 0 ? 'secondary' : 'primary',
      contributions: [],
    });

    setTitle('');
    setSavedInput('0');
    setTargetInput('');
    setMonthlyInput('');
    setError(null);
    setSheetOpen(false);
  };

  const renderStatusLine = (goal: GoalRecord) => {
    const s = computeGoalStats(goal);
    if (s.excessPaise > 0) {
      return `Target reached · ${formatPaise(s.excessPaise, { showSymbol: true })} above goal`;
    }
    if (s.isComplete) {
      return 'Target reached · completed';
    }
    return `${formatPaise(s.remainingPaise, { showSymbol: true })} left to reach goal`;
  };

  return (
    <div className="cd-screen-pane">
      <header className="cd-screen-header">
        <div className="cd-screen-title-group">
          <h1 className="cd-screen-title">Goals</h1>
          <span className="cd-screen-subtitle">Quiet progress toward what matters</span>
        </div>
        <IconButton
          label="Create new goal"
          icon={<Plus />}
          variant="tonal"
          size="sm"
          onClick={() => setSheetOpen(true)}
        />
      </header>

      {!customization.enableGoals ? (
        <section className="cd-goal-empty" aria-labelledby="goals-paused-title">
          <span className="cd-goal-empty-icon" aria-hidden="true">
            <Target size={24} />
          </span>
          <h3 id="goals-paused-title">Goals are hidden</h3>
          <p>
            You turned off the optional Goals module in Customization Studio. Your saved goals remain safely stored locally.
          </p>
          <Button
            variant="primary"
            size="sm"
            onClick={() => updatePreferences({ enableGoals: true })}
          >
            Re-enable Goals
          </Button>
        </section>
      ) : (
        <>
          {safeToSpend.cycleGoalContributionsPaise > 0 ? (
            <Surface level="low" radius="lg" style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-secondary)' }}>
              <strong className="tabular-nums" style={{ color: 'var(--ink-primary)' }}>
                {formatPaise(safeToSpend.cycleGoalContributionsPaise, { showSymbol: true })}
              </strong>{' '}
              saved toward goals this cycle. Safe-to-Spend protects{' '}
              <strong className="tabular-nums" style={{ color: 'var(--ink-primary)' }}>
                {formatPaise(safeToSpend.savingsAllocationPaise, { showSymbol: true })}
              </strong>{' '}
              (planned allocation vs actual contributions — never double-counted).
            </Surface>
          ) : null}

          {featured ? (() => {
            const stats = computeGoalStats(featured);
            return (
              <Surface
                level="lowest"
                bordered
                radius="xl"
                style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
              >
                <div className="cd-goal-hero" style={{ padding: 0, background: 'none', border: 0 }}>
                  <CircularProgress
                    value={stats.percentClamped}
                    size={104}
                    strokeWidth={10}
                    tone="secondary"
                    ariaLabel={`${featured.title} ${stats.percentRaw}% saved`}
                  >
                    <strong
                      className="tabular-nums"
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'var(--text-headline-md)',
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {stats.percentRaw}%
                    </strong>
                    <span style={{ fontSize: '0.625rem', color: 'var(--ink-muted)' }}>
                      {stats.isComplete ? 'done' : 'saved'}
                    </span>
                  </CircularProgress>

                  <div className="cd-goal-hero-body">
                    <div className="cd-sec-row">
                      <span className="cd-goal-eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        {stats.isComplete ? (
                          <>
                            <CheckCircle2 size={12} aria-hidden="true" /> Completed
                          </>
                        ) : (
                          'Priority Goal'
                        )}
                      </span>
                      <IconButton
                        label={`Remove ${featured.title}`}
                        icon={<Trash2 />}
                        variant="standard"
                        size="sm"
                        onClick={() => void deleteGoal(featured.id)}
                      />
                    </div>
                    <h2 className="cd-goal-title">{featured.title}</h2>
                    <div className="cd-goal-amounts tabular-nums">
                      <strong>{formatPaise(stats.savedPaise, { showSymbol: true })}</strong>
                      <span>of {formatPaise(featured.targetPaise, { showSymbol: true })}</span>
                    </div>
                    <span className="cd-goal-note">{renderStatusLine(featured)}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                  <Button
                    variant={stats.isComplete ? 'tonal' : 'primary'}
                    size="sm"
                    leadingIcon={<Plus />}
                    onClick={() => openAddContribution(featured)}
                    fullWidth
                  >
                    Add savings
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leadingIcon={<History />}
                    onClick={() => setHistoryGoalId(featured.id)}
                  >
                    History ({stats.contributionCount})
                  </Button>
                </div>
              </Surface>
            );
          })() : null}

          {secondary.map((g) => {
            const stats = computeGoalStats(g);
            return (
              <Surface
                key={g.id}
                level="low"
                bordered
                radius="lg"
                className="cd-goal-secondary"
                style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}
              >
                <div className="cd-sec-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', minWidth: 0 }}>
                    <strong style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-primary)' }}>
                      {g.title}
                    </strong>
                    {stats.isComplete ? (
                      <span className="cd-preview-pill">Done</span>
                    ) : null}
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    <span className="tabular-nums" style={{ fontSize: 'var(--text-label-md)', color: 'var(--ink-secondary)' }}>
                      {formatPaise(stats.savedPaise, { showSymbol: true })} / {formatPaise(g.targetPaise, { showSymbol: true })}
                    </span>
                    <IconButton
                      label={`Remove ${g.title}`}
                      icon={<Trash2 />}
                      variant="standard"
                      size="sm"
                      onClick={() => void deleteGoal(g.id)}
                    />
                  </div>
                </div>
                <LinearProgress
                  value={stats.percentClamped}
                  label={renderStatusLine(g)}
                  tone="calm"
                  size="md"
                  showPercent
                />
                <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                  <Button
                    variant="tonal"
                    size="sm"
                    leadingIcon={<Plus />}
                    onClick={() => openAddContribution(g)}
                    fullWidth
                  >
                    Add savings
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leadingIcon={<History />}
                    onClick={() => setHistoryGoalId(g.id)}
                  >
                    {stats.contributionCount}
                  </Button>
                </div>
              </Surface>
            );
          })}

          <section className="cd-goal-empty" aria-labelledby="goals-empty-title">
            <span className="cd-goal-empty-icon" aria-hidden="true">
              <Target size={24} />
            </span>
            <h3 id="goals-empty-title">
              {goals.length === 0 ? 'Create your first goal' : 'Add another savings goal'}
            </h3>
            <p>
              Contributions stay strictly on your device and are never counted as ordinary expenses.
            </p>
            <Button variant="tonal" size="sm" leadingIcon={<Plus />} onClick={() => setSheetOpen(true)}>
              New Goal
            </Button>
          </section>
        </>
      )}

      {/* New Goal Sheet */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => {
          setError(null);
          setSheetOpen(false);
        }}
        title="New Savings Goal"
        subtitle="Stored locally on this device"
        footer={
          <>
            <Button variant="outline" onClick={() => setSheetOpen(false)} fullWidth>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="cd-new-goal-form" fullWidth>
              Save Goal
            </Button>
          </>
        }
      >
        <form id="cd-new-goal-form" className="cd-qa-form" onSubmit={handleAddGoal} noValidate>
          <TextField
            label="Goal name"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Travel fund, Emergency buffer"
          />
          <TextField
            label="Target amount (INR)"
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            inputMode="decimal"
            leading={<IndianRupee />}
            placeholder="25000"
          />
          <TextField
            label="Already saved (optional)"
            value={savedInput}
            onChange={(e) => setSavedInput(e.target.value)}
            inputMode="decimal"
            leading={<IndianRupee />}
          />
          <TextField
            label="Monthly target (optional)"
            value={monthlyInput}
            onChange={(e) => setMonthlyInput(e.target.value)}
            inputMode="decimal"
            leading={<IndianRupee />}
            placeholder="3000"
          />
          {error ? <p className="cd-qa-error" role="alert">{error}</p> : null}
        </form>
      </BottomSheet>

      {/* Add / Edit Savings Contribution Sheet */}
      <BottomSheet
        open={Boolean(contribGoal)}
        onClose={() => {
          setContribGoalId(null);
          setEditingContrib(null);
          setContribError(null);
        }}
        title={editingContrib ? 'Edit Contribution' : 'Add Savings'}
        subtitle={
          contribGoal
            ? `${contribGoal.title} · not recorded as an expense`
            : ''
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setContribGoalId(null);
                setEditingContrib(null);
                setContribError(null);
              }}
              fullWidth
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="cd-goal-contrib-form" fullWidth>
              {editingContrib ? 'Update' : 'Save Contribution'}
            </Button>
          </>
        }
      >
        <form id="cd-goal-contrib-form" className="cd-qa-form" onSubmit={handleSaveContribution} noValidate>
          <TextField
            label="Amount (INR)"
            value={contribAmount}
            onChange={(e) => {
              setContribAmount(e.target.value);
              setContribError(null);
            }}
            inputMode="decimal"
            leading={<IndianRupee />}
            placeholder="1000"
          />
          <TextField
            label="Date"
            type="date"
            value={contribDate}
            onChange={(e) => setContribDate(e.target.value)}
          />
          <TextField
            label="Note (optional)"
            value={contribNote}
            onChange={(e) => setContribNote(e.target.value)}
            placeholder="e.g. Bonus set-aside, weekend savings"
          />
          <p style={{ margin: 0, fontSize: 'var(--text-label-sm)', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
            Safe-to-Spend compares total contributions this cycle against your monthly savings allocation, so planned savings are never double-counted.
          </p>
          {contribError ? <p className="cd-qa-error" role="alert">{contribError}</p> : null}
        </form>
      </BottomSheet>

      {/* Contribution History Sheet */}
      <BottomSheet
        open={Boolean(historyGoal)}
        onClose={() => setHistoryGoalId(null)}
        title={historyGoal ? `${historyGoal.title} History` : 'Contribution History'}
        subtitle={
          historyGoal
            ? (() => {
                const st = computeGoalStats(historyGoal);
                return `${formatPaise(st.savedPaise, { showSymbol: true })} saved · ${st.contributionCount} logged`;
              })()
            : ''
        }
        footer={
          historyGoal ? (
            <Button
              variant="primary"
              leadingIcon={<Plus />}
              onClick={() => {
                const target = historyGoal;
                setHistoryGoalId(null);
                openAddContribution(target);
              }}
              fullWidth
            >
              Add savings
            </Button>
          ) : undefined
        }
      >
        {historyGoal ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            {(historyGoal.openingSavedPaise ?? 0) > 0 ? (
              <Surface level="low" radius="md" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-body-sm)' }}>
                <span style={{ color: 'var(--ink-secondary)' }}>Opening balance</span>
                <strong className="tabular-nums">
                  {formatPaise(historyGoal.openingSavedPaise ?? asPaise(0), { showSymbol: true })}
                </strong>
              </Surface>
            ) : null}

            {(historyGoal.contributions ?? []).length === 0 ? (
              <Surface level="low" radius="md" style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-muted)', textAlign: 'center' }}>
                No contributions logged yet. Tap &ldquo;Add savings&rdquo; to record one.
              </Surface>
            ) : (
              (historyGoal.contributions ?? []).map((entry) => (
                <Surface
                  key={entry.id}
                  level="lowest"
                  bordered
                  radius="md"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}
                >
                  <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.125rem' }}>
                    <strong className="tabular-nums" style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-primary)' }}>
                      +{formatPaise(entry.amountPaise, { showSymbol: true })}
                    </strong>
                    <span style={{ fontSize: 'var(--text-label-sm)', color: 'var(--ink-muted)' }}>
                      {entry.date}{entry.note ? ` · ${entry.note}` : ''}
                    </span>
                  </div>
                  <div style={{ display: 'inline-flex', gap: '0.125rem', flexShrink: 0 }}>
                    <IconButton
                      label={`Edit contribution on ${entry.date}`}
                      icon={<Pencil />}
                      size="sm"
                      variant="standard"
                      onClick={() => openEditContribution(historyGoal.id, entry)}
                    />
                    <IconButton
                      label={`Undo contribution on ${entry.date}`}
                      icon={<Undo2 />}
                      size="sm"
                      variant="standard"
                      onClick={() => void deleteGoalContribution(historyGoal.id, entry.id)}
                    />
                  </div>
                </Surface>
              ))
            )}
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}
