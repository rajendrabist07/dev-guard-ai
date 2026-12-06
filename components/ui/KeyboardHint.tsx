import React from 'react';

export function KeyboardHint({
  keys,
  className = '',
}: {
  keys: string[];
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {keys.map((key, idx) => (
        <kbd
          key={`${key}-${idx}`}
          className="inline-flex items-center justify-center px-1.5 py-0.5 min-w-[20px] rounded-[2px] border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--text-2)] font-mono text-[12px] leading-none"
        >
          {key}
        </kbd>
      ))}
    </span>
  );
}
