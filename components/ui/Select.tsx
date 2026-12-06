import React from 'react';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, id, className = '', children, ...props }, ref) => {
    const selectId = id || (label ? `select-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);

    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={selectId} className="block text-[13px] font-medium text-[var(--text-2)]">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? 'true' : undefined}
          className={`min-h-[44px] px-3 py-2 text-[13px] rounded-[4px] bg-[var(--surface-1)] border text-[var(--text-1)] transition-[border-color] duration-[120ms] ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-1)] disabled:opacity-50 ${
            error ? 'border-[var(--critical-border)]' : 'border-[var(--border)] hover:border-[var(--border-strong)]'
          } ${className}`}
          {...props}
        >
          {children}
        </select>
        {error && (
          <p role="alert" className="text-[12px] text-[var(--critical-text)] font-mono">
            {error}
          </p>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';
