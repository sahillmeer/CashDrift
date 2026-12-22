import { Fragment, useState, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Eye,
  Plus,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { CATEGORY_LABELS, formatINR, formatSignedINR, goalCompleted, goalPct, goalSaved } from "../data/mock";
import {
  currentMonthCategoryBreakdown,
  currentMonthTotals,
  dailyCumulative,
  safeToSpend,
  summarizeTransactions,
  visibleUpTo,
} from "../data/aggregates";
import { useGoals, useTransactions } from "../hooks/useFinancialData";
import { todayISO } from "../db/models";
import type { SectionId } from "../theme/preferences";
import { bestForeground, textVariant } from "../theme/themes";
import { useTheme } from "../theme/ThemeProvider";
import { Donut } from "../ui/Donut";
import { TxRow } from "../ui/TxRow";

export function HomeScreen({ sampleData = false, ready = true }: { sampleData?: boolean; ready?: boolean }) {
  const { theme, prefs, updatePrefs } = useTheme();
  const [activeCat, setActiveCat] = useState<number | null>(null);
  const source = sampleData ? "sample" : "personal";
  const {
    items: transactions,
    loading: txLoading,
    error: txError,
    reload: reloadTx,
  } = useTransactions(source, ready);
  const {
    goals,
    loading: goalsLoading,
    error: goalsError,
    reload: reloadGoals,
  } = useGoals(source, ready);

  const today = todayISO();
  // Future-dated records stay stored but never affect current summaries.
  const visibleTx = visibleUpTo(transactions, today);
  const totals = summarizeTransactions(visibleTx);
  const monthTotals = currentMonthTotals(visibleTx, today);
  const breakdown = currentMonthCategoryBreakdown(visibleTx, today);
  // Budgets are source-isolated: sample mode never sees the personal budget and vice versa.
  const activeBudgetPaise = prefs.sampleData ? prefs.sampleMonthlyBudgetPaise : prefs.monthlyBudgetPaise;
  const safe = safeToSpend(visibleTx, activeBudgetPaise, today);
  const budgetRupees = activeBudgetPaise !== null ? activeBudgetPaise / 100 : null;
  const { points: sparkPoints, hasData: sparkHasData } = dailyCumulative(visibleTx, today, 30);
  const sparkPath = (() => {
    if (!sparkHasData || sparkPoints.length < 2) return "";
    const min = Math.min(...sparkPoints);
    const max = Math.max(...sparkPoints);
    const range = max - min || 1;
    return sparkPoints
      .map((v, i) => `${i === 0 ? "M" : "L"}${((i / (sparkPoints.length - 1)) * 300).toFixed(1)} ${(48 - ((v - min) / range) * 40).toFixed(1)}`)
      .join(" ");
  })();
  const goalPreviews = goals.filter((g) => !goalCompleted(g)).slice(0, 2);
  const dbLoading = txLoading || goalsLoading;
  const dbError = txError || goalsError;

  const displayName = prefs.profile.name.trim();
  const hasName = displayName.length > 0;
  const avatarTone = prefs.profile.avatarTone as keyof typeof theme.categories | "";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  const heroSection = (
    <section className="hero" aria-label="Financial overview">
      <div className="hero-blob hero-blob-a" />
      <div className="hero-blob hero-blob-b" />
      <div className="hero-top">
        <p className="hero-label">Total balance</p>
        <span className="hero-month">December 2026</span>
      </div>
      <p className="hero-amount">
        {totals.net < 0 ? `−${formatINR(Math.abs(totals.net))}` : formatINR(totals.net)}
        <Eye size={18} className="hero-eye" aria-label="Balance visibility" />
      </p>
      <div className="hero-flow">
        <span className="flow-pill flow-in">
          <ArrowDownLeft size={15} /> In&nbsp;<strong>{formatINR(monthTotals.income)}</strong>
        </span>
        <span className="flow-pill flow-out">
          <ArrowUpRight size={15} /> Out&nbsp;<strong>{formatINR(monthTotals.expense)}</strong>
        </span>
      </div>
      {sparkPath ? (
        <svg viewBox="0 0 300 56" className="sparkline" aria-hidden="true">
          <path
            d={sparkPath}
            fill="none"
            stroke="var(--hero-in)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="sparkline-line"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 300 56" className="sparkline" aria-hidden="true">
          <path d="M0 42 L300 42" fill="none" stroke="var(--hero-in)" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" opacity={0.6} />
        </svg>
      )}
    </section>
  );

  const quickAddSection = (
    <button type="button" className="quick-add">
      <span className="quick-add-icon"><Plus size={20} /></span>
      <span className="quick-add-text">
        <strong>Quick add</strong>
        <small>Expense · Income · Transfer</small>
      </span>
      <Sparkles size={18} className="quick-add-spark" />
    </button>
  );

  const safeSection = (
    <section className="panel safe-panel" aria-label="Safe to spend">
      <h2>Safe to spend</h2>
      <div className="safe-ring-wrap">
        <svg viewBox="0 0 120 120" className="safe-ring" aria-hidden="true">
          <defs>
            <linearGradient id="safeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" style={{ stopColor: "var(--accent-teal)" }} />
              <stop offset="100%" style={{ stopColor: "var(--accent-green)" }} />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="46" fill="none" stroke="var(--surface-container)" strokeWidth="11" />
          <circle
            cx="60" cy="60" r="46" fill="none"
            stroke="url(#safeGrad)" strokeWidth="11" strokeLinecap="round"
            strokeDasharray={`${safe.fraction * 2 * Math.PI * 46} ${2 * Math.PI * 46}`}
            transform="rotate(-90 60 60)"
            className="safe-ring-progress"
          />
        </svg>
        <div className="safe-ring-centre">
          <strong>{safe.remaining !== null ? formatINR(safe.remaining) : "₹0"}</strong>
          <small>{safe.remaining !== null ? "left this month" : "no budget set"}</small>
        </div>
      </div>
      <p className="panel-note">
        {safe.remaining !== null && budgetRupees !== null
          ? safe.remaining > 0
            ? `of ${formatINR(budgetRupees)} · you're in flow`
            : `of ${formatINR(budgetRupees)} · budget reached`
          : "Set a monthly budget in You to unlock safe-to-spend"}
      </p>
    </section>
  );

  const categoriesSection = (
    <section className="panel" aria-label="Spending by category">
      <h2>Where it went</h2>
      {breakdown.length > 0 ? (
        <>
      <Donut
        segments={breakdown.map((b) => ({
          name: CATEGORY_LABELS[b.key],
          pct: b.pct,
          color: theme.categories[b.key],
        }))}
        centreTop="Spent"
        centreValue={formatINR(monthTotals.expense)}
        active={activeCat}
        onActiveChange={setActiveCat}
        onSelect={setActiveCat}
      />
      <ul className="legend">
        {breakdown.map((slice, i) => (
          <li key={slice.key}>
            <button
              type="button"
              className={`legend-item${activeCat === i ? " is-active" : ""}`}
              onMouseEnter={() => setActiveCat(i)}
              onMouseLeave={() => setActiveCat(null)}
              onFocus={() => setActiveCat(i)}
              onBlur={() => setActiveCat(null)}
              onClick={() => setActiveCat(i)}
            >
              <span className="legend-dot" style={{ background: theme.categories[slice.key] }} />
              <span className="legend-name">{CATEGORY_LABELS[slice.key]}</span>
              <span className="legend-amount">{formatINR(slice.total)}</span>
            </button>
          </li>
        ))}
      </ul>
        </>
      ) : (
        <div className="home-empty">
          <span className="home-empty-ring" aria-hidden="true" />
          <p>No spending yet — your categories will appear here as you add transactions.</p>
        </div>
      )}
    </section>
  );

  const goalsSection = (
    <section aria-label="Savings goals">
      <div className="section-head">
        <h2>Drifting toward goals</h2>
        {goalPreviews.length > 0 && <span className="section-link">View all</span>}
      </div>
      {goalPreviews.length === 0 ? (
        <div className="goal goal-empty-card">
          <span className="goal-chip" style={{ background: "var(--surface-container)", color: "var(--ink-muted)" }}>
            <ShieldCheck size={20} />
          </span>
          <div className="goal-body">
            <strong>No goals yet</strong>
            <small>Set your first savings goal from the Goals tab.</small>
          </div>
        </div>
      ) : (
        goalPreviews.map((goal) => {
          const color = theme.categories[goal.colorKey];
          const pct = goalPct(goal);
          const Icon = goal.icon;
          if (goal.viz === "segments") {
            const filled = Math.round(pct / 10);
            return (
              <div key={goal.id} className="goal goal-segments">
                <span className="goal-chip" style={{ background: color }}><Icon size={20} /></span>
                <div className="goal-body">
                  <div className="goal-row">
                    <strong>{goal.name}</strong>
                    <span>{formatINR(goalSaved(goal))} <small>of {formatINR(goal.targetAmount)}</small></span>
                  </div>
                  <div className="segments" aria-hidden="true">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <span key={i} className={i < filled ? "seg seg-on" : "seg"} />
                    ))}
                  </div>
                </div>
                <span className="goal-pct" style={{ color: textVariant(color, theme.modes[prefs.mode].surface) }}>{pct}%</span>
              </div>
            );
          }
          return (
            <div key={goal.id} className="goal goal-bar">
              <span className="goal-chip" style={{ background: color }}><Icon size={20} /></span>
              <div className="goal-body">
                <div className="goal-row">
                  <strong>{goal.name}</strong>
                  <span>{formatINR(goalSaved(goal))} <small>of {formatINR(goal.targetAmount)}</small></span>
                </div>
                <div className="bar"><span className="bar-fill" style={{ width: `${pct}%` }} /></div>
              </div>
              <span className="goal-pct" style={{ color: textVariant(color, theme.modes[prefs.mode].surface) }}>{pct}%</span>
            </div>
          );
        })
      )}
    </section>
  );

  const transactionsSection = (
    <section aria-label="Recent transactions">
      <div className="section-head">
        <h2>Recent flow</h2>
        <span className="section-link">See all</span>
      </div>
      {visibleTx.length > 0 ? (
        <ul className="tx-list">
          {visibleTx.slice(0, 5).map((tx) => (
            <TxRow
              key={tx.id}
              name={tx.name}
              detail={`${CATEGORY_LABELS[tx.categoryKey]} · ${tx.time}`}
              amount={formatSignedINR(tx.amount)}
              positive={tx.amount >= 0}
              icon={tx.icon}
              color={theme.categories[tx.categoryKey]}
            />
          ))}
        </ul>
      ) : (
        <p className="home-empty-text">Transactions you add will appear here.</p>
      )}
    </section>
  );

  const sectionNodes: Record<SectionId, ReactNode> = {
    hero: heroSection,
    quickadd: quickAddSection,
    safespend: safeSection,
    categories: categoriesSection,
    goals: goalsSection,
    transactions: transactionsSection,
  };

  // Render visible sections in the user's configured order. Safe-to-spend
  // and Categories share a two-column duo when both are visible (the
  // original layout); alone, each takes the full row.
  const visibleOrder = prefs.dashboard.order.filter((id) => !prefs.dashboard.hidden.includes(id));
  const rendered: ReactNode[] = [];
  const consumed = new Set<SectionId>();
  for (const id of visibleOrder) {
    if (consumed.has(id)) continue;
    if (id === "safespend" || id === "categories") {
      // Respect the user's relative order of the pair inside the duo.
      const duoIds = visibleOrder.filter((x) => x === "safespend" || x === "categories");
      const duo = (
        <div className={`duo${duoIds.length < 2 ? " duo-sole" : ""}`}>
          {duoIds.map((duoId) => (
            <Fragment key={duoId}>{sectionNodes[duoId]}</Fragment>
          ))}
        </div>
      );
      rendered.push(
        <div key={`duo-${id}`} className="rise" style={{ animationDelay: `${70 + rendered.length * 70}ms` }}>
          {duo}
        </div>,
      );
      consumed.add("safespend");
      consumed.add("categories");
      continue;
    }
    rendered.push(
      <div key={id} className="rise" style={{ animationDelay: `${70 + rendered.length * 70}ms` }}>
        {sectionNodes[id]}
      </div>,
    );
    consumed.add(id);
  }

  return (
    <div className="screen">
      {/* ── Greeting (always first) ────────────────── */}
      <header className="greeting rise" style={{ animationDelay: "0ms" }}>
        <div
          className="avatar"
          aria-hidden="true"
          style={
            avatarTone
              ? {
                  background: theme.categories[avatarTone],
                  color: bestForeground([theme.categories[avatarTone]]),
                }
              : undefined
          }
        >
          {initials || <User size={24} />}
        </div>
        <div className="greeting-text">
          <p className="eyebrow">{hasName ? "Good evening" : "Welcome to CashDrift"}</p>
          <h1>{hasName ? displayName : "Your money, your space"}</h1>
          <p className="identity-line">
            Understand <span>·</span> Personalise <span>·</span> Improve
          </p>
        </div>
        <button type="button" className="icon-btn" aria-label="Notifications">
          <Bell size={20} />
          <span className="icon-btn-dot" />
        </button>
      </header>

      {!prefs.onboardingDone && (
        <section className="welcome-card rise" style={{ animationDelay: "40ms" }} aria-label="Getting started">
          <h2>Start your way</h2>
          <p>
            CashDrift opens empty — your space, your records. Or take a quick tour
            with clearly-labelled sample data you can clear anytime.
          </p>
          <div className="welcome-actions">
            <button
              type="button"
              className="m3-btn m3-btn-tonal"
              onClick={() => updatePrefs({ onboardingDone: true, sampleData: false })}
            >
              Start fresh
            </button>
            <button
              type="button"
              className="m3-btn m3-btn-filled"
              onClick={() => updatePrefs({ onboardingDone: true, sampleData: true })}
            >
              Explore with sample data
            </button>
          </div>
        </section>
      )}

      {dbLoading ? (
        <div className="db-state rise" aria-live="polite">
          <span className="db-spinner" aria-hidden="true" />
          <p>Loading your dashboard…</p>
        </div>
      ) : dbError && transactions.length === 0 && goals.length === 0 ? (
        <div className="db-state rise" role="alert">
          <h2>Couldn't load your dashboard</h2>
          <p>{dbError}</p>
          <button
            type="button"
            className="m3-btn m3-btn-filled"
            onClick={() => {
              void reloadTx();
              void reloadGoals();
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          {dbError && (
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
          )}
          {rendered}
        </>
      )}
    </div>
  );
}
