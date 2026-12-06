import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export function ErrorState({
  title = 'Something went wrong',
  message,
  correlationId,
  onRetry,
  className = '',
}: {
  title?: string;
  message?: string;
  correlationId?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`p-8 rounded-[6px] border border-[var(--critical-border)] bg-[var(--surface-1)] text-center flex flex-col items-center justify-center max-w-lg mx-auto ${className}`}
    >
      <div className="w-11 h-11 rounded-[4px] bg-[var(--critical-bg)] border border-[var(--critical-border)] flex items-center justify-center mb-3.5 text-[var(--critical)]">
        <AlertCircle className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
      </div>
      <h3 className="text-[16px] font-semibold text-[var(--text-1)]">{title}</h3>
      {message && <p className="text-[13px] text-[var(--text-2)] mt-1.5 max-w-sm">{message}</p>}
      {correlationId && (
        <p className="text-[12px] font-mono text-[var(--text-3)] mt-2">
          Correlation ID: {correlationId}
        </p>
      )}
      {onRetry && (
        <div className="mt-5">
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />}
          >
            Try Again
          </Button>
        </div>
      )}
    </div>
  );
}
