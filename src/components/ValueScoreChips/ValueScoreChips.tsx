import { Sparkles, Minus, RotateCcw } from 'lucide-react';
import './ValueScoreChips.css';

export type ValueScore = 'worth' | 'neutral' | 'regret';

export interface ValueScoreOption {
  value: ValueScore;
  label: string;
  hint: string;
}

export const VALUE_SCORE_OPTIONS: ValueScoreOption[] = [
  { value: 'worth', label: 'Worth It', hint: 'Brought real value' },
  { value: 'neutral', label: 'Neutral', hint: 'Everyday expense' },
  { value: 'regret', label: 'Regret', hint: 'Would rethink next time' },
];

export function ValueScoreIcon({ score }: { score: ValueScore }) {
  switch (score) {
    case 'worth':
      return <Sparkles aria-hidden="true" />;
    case 'neutral':
      return <Minus aria-hidden="true" />;
    case 'regret':
      return <RotateCcw aria-hidden="true" />;
  }
}

export interface ValueScoreBadgeProps {
  score: ValueScore;
  size?: 'sm' | 'md';
}

export function ValueScoreBadge({ score, size = 'sm' }: ValueScoreBadgeProps) {
  const opt = VALUE_SCORE_OPTIONS.find((o) => o.value === score)!;
  return (
    <span className={`cd-score-badge cd-score-badge--${score} cd-score-badge--${size}`}>
      <span className="cd-score-badge__icon">
        <ValueScoreIcon score={score} />
      </span>
      <span>{opt.label}</span>
    </span>
  );
}

export interface ValueScoreChipsProps {
  value: ValueScore | null;
  onChange: (value: ValueScore | null) => void;
  ariaLabel?: string;
}

export function ValueScoreChips({
  value,
  onChange,
  ariaLabel = 'Rate transaction value',
}: ValueScoreChipsProps) {
  const hasSelection = value !== null;

  return (
    <div
      className={`cd-score-group ${hasSelection ? 'has-selection' : ''}`}
      role="group"
      aria-label={ariaLabel}
    >
      {VALUE_SCORE_OPTIONS.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={selected}
            title={opt.hint}
            className={`cd-score-chip cd-score-chip--${opt.value} ${selected ? 'is-selected' : ''}`}
            onClick={() => onChange(selected ? null : opt.value)}
          >
            <span className="cd-score-chip__well" aria-hidden="true">
              <ValueScoreIcon score={opt.value} />
            </span>
            <span className="cd-score-chip__label">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
