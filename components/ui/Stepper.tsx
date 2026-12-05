import React from 'react';

export interface StepItem {
  id: string;
  label: string;
  description?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  durationMs?: number;
}

interface StepperProps {
  steps: StepItem[];
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

export function Stepper({ steps, orientation = 'horizontal', className = '' }: StepperProps) {
  return (
    <nav aria-label="Progress" className={className}>
      <ol
        className={
          orientation === 'horizontal'
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 w-full py-1'
            : 'flex flex-col space-y-4'
        }
      >
        {steps.map((step, idx) => {
          const isCompleted = step.status === 'completed';
          const isInProgress = step.status === 'in_progress';
          const isFailed = step.status === 'failed';

          return (
            <li
              key={step.id}
              className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                isInProgress
                  ? 'border-indigo-400/40 bg-indigo-500/[0.08]'
                  : isCompleted
                  ? 'border-emerald-500/25 bg-emerald-500/[0.05]'
                  : isFailed
                  ? 'border-rose-500/30 bg-rose-500/[0.06]'
                  : 'border-white/[0.08] bg-[#18181c]/60'
              }`}
              aria-current={isInProgress ? 'step' : undefined}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-mono font-semibold tabular-nums ${
                  isCompleted
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : isInProgress
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/50'
                    : isFailed
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-[#202026] text-zinc-400 border border-white/[0.08]'
                }`}
                aria-hidden="true"
              >
                {isCompleted ? (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : isFailed ? (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                ) : (
                  idx + 1
                )}
              </span>

              <div className="flex flex-col min-w-0">
                <span
                  className={`text-sm font-medium leading-snug ${
                    isInProgress
                      ? 'text-indigo-200 font-semibold'
                      : isCompleted
                      ? 'text-zinc-100'
                      : isFailed
                      ? 'text-rose-300'
                      : 'text-zinc-400'
                  }`}
                >
                  {step.label}
                  <span className="sr-only">
                    {isCompleted ? ' (Completed)' : isInProgress ? ' (In progress)' : isFailed ? ' (Failed)' : ' (Pending)'}
                  </span>
                </span>
                {step.description && (
                  <span className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{step.description}</span>
                )}
                {step.durationMs !== undefined && step.durationMs > 0 && (
                  <span className="text-xs font-mono tabular-nums text-zinc-400 mt-1">
                    {step.durationMs > 1000 ? `${(step.durationMs / 1000).toFixed(1)}s` : `${step.durationMs}ms`}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
