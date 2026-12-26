import { useState } from 'react';
import type { DonutSlice, TimeSeriesBucket } from '@/finance/insights';
import { formatPaise, formatPaiseCompact, type Paise } from '@/finance/money';
import './InsightsCharts.css';

/* --------------------------------------------------------------------------
   1. Interactive Bar Chart (Daily / Weekly / Monthly Spending)
   -------------------------------------------------------------------------- */
export function SpendingBarChart({
  buckets,
  maxPaise,
  ariaLabel,
  tone = 'primary',
}: {
  buckets: readonly TimeSeriesBucket[];
  maxPaise: Paise;
  ariaLabel: string;
  tone?: 'primary' | 'secondary';
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const selected =
    buckets.find((b) => b.key === selectedKey) ??
    buckets.filter((b) => b.expensePaise > 0).at(-1) ??
    buckets.at(-1) ??
    null;

  if (buckets.length === 0 || maxPaise <= 0) {
    return (
      <div className="cd-chart-empty" role="status">
        No spending recorded in this range yet.
      </div>
    );
  }

  const width = 320;
  const height = 148;
  const padL = 42;
  const padR = 8;
  const padT = 12;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const slotW = innerW / buckets.length;
  const barW = Math.max(4, Math.min(24, slotW * 0.66));
  const labelEvery = Math.max(1, Math.ceil(buckets.length / 6));
  const midPaise = Math.round(maxPaise / 2) as Paise;

  return (
    <div className="cd-chart-wrap">
      {selected ? (
        <div className="cd-chart-readout" aria-live="polite">
          <span className="cd-chart-readout__lbl">{selected.fullLabel}</span>
          <strong className="cd-chart-readout__val tabular-nums">
            {formatPaise(selected.expensePaise, { showSymbol: true })}
          </strong>
        </div>
      ) : null}

      <svg
        className="cd-chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
      >
        {[0, 0.5, 1].map((frac) => {
          const y = padT + innerH * (1 - frac);
          const lbl =
            frac === 0 ? '₹0' : formatPaiseCompact(frac === 1 ? maxPaise : midPaise);
          return (
            <g key={frac}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                className="cd-chart-grid"
              />
              <text x={padL - 5} y={y + 3.5} textAnchor="end" className="cd-chart-axis">
                {lbl}
              </text>
            </g>
          );
        })}

        {buckets.map((b, i) => {
          const h = maxPaise > 0 ? Math.max(b.expensePaise > 0 ? 3 : 0, (b.expensePaise / maxPaise) * innerH) : 0;
          const x = padL + i * slotW + (slotW - barW) / 2;
          const y = padT + innerH - h;
          const active = selected?.key === b.key;
          const showLbl = i === 0 || i === buckets.length - 1 || i % labelEvery === 0;
          return (
            <g
              key={b.key}
              className="cd-chart-hit"
              onClick={() => setSelectedKey(b.key)}
            >
              <rect
                x={padL + i * slotW}
                y={padT}
                width={slotW}
                height={innerH}
                fill="transparent"
              />
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={Math.min(5, barW / 2)}
                className={`cd-chart-bar cd-chart-bar--${tone} ${active ? 'is-active' : ''}`}
              >
                <title>{`${b.fullLabel}: ${formatPaise(b.expensePaise, { showSymbol: true })}`}</title>
              </rect>
              {showLbl ? (
                <text
                  x={padL + i * slotW + slotW / 2}
                  y={height - 7}
                  textAnchor="middle"
                  className={`cd-chart-axis ${active ? 'is-active' : ''}`}
                >
                  {b.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* --------------------------------------------------------------------------
   2. Interactive Category Donut Chart
   -------------------------------------------------------------------------- */
export function CategoryDonutChart({
  slices,
  totalPaise,
}: {
  slices: readonly DonutSlice[];
  totalPaise: Paise;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = slices.find((s) => s.id === activeId) ?? slices[0] ?? null;

  if (slices.length === 0 || totalPaise <= 0) {
    return (
      <div className="cd-chart-empty" role="status">
        Add an expense in this range to see category distribution.
      </div>
    );
  }

  const size = 148;
  const stroke = 20;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="cd-donut-layout">
      <div className="cd-donut-wrap">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`Category spending donut totaling ${formatPaise(totalPaise, { showSymbol: true })}`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--surface-high)"
            strokeWidth={stroke}
          />
          {slices.map((slice) => {
            const len = (slice.amountPaise / totalPaise) * circ;
            const dashOffset = -offset;
            offset += len;
            const isActive = active?.id === slice.id;
            return (
              <circle
                key={slice.id}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={slice.colorVar}
                strokeWidth={isActive ? stroke + 4 : stroke}
                strokeDasharray={`${Math.max(1, len - 1.5)} ${circ}`}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                className="cd-donut-arc"
                onClick={() => setActiveId(slice.id)}
              >
                <title>{`${slice.name}: ${formatPaise(slice.amountPaise, { showSymbol: true })} (${slice.percent}%)`}</title>
              </circle>
            );
          })}
        </svg>
        <div className="cd-donut-center">
          <span className="cd-donut-center__lbl">{active ? active.name : 'Total'}</span>
          <strong className="cd-donut-center__val tabular-nums">
            {formatPaiseCompact(active ? active.amountPaise : totalPaise)}
          </strong>
          {active ? (
            <span className="cd-donut-center__pct tabular-nums">{active.percent}%</span>
          ) : null}
        </div>
      </div>

      <ul className="cd-donut-legend" aria-label="Category spending breakdown">
        {slices.map((slice) => {
          const isActive = active?.id === slice.id;
          return (
            <li key={slice.id}>
              <button
                type="button"
                className={`cd-donut-legend-btn ${isActive ? 'is-active' : ''}`}
                onClick={() => setActiveId(slice.id)}
                aria-pressed={isActive}
              >
                <span className="cd-donut-swatch" style={{ backgroundColor: slice.colorVar }} aria-hidden="true" />
                <span className="cd-donut-name">{slice.name}</span>
                <span className="cd-donut-amt tabular-nums">
                  {formatPaiseCompact(slice.amountPaise)}
                  <small>{slice.percent}%</small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* --------------------------------------------------------------------------
   3. Interactive Income vs Expenses Dual-Series Line Chart
   -------------------------------------------------------------------------- */
export function IncomeExpenseLineChart({
  buckets,
  maxPaise,
}: {
  buckets: readonly TimeSeriesBucket[];
  maxPaise: Paise;
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const selected =
    buckets.find((b) => b.key === selectedKey) ??
    buckets.filter((b) => b.incomePaise > 0 || b.expensePaise > 0).at(-1) ??
    buckets.at(-1) ??
    null;

  if (buckets.length === 0 || maxPaise <= 0) {
    return (
      <div className="cd-chart-empty" role="status">
        Record income or expenses in this range to compare cash flow over time.
      </div>
    );
  }

  const width = 320;
  const height = 160;
  const padL = 42;
  const padR = 10;
  const padT = 14;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const stepX = buckets.length > 1 ? innerW / (buckets.length - 1) : 0;
  const xAt = (i: number) => (buckets.length === 1 ? padL + innerW / 2 : padL + i * stepX);
  const yAt = (paise: number) => padT + innerH - (paise / maxPaise) * innerH;
  const midPaise = Math.round(maxPaise / 2) as Paise;

  const incPoints = buckets.map((b, i) => `${xAt(i).toFixed(1)},${yAt(b.incomePaise).toFixed(1)}`).join(' ');
  const expPoints = buckets.map((b, i) => `${xAt(i).toFixed(1)},${yAt(b.expensePaise).toFixed(1)}`).join(' ');
  const labelEvery = Math.max(1, Math.ceil(buckets.length / 5));

  return (
    <div className="cd-chart-wrap">
      <div className="cd-line-legend">
        <span><i className="cd-line-dot cd-line-dot--income" aria-hidden="true" />Income (solid)</span>
        <span><i className="cd-line-dot cd-line-dot--expense" aria-hidden="true" />Expenses (dashed)</span>
      </div>

      {selected ? (
        <div className="cd-chart-readout cd-chart-readout--split" aria-live="polite">
          <span className="cd-chart-readout__lbl">{selected.fullLabel}</span>
          <span className="cd-chart-readout__pair tabular-nums">
            <em className="is-inc">+{formatPaiseCompact(selected.incomePaise)}</em>
            <em className="is-exp">−{formatPaiseCompact(selected.expensePaise)}</em>
          </span>
        </div>
      ) : null}

      <svg
        className="cd-chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Income versus expenses over time"
      >
        {[0, 0.5, 1].map((frac) => {
          const y = padT + innerH * (1 - frac);
          const lbl = frac === 0 ? '₹0' : formatPaiseCompact(frac === 1 ? maxPaise : midPaise);
          return (
            <g key={frac}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} className="cd-chart-grid" />
              <text x={padL - 5} y={y + 3.5} textAnchor="end" className="cd-chart-axis">
                {lbl}
              </text>
            </g>
          );
        })}

        {buckets.length > 1 ? (
          <>
            <polyline points={incPoints} fill="none" className="cd-line-stroke cd-line-stroke--income" />
            <polyline points={expPoints} fill="none" className="cd-line-stroke cd-line-stroke--expense" />
          </>
        ) : null}

        {buckets.map((b, i) => {
          const cx = xAt(i);
          const active = selected?.key === b.key;
          const showLbl = i === 0 || i === buckets.length - 1 || i % labelEvery === 0;
          const hitW = buckets.length > 1 ? Math.max(12, stepX) : innerW;
          return (
            <g key={b.key} className="cd-chart-hit" onClick={() => setSelectedKey(b.key)}>
              <rect x={cx - hitW / 2} y={padT} width={hitW} height={innerH} fill="transparent" />
              {active || b.incomePaise > 0 ? (
                <circle
                  cx={cx}
                  cy={yAt(b.incomePaise)}
                  r={active ? 4.2 : 2.6}
                  className="cd-line-pt cd-line-pt--income"
                />
              ) : null}
              {active || b.expensePaise > 0 ? (
                <circle
                  cx={cx}
                  cy={yAt(b.expensePaise)}
                  r={active ? 4.2 : 2.6}
                  className="cd-line-pt cd-line-pt--expense"
                />
              ) : null}
              {showLbl ? (
                <text
                  x={cx}
                  y={height - 7}
                  textAnchor="middle"
                  className={`cd-chart-axis ${active ? 'is-active' : ''}`}
                >
                  {b.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
