import React from 'react';
import {
  SeverityCriticalIcon,
  SeverityWarningIcon,
  SeverityInfoIcon,
  SeverityPassIcon,
} from '@/components/icons/SeverityIcons';

export type SeverityType = 'critical' | 'warning' | 'info' | 'clean' | 'none';

export function SeverityBadge({
  severity,
  className = '',
  showIcon = true,
}: {
  severity: SeverityType | string;
  className?: string;
  showIcon?: boolean;
}) {
  const normalized = (severity || 'info').toLowerCase();

  switch (normalized) {
    case 'critical':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[12px] font-medium font-mono bg-[var(--critical-bg)] border border-[var(--critical-border)] text-[var(--critical-text)] whitespace-nowrap ${className}`}
        >
          {showIcon && <SeverityCriticalIcon size={14} className="text-[var(--critical)]" />}
          <span>CRITICAL</span>
        </span>
      );
    case 'warning':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[12px] font-medium font-mono bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] whitespace-nowrap ${className}`}
        >
          {showIcon && <SeverityWarningIcon size={14} className="text-[var(--warning)]" />}
          <span>WARNING</span>
        </span>
      );
    case 'clean':
    case 'none':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[12px] font-medium font-mono bg-[var(--pass-bg)] border border-[var(--pass-border)] text-[var(--pass-text)] whitespace-nowrap ${className}`}
        >
          {showIcon && <SeverityPassIcon size={14} className="text-[var(--pass)]" />}
          <span>PASS</span>
        </span>
      );
    case 'info':
    default:
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[12px] font-medium font-mono bg-[var(--info-bg)] border border-[var(--info-border)] text-[var(--info-text)] whitespace-nowrap ${className}`}
        >
          {showIcon && <SeverityInfoIcon size={14} className="text-[var(--info)]" />}
          <span>INFO</span>
        </span>
      );
  }
}
