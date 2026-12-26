import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './Chip.css';

export type ChipTone = 'neutral' | 'primary' | 'secondary' | 'tertiary';

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  tone?: ChipTone;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

export function Chip({
  selected = false,
  tone = 'primary',
  leadingIcon,
  trailingIcon,
  className = '',
  children,
  type = 'button',
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={`cd-chip cd-chip--${tone} ${selected ? 'is-selected' : ''} ${className}`}
      {...props}
    >
      {leadingIcon ? <span className="cd-chip__icon" aria-hidden="true">{leadingIcon}</span> : null}
      <span className="cd-chip__label">{children}</span>
      {trailingIcon ? <span className="cd-chip__icon" aria-hidden="true">{trailingIcon}</span> : null}
    </button>
  );
}
