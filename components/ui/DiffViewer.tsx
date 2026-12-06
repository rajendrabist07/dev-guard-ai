'use client';

import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface DiffLine {
  type: 'add' | 'del' | 'ctx' | 'hunk';
  oldLine: number | null;
  newLine: number | null;
  text: string;
}

function parseUnifiedDiff(diff: string): DiffLine[] {
  const rawLines = diff.split('\n');
  const parsed: DiffLine[] = [];
  let oldNum = 1;
  let newNum = 1;

  for (const raw of rawLines) {
    if (raw.startsWith('@@')) {
      const m = raw.match(/@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (m) {
        oldNum = parseInt(m[1], 10);
        newNum = parseInt(m[2], 10);
      }
      parsed.push({ type: 'hunk', oldLine: null, newLine: null, text: raw });
    } else if (raw.startsWith('+') && !raw.startsWith('+++')) {
      parsed.push({ type: 'add', oldLine: null, newLine: newNum++, text: raw.slice(1) });
    } else if (raw.startsWith('-') && !raw.startsWith('---')) {
      parsed.push({ type: 'del', oldLine: oldNum++, newLine: null, text: raw.slice(1) });
    } else if (!raw.startsWith('+++') && !raw.startsWith('---') && !raw.startsWith('diff ') && !raw.startsWith('index ')) {
      const text = raw.startsWith(' ') ? raw.slice(1) : raw;
      parsed.push({ type: 'ctx', oldLine: oldNum++, newLine: newNum++, text });
    }
  }
  return parsed;
}

/**
 * Responsive DiffViewer:
 * - Unified view below 1024px (< lg)
 * - Split view from 1024px (>= lg)
 * - Sticky line numbers, horizontal scroll inside container, long lines never wrap, 44px copy button
 */
export function DiffViewer({
  diff,
  filename,
  className = '',
}: {
  diff: string;
  filename?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const lines = parseUnifiedDiff(diff);

  const handleCopy = () => {
    navigator.clipboard.writeText(diff);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`rounded-[2px] border border-[var(--border)] bg-[var(--bg)] overflow-hidden ${className}`}>
      <div className="px-3 py-1.5 border-b border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-between gap-2 text-[12px] font-mono text-[var(--text-2)]">
        <span className="truncate">{filename || 'diff'}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? 'Diff copied' : 'Copy diff to clipboard'}
          className="min-h-[44px] min-w-[44px] -my-1.5 -mr-1.5 inline-flex items-center justify-center rounded-[4px] text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-3)] transition-[background-color,color] duration-[120ms] ease-out"
        >
          {copied ? <Check className="w-4 h-4 text-[var(--pass)]" strokeWidth={1.5} /> : <Copy className="w-4 h-4" strokeWidth={1.5} />}
        </button>
      </div>

      {/* Unified view (< 1024px) */}
      <div
        tabIndex={0}
        className="lg:hidden overflow-x-auto font-mono text-[12px] leading-[1.6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-1)]"
      >
        <div className="min-w-max py-1">
          {lines.map((line, idx) => {
            const bg =
              line.type === 'add'
                ? 'bg-[var(--pass-bg)] text-[var(--pass-text)]'
                : line.type === 'del'
                ? 'bg-[var(--critical-bg)] text-[var(--critical-text)]'
                : line.type === 'hunk'
                ? 'bg-[var(--surface-2)] text-[var(--text-3)]'
                : 'text-[var(--text-1)]';
            const sign = line.type === 'add' ? '+' : line.type === 'del' ? '-' : ' ';
            return (
              <div key={idx} className={`flex ${bg}`}>
                <span className="sticky left-0 z-10 select-none bg-[var(--bg)] text-[var(--text-3)] w-10 text-right pr-2 shrink-0 tabular-nums border-r border-[var(--border)]">
                  {line.oldLine ?? ''}
                </span>
                <span className="sticky left-10 z-10 select-none bg-[var(--bg)] text-[var(--text-3)] w-10 text-right pr-2 shrink-0 tabular-nums border-r border-[var(--border)]">
                  {line.newLine ?? ''}
                </span>
                <span className="px-2 select-none shrink-0">{sign}</span>
                <span className="pr-4 whitespace-pre">{line.text}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Split view (>= 1024px) */}
      <div
        tabIndex={0}
        className="hidden lg:block overflow-x-auto font-mono text-[12px] leading-[1.6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-1)]"
      >
        <div className="min-w-max py-1">
          {lines.map((line, idx) => {
            if (line.type === 'hunk') {
              return (
                <div key={idx} className="px-3 py-0.5 bg-[var(--surface-2)] text-[var(--text-3)] border-y border-[var(--border)]">
                  {line.text}
                </div>
              );
            }
            const leftEmpty = line.type === 'add';
            const rightEmpty = line.type === 'del';
            return (
              <div key={idx} className="grid grid-cols-2 divide-x divide-[var(--border)]">
                <div className={`flex ${line.type === 'del' ? 'bg-[var(--critical-bg)] text-[var(--critical-text)]' : 'text-[var(--text-1)]'}`}>
                  <span className="sticky left-0 z-10 select-none bg-[var(--bg)] text-[var(--text-3)] w-11 text-right pr-2 shrink-0 tabular-nums border-r border-[var(--border)]">
                    {leftEmpty ? '' : (line.oldLine ?? '')}
                  </span>
                  <span className="px-2 select-none shrink-0">{line.type === 'del' ? '-' : ' '}</span>
                  <span className="pr-4 whitespace-pre">{leftEmpty ? '' : line.text}</span>
                </div>
                <div className={`flex ${line.type === 'add' ? 'bg-[var(--pass-bg)] text-[var(--pass-text)]' : 'text-[var(--text-1)]'}`}>
                  <span className="select-none bg-[var(--bg)] text-[var(--text-3)] w-11 text-right pr-2 shrink-0 tabular-nums border-r border-[var(--border)]">
                    {rightEmpty ? '' : (line.newLine ?? '')}
                  </span>
                  <span className="px-2 select-none shrink-0">{line.type === 'add' ? '+' : ' '}</span>
                  <span className="pr-4 whitespace-pre">{rightEmpty ? '' : line.text}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
