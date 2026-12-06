import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, id, className = '', ...props }, ref) => {
    const inputId = id || (label ? `input-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);

    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label htmlFor={inputId} className="block text-[13px] font-medium text-[var(--text-2)]">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? 'true' : undefined}
          className={`w-full min-h-[44px] px-3 py-2 text-[14px] rounded-[4px] bg-[var(--surface-1)] border text-[var(--text-1)] placeholder:text-[var(--text-3)] transition-[border-color,background-color] duration-[120ms] ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-1)] disabled:opacity-50 disabled:cursor-not-allowed ${
            error ? 'border-[var(--critical-border)]' : 'border-[var(--border)] hover:border-[var(--border-strong)]'
          } ${className}`}
          {...props}
        />
        {error && (
          <p role="alert" className="text-[12px] text-[var(--critical-text)] font-mono">
            {error}
          </p>
        )}
        {!error && hint && <p className="text-[12px] text-[var(--text-3)]">{hint}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
