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
      children,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      className = '',
      disabled,
      ...props
    },
    ref
  ) => {
    const sizeClasses = {
      sm: 'min-h-[44px] px-3.5 py-2 text-xs',
      md: 'min-h-[44px] px-4 py-2.5 text-sm',
      lg: 'min-h-[48px] px-6 py-3 text-base',
    };

    const variantClasses = {
      primary:
        'bg-indigo-500 text-white font-semibold hover:bg-indigo-400 active:bg-indigo-600 border border-indigo-400/30',
      secondary:
        'bg-[#18181c] text-zinc-100 font-semibold hover:bg-[#202026] active:bg-[#111114] border border-white/[0.12] hover:border-white/[0.20]',
      outline:
        'bg-transparent text-zinc-200 font-medium border border-white/[0.12] hover:bg-white/[0.06] hover:border-white/[0.20] active:bg-white/[0.08]',
      ghost:
        'bg-transparent text-zinc-300 font-medium hover:text-white hover:bg-white/[0.06] active:bg-white/[0.08]',
      danger:
        'bg-rose-500/15 text-rose-300 font-semibold border border-rose-500/30 hover:bg-rose-500/25 active:bg-rose-500/30',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        aria-busy={isLoading}
        className={`inline-flex items-center justify-center rounded-lg font-sans transition-colors duration-150 select-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b] disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin text-current shrink-0" aria-hidden="true" />
        ) : leftIcon ? (
          <span className="mr-2 inline-flex items-center shrink-0" aria-hidden="true">
            {leftIcon}
          </span>
        ) : null}
        <span>{children}</span>
        {!isLoading && rightIcon ? (
          <span className="ml-2 inline-flex items-center shrink-0" aria-hidden="true">
            {rightIcon}
          </span>
        ) : null}
      </button>
    );
  }
);

Button.displayName = 'Button';
