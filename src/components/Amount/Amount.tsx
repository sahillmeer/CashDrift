import './Amount.css';

export type AmountSize = 'sm' | 'md' | 'lg' | 'hero';
export type AmountTone = 'default' | 'muted' | 'positive' | 'expense' | 'hero';

export interface AmountProps {
  /** Pre-formatted numeric string without currency symbol, e.g. "1,240" or "600.00" */
  value: string;
  currency?: string;
  sign?: '+' | '−' | '';
  size?: AmountSize;
  tone?: AmountTone;
  /** Optional subtle Time-Cost label, e.g. "3 hours of work" */
  timeCost?: string;
  className?: string;
}

export function Amount({
  value,
  currency = '₹',
  sign = '',
  size = 'md',
  tone = 'default',
  timeCost,
  className = '',
}: AmountProps) {
  return (
    <span className={`cd-amount cd-amount--${size} cd-amount--${tone} ${className}`}>
      <span className="cd-amount__main tabular-nums">
        {sign ? <span className="cd-amount__sign">{sign}</span> : null}
        <span className="cd-amount__currency">{currency}</span>
        <span className="cd-amount__value">{value}</span>
      </span>
      {timeCost ? (
        <span className="cd-amount__time" aria-label={`equivalent to ${timeCost}`}>
          {timeCost}
        </span>
      ) : null}
    </span>
  );
}
