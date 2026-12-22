import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  ChartLine,
  PiggyBank,
  Scale,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { CATEGORY_LABELS, formatINR } from "../data/mock";
import {
  buildObservations,
  categoryBreakdown,
  deltaPct,
  formatCompactINR,
  inWindow,
  patternStats,
  periodWindow,
  summarize,
  toAnalyticsTx,
  trendBuckets,
  type InsightsPeriod,
  type Observation,
  type TrendBucket,
} from "../data/insightsData";
import { useTransactions } from "../hooks/useFinancialData";
import { todayISO } from "../db/models";
import { textVariant } from "../theme/themes";
import { useTheme } from "../theme/ThemeProvider";
import { Donut } from "../ui/Donut";

/* ── Trend chart (income vs expense lines, tappable buckets) ────────── */
function TrendChart({
  buckets,
  selected,
  onSelect,
}: {
  buckets: TrendBucket[];
  selected: number;
  onSelect: (i: number) => void;
}) {
  const W = 320;
  const H = 150;
  const PAD = { top: 12, right: 8, bottom: 22, left: 8 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const max = Math.max(1, ...buckets.map((b) => Math.max(b.incomePaise, b.expensePaise)));
  const n = buckets.length;
  const x = (i: number) => PAD.left + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;

  const line = (key: "incomePaise" | "expensePaise") =>
    buckets.map((b, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(b[key]).toFixed(1)}`).join(" ");
  const area = `${line("expensePaise")} L${x(n - 1).toFixed(1)} ${y(0).toFixed(1)} L${x(0).toFixed(1)} ${y(0).toFixed(1)} Z`;

  const labelIdx = [...new Set([0, Math.floor((n - 1) / 2), n - 1])];

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="trend-chart"
        role="img"
        aria-label="Income versus expense trend chart"
      >
        {/* gridlines */}
        {[0.33, 0.66, 1].map((f) => (
          <line key={f} x1={PAD.left} x2={W - PAD.right} y1={y(max * f)} y2={y(max * f)} className="trend-grid" />
        ))}
        <text x={PAD.left} y={Math.max(y(max) - 4, 10)} className="trend-axis">
          {formatCompactINR(max)}
        </text>
        <path d={area} fill="var(--accent-coral)" opacity={0.12} />
        <path d={line("incomePaise")} fill="none" stroke="var(--accent-green)" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className="trend-line" />
        <path d={line("expensePaise")} fill="none" stroke="var(--accent-coral)" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className="trend-line" />
        {buckets.map((b, i) =>
          i === selected ? (
            <g key={i}>
              <line x1={x(i)} x2={x(i)} y1={PAD.top} y2={y(0)} className="trend-cursor" />
              <circle cx={x(i)} cy={y(b.incomePaise)} r={4.5} fill="var(--accent-green)" stroke="var(--surface)" strokeWidth={2} />
              <circle cx={x(i)} cy={y(b.expensePaise)} r={4.5} fill="var(--accent-coral)" stroke="var(--surface)" strokeWidth={2} />
            </g>
          ) : null,
        )}
        {labelIdx.map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="trend-axis">
            {buckets[i].label}
          </text>
        ))}
        {/* hit areas */}
        {buckets.map((b, i) => {
          const step = n > 1 ? innerW / (n - 1) : innerW;
          return (
            <rect
              key={i}
              x={x(i) - step / 2}
              y={PAD.top}
              width={step}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => onSelect(i)}
              onClick={() => onSelect(i)}
              style={{ cursor: "pointer" }}
            >
              <title>{`${b.label}: in ${formatINR(b.incomePaise / 100)}, out ${formatINR(b.expensePaise / 100)}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="trend-legend" aria-hidden="true">
        <span><i className="trend-swatch" style={{ background: "var(--accent-green)" }} /> Income</span>
        <span><i className="trend-swatch" style={{ background: "var(--accent-coral)" }} /> Expenses</span>
        <span className="trend-hint">Tap the chart to explore</span>
      </div>
    </div>
  );
}

/* ── Observation icons/tone ─────────────────────────────────────────── */
const OBS_ICONS: Record<Observation["kind"], LucideIcon> = {
  trend: TrendingUp,
  category: ChartLine,
  pattern: CalendarDays,
  savings: PiggyBank,
  coverage: Scale,
};

function DeltaChip({ current, previous, invert = false }: { current: number; previous: number | null; invert?: boolean }) {
  const d = previous === null ? null : deltaPct(current, previous);
  if (d === null) return <span className="delta-chip delta-none">no prior period</span>;
  const good = invert ? d < 0 : d > 0;
  const Icon = d >= 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`delta-chip${d === 0 ? " delta-none" : good ? " delta-good" : " delta-bad"}`}>
      <Icon size={13} /> {d > 0 ? "+" : ""}{d}%
    </span>
  );
}

