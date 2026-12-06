'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { GitPullRequest, ArrowRight, Clock } from 'lucide-react';
import { DiffHunkIcon } from '@/components/icons/SecurityIcons';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import generatedData from '@/lib/landing/scenarios.generated.json';

type Scenario = (typeof generatedData.scenarios)[number];

export function PrCommentPreview() {
  const scenarios = generatedData.scenarios;
  const [activeId, setActiveId] = useState<string>(scenarios[0]?.id || 'sqli');
  const active: Scenario = scenarios.find((s) => s.id === activeId) || scenarios[0];

  if (!active) return null;

  const diffLines = active.diff.split('\n');

  return (
    <div className="max-w-[1440px] mx-auto rounded-[6px] border border-[var(--border)] bg-[var(--surface-1)] text-left overflow-hidden">
      {/* Scenario Tabs */}
      <div
        role="tablist"
        aria-label="Build-time generated security review scenarios"
        tabIndex={0}
        className="flex items-center gap-1 px-2.5 py-2 border-b border-[var(--border)] bg-[var(--surface-2)] overflow-x-auto"
      >
        {scenarios.map((s) => {
          const isSelected = s.id === active.id;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveId(s.id)}
              className={`px-3 py-1.5 min-h-[44px] rounded-[4px] text-[12px] font-medium whitespace-nowrap transition-[background-color,color,border-color] duration-[120ms] ease-out border ${
                isSelected
                  ? 'bg-[var(--surface-1)] text-[var(--text-1)] border-[var(--border-strong)]'
                  : 'text-[var(--text-2)] hover:text-[var(--text-1)] border-transparent'
              }`}
            >
              {s.label}
            </button>
          );
        })}

        <div className="ml-auto hidden sm:flex items-center gap-1.5 pl-3 text-[12px] text-[var(--text-3)] font-mono tabular-nums shrink-0">
          <Clock className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>{active.latencyMs} ms</span>
        </div>
      </div>

      {/* PR Header */}
      <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--surface-1)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <GitPullRequest className="w-4 h-4 text-[var(--text-2)] shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="font-mono text-[12px] text-[var(--text-3)] tabular-nums shrink-0">#{active.prNumber}</span>
          <span className="text-[14px] font-semibold text-[var(--text-1)] truncate">{active.prTitle}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-[4px] text-[12px] font-mono font-medium bg-[var(--critical-bg)] text-[var(--critical-text)] border border-[var(--critical-border)]">
            {active.verdict}
          </span>
          <Link
            href={`/try?scenario=${active.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-[4px] bg-[var(--text-1)] text-[var(--text-inverse)] text-[12px] font-medium whitespace-nowrap hover:opacity-90 transition-opacity duration-[120ms]"
          >
            <DiffHunkIcon size={14} />
            <span>Run this in /try</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Split Diff + Review Output */}
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border)]">
        {/* Left: Diff Gutter Code View */}
        <div className="bg-[var(--bg)] p-4 min-w-0">
          <div className="text-[12px] font-mono text-[var(--text-3)] mb-2 flex items-center justify-between gap-2">
            <span className="truncate">{active.filePath}</span>
            <span className="shrink-0">@{active.prAuthor}</span>
          </div>
          <pre tabIndex={0} aria-label="Pull request diff preview" className="text-[12px] font-mono leading-[1.6] overflow-x-auto">
            {diffLines.map((line, i) => {
              const isAdd = line.startsWith('+') && !line.startsWith('+++');
              const isDel = line.startsWith('-') && !line.startsWith('---');
              const isHunk = line.startsWith('@@');
              return (
                <div
                  key={i}
                  className={`flex px-2 py-0.5 rounded-[2px] ${
                    isAdd
                      ? 'bg-[var(--critical-bg)] text-[var(--critical-text)] border-l-2 border-[var(--critical)]'
                      : isDel
                      ? 'bg-[var(--pass-bg)] text-[var(--pass-text)] border-l-2 border-[var(--pass)]'
                      : isHunk
                      ? 'text-[var(--text-2)] bg-[var(--surface-2)]'
                      : 'text-[var(--text-3)]'
                  }`}
                >
                  <span className="sticky left-0 bg-inherit w-7 select-none text-[var(--text-3)] tabular-nums shrink-0">{i + 1}</span>
                  <span className="whitespace-pre">{line}</span>
                </div>
              );
            })}
          </pre>
        </div>

        {/* Right: Real Analyzer Review Comment */}
        <div className="p-4 space-y-3 bg-[var(--surface-1)] min-w-0">
          <div className="flex items-center justify-between text-[12px] text-[var(--text-2)]">
            <span className="font-semibold text-[var(--text-1)]">
              DevGuard Check Run &amp; Review Comment
            </span>
            <span className="font-mono tabular-nums">{active.findings.length} finding(s)</span>
          </div>

          <div className="space-y-2.5">
            {active.findings.map((f, idx) => (
              <div
                key={idx}
                className="rounded-[4px] border border-[var(--border)] bg-[var(--surface-2)] p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <SeverityBadge severity={f.severity} />
                  <span className="font-mono text-[var(--text-1)]">{f.cwe}</span>
                  <span className="font-mono text-[var(--text-3)] tabular-nums">
                    {f.filePath}:{f.line}
                  </span>
                </div>

                <p className="text-[13px] text-[var(--text-2)] leading-relaxed">{f.message}</p>

                {f.suggestedFix && (
                  <pre tabIndex={0} aria-label="Suggested patch" className="text-[12px] font-mono bg-[var(--bg)] border border-[var(--border)] rounded-[2px] p-2 text-[var(--pass-text)] overflow-x-auto">
                    <code>+ {f.suggestedFix}</code>
                  </pre>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
