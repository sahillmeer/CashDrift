import { useState, type ReactNode } from 'react';
import { ChevronRight, Moon, Sun, AlertTriangle } from 'lucide-react';
import { IconButton, LinearProgress, SafeToSpendHero, Surface, TransactionRow } from '@/components';
import { CashDriftLogo } from '@/components/BrandMark/CashDriftLogo';
import { formatShortDay, toTransactionRowItem } from '@/data/formatters';
import { buildSafeToSpendHeroProps, calculateTimeCost } from '@/finance/calculations';
import type { HomeSectionId } from '@/customization/model';
import type { TransactionRecord } from '@/finance/models';
import { formatPaise, formatPaiseCompact } from '@/finance/money';
import { useRouter } from '@/navigation/RouterContext';
import { TransactionDetailSheet } from '@/shell/TransactionDetailSheet';
import { useFinance } from '@/state/FinanceContext';
import { useTheme } from '@/theme/ThemeContext';

export function HomeScreen() {
  const { theme, toggleTheme, customization } = useTheme();
  const { navigate, openQuickAdd } = useRouter();
  const {
    ready,
    storageError,
    todayDate,
    profile,
    categories,
    transactions,
    categoryBudgetProgress,
    safeToSpend,
    monthlySummary,
  } = useFinance();

  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const selectedTx: TransactionRecord | null =
    transactions.find((t) => t.id === selectedTxId) ?? null;

  const heroProps = buildSafeToSpendHeroProps(safeToSpend, profile);
  const spentTodayTimeCost = calculateTimeCost(
    safeToSpend.spentTodayPaise,
    profile,
    safeToSpend.totalDays
  ).shortLabel;
  const recent = transactions.slice(0, 4);

  const sectionNodes: Record<HomeSectionId, ReactNode> = {
    hero: (
      <div key="hero" data-home-section="hero">
        <SafeToSpendHero data={heroProps} />
      </div>
    ),
    overview: (
      <section
        key="overview"
        data-home-section="overview"
        aria-label="Financial overview"
        className="cd-overview-band"
      >
        <div className="cd-overview-cell">
          <span className="cd-overview-lbl">Spent today</span>
          <span className="cd-overview-val tabular-nums">
            {formatPaise(safeToSpend.spentTodayPaise, { showSymbol: true })}
          </span>
          <span className="cd-overview-hint">{spentTodayTimeCost}</span>
        </div>
        <div className="cd-overview-cell">
          <span className="cd-overview-lbl">Flexible pool</span>
          <span className="cd-overview-val tabular-nums">
            {formatPaiseCompact(safeToSpend.remainingPoolPaise)}
          </span>
          <span className="cd-overview-hint">{safeToSpend.daysLeft}d left</span>
        </div>
        <div className="cd-overview-cell">
          <span className="cd-overview-lbl">Income (mo)</span>
          <span className="cd-overview-val tabular-nums">
            {formatPaiseCompact(monthlySummary.totalIncomePaise)}
          </span>
          <span className="cd-overview-hint">Recorded</span>
        </div>
      </section>
    ),
    budgets:
      customization.enableCategoryBudgets && categoryBudgetProgress.length > 0 ? (
        <section
          key="budgets"
          data-home-section="budgets"
          aria-labelledby="home-budgets-title"
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}
        >
          <div className="cd-sec-row">
            <h2 id="home-budgets-title" className="cd-sec-heading">Category budgets</h2>
            <button
              type="button"
              className="cd-sec-link"
              onClick={() => navigate('categories')}
            >
              Manage <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
          <Surface
            level="lowest"
            bordered
            radius="lg"
            style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
          >
            {categoryBudgetProgress.slice(0, 3).map((item) => (
              <LinearProgress
                key={item.budget.id}
                value={item.barPercent}
                size="sm"
                tone={item.status === 'calm' ? 'calm' : 'warm'}
                label={`${item.displayName} · ${formatPaise(item.spentPaise, { showSymbol: true })} / ${formatPaise(item.budget.limitPaise, { showSymbol: true })}`}
                showPercent
              />
            ))}
          </Surface>
        </section>
      ) : null,
    recent: (
      <section
        key="recent"
        data-home-section="recent"
        aria-labelledby="home-recent-title"
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}
      >
        <div className="cd-sec-row">
          <h2 id="home-recent-title" className="cd-sec-heading">Recent activity</h2>
          <button
            type="button"
            className="cd-sec-link"
            onClick={() => navigate('activity')}
          >
            See all <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>

        <Surface level="lowest" bordered radius="lg" padded={false}>
          {!ready ? (
            <div className="cd-empty-inline">
              <span>Loading local records…</span>
            </div>
          ) : recent.length === 0 ? (
            <div className="cd-empty-inline">
              <strong style={{ color: 'var(--ink-primary)' }}>No entries yet</strong>
              <span style={{ fontSize: 'var(--text-body-sm)' }}>
                Tap + below to record your first expense or income locally.
              </span>
              <button type="button" className="cd-sec-link" onClick={() => openQuickAdd('expense')}>
                Add first expense <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="cd-tx-list">
              {recent.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={toTransactionRowItem(tx, profile, safeToSpend.totalDays, todayDate, categories)}
                  onSelect={() => setSelectedTxId(tx.id)}
                />
              ))}
            </div>
          )}
        </Surface>
      </section>
    ),
  };

  return (
    <div className="cd-screen-pane">
      <header className="cd-screen-header">
        <div className="cd-home-brand">
          <CashDriftLogo size={34} />
          <div className="cd-home-greeting">
            <strong>CashDrift</strong>
            <span>
              {formatShortDay(todayDate, profile.dateFormat ?? 'd-mmm')} ·{' '}
              {profile.mode === 'income' ? 'Income Mode' : 'Student Mode'}
            </span>
          </div>
        </div>
        <IconButton
          label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          icon={theme === 'dark' ? <Sun /> : <Moon />}
          variant="tonal"
          size="sm"
          onClick={toggleTheme}
        />
      </header>

      {storageError ? (
        <Surface level="container" radius="lg" style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <AlertTriangle size={16} aria-hidden="true" style={{ color: 'var(--status-danger)', flexShrink: 0 }} />
          <span style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-primary)' }}>{storageError}</span>
        </Surface>
      ) : null}

      {customization.homeSections
        .filter((sec) => sec.visible)
        .map((sec) => sectionNodes[sec.id])}

      <TransactionDetailSheet transaction={selectedTx} onClose={() => setSelectedTxId(null)} />
    </div>
  );
}
