'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { Badge } from '@/components/ui/Badge';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { Tabs } from '@/components/ui/Tabs';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { DisplayReviewRun, Finding } from '@/lib/db/types';
import { RunTraceIcon } from '@/components/icons/SecurityIcons';
import { SeverityCriticalIcon, SeverityWarningIcon, SeverityPassIcon } from '@/components/icons/SeverityIcons';
import { ArrowLeft, Copy, Check } from 'lucide-react';

export default function RunDetailPage() {
  const params = useParams();
  const runId = params.id as string;

  const [run, setRun] = useState<DisplayReviewRun | null>(null);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('findings');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'warning' | 'info'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function fetchRun() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/reviews/${runId}`, { cache: 'no-store' });
        if (!res.ok) {
          throw new Error(`Failed to load review run (${res.status} ${res.statusText})`);
        }
        const data = await res.json();
        if (isMounted) {
          setRun(data.run);
          setFindings(data.findings || []);
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to load run details');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    if (runId) {
      fetchRun();
    }

    return () => {
      isMounted = false;
    };
  }, [runId]);

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (loading) {
    return (
      <AppShell>
        <div className="space-y-6">
          <Skeleton className="h-6 w-48" />
          <div className="p-6 rounded-[6px] border border-[var(--border)] bg-[var(--surface-1)] space-y-4">
            <Skeleton className="h-8 w-full max-w-md" />
            <Skeleton className="h-4 w-64" />
          </div>
          <div className="p-6 rounded-[6px] border border-[var(--border)] bg-[var(--surface-1)] space-y-4">
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </AppShell>
    );
  }

  if (error || !run) {
    return (
      <AppShell>
        <div className="py-12">
          <ErrorState
            title="Review Run Not Found"
            message={error || `Review run with ID "${runId}" does not exist or you do not have permission.`}
            onRetry={() => window.location.reload()}
          />
        </div>
      </AppShell>
    );
  }

  const filteredFindings = findings.filter((f) => {
    if (severityFilter === 'all') return true;
    return f.severity === severityFilter;
  });

  const criticalCount = findings.filter((f) => f.severity === 'critical').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const infoCount = findings.filter((f) => f.severity === 'info').length;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center min-h-[44px] text-[14px] font-medium text-[var(--text-2)] hover:text-[var(--text-1)] rounded-[4px] px-2 -ml-2"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" strokeWidth={1.5} aria-hidden="true" />
            Back to Dashboard
          </Link>

          <button
            type="button"
            onClick={() => copyText('run-id', run.id)}
            className="flex items-center gap-1.5 min-h-[44px] text-[12px] font-mono text-[var(--text-2)] hover:text-[var(--text-1)] px-2 rounded-[4px]"
            title="Copy Run ID"
          >
            <span>Run: {run.id.substring(0, 8)}</span>
            {copiedId === 'run-id' ? (
              <Check className="w-3.5 h-3.5 text-[var(--pass)]" strokeWidth={1.5} />
            ) : (
              <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
          </button>
        </div>

        <div className="p-5 sm:p-6 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-[12px] px-2 py-0.5 rounded-[4px] bg-[var(--surface-2)] text-[var(--text-1)] border border-[var(--border)] tabular-nums shrink-0">
                  PR #{run.pr_number}
                </span>
                <h1 className="text-[20px] sm:text-[24px] font-semibold text-[var(--text-1)] break-words">
                  {run.pr_title || `Pull Request #${run.pr_number}`}
                </h1>
              </div>
              <p className="text-[12px] text-[var(--text-2)] font-mono tabular-nums">
                Author: <span className="text-[var(--text-1)] font-medium">{run.pr_author || 'unknown'}</span> • Commit: {run.commit_sha.substring(0, 7)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Badge
                variant={
                  run.status === 'completed'
                    ? 'success'
                    : run.status === 'failed'
                    ? 'danger'
                    : 'warning'
                }
              >
                {run.status.toUpperCase()}
              </Badge>
              {run.provider_used && <Badge variant="outline">{run.provider_used}</Badge>}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[var(--border)] text-[12px] text-[var(--text-2)] tabular-nums">
            <div>
              <span className="text-[var(--text-3)] block mb-0.5">Created At</span>
              <span className="font-mono text-[var(--text-1)]">{new Date(run.created_at).toLocaleString()}</span>
            </div>
            <div>
              <span className="text-[var(--text-3)] block mb-0.5">Duration</span>
              <span className="font-mono text-[var(--text-1)]">
                {run.completed_at
                  ? `${((new Date(run.completed_at).getTime() - new Date(run.created_at).getTime()) / 1000).toFixed(1)}s`
                  : 'In Progress'}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-3)] block mb-0.5">Tool Calls</span>
              <span className="font-mono font-semibold text-[var(--text-1)]">{run.tool_calls_count || 0} tools</span>
            </div>
            <div>
              <span className="text-[var(--text-3)] block mb-0.5">Total Findings</span>
              <span className="font-mono font-semibold text-[var(--text-1)]">{findings.length} issues</span>
            </div>
          </div>

          {run.fallback_reason && (
            <div className="p-3 rounded-[4px] bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[12px] text-[var(--warning-text)] flex items-center gap-2">
              <SeverityWarningIcon size={16} className="text-[var(--warning)]" />
              <span>Provider Fallback Activated: {run.fallback_reason}</span>
            </div>
          )}

          {run.status === 'failed' && (
            <div className="p-3 rounded-[4px] bg-[var(--critical-bg)] border border-[var(--critical-border)] text-[12px] text-[var(--critical-text)] flex items-center gap-2">
              <SeverityCriticalIcon size={16} className="text-[var(--critical)]" />
              <span>Failure: {run.error_message || 'Review execution failed.'}</span>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Tabs
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'findings', label: 'Security & Reliability Findings', count: findings.length },
              { id: 'trace', label: 'Agent Tool Trace', count: run.agent_trace?.length || 0 },
            ]}
          />

          {activeTab === 'findings' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)]">
                <span className="text-[12px] font-mono text-[var(--text-3)] uppercase tracking-wider">
                  Filter by Severity:
                </span>
                <div className="flex flex-wrap items-center gap-2 tabular-nums">
                  {(['all', 'critical', 'warning', 'info'] as const).map((level) => {
                    const count =
                      level === 'all'
                        ? findings.length
                        : level === 'critical'
                        ? criticalCount
                        : level === 'warning'
                        ? warningCount
                        : infoCount;
                    const active = severityFilter === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setSeverityFilter(level)}
                        className={`px-3 py-1.5 min-h-[44px] rounded-[4px] text-[12px] font-medium border transition-[background-color,color,border-color] duration-[120ms] ${
                          active
                            ? 'bg-[var(--surface-2)] text-[var(--text-1)] border-[var(--border-strong)]'
                            : 'bg-transparent text-[var(--text-2)] border-[var(--border)] hover:text-[var(--text-1)]'
                        }`}
                      >
                        {level.toUpperCase()} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredFindings.length === 0 ? (
                <div className="text-center py-12 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-2">
                  <SeverityPassIcon size={32} className="text-[var(--pass)] mx-auto" />
                  <h2 className="text-[16px] font-semibold text-[var(--text-1)]">No Matching Findings</h2>
                  <p className="text-[13px] text-[var(--text-2)] max-w-sm mx-auto">
                    {findings.length === 0
                      ? 'All automated AST security rules, OSV.dev checks, and test assertions passed cleanly.'
                      : 'No findings match the selected severity filter.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredFindings.map((f) => (
                    <div
                      key={f.id}
                      className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                          <SeverityBadge severity={f.severity as 'critical' | 'warning' | 'info'} />
                          <span className="font-mono text-[12px] text-[var(--text-1)] bg-[var(--surface-2)] px-2 py-0.5 rounded-[2px] border border-[var(--border)] truncate max-w-full tabular-nums">
                            {f.file_path}:{f.line}
                          </span>
                        </div>
                        <span className="text-[12px] text-[var(--text-3)] font-mono shrink-0">Tool: {f.tool_source}</span>
                      </div>

                      <p className="text-[14px] text-[var(--text-1)] leading-relaxed">{f.message}</p>

                      {f.suggested_fix && <CodeBlock code={f.suggested_fix} filename="Suggested Drop-in Patch" language="diff" />}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'trace' && (
            <div className="space-y-4">
              <div className="p-4 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] text-[12px] text-[var(--text-2)] font-mono tabular-nums">
                The autonomous review loop invoked {run.agent_trace?.length || 0} tools to produce verifiable findings.
              </div>

              {!run.agent_trace || run.agent_trace.length === 0 ? (
                <div className="text-center py-10 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] text-[12px] text-[var(--text-3)] font-mono">
                  No trace recorded for this review run.
                </div>
              ) : (
                run.agent_trace.map((step, idx) => (
                  <div key={idx} className="p-4 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-3 font-mono text-[12px]">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-1)] border-b border-[var(--border)] pb-2">
                      <span className="flex items-center gap-2 font-semibold">
                        <RunTraceIcon size={16} />
                        <span>Step {step.step}: {step.tool}</span>
                      </span>
                      <span className="text-[12px] text-[var(--text-3)] tabular-nums">
                        {new Date(step.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    <div>
                      <span className="text-[var(--text-2)] block mb-1">Input Arguments:</span>
                      <pre tabIndex={0} className="p-2.5 rounded-[2px] bg-[var(--bg)] text-[var(--text-2)] overflow-x-auto border border-[var(--border)]">
                        {JSON.stringify(step.input, null, 2)}
                      </pre>
                    </div>

                    <div>
                      <span className="text-[var(--pass-text)] block mb-1">Execution Output:</span>
                      <pre tabIndex={0} className="p-2.5 rounded-[2px] bg-[var(--bg)] text-[var(--pass-text)] overflow-x-auto border border-[var(--border)]">
                        {JSON.stringify(step.output, null, 2)}
                      </pre>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