/* ── Insights screen ────────────────────────────────────────────────── */
export function InsightsScreen({ sampleData = false, ready = true }: { sampleData?: boolean; ready?: boolean }) {
  const { theme, prefs } = useTheme();
  const [period, setPeriod] = useState<InsightsPeriod>("month");
  const [bucketIdx, setBucketIdx] = useState<number | null>(null);
  const [catIdx, setCatIdx] = useState<number | null>(null);
  const { records, loading, error, reload } = useTransactions(sampleData ? "sample" : "personal", ready);
  const today = todayISO();

  const data = useMemo(() => {
    const source = records.map(toAnalyticsTx);
    const dataStart = source.length
      ? source.reduce((min, t) => (t.dateISO < min ? t.dateISO : min), source[0].dateISO)
      : undefined;
    const window = periodWindow(period, today, dataStart);
    const currentTx = inWindow(source, window.start, window.end);
    const prevTx = window.prevStart ? inWindow(source, window.prevStart, window.prevEnd) : [];
    const current = summarize(currentTx);
    const previous = window.prevStart ? summarize(prevTx) : null;
    const breakdown = categoryBreakdown(currentTx);
    const patterns = patternStats(currentTx, window);
    const buckets = trendBuckets(source, period, window);
    const observations = buildObservations({
      period,
      current,
      previous,
      breakdown,
      patterns,
      categoryLabel: (k) => CATEGORY_LABELS[k],
    });
    return { window, current, previous, breakdown, patterns, buckets, observations };
  }, [period, records, today]);

  const selBucket = data.buckets.length
    ? (bucketIdx !== null && bucketIdx < data.buckets.length ? bucketIdx : data.buckets.length - 1)
    : 0;
  const bucket = data.buckets[selBucket];

  const selCat = catIdx !== null ? data.breakdown[catIdx] ?? null : null;

  const periodLabel =
    period === "week" ? "Last 7 days" : period === "month" ? "Last 30 days" : "All recorded time";

  return (
    <div className="screen insights-screen">
      {/* ── Header ─────────────────────────────────── */}
      <header className="insights-hero rise">
        <div className="insights-hero-blob" aria-hidden="true" />
        <p className="eyebrow eyebrow-on-dark">Understand your flow</p>
        <h1>Insights</h1>
        <p className="insights-hero-sub">Patterns in your money — calculated, not guessed.</p>
        <div className="seg-control seg-control-glass" role="tablist" aria-label="Period">
          {(["week", "month", "year"] as InsightsPeriod[]).map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={period === p}
              className={period === p ? "is-active" : ""}
              onClick={() => {
                setPeriod(p);
                setBucketIdx(null);
                setCatIdx(null);
              }}
            >
              {p === "week" ? "Week" : p === "month" ? "Month" : "Year"}
            </button>
          ))}
        </div>
      </header>

      {loading ? (
        <div className="db-state rise" aria-live="polite">
          <span className="db-spinner" aria-hidden="true" />
          <p>Loading your insights…</p>
        </div>
      ) : error && records.length === 0 ? (
        <div className="db-state rise" role="alert">
          <h2>Couldn't load insights</h2>
          <p>{error}</p>
          <button type="button" className="m3-btn m3-btn-filled" onClick={() => void reload()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          {error && (
            <div className="db-banner" role="alert">
              <span>{error}</span>
              <button type="button" className="db-banner-btn" onClick={() => void reload()}>
                Retry
              </button>
            </div>
          )}

      {/* ── Overview stats ─────────────────────────── */}
      <section className="insight-stats rise" style={{ animationDelay: "70ms" }} aria-label="Period overview">
        <div className="insight-stat">
          <span className="insight-stat-head"><ArrowDownLeft size={14} /> Income</span>
          <strong>{formatINR(data.current.incomePaise / 100)}</strong>
          <DeltaChip current={data.current.incomePaise} previous={data.previous?.incomePaise ?? null} />
        </div>
        <div className="insight-stat">
          <span className="insight-stat-head"><ArrowUpRight size={14} /> Expenses</span>
          <strong>{formatINR(data.current.expensePaise / 100)}</strong>
          <DeltaChip current={data.current.expensePaise} previous={data.previous?.expensePaise ?? null} invert />
        </div>
        <div className="insight-stat">
          <span className="insight-stat-head"><Scale size={14} /> Net savings</span>
          <strong className={data.current.netPaise >= 0 ? "is-net-in" : "is-net-out"}>
            {data.current.netPaise >= 0 ? "+" : "−"}{formatINR(Math.abs(data.current.netPaise) / 100)}
          </strong>
          <DeltaChip current={data.current.netPaise} previous={data.previous?.netPaise ?? null} />
        </div>
        <div className="insight-stat">
          <span className="insight-stat-head"><PiggyBank size={14} /> Savings rate</span>
          <strong>{data.current.savingsRate}%</strong>
          <span className="delta-chip delta-none">
            {data.previous ? `${data.previous.savingsRate}% last ${period === "week" ? "week" : "month"}` : "no prior period"}
          </span>
        </div>
      </section>
      <p className="insights-period-note rise" style={{ animationDelay: "110ms" }}>
        {periodLabel}
        {data.previous
          ? " · vs the previous equivalent period"
          : prefs.sampleData
            ? " · sample data covers roughly the last six months, so no prior-year comparison exists yet"
            : " · comparisons appear once you have data in this period"}
      </p>

      {data.current.count === 0 ? (
        <section className="panel insight-panel rise" style={{ animationDelay: "140ms" }} aria-label="No data yet">
          <div className="home-empty">
            <span className="home-empty-ring" aria-hidden="true" />
            <h2 className="insights-empty-title">Nothing to chart yet</h2>
            <p>
              Your workspace is empty. Charts, patterns and observations will appear
              here as soon as you start adding transactions.
            </p>
          </div>
        </section>
      ) : (
        <>
      {/* ── Trend ──────────────────────────────────── */}
      <section className="panel insight-panel rise" style={{ animationDelay: "140ms" }} aria-label="Spending trend">
        <div className="section-head">
          <h2>Income vs expenses</h2>
          <span className="section-link">{periodLabel}</span>
        </div>
        {bucket ? (
          <>
            <TrendChart buckets={data.buckets} selected={selBucket} onSelect={setBucketIdx} />
            <div className="trend-readout" aria-live="polite">
              <span className="trend-readout-label">{bucket.label}</span>
              <span className="trend-readout-values">
                <span className="is-in">In {formatINR(bucket.incomePaise / 100)}</span>
                <span className="is-out">Out {formatINR(bucket.expensePaise / 100)}</span>
                <span>Net {bucket.incomePaise - bucket.expensePaise >= 0 ? "+" : "−"}{formatINR(Math.abs(bucket.incomePaise - bucket.expensePaise) / 100)}</span>
              </span>
            </div>
          </>
        ) : (
          <p className="goal-empty-note">No data in this period yet.</p>
        )}
      </section>

      {/* ── Category breakdown ─────────────────────── */}
      <section className="panel insight-panel rise" style={{ animationDelay: "210ms" }} aria-label="Spending breakdown">
        <div className="section-head">
          <h2>Where it went</h2>
          <span className="section-link">{formatINR(data.current.expensePaise / 100)}</span>
        </div>
        {data.breakdown.length === 0 ? (
          <p className="goal-empty-note">No spending recorded in this period.</p>
        ) : (
          <>
            <Donut
              segments={data.breakdown.map((b) => ({ name: CATEGORY_LABELS[b.key], pct: b.pct, color: theme.categories[b.key] }))}
              centreTop="Spent"
              centreValue={formatCompactINR(data.current.expensePaise)}
              active={catIdx}
              onActiveChange={setCatIdx}
              onSelect={setCatIdx}
            />
            <ul className="legend insight-legend">
              {data.breakdown.map((b, i) => (
                <li key={b.key}>
                  <button
                    type="button"
                    className={`legend-item${catIdx === i ? " is-active" : ""}`}
                    onClick={() => setCatIdx(i)}
                    onMouseEnter={() => setCatIdx(i)}
                    onFocus={() => setCatIdx(i)}
                    aria-pressed={catIdx === i}
                  >
                    <span className="legend-dot" style={{ background: theme.categories[b.key] }} />
                    <span className="legend-name">{CATEGORY_LABELS[b.key]}</span>
                    <span className="legend-pct">{b.pct}%</span>
                    <span className="legend-amount">{formatINR(b.totalPaise / 100)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {selCat && (
              <div className="cat-detail rise" key={selCat.key}>
                <div className="cat-detail-head">
                  <span className="legend-dot legend-dot-lg" style={{ background: theme.categories[selCat.key] }} />
                  <strong>{CATEGORY_LABELS[selCat.key]}</strong>
                  <span className="cat-detail-pct" style={{ color: textVariant(theme.categories[selCat.key], theme.modes[prefs.mode].surfaceLow) }}>{selCat.pct}%</span>
                </div>
                <div className="cat-detail-grid">
                  <span><small>Spent</small><strong>{formatINR(selCat.totalPaise / 100)}</strong></span>
                  <span><small>Transactions</small><strong>{selCat.count}</strong></span>
                  <span><small>Average</small><strong>{formatINR(selCat.averagePaise / 100)}</strong></span>
                  <span>
                    <small>Largest</small>
                    <strong>{selCat.largest ? `${selCat.largest.name} · ${formatINR(Math.abs(selCat.largest.amountPaise) / 100)}` : "—"}</strong>
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* ── Patterns ───────────────────────────────── */}
      <section className="rise" style={{ animationDelay: "280ms" }} aria-label="Spending patterns">
        <div className="section-head">
          <h2>Your rhythms</h2>
        </div>
        <div className="pattern-card">
          <div className="pattern-bars">
            <div className="pattern-bar-row">
              <span className="pattern-bar-label">Weekdays</span>
              <span className="pattern-bar-track">
                <span
                  className="pattern-bar-fill"
                  style={{
                    width: `${Math.max(data.patterns.weekday.avgPerDayPaise, data.patterns.weekend.avgPerDayPaise) > 0 ? (data.patterns.weekday.avgPerDayPaise / Math.max(data.patterns.weekday.avgPerDayPaise, data.patterns.weekend.avgPerDayPaise)) * 100 : 0}%`,
                    background: "var(--accent-blue)",
                  }}
                />
              </span>
              <span className="pattern-bar-value">{formatINR(data.patterns.weekday.avgPerDayPaise / 100)}<small>/day</small></span>
            </div>
            <div className="pattern-bar-row">
              <span className="pattern-bar-label">Weekends</span>
              <span className="pattern-bar-track">
                <span
                  className="pattern-bar-fill"
                  style={{
                    width: `${Math.max(data.patterns.weekday.avgPerDayPaise, data.patterns.weekend.avgPerDayPaise) > 0 ? (data.patterns.weekend.avgPerDayPaise / Math.max(data.patterns.weekday.avgPerDayPaise, data.patterns.weekend.avgPerDayPaise)) * 100 : 0}%`,
                    background: "var(--accent-amber)",
                  }}
                />
              </span>
              <span className="pattern-bar-value">{formatINR(data.patterns.weekend.avgPerDayPaise / 100)}<small>/day</small></span>
            </div>
          </div>
          <div className="pattern-tiles">
            <div className="pattern-tile">
              <Zap size={16} className="pattern-tile-icon tone-warn" />
              <span>
                <strong>{data.patterns.highestDay ? formatINR(data.patterns.highestDay.totalPaise / 100) : "—"}</strong>
                <small>Highest day{data.patterns.highestDay ? ` · ${new Date(`${data.patterns.highestDay.dateISO}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}` : ""}</small>
              </span>
            </div>
            <div className="pattern-tile">
              <CalendarDays size={16} className="pattern-tile-icon tone-info" />
              <span>
                <strong>{formatINR(data.patterns.avgDailyExpensePaise / 100)}</strong>
                <small>Average daily spend</small>
              </span>
            </div>
          </div>
        </div>
      </section>
        </>
      )}

      {/* ── Observations ───────────────────────────── */}
      <section className="rise" style={{ animationDelay: "350ms" }} aria-label="Financial observations">
        <div className="section-head">
          <h2>What we notice</h2>
          <span className="section-link">{data.observations.length} calculated</span>
        </div>
        {data.observations.length === 0 ? (
          <p className="goal-empty-note">Not enough data in this period to draw conclusions yet.</p>
        ) : (
          <ul className="obs-list">
            {data.observations.map((obs) => {
              const Icon = OBS_ICONS[obs.kind];
              return (
                <li key={obs.kind + obs.title} className={`obs obs-${obs.tone}`}>
                  <span className="obs-icon"><Icon size={19} /></span>
                  <span className="obs-body">
                    <strong>{obs.title}</strong>
                    <small>{obs.body}</small>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="insights-footnote">
          <Sparkles size={13} /> Observations are calculated from the transactions shown in these charts.
        </p>
      </section>
        </>
      )}
    </div>
  );
}
