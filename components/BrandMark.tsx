import React from 'react';

interface BrandMarkProps {
  className?: string;
  size?: number;
}

/**
 * Custom DevGuard AI SVG mark built in the diff-gutter visual language:
 * line-number gutter, - (removed vulnerable line) and + (added patch line) bars.
 */
export function BrandMark({ className = '', size = 36 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="0.5" y="0.5" width="35" height="35" rx="8" fill="#111114" stroke="rgba(255,255,255,0.12)" />
      {/* Diff gutter divider */}
      <line x1="11" y1="5" x2="11" y2="31" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
      {/* Gutter line numbers */}
      <rect x="5" y="9" width="3.5" height="2" rx="1" fill="#71717a" />
      <rect x="5" y="17" width="3.5" height="2" rx="1" fill="#f43f5e" />
      <rect x="5" y="25" width="3.5" height="2" rx="1" fill="#22c55e" />
      {/* Context line */}
      <rect x="14" y="9" width="14" height="2.5" rx="1.25" fill="#3f3f46" />
      {/* Removed vulnerable line (-) */}
      <rect x="14" y="16.75" width="16" height="2.5" rx="1.25" fill="#f43f5e" />
      {/* Added patched line (+) */}
      <rect x="14" y="24.5" width="12" height="2.5" rx="1.25" fill="#22c55e" />
      {/* Brand accent indicator dot */}
      <circle cx="29" cy="25.75" r="2" fill="#818cf8" />
    </svg>
  );
}
