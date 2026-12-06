import React from 'react';
import { Button } from './Button';

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  className = '',
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={title}
      className={`p-8 rounded-[6px] border border-[var(--border)] bg-[var(--surface-1)] text-center flex flex-col items-center justify-center max-w-lg mx-auto ${className}`}
    >
      {icon && (
        <div className="w-11 h-11 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center mb-4 text-[var(--text-2)]">
          {icon}
        </div>
      )}
      <h3 className="text-[16px] font-semibold text-[var(--text-1)]">{title}</h3>
      <p className="text-[13px] text-[var(--text-2)] mt-1.5 leading-relaxed max-w-sm">{description}</p>
      {actionLabel && (
        <div className="mt-5">
          {actionHref ? (
            <a href={actionHref}>
              <Button variant="primary" size="sm">
                {actionLabel}
              </Button>
            </a>
          ) : (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
