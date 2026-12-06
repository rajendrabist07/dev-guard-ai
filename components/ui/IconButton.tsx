import React from 'react';
import { Loader2 } from 'lucide-react';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: 'ghost' | 'outline' | 'secondary';
  isLoading?: boolean;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, variant = 'ghost', isLoading = false, className = '', children, disabled, ...props }, ref) => {
    const variantStyles = {
      ghost: 'bg-transparent text-[var(--text-2)] border border-transparent hover:text-[var(--text-1)] hover:bg-[var(--surface-2)]',
      outline: 'bg-transparent text-[var(--text-1)] border border-[var(--border-strong)] hover:bg-[var(--surface-2)]',
      secondary: 'bg-[var(--surface-2)] text-[var(--text-1)] border border-[var(--border)] hover:bg-[var(--surface-3)]',
    };

    return (
      <button
        ref={ref}
        type="button"
        aria-label={label}
        title={label}
        disabled={disabled || isLoading}
        className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[4px] transition-[background-color,border-color,color] duration-[120ms] ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-1)] disabled:opacity-45 disabled:pointer-events-none ${variantStyles[variant]} ${className}`}
        {...props}
      >
        {isLoading ? <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} aria-hidden="true" /> : children}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';
