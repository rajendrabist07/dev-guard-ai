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
      aria-label={title}
      className={`p-8 sm:p-10 rounded-xl border border-dashed border-white/[0.12] bg-[#111114]/60 text-center flex flex-col items-center justify-center max-w-lg mx-auto ${className}`}
    >
      {icon && (
        <div className="w-12 h-12 rounded-xl bg-[#18181c] border border-white/[0.08] flex items-center justify-center mb-4 text-indigo-400">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-zinc-100 tracking-tight">{title}</h3>
      <p className="text-sm text-zinc-400 mt-1.5 leading-relaxed max-w-md">{description}</p>
      {actionLabel && (actionHref || onAction) && (
        <div className="mt-6">
          {actionHref ? (
            <a
              href={actionHref}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-indigo-500 text-white font-semibold text-sm inline-flex items-center justify-center hover:bg-indigo-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              {actionLabel}
            </a>
          ) : (
            <Button variant="primary" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
