import type { ReactNode } from 'react';
import './Progress.css';

export interface CircularProgressProps {
  /** Percentage from 0 to 100 */
  value: number;
  size?: number;
  strokeWidth?: number;
  tone?: 'primary' | 'secondary' | 'warm' | 'hero';
  ariaLabel: string;
  children?: ReactNode;
}

export function CircularProgress({
  value,
  size = 92,
  strokeWidth = 8,
  tone = 'primary',
  ariaLabel,
  children,
}: CircularProgressProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={`cd-ring cd-ring--${tone}`}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          className="cd-ring__track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <circle
          className="cd-ring__fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children ? <div className="cd-ring__center">{children}</div> : null}
    </div>
  );
}
