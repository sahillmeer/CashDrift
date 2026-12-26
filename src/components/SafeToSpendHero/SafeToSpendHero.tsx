import { useId, useState } from 'react';
import { CalendarDays, ChevronDown, Clock, GraduationCap } from 'lucide-react';
import { Surface } from '../Surface/Surface';
import './SafeToSpendHero.css';

export type SafeToSpendMode = 'income' | 'student';

export interface SafeToSpendHeroData {
  mode: SafeToSpendMode;
  eyebrow?: string;
  currency?: string;
  safePerDay: string;
  timeCost: string;
  paceNote: string;
  dayIndex: number;
  totalDays: number;
  daysLeft: number;
  budgetTotal: string;
  fixedTotal: string;
  spentTotal: string;
  poolTotal: string;
  fixedPct: number;
  spentPct: number;
  leftPct: number;
  fixedShort: string;
  spentShort: string;
  leftShort: string;
  budgetLabel: string;
  fixedLabel: string;
  rateNote: string;
}

export interface SafeToSpendHeroProps {
  data: SafeToSpendHeroData;
  defaultExpanded?: boolean;
  className?: string;
}

export function SafeToSpendHero({
  data,
  defaultExpanded = false,
  className = '',
}: SafeToSpendHeroProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const detailsId = useId();
  const currency = data.currency ?? '₹';

  return (
    <Surface level="hero" radius="hero" padded={false} className={`cd-hero-vessel ${className}`}>
      <div className="cd-hero-main">
        {/* Top Rail: Eyebrow + Day Counter */}
        <div className="cd-hero-rail-top">
          <span className="cd-hero-eyebrow">{data.eyebrow ?? 'Safe to spend today'}</span>
          <div className="cd-hero-days-group">
            <span className="cd-hero-day-meta tabular-nums">
              <CalendarDays size={12} aria-hidden="true" />
              Day {data.dayIndex}/{data.totalDays}
            </span>
            <span className="cd-hero-days-pill tabular-nums">{data.daysLeft}d left</span>
          </div>
        </div>

        {/* Centerpiece Daily Allowance + Time-Cost */}
        <div className="cd-hero-amount-block">
          <div className="cd-hero-amount-row">
            <span className="cd-hero-currency" aria-hidden="true">
              {currency}
            </span>
            <span className="cd-hero-figure tabular-nums">{data.safePerDay}</span>
            <span className="cd-hero-unit">/day</span>
          </div>

          <div className="cd-hero-sub-row">
            <span className="cd-hero-time-chip">
              {data.mode === 'income' ? (
                <Clock size={12} aria-hidden="true" />
              ) : (
                <GraduationCap size={12} aria-hidden="true" />
              )}
              <span>{data.timeCost}</span>
            </span>
            <span className="cd-hero-pace-note">{data.paceNote}</span>
          </div>
        </div>

        {/* Budget Distribution Bar (default visible, concise non-truncating legend) */}
        <div className="cd-hero-horizon">
          <div
            className="cd-horizon-bar"
            role="img"
            aria-label={`Monthly distribution: ${data.fixedTotal} fixed, ${data.spentTotal} spent, ${data.poolTotal} left for ${data.daysLeft} days`}
          >
            <span
              className="cd-horizon-seg cd-horizon-seg--fixed"
              style={{ width: `${data.fixedPct}%` }}
            />
            <span
              className="cd-horizon-seg cd-horizon-seg--spent"
              style={{ width: `${data.spentPct}%` }}
            />
            <span
              className="cd-horizon-seg cd-horizon-seg--left"
              style={{ width: `${data.leftPct}%` }}
            />
          </div>

          <div className="cd-horizon-legend">
            <span className="cd-horizon-key">
              <i className="cd-key-dot cd-key-dot--fixed" aria-hidden="true" />
              <span className="cd-key-lbl">{data.fixedLabel}</span>
              <strong className="cd-key-val tabular-nums">{data.fixedShort}</strong>
            </span>
            <span className="cd-horizon-key">
              <i className="cd-key-dot cd-key-dot--spent" aria-hidden="true" />
              <span className="cd-key-lbl">Spent</span>
              <strong className="cd-key-val tabular-nums">{data.spentShort}</strong>
            </span>
            <span className="cd-horizon-key">
              <i className="cd-key-dot cd-key-dot--left" aria-hidden="true" />
              <span className="cd-key-lbl">Left</span>
              <strong className="cd-key-val tabular-nums">{data.leftShort}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Expandable Calculation Tray */}
      <div className={`cd-hero-tray ${expanded ? 'is-expanded' : ''}`}>
        <button
          type="button"
          className="cd-hero-tray-toggle"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span>How is this calculated?</span>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={`cd-hero-tray-chevron ${expanded ? 'is-open' : ''}`}
          />
        </button>

        <div id={detailsId} className="cd-hero-tray-collapse" aria-hidden={!expanded}>
          <div className="cd-hero-tray-inner">
            <div className="cd-calc-row">
              <span className="cd-calc-lbl">{data.budgetLabel}</span>
              <span className="cd-calc-val tabular-nums">{data.budgetTotal}</span>
            </div>
            <div className="cd-calc-row">
              <span className="cd-calc-lbl">− {data.fixedLabel}</span>
              <span className="cd-calc-val tabular-nums">− {data.fixedTotal}</span>
            </div>
            <div className="cd-calc-row">
              <span className="cd-calc-lbl">− Spent so far</span>
              <span className="cd-calc-val tabular-nums">− {data.spentTotal}</span>
            </div>

            <div className="cd-calc-formula" role="note">
              <span className="cd-calc-formula__title">
                Remaining monthly pool ÷ remaining days = daily allowance
              </span>
              <span className="cd-calc-formula__math tabular-nums">
                {data.poolTotal} ÷ {data.daysLeft} days ={' '}
                <strong>
                  {currency}
                  {data.safePerDay}/day
                </strong>
              </span>
            </div>

            <p className="cd-hero-rate-note">{data.rateNote}</p>
          </div>
        </div>
      </div>
    </Surface>
  );
}
