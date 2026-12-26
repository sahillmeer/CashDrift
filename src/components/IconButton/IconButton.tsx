import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './IconButton.css';

export type IconButtonVariant = 'standard' | 'tonal' | 'filled' | 'outlined';
export type IconButtonSize = 'sm' | 'md' | 'lg';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon: ReactNode;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  selected?: boolean;
}

export function IconButton({
  label,
  icon,
  variant = 'standard',
  size = 'md',
  selected = false,
  className = '',
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      aria-pressed={selected || undefined}
      title={label}
      className={`cd-icon-btn cd-icon-btn--${variant} cd-icon-btn--${size} ${
        selected ? 'is-selected' : ''
      } ${className}`}
      {...props}
    >
      <span className="cd-icon-btn__glyph" aria-hidden="true">
        {icon}
      </span>
    </button>
  );
}
