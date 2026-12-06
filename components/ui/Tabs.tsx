'use client';

import React from 'react';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export function Tabs({
  tabs,
  activeTab,
  onChange,
  className = '',
}: {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-orientation="horizontal"
      className={`flex flex-wrap items-center gap-1 p-1 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            tabIndex={isActive ? 0 : -1}
            aria-selected={isActive}
            id={`tab-${tab.id}`}
            aria-controls={`panel-${tab.id}`}
            onClick={() => onChange(tab.id)}
            className={`min-h-[44px] px-3.5 py-2 rounded-[4px] text-[13px] font-medium flex items-center gap-2 transition-[background-color,color,border-color] duration-[120ms] ease-out border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-1)] ${
              isActive
                ? 'bg-[var(--surface-1)] text-[var(--text-1)] border-[var(--border-strong)]'
                : 'bg-transparent text-[var(--text-2)] border-transparent hover:text-[var(--text-1)]'
            }`}
          >
            {tab.icon && <span className="shrink-0">{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`px-1.5 py-0.5 rounded-[2px] text-[12px] font-mono tabular-nums ${
                  isActive
                    ? 'bg-[var(--surface-2)] text-[var(--text-1)] border border-[var(--border)]'
                    : 'bg-[var(--surface-3)] text-[var(--text-2)]'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
