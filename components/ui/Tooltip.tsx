'use client';

import React, { useState } from 'react';

export function Tooltip({
  content,
  children,
}: {
  content: string;
  children: React.ReactNode;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2.5 py-1 rounded-[4px] bg-[var(--surface-3)] border border-[var(--border-strong)] shadow-[var(--shadow-popover)] text-[12px] font-mono text-[var(--text-1)] whitespace-nowrap z-50"
        >
          {content}
        </span>
      )}
    </span>
  );
}
