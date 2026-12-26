import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import './TextField.css';

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  errorText?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
}

export function TextField({
  label,
  helperText,
  errorText,
  leading,
  trailing,
  id,
  className = '',
  disabled,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descId = helperText || errorText ? `${inputId}-desc` : undefined;

  return (
    <div
      className={`cd-field ${errorText ? 'is-error' : ''} ${disabled ? 'is-disabled' : ''} ${className}`}
    >
      <label className="cd-field__label" htmlFor={inputId}>
        {label}
      </label>
      <div className="cd-field__control">
        {leading ? <span className="cd-field__adornment">{leading}</span> : null}
        <input
          id={inputId}
          disabled={disabled}
          aria-invalid={Boolean(errorText) || undefined}
          aria-describedby={descId}
          className="cd-field__input"
          {...props}
        />
        {trailing ? <span className="cd-field__adornment">{trailing}</span> : null}
      </div>
      {errorText ? (
        <p id={descId} className="cd-field__message cd-field__message--error" role="alert">
          {errorText}
        </p>
      ) : helperText ? (
        <p id={descId} className="cd-field__message">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
