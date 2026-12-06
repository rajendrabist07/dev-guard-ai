import React from 'react';
import { ChevronDown } from 'lucide-react';

export interface StackedListField {
  label: string;
  value: React.ReactNode;
}

export interface StackedListItem {
  id: string;
  primary: [StackedListField, StackedListField?, StackedListField?];
  secondary?: StackedListField[];
  actions?: React.ReactNode;
}

/**
 * Mobile-first stacked list (< 640px) showing up to 3 priority fields
 * plus a native disclosure for secondary details.
 */
export function StackedList({
  items,
  className = '',
}: {
  items: StackedListItem[];
  className?: string;
}) {
  return (
    <div className={`divide-y divide-[var(--border)] rounded-[6px] border border-[var(--border)] bg-[var(--surface-1)] ${className}`}>
      {items.map((item) => (
        <div key={item.id} className="p-4 space-y-3">
          <div className="space-y-2">
            {item.primary.filter(Boolean).map((field, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3">
                <span className="text-[12px] font-mono text-[var(--text-3)] shrink-0">{field!.label}</span>
                <div className="text-[13px] text-[var(--text-1)] text-right min-w-0 break-words tabular-nums">
                  {field!.value}
                </div>
              </div>
            ))}
          </div>

          {item.secondary && item.secondary.length > 0 && (
            <details className="group border-t border-[var(--border)] pt-2">
              <summary className="list-none cursor-pointer min-h-[44px] flex items-center justify-between text-[12px] font-mono text-[var(--text-2)] hover:text-[var(--text-1)]">
                <span>More details</span>
                <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" strokeWidth={1.5} aria-hidden="true" />
              </summary>
              <div className="pt-2 space-y-2">
                {item.secondary.map((field, idx) => (
                  <div key={idx} className="flex items-start justify-between gap-3">
                    <span className="text-[12px] font-mono text-[var(--text-3)] shrink-0">{field.label}</span>
                    <div className="text-[12px] text-[var(--text-2)] text-right min-w-0 break-words tabular-nums">
                      {field.value}
                    </div>
                  </div>
                ))}
              </div>
            </details>
          )}

          {item.actions && <div className="pt-1 flex flex-wrap items-center gap-2">{item.actions}</div>}
        </div>
      ))}
    </div>
  );
}
