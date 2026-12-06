'use client';

import { useState } from 'react';
import { DisplayReviewRun, Finding } from '@/lib/db/types';
import ExportReportMenu from '@/components/ExportReportMenu';
import ModelTransparencyPanel from '@/components/ModelTransparencyPanel';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { SeverityCriticalIcon, SeverityPassIcon } from '@/components/icons/SeverityIcons';
import { RunTraceIcon } from '@/components/icons/SecurityIcons';
import { X } from 'lucide-react';

interface ReviewDetailModalProps {
  run: DisplayReviewRun | null;
  findings: Finding[];
  onClose: () => void;
}

export default function ReviewDetailModal({ run, findings, onClose }: ReviewDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'findings' | 'trace'>('findings');

  if (!run) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Review details for PR #${run.pr_number}`}
        className="relative w-full max-w-4xl bg-[var(--surface-1)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] overflow-hidden flex flex-col max-h-[90dvh]"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3 bg-[var(--surface-2)]">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-[12px] px-2 py-0.5 rounded-[4px] bg-[var(--surface-3)] text-[var(--text-1)] border border-[var(--border)] tabular-nums shrink-0">
                PR #{run.pr_number}
              </span>
              <h2 className="text-[16px] font-semibold text-[var(--text-1)] truncate">
                {run.pr_title ?? `PR #${run.pr_number}`}
              </h2>
            </div>
            <p className="text-[12px] text-[var(--text-2)] mt-1 font-mono tabular-nums">
              Author: <span className="text-[var(--text-1)] font-medium">{run.pr_author ?? 'unknown'}</span> • Commit:{' '}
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
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[4px] text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-3)]"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3 border-b border-[var(--border)] bg-[var(--surface-1)]">
          <Tabs
            activeTab={activeTab}
            onChange={(id) => setActiveTab(id as 'findings' | 'trace')}
            tabs={[
              { id: 'findings', label: 'Findings', count: findings.length },
              { id: 'trace', label: 'Tool Execution Trace', count: run.agent_trace?.length || 0 },
            ]}
          />
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          <ModelTransparencyPanel
            providerUsed={run.provider_used || 'Groq Llama 3.3 70B'}
            fallbackReason={run.fallback_reason || undefined}
            agentTrace={run.agent_trace}
            toolCallsCount={run.tool_calls_count}
          />

          {run.status === 'failed' && (
            <div className="p-4 rounded-[4px] bg-[var(--critical-bg)] border border-[var(--critical-border)] flex items-start gap-3 text-[var(--critical-text)]">
              <SeverityCriticalIcon size={18} className="text-[var(--critical)] mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold text-[12px] uppercase tracking-wider">Review Run Failed</div>
                <p className="text-[13px] leading-relaxed">
                  {run.error_message || 'The review process timed out or encountered an unexpected runtime failure.'}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'findings' && (
            <div>
              {findings.length === 0 ? (
                <div className="text-center py-12 bg-[var(--surface-2)] rounded-[6px] border border-[var(--border)] space-y-2">
                  <SeverityPassIcon size={32} className="text-[var(--pass)] mx-auto" />
                  <h3 className="text-[16px] font-semibold text-[var(--text-1)]">All checks passed</h3>
                  <p className="text-[13px] text-[var(--text-2)]">No security vulnerabilities or AST lint errors detected.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {findings.map((f) => (
                    <div
                      key={f.id}
                      className="p-4 rounded-[6px] bg-[var(--surface-2)] border border-[var(--border)] space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                          <SeverityBadge severity={f.severity} />
                          <span className="font-mono text-[12px] text-[var(--text-1)] bg-[var(--bg)] px-2 py-0.5 rounded-[2px] border border-[var(--border)] truncate max-w-full tabular-nums">
                            {f.file_path}:{f.line}
                          </span>
                        </div>
                        <span className="text-[12px] text-[var(--text-3)] font-mono shrink-0">Source: {f.tool_source}</span>
                      </div>

                      <p className="text-[14px] text-[var(--text-1)] leading-relaxed">{f.message}</p>

                      {f.suggested_fix && <CodeBlock code={f.suggested_fix} filename="Suggested Fix" language="diff" />}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'trace' && (
            <div className="space-y-4">
              <div className="p-3 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] text-[12px] text-[var(--text-2)] font-mono tabular-nums">
                Executed {run.agent_trace?.length || 0} tool calls to gather empirical evidence before outputting review decisions.
              </div>

              {run.agent_trace?.map((step, idx) => (
                <div key={idx} className="p-4 rounded-[6px] bg-[var(--surface-2)] border border-[var(--border)] space-y-3 font-mono text-[12px]">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-1)] border-b border-[var(--border)] pb-2">
                    <span className="flex items-center gap-2 font-semibold">
                      <RunTraceIcon size={16} />
                      <span>Step {step.step}: [{step.tool}]</span>
                    </span>
                    <span className="text-[12px] text-[var(--text-3)] tabular-nums">{new Date(step.timestamp).toLocaleTimeString()}</span>
                  </div>

                  <div>
                    <span className="text-[var(--text-2)] font-medium block mb-1">Tool Input:</span>
                    <pre tabIndex={0} className="p-2.5 rounded-[2px] bg-[var(--bg)] text-[var(--text-2)] overflow-x-auto border border-[var(--border)]">
                      {JSON.stringify(step.input, null, 2)}
                    </pre>
                  </div>

                  <div>
                    <span className="text-[var(--pass-text)] font-medium block mb-1">Tool Output:</span>
                    <pre tabIndex={0} className="p-2.5 rounded-[2px] bg-[var(--bg)] text-[var(--pass-text)] overflow-x-auto border border-[var(--border)]">
                      {JSON.stringify(step.output, null, 2)}
                    </pre>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-3.5 bg-[var(--surface-2)] border-t border-[var(--border)] flex justify-end">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
