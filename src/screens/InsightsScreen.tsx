import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronRight, Sparkles, Target } from 'lucide-react';
import { Button, LinearProgress, SegmentedControl, Surface, TextField } from '@/components';
import {
  CategoryDonutChart,
  IncomeExpenseLineChart,
  SpendingBarChart,
} from '@/components/Charts/InsightsCharts';
import { calculateValueScoreShare } from '@/finance/calculations';
import {
  buildCategoryDonutSeries,
  buildGoalsInsights,
  buildTimeSeries,
  resolveInsightsDateRange,
  type BarGranularity,
  type InsightsRangePreset,
} from '@/finance/insights';
import { offsetLocalDate } from '@/finance/models';
import { formatPaise } from '@/finance/money';
import { useRouter } from '@/navigation/RouterContext';
import { WeeklyReviewSheet } from '@/shell/WeeklyReviewSheet';
import { useFinance } from '@/state/FinanceContext';
import { useTheme } from '@/theme/ThemeContext';

const WEEKDAY_LABEL: Record<string, string> = {
  sun: 'Sunday',
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
};

function defaultPresetFromPref(pref: 'day' | 'week' | 'month'): InsightsRangePreset {
  return pref === 'week' ? 'week' : 'month';
}

export function InsightsScreen() {
  const { navigate } = useRouter();
  const { customization } = useTheme();
  const {
    profile,
    todayDate,
    transactions,
    categories,
    goals,
    categoryBudgetProgress,
  } = useFinance();

  const [rangePreset, setRangePreset] = useState<InsightsRangePreset>(() =>
    defaultPresetFromPref(customization.summaryPeriodDefault)
  );
  const [customStart, setCustomStart] = useState(() => offsetLocalDate(todayDate, -29));
  const [customEnd, setCustomEnd] = useState(todayDate);
  const [barGranularity, setBarGranularity] = useState<BarGranularity>('daily');
  const [reviewOpen, setReviewOpen] = useState(false);

  useEffect(() => {
    setRangePreset(defaultPresetFromPref(customization.summaryPeriodDefault));
  }, [customization.summaryPeriodDefault]);

  const range = useMemo(
    () => resolveInsightsDateRange(rangePreset, todayDate, customStart, customEnd),
    [rangePreset, todayDate, customStart, customEnd]
  );

  // Pick a sensible default bar granularity when switching range
  useEffect(() => {
    if (range.dayCount <= 14) setBarGranularity('daily');
    else if (range.dayCount <= 45) setBarGranularity('daily');
    else setBarGranularity('weekly');
  }, [range.dayCount]);

  const rangeTransactions = useMemo(
    () => transactions.filter((t) => t.date >= range.startDate && t.date <= range.endDate),
    [transactions, range.startDate, range.endDate]
  );

  const untaggedWeek = useMemo(() => {
    const start = offsetLocalDate(todayDate, -6);
    return transactions.filter(
      (t) =>
        t.type === 'expense' &&
        t.valueScore === null &&
        t.date >= start &&
        t.date <= todayDate
    );
  }, [transactions, todayDate]);

  const barSeries = useMemo(
    () => buildTimeSeries(transactions, range.startDate, range.endDate, barGranularity),
    [transactions, range.startDate, range.endDate, barGranularity]
  );

  const lineGranularity: BarGranularity =
    range.dayCount > 62 ? 'monthly' : range.dayCount > 14 ? 'weekly' : 'daily';

  const cashFlowSeries = useMemo(
    () => buildTimeSeries(transactions, range.startDate, range.endDate, lineGranularity),
    [transactions, range.startDate, range.endDate, lineGranularity]
  );

  const donut = useMemo(
    () => buildCategoryDonutSeries(transactions, categories, range.startDate, range.endDate),
    [transactions, categories, range.startDate, range.endDate]
  );

  const share = useMemo(() => calculateValueScoreShare(rangeTransactions), [rangeTransactions]);
  const goalInsights = useMemo(
    () => buildGoalsInsights(goals, range.startDate, range.endDate),
    [goals, range.startDate, range.endDate]
  );

  const barCard = (
    <Surface
      key="bar"
      level="lowest"
      bordered
      radius="xl"
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
    >
      <div className="cd-sec-row" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2 className="cd-sec-heading">Spending Trend</h2>
          <span className="tabular-nums" style={{ fontSize: 'var(--text-label-sm)', color: 'var(--ink-muted)' }}>
            {formatPaise(barSeries.totalExpensePaise, { showSymbol: true })} total · tap a bar
          </span>
        </div>
      </div>
      <SegmentedControl<BarGranularity>
        ariaLabel="Spending bar aggregation"
        value={barGranularity}
        onChange={setBarGranularity}
        fullWidth
        options={[
          { value: 'daily', label: 'Daily' },
          { value: 'weekly', label: 'Weekly' },
          { value: 'monthly', label: 'Monthly' },
        ]}
      />
      <SpendingBarChart
        buckets={barSeries.buckets}
        maxPaise={barSeries.maxExpensePaise}
        ariaLabel={`Spending bar chart (${barGranularity}) from ${range.startDate} to ${range.endDate}`}
      />
    </Surface>
  );

  const donutCard = (
    <Surface
      key="donut"
      level="lowest"
      bordered
      radius="xl"
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
    >
      <div className="cd-insight-total">
        <h2 className="cd-sec-heading">By Category</h2>
        <strong
          className="tabular-nums"
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'var(--text-title-md)',
            color: 'var(--ink-primary)',
          }}
        >
          {formatPaise(donut.totalPaise, { showSymbol: true })}
        </strong>
      </div>
      <CategoryDonutChart slices={donut.slices} totalPaise={donut.totalPaise} />
      <button
        type="button"
        className="cd-sec-link"
        onClick={() => navigate('categories')}
        style={{ alignSelf: 'flex-start' }}
      >
        Manage categories &amp; budgets <ChevronRight size={14} aria-hidden="true" />
      </button>
    </Surface>
  );

  const lineCard = (
    <Surface
      key="line"
      level="lowest"
      bordered
      radius="xl"
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
    >
      <div className="cd-sec-row">
        <div>
          <h2 className="cd-sec-heading">Income vs Expenses</h2>
          <span className="tabular-nums" style={{ fontSize: 'var(--text-label-sm)', color: 'var(--ink-muted)' }}>
            Net: {cashFlowSeries.netPaise >= 0 ? '+' : '−'}
            {formatPaise(Math.abs(cashFlowSeries.netPaise) as typeof cashFlowSeries.totalIncomePaise, {
              showSymbol: true,
            })}
          </span>
        </div>
        <span className="cd-preview-pill">{lineGranularity}</span>
      </div>
      <IncomeExpenseLineChart
        buckets={cashFlowSeries.buckets}
        maxPaise={cashFlowSeries.maxCombinedPaise}
      />
    </Surface>
  );

  const budgetComparisonCard = customization.enableCategoryBudgets ? (
    <Surface
      key="budgets"
      level="lowest"
      bordered
      radius="xl"
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
    >
      <div className="cd-sec-row">
        <h2 className="cd-sec-heading">Budget vs Actual</h2>
        <button
          type="button"
          className="cd-sec-link"
          onClick={() => navigate('categories')}
        >
          Edit <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
      {categoryBudgetProgress.length === 0 ? (
        <p style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-muted)' }}>
          Set optional category spending limits in Categories &amp; Budgets to compare actual spend against targets.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
          {categoryBudgetProgress.map((item) => (
            <LinearProgress
              key={item.budget.id}
              value={item.barPercent}
              label={`${item.displayName} · ${formatPaise(item.spentPaise, { showSymbol: true })} of ${formatPaise(item.budget.limitPaise, { showSymbol: true })}`}
              tone={item.status === 'calm' ? 'calm' : 'warm'}
              size="md"
              showPercent
            />
          ))}
        </div>
      )}
    </Surface>
  ) : null;

  const goalsCard = customization.enableGoals ? (
    <Surface
      key="goals"
      level="lowest"
      bordered
      radius="xl"
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
    >
      <div className="cd-sec-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Target size={16} aria-hidden="true" style={{ color: 'var(--secondary)' }} />
          <h2 className="cd-sec-heading">Savings Goals Trend</h2>
        </div>
        <button type="button" className="cd-sec-link" onClick={() => navigate('goals')}>
          Open <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>

      {goals.length === 0 ? (
        <p style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-muted)' }}>
          Create a savings goal and log contributions to track your progress trend here.
        </p>
      ) : (
        <>
          <LinearProgress
            value={goalInsights.overallPercent}
            label={`${formatPaise(goalInsights.totalSavedPaise, { showSymbol: true })} saved of ${formatPaise(goalInsights.totalTargetPaise, { showSymbol: true })}`}
            tone="calm"
            size="md"
            showPercent
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', fontSize: 'var(--text-label-sm)', color: 'var(--ink-secondary)' }}>
            <span className="cd-preview-pill">{goalInsights.activeCount} active</span>
            <span className="cd-preview-pill">{goalInsights.completedCount} completed</span>
            <span className="cd-preview-pill tabular-nums">
              {formatPaise(goalInsights.rangeContributedPaise, { showSymbol: true })} in range
            </span>
          </div>
          {goalInsights.trendBuckets.length > 0 ? (
            <SpendingBarChart
              buckets={goalInsights.trendBuckets.map((b) => ({
                key: b.key,
                label: b.label,
                fullLabel: b.fullLabel,
                expensePaise: b.amountPaise,
                incomePaise: b.amountPaise,
                netPaise: b.amountPaise,
              }))}
              maxPaise={goalInsights.maxTrendPaise}
              ariaLabel="Monthly goal contributions trend"
              tone="secondary"
            />
          ) : (
            <p style={{ fontSize: 'var(--text-label-sm)', color: 'var(--ink-muted)' }}>
              Log a contribution on any goal to build your monthly savings trend chart.
            </p>
          )}
        </>
      )}
    </Surface>
  ) : null;

  const valueScoreCard = (
    <Surface
      key="value-score"
      level="container"
      radius="xl"
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
    >
      <div className="cd-sec-row">
        <h2 className="cd-sec-heading">Value Score by ₹ spent</h2>
        <span className="cd-preview-pill">
          {formatPaise(share.taggedTotalPaise, { showSymbol: true })} tagged
        </span>
      </div>

      <div
        className="cd-vshare-bar"
        role="img"
        aria-label={`Spend satisfaction share: ${share.worthPct}% Worth It, ${share.neutralPct}% Neutral, ${share.regretPct}% Regret`}
      >
        {share.taggedTotalPaise > 0 ? (
          <>
            <span className="cd-vshare-seg cd-vshare-seg--worth" style={{ width: `${share.worthPct}%` }} />
            <span className="cd-vshare-seg cd-vshare-seg--neutral" style={{ width: `${share.neutralPct}%` }} />
            <span className="cd-vshare-seg cd-vshare-seg--regret" style={{ width: `${share.regretPct}%` }} />
          </>
        ) : (
          <span className="cd-vshare-seg" style={{ width: '100%', backgroundColor: 'var(--surface-high)' }} />
        )}
      </div>

      <div className="cd-vshare-grid">
        <div className="cd-vshare-stat">
          <span className="cd-vshare-stat-head">
            <i className="cd-vshare-dot cd-vshare-dot--worth" aria-hidden="true" />
            Worth It
          </span>
          <span className="cd-vshare-stat-pct tabular-nums">{share.worthPct}%</span>
          <span className="cd-vshare-stat-amt tabular-nums">
            {formatPaise(share.worthPaise, { showSymbol: true })}
          </span>
        </div>
        <div className="cd-vshare-stat">
          <span className="cd-vshare-stat-head">
            <i className="cd-vshare-dot cd-vshare-dot--neutral" aria-hidden="true" />
            Neutral
          </span>
          <span className="cd-vshare-stat-pct tabular-nums">{share.neutralPct}%</span>
          <span className="cd-vshare-stat-amt tabular-nums">
            {formatPaise(share.neutralPaise, { showSymbol: true })}
          </span>
        </div>
        <div className="cd-vshare-stat">
          <span className="cd-vshare-stat-head">
            <i className="cd-vshare-dot cd-vshare-dot--regret" aria-hidden="true" />
            Regret
          </span>
          <span className="cd-vshare-stat-pct tabular-nums">{share.regretPct}%</span>
          <span className="cd-vshare-stat-amt tabular-nums">
            {formatPaise(share.regretPaise, { showSymbol: true })}
          </span>
        </div>
      </div>

      <p
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.5rem',
          fontSize: 'var(--text-body-sm)',
          color: 'var(--ink-secondary)',
          lineHeight: 'var(--leading-relaxed)',
        }}
      >
        <Sparkles size={15} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.1875rem', color: 'var(--primary)' }} />
        <span>
          {share.reflection} Review day: <strong>{WEEKDAY_LABEL[profile.weeklyReviewDay ?? 'sun']}</strong>.
        </span>
      </p>

      <Button
        variant={untaggedWeek.length > 0 ? 'primary' : 'tonal'}
        size="sm"
        leadingIcon={untaggedWeek.length > 0 ? <Sparkles /> : <CheckCircle2 />}
        onClick={() => setReviewOpen(true)}
        fullWidth
      >
        {untaggedWeek.length > 0
          ? `Review ${untaggedWeek.length} untagged ${untaggedWeek.length === 1 ? 'expense' : 'expenses'}`
          : 'Weekly review complete'}
      </Button>
    </Surface>
  );

  return (
    <div className="cd-screen-pane">
      <header className="cd-screen-header">
        <div className="cd-screen-title-group">
          <h1 className="cd-screen-title">Insights</h1>
          <span className="cd-screen-subtitle">{range.label} · local data</span>
        </div>
        <span className="cd-preview-pill">Local</span>
      </header>

      <SegmentedControl<InsightsRangePreset>
        ariaLabel="Insights date range"
        value={rangePreset}
        onChange={setRangePreset}
        fullWidth
        options={[
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'last-month', label: 'Last mo' },
          { value: 'custom', label: 'Custom' },
        ]}
      />

      {rangePreset === 'custom' ? (
        <Surface
          level="low"
          radius="lg"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 'var(--space-2)',
          }}
        >
          <TextField
            label="From"
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
          />
          <TextField
            label="To"
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
          />
        </Surface>
      ) : null}

      {customization.insightsEmphasis === 'value-score'
        ? [valueScoreCard, donutCard, barCard, lineCard, budgetComparisonCard, goalsCard]
        : [donutCard, barCard, lineCard, budgetComparisonCard, goalsCard, valueScoreCard]}

      <WeeklyReviewSheet
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        untaggedExpenses={untaggedWeek}
      />
    </div>
  );
}
