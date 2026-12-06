import React from 'react';
import { Check, Loader2, AlertCircle } from 'lucide-react';

export type StepStatus = 'pending' | 'in_progress' | 'completed' | 'failed';

export interface StepItem {
  id: string;
  label: string;
  description?: string;
  status: StepStatus;
  durationMs?: number;
}

export function Stepper({
  steps,
  orientation = 'horizontal',
  className = '',
}: {
  steps: StepItem[];
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}) {
  return (
    <nav aria-label="Progress" className={`w-full ${className}`}>
      <ol
        className={`flex ${
          orientation === 'vertical'
            ? 'flex-col gap-3'
            : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'
        }`}
      >
        {steps.map((step, index) => {
          const isCompleted = step.status === 'completed';
          const isActive = step.status === 'in_progress';
          const isFailed = step.status === 'failed';

          return (
            <li
              key={step.id}
              aria-current={isActive ? 'step' : undefined}
              className={`flex items-start gap-3 p-3.5 rounded-[4px] border transition-[border-color,background-color] duration-[120ms] ease-out min-w-0 ${
                isActive
                  ? 'bg-[var(--surface-2)] border-[var(--border-strong)]'
                  : isCompleted
                  ? 'bg-[var(--surface-1)] border-[var(--pass-border)]'
                  : isFailed
                  ? 'bg-[var(--critical-bg)] border-[var(--critical-border)]'
                  : 'bg-[var(--surface-1)] border-[var(--border)]'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-[4px] flex items-center justify-center shrink-0 text-[12px] font-mono font-medium border tabular-nums ${
                  isCompleted
                    ? 'bg-[var(--pass-bg)] border-[var(--pass-border)] text-[var(--pass-text)]'
                    : isActive
                    ? 'bg-[var(--text-1)] border-[var(--text-1)] text-[var(--text-inverse)]'
                    : isFailed
                    ? 'bg-[var(--critical-bg)] border-[var(--critical-border)] text-[var(--critical-text)]'
                    : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-3)]'
                }`}
              >
                {isCompleted ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                ) : isFailed ? (
                  <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                ) : isActive ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p
                  className={`text-[13px] font-semibold leading-snug ${
                    isActive || isCompleted
                      ? 'text-[var(--text-1)]'
                      : isFailed
                      ? 'text-[var(--critical-text)]'
                      : 'text-[var(--text-2)]'
                  }`}
                >
                  {step.label}
                </p>
                {step.description && (
                  <p className="text-[12px] text-[var(--text-3)] mt-0.5 leading-snug">
                    {step.description}
                  </p>
                )}
                {step.durationMs !== undefined && (
                  <p className="text-[12px] font-mono text-[var(--text-3)] mt-0.5 tabular-nums">
                    {step.durationMs}ms
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
