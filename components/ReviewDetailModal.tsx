'use client';

import { useState } from 'react';
import { DisplayReviewRun, Finding } from '@/lib/db/types';
import ExportReportMenu from '@/components/ExportReportMenu';
import ModelTransparencyPanel from '@/components/ModelTransparencyPanel';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { X, ShieldAlert, Terminal, CheckCircle2, Copy, Check, Cpu, Code2 } from 'lucide-react';

interface ReviewDetailModalProps {
  run: DisplayReviewRun | null;
  findings: Finding[];
  onClose: () => void;
}

export default function ReviewDetailModal({ run, findings, onClose }: ReviewDetailModalProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'findings' | 'trace'>('findings');

  if (!run) return null;

  const copyFix = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Review details for PR #${run.pr_number}`}
        className="relative w-full max-w-4xl bg-[#111114] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-[#18181c]">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs px-2.5 py-1 rounded bg-[#202026] text-zinc-200 border border-white/[0.12] tabular-nums shrink-0">
                PR #{run.pr_number}
              </span>
              <h2 className="text-base sm:text-lg font-semibold text-zinc-100 tracking-tight truncate">
                {run.pr_title ?? `PR #${run.pr_number}`}
              </h2>
            </div>
            <p className="text-xs text-zinc-400 mt-1 font-mono tabular-nums">
              Author: <span className="text-indigo-400 font-semibold">{run.pr_author ?? 'unknown'}</span> • Commit:{' '}
              {run.commit_sha.substring(0, 7)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ExportReportMenu
              reportData={{
                title: run.pr_title ?? `PR #${run.pr_number}`,
                prNumber: run.pr_number,
                author: run.pr_author ?? 'unknown',
                commitSha: run.commit_sha,
                timestamp: run.completed_at || run.created_at,
                status: run.status,
                toolCallsCount: run.tool_calls_count,
                findings,
              }}
              size="sm"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="min-h-[44px] min-w-[44px] p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-[#202026] transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="px-4 sm:px-6 border-b border-white/[0.08] bg-[#111114] flex flex-wrap gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('findings')}
            className={`py-3 min-h-[44px] text-xs font-semibold border-b-2 flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              activeTab === 'findings'
                ? 'border-indigo-400 text-indigo-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span className="tabular-nums">Findings ({findings.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trace')}
            className={`py-3 min-h-[44px] text-xs font-semibold border-b-2 flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              activeTab === 'trace'
                ? 'border-indigo-400 text-indigo-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Cpu className="w-4 h-4" />
            <span className="tabular-nums">Agent Tool Execution Trace ({run.agent_trace?.length || 0} steps)</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          <ModelTransparencyPanel
            providerUsed={run.provider_used || 'Groq Llama 3.3 70B'}
            fallbackReason={run.fallback_reason || undefined}
            agentTrace={run.agent_trace}
            toolCallsCount={run.tool_calls_count}
          />

          {run.status === 'failed' && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-rose-200">
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold text-xs text-rose-300 uppercase tracking-wider">Review Run Failed</div>
                <p className="text-xs text-rose-200 leading-relaxed">
                  {run.error_message || 'The review process timed out or encountered an unexpected runtime failure.'}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'findings' && (
            <div>
              {findings.length === 0 ? (
                <div className="text-center py-12 bg-[#18181c] rounded-xl border border-white/[0.08]">
                  <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                  <h3 className="text-base font-medium text-zinc-100">All Checks Passed Cleanly</h3>
                  <p className="text-xs text-zinc-400 mt-1">No security vulnerabilities or AST lint errors detected.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {findings.map((f) => (
                    <div
                      key={f.id}
                      className="p-4 rounded-xl bg-[#18181c] border border-white/[0.08] space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                          <SeverityBadge severity={f.severity} />
                          <span className="font-mono text-xs text-indigo-300 bg-[#09090b] px-2 py-0.5 rounded border border-white/[0.08] truncate max-w-full tabular-nums">
                            {f.file_path}:{f.line}
                          </span>
                        </div>
                        <span className="text-[11px] text-zinc-400 font-mono shrink-0">Source: {f.tool_source}</span>
                      </div>

                      <p className="text-sm text-zinc-200 font-medium leading-relaxed">{f.message}</p>

                      {f.suggested_fix && (
                        <div className="mt-2 rounded-lg bg-[#09090b] border border-white/[0.08] p-3 space-y-2">
                          <div className="flex items-center justify-between text-xs text-indigo-400 font-mono font-medium">
                            <span className="flex items-center gap-1.5">
                              <Code2 className="w-3.5 h-3.5" /> Suggested Fix:
                            </span>
                            <button
                              type="button"
                              onClick={() => copyFix(f.id, f.suggested_fix!)}
                              className="flex items-center gap-1 min-h-[44px] px-2 -my-2 text-zinc-400 hover:text-indigo-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-lg"
                            >
                              {copiedId === f.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{copiedId === f.id ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                          <pre
                            tabIndex={0}
                            className="text-xs font-mono text-zinc-200 bg-[#111114] p-2.5 rounded overflow-x-auto border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                          >
                            {f.suggested_fix}
                          </pre>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'trace' && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-[#18181c] border border-white/[0.08] text-xs text-zinc-300 font-mono tabular-nums">
                The agent autonomous loop executed {run.agent_trace?.length || 0} tool calls to gather empirical evidence before outputting review decisions.
              </div>

              {run.agent_trace?.map((step, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-[#18181c] border border-white/[0.08] space-y-3 font-mono text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-300 border-b border-white/[0.08] pb-2">
                    <span className="flex items-center gap-2 font-semibold text-indigo-400">
                      <Terminal className="w-4 h-4 shrink-0" />
                      <span>Step {step.step}: Invoked tool [{step.tool}]</span>
                    </span>
                    <span className="text-[11px] text-zinc-500 tabular-nums">{new Date(step.timestamp).toLocaleTimeString()}</span>
                  </div>

                  <div>
                    <span className="text-zinc-400 font-semibold block mb-1">Tool Input:</span>
                    <pre
                      tabIndex={0}
                      className="p-2.5 rounded bg-[#09090b] text-zinc-300 overflow-x-auto border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                    >
                      {JSON.stringify(step.input, null, 2)}
                    </pre>
                  </div>

                  <div>
                    <span className="text-emerald-400 font-semibold block mb-1">Tool Execution Output:</span>
                    <pre
                      tabIndex={0}
                      className="p-2.5 rounded bg-[#09090b] text-emerald-300 overflow-x-auto border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                    >
                      {JSON.stringify(step.output, null, 2)}
                    </pre>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-6 py-4 bg-[#18181c] border-t border-white/[0.08] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 min-h-[44px] rounded-xl bg-[#202026] border border-white/[0.12] text-zinc-200 text-xs font-semibold hover:bg-[#27272e] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            Close Window
          </button>
        </div>
      </div>
    </div>
  );
}
