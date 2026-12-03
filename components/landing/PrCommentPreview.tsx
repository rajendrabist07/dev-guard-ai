'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { GitPullRequest, ShieldAlert, ArrowRight, Clock, Terminal } from 'lucide-react';
import generatedData from '@/lib/landing/scenarios.generated.json';

type Scenario = (typeof generatedData.scenarios)[number];

export function PrCommentPreview() {
  const scenarios = generatedData.scenarios;
  const [activeId, setActiveId] = useState<string>(scenarios[0]?.id || 'sqli');
  const active: Scenario = scenarios.find((s) => s.id === activeId) || scenarios[0];

  if (!active) return null;

  const diffLines = active.diff.split('\n');

  return (
    <div className="max-w-5xl mx-auto rounded-xl border border-white/[0.08] bg-[#111114] text-left overflow-hidden shadow-2xl">
      {/* Scenario Tabs */}
      <div
        role="tablist"
        aria-label="Build-time generated security review scenarios"
        tabIndex={0}
        className="flex items-center gap-1.5 px-3 py-2.5 border-b border-white/[0.08] bg-[#18181c] overflow-x-auto"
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
              className={`px-3 py-1.5 min-h-[36px] rounded-md text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                isSelected
                  ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/40'
                  : 'text-zinc-300 hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              {s.label}
            </button>
          );
        })}

        <div className="ml-auto hidden sm:flex items-center gap-2 pl-3 text-xs text-zinc-400 font-mono tabular-nums shrink-0">
          <Clock className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
          <span>{active.latencyMs} ms</span>
        </div>
      </div>

      {/* PR Header */}
      <div className="px-4 py-3 border-b border-white/[0.08] bg-[#111114] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <GitPullRequest className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
          <span className="font-mono text-xs text-zinc-400 tabular-nums shrink-0">#{active.prNumber}</span>
          <span className="text-sm font-semibold text-zinc-100 truncate">{active.prTitle}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
            {active.verdict}
          </span>
          <Link
            href={`/try?scenario=${active.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-semibold whitespace-nowrap transition-colors"
          >
            <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Run this in /try</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Split Diff + Review Output */}
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
        {/* Left: Diff Gutter Code View */}
        <div className="bg-[#09090b] p-4 min-w-0">
          <div className="text-xs font-mono text-zinc-400 mb-2 flex items-center justify-between">
            <span>{active.filePath}</span>
            <span>@{active.prAuthor}</span>
          </div>
          <pre tabIndex={0} aria-label="Pull request diff preview" className="text-xs font-mono leading-relaxed overflow-x-auto">
            {diffLines.map((line, i) => {
              const isAdd = line.startsWith('+') && !line.startsWith('+++');
              const isDel = line.startsWith('-') && !line.startsWith('---');
              const isHunk = line.startsWith('@@');
              return (
                <div
                  key={i}
                  className={`flex px-2 py-0.5 rounded-sm ${
                    isAdd
                      ? 'bg-rose-500/10 text-rose-200 border-l-2 border-rose-500'
                      : isDel
                      ? 'bg-emerald-500/10 text-emerald-200 border-l-2 border-emerald-500'
                      : isHunk
                      ? 'text-indigo-300'
                      : 'text-zinc-400'
                  }`}
                >
                  <span className="w-7 select-none text-zinc-500 tabular-nums shrink-0">{i + 1}</span>
                  <span className="whitespace-pre">{line}</span>
                </div>
              );
            })}
          </pre>
        </div>

        {/* Right: Real Analyzer Review Comment */}
        <div className="p-4 space-y-3 bg-[#111114]">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-400" aria-hidden="true" />
              DevGuard Check Run &amp; Review Comment
            </span>
            <span className="font-mono tabular-nums">{active.findings.length} finding(s)</span>
          </div>

          <div className="space-y-2.5">
            {active.findings.map((f, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-white/[0.08] bg-[#18181c] p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono font-semibold uppercase ${
                      f.severity === 'critical'
                        ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                        : f.severity === 'warning'
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                    }`}
                  >
                    {f.severity}
                  </span>
                  <span className="font-mono text-zinc-300">{f.cwe}</span>
                  <span className="font-mono text-zinc-400 tabular-nums">
                    {f.filePath}:{f.line}
                  </span>
                </div>

                <p className="text-xs text-zinc-200 leading-relaxed">{f.message}</p>

                {f.suggestedFix && (
                  <pre tabIndex={0} aria-label="Suggested patch" className="text-xs font-mono bg-[#09090b] border border-white/[0.08] rounded p-2 text-emerald-300 overflow-x-auto">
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
