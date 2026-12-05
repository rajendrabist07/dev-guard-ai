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
    <div className={`rounded-xl border border-white/[0.08] bg-[#09090b] overflow-hidden ${className}`}>
      {filename && (
        <div className="px-4 py-2 border-b border-white/[0.08] bg-[#111114] flex items-center justify-between text-xs font-mono text-zinc-300">
          <span className="font-semibold truncate">{filename}</span>
          <span className="text-[11px] text-zinc-500 uppercase shrink-0 ml-2">{language}</span>
        </div>
      )}
      <div className="relative group">
        <button
          onClick={handleCopy}
          aria-label={copied ? 'Code copied' : 'Copy code to clipboard'}
          className="min-h-[44px] min-w-[44px] absolute top-2 right-2 p-2 rounded-lg bg-[#18181c] border border-white/[0.08] hover:bg-[#202026] text-zinc-300 hover:text-zinc-100 opacity-85 group-hover:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 flex items-center justify-center"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
        </button>
        <pre
          tabIndex={0}
          className="p-4 overflow-x-auto text-xs font-mono leading-relaxed text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <code>
            {lines.map((line, idx) => {
              const lineNum = idx + 1;
              const isHighlighted = highlightLines.includes(lineNum);
              return (
                <div
                  key={idx}
                  className={`flex ${isHighlighted ? 'bg-rose-500/15 -mx-4 px-4 border-l-2 border-rose-500' : ''}`}
                >
                  <span className="select-none text-zinc-600 w-8 inline-block text-right pr-4 shrink-0 font-mono text-[11px] tabular-nums">
                    {lineNum}
                  </span>
                  <span className="flex-1 whitespace-pre">{line}</span>
                </div>
              );
            })}
          </code>
        </pre>
      </div>
    </div>
  );
}
