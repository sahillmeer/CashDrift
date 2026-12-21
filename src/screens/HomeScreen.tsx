import { Fragment, useState, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Eye,
  Plane,
  Plus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { MOCK_CATEGORIES, MOCK_TRANSACTIONS } from "../data/mock";
import type { SectionId } from "../theme/preferences";
import { bestForeground, textVariant } from "../theme/themes";
import { useTheme } from "../theme/ThemeProvider";
import { Donut } from "../ui/Donut";
import { TxRow } from "../ui/TxRow";

export function HomeScreen() {
  const { theme, prefs } = useTheme();
  const [activeCat, setActiveCat] = useState<number | null>(null);

  const categories = MOCK_CATEGORIES.map((cat) => ({
    ...cat,
    color: theme.categories[cat.key],
  }));

  const displayName = prefs.profile.name.trim() || "Sahil";
  const avatarTone = prefs.profile.avatarTone as keyof typeof theme.categories | "";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "SM";

  const heroSection = (
    <section className="hero" aria-label="Financial overview">
      <div className="hero-blob hero-blob-a" />
      <div className="hero-blob hero-blob-b" />
      <div className="hero-top">
        <p className="hero-label">Total balance</p>
        <span className="hero-month">December 2026</span>
      </div>
      <p className="hero-amount">
        ₹1,84,320
        <Eye size={18} className="hero-eye" aria-label="Balance visibility" />
      </p>
      <div className="hero-flow">
        <span className="flow-pill flow-in">
          <ArrowDownLeft size={15} /> In&nbsp;<strong>₹92,400</strong>
        </span>
        <span className="flow-pill flow-out">
          <ArrowUpRight size={15} /> Out&nbsp;<strong>₹47,180</strong>
        </span>
      </div>
      <svg viewBox="0 0 300 56" className="sparkline" aria-hidden="true">
        <path
          d="M0 44 C30 40 45 28 70 32 C95 36 110 18 140 22 C170 26 185 10 215 14 C245 18 265 6 300 10"
          fill="none"
          stroke="var(--hero-in)"
          strokeWidth="3"
          strokeLinecap="round"
          className="sparkline-line"
        />
        <circle cx="300" cy="10" r="4.5" fill="var(--hero-out)" />
      </svg>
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
            strokeDasharray={`${0.68 * 2 * Math.PI * 46} ${2 * Math.PI * 46}`}
            transform="rotate(-90 60 60)"
            className="safe-ring-progress"
          />
        </svg>
        <div className="safe-ring-centre">
          <strong>₹12,450</strong>
          <small>left this month</small>
        </div>
      </div>
      <p className="panel-note">of ₹30,000 · you're in flow</p>
    </section>
  );

  const categoriesSection = (
    <section className="panel" aria-label="Spending by category">
      <h2>Where it went</h2>
      <Donut
        segments={categories}
        centreTop="Spent"
        centreValue="₹47,320"
        active={activeCat}
        onActiveChange={setActiveCat}
        onSelect={setActiveCat}
      />
      <ul className="legend">
        {categories.map((cat, i) => (
          <li key={cat.name}>
            <button
              type="button"
              className={`legend-item${activeCat === i ? " is-active" : ""}`}
              onMouseEnter={() => setActiveCat(i)}
              onMouseLeave={() => setActiveCat(null)}
              onFocus={() => setActiveCat(i)}
              onBlur={() => setActiveCat(null)}
              onClick={() => setActiveCat(i)}
            >
              <span className="legend-dot" style={{ background: cat.color }} />
              <span className="legend-name">{cat.name}</span>
              <span className="legend-amount">{cat.amount}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );

  const goalsSection = (
    <section aria-label="Savings goals">
      <div className="section-head">
        <h2>Drifting toward goals</h2>
        <span className="section-link">View all</span>
      </div>
      <div className="goal goal-segments">
        <span className="goal-chip" style={{ background: theme.categories.home }}><ShieldCheck size={20} /></span>
        <div className="goal-body">
          <div className="goal-row">
            <strong>Emergency fund</strong>
            <span>₹72,000 <small>of ₹1,00,000</small></span>
          </div>
          <div className="segments" aria-hidden="true">
            {Array.from({ length: 10 }).map((_, i) => (
              <span key={i} className={i < 7 ? "seg seg-on" : "seg"} />
            ))}
          </div>
        </div>
        <span className="goal-pct" style={{ color: textVariant(theme.categories.home, theme.modes[prefs.mode].surface) }}>72%</span>
      </div>
      <div className="goal goal-bar">
        <span className="goal-chip" style={{ background: theme.categories.leisure }}><Plane size={20} /></span>
        <div className="goal-body">
          <div className="goal-row">
            <strong>Japan trip</strong>
            <span>₹67,500 <small>of ₹1,50,000</small></span>
          </div>
          <div className="bar"><span className="bar-fill" /></div>
        </div>
        <span className="goal-pct" style={{ color: textVariant(theme.categories.leisure, theme.modes[prefs.mode].surface) }}>45%</span>
      </div>
    </section>
  );

  const transactionsSection = (
    <section aria-label="Recent transactions">
      <div className="section-head">
        <h2>Recent flow</h2>
        <span className="section-link">See all</span>
      </div>
      <ul className="tx-list">
        {MOCK_TRANSACTIONS.map((tx) => (
          <TxRow
            key={tx.name}
            name={tx.name}
            detail={tx.detail}
            amount={tx.amount}
            positive={tx.positive}
            icon={tx.icon}
            color={theme.categories[tx.colorKey]}
          />
        ))}
      </ul>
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
          {initials}
        </div>
        <div className="greeting-text">
          <p className="eyebrow">Good evening</p>
          <h1>{displayName}</h1>
          <p className="identity-line">
            Understand <span>·</span> Personalise <span>·</span> Improve
          </p>
        </div>
        <button type="button" className="icon-btn" aria-label="Notifications">
          <Bell size={20} />
          <span className="icon-btn-dot" />
        </button>
      </header>

      {rendered}
    </div>
  );
}
