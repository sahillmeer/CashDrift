import './Progress.css';

export type ProgressTone = 'calm' | 'secondary' | 'warm';

export interface LinearProgressProps {
  /** Percentage from 0 to 100 */
  value: number;
  label: string;
  tone?: ProgressTone;
  size?: 'sm' | 'md';
  showPercent?: boolean;
}

export function LinearProgress({
  value,
  label,
  tone = 'calm',
  size = 'md',
  showPercent = false,
}: LinearProgressProps) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div className="cd-progress">
      {(label || showPercent) && (
        <div className="cd-progress__meta">
          <span className="cd-progress__label">{label}</span>
          {showPercent ? <span className="cd-progress__pct tabular-nums">{Math.round(clamped)}%</span> : null}
        </div>
      )}
      <div
        className={`cd-progress__track cd-progress__track--${size}`}
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`cd-progress__fill cd-progress__fill--${tone}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
