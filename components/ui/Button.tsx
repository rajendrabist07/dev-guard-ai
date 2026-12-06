import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = '',
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center rounded-[4px] font-sans font-medium transition-[background-color,border-color,color] duration-[120ms] ease-out select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-1)] disabled:opacity-45 disabled:cursor-not-allowed disabled:pointer-events-none';

    const sizeStyles = {
      sm: 'min-h-[44px] px-3 py-2 text-[13px]',
      md: 'min-h-[44px] px-4 py-2 text-[14px]',
      lg: 'min-h-[48px] px-5 py-2.5 text-[14px]',
    };

    const variantStyles = {
      primary:
        'bg-[var(--text-1)] text-[var(--text-inverse)] border border-[var(--text-1)] hover:opacity-90 active:opacity-80',
      secondary:
        'bg-[var(--surface-2)] text-[var(--text-1)] border border-[var(--border-strong)] hover:bg-[var(--surface-3)]',
      outline:
        'bg-transparent text-[var(--text-1)] border border-[var(--border-strong)] hover:bg-[var(--surface-2)]',
      ghost:
        'bg-transparent text-[var(--text-2)] border border-transparent hover:text-[var(--text-1)] hover:bg-[var(--surface-2)]',
      danger:
        'bg-[var(--critical-bg)] text-[var(--critical-text)] border border-[var(--critical-border)] hover:opacity-90',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        aria-busy={isLoading ? true : undefined}
        className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
        {...props}
      >
        {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin shrink-0" strokeWidth={1.5} aria-hidden="true" />}
        {!isLoading && leftIcon && <span className="mr-2 shrink-0 flex items-center">{leftIcon}</span>}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="ml-2 shrink-0 flex items-center">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
