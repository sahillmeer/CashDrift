import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './Button.css';

export type ButtonVariant = 'primary' | 'secondary' | 'tonal' | 'outline' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  leadingIcon,
  trailingIcon,
  fullWidth = false,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`cd-btn cd-btn--${variant} cd-btn--${size} ${fullWidth ? 'cd-btn--full' : ''} ${className}`}
      {...props}
    >
      {leadingIcon ? <span className="cd-btn__icon" aria-hidden="true">{leadingIcon}</span> : null}
      <span className="cd-btn__label">{children}</span>
      {trailingIcon ? <span className="cd-btn__icon" aria-hidden="true">{trailingIcon}</span> : null}
    </button>
  );
}
