import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'outline' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  size?: 'sm' | 'md';
}

export function Badge({
  className = '',
  variant = 'default',
  size = 'sm',
  children,
  ...props
}: BadgeProps) {
  const sizeStyles = {
    sm: 'px-2 py-0.5 text-[12px]',
    md: 'px-2.5 py-1 text-[12px]',
  };

  const variantStyles = {
    default: 'bg-[var(--surface-2)] text-[var(--text-1)] border-[var(--border-strong)]',
    neutral: 'bg-[var(--neutral-bg)] text-[var(--neutral-text)] border-[var(--neutral-border)]',
    outline: 'bg-transparent text-[var(--text-2)] border-[var(--border-strong)]',
    success: 'bg-[var(--pass-bg)] text-[var(--pass-text)] border-[var(--pass-border)]',
    warning: 'bg-[var(--warning-bg)] text-[var(--warning-text)] border-[var(--warning-border)]',
    danger: 'bg-[var(--critical-bg)] text-[var(--critical-text)] border-[var(--critical-border)]',
    info: 'bg-[var(--info-bg)] text-[var(--info-text)] border-[var(--info-border)]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[4px] border font-mono font-medium leading-none whitespace-nowrap ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
