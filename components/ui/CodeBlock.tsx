'use client';

import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export function CodeBlock({
  code,
  language = 'typescript',
  filename,
  highlightLines = [],
  className = '',
}: {
  code: string;
  language?: string;
  filename?: string;
  highlightLines?: number[];
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const lines = code.trim().split('\n');

  return (
    <div className={`rounded-[2px] border border-[var(--border)] bg-[var(--bg)] overflow-hidden ${className}`}>
      <div className="px-3 py-1.5 border-b border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-between gap-2 text-[12px] font-mono text-[var(--text-2)]">
        <span className="font-medium truncate">{filename || language}</span>
        <div className="flex items-center gap-2 shrink-0">
          {filename && <span className="text-[12px] text-[var(--text-3)] uppercase">{language}</span>}
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copied ? 'Code copied' : 'Copy code to clipboard'}
            className="min-h-[44px] min-w-[44px] -my-1.5 -mr-1.5 inline-flex items-center justify-center rounded-[4px] text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-3)] transition-[background-color,color] duration-[120ms] ease-out"
          >
            {copied ? (
              <Check className="w-4 h-4 text-[var(--pass)]" strokeWidth={1.5} />
            ) : (
              <Copy className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      <pre
        tabIndex={0}
        className="p-0 overflow-x-auto text-[12px] font-mono leading-[1.6] text-[var(--text-1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-1)]"
      >
        <code className="block min-w-max py-2">
          {lines.map((line, idx) => {
            const lineNum = idx + 1;
            const isHighlighted = highlightLines.includes(lineNum);
            return (
              <div
                key={idx}
                className={`flex ${isHighlighted ? 'bg-[var(--critical-bg)] border-l-2 border-[var(--critical)]' : ''}`}
              >
                <span className="sticky left-0 z-10 select-none bg-[var(--bg)] text-[var(--text-3)] w-11 inline-block text-right pr-3 pl-2 shrink-0 font-mono text-[12px] tabular-nums border-r border-[var(--border)]">
                  {lineNum}
                </span>
                <span className="px-3 whitespace-pre">{line || ' '}</span>
              </div>
            );
          })}
        </code>
      </pre>
    </div>
  );
}
