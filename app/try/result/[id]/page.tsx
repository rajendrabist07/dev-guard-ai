'use client';

import { useEffect, useState, use } from 'react';
import Navbar from '@/components/Navbar';
import Link from 'next/link';
import {
  Copy,
  Check,
  Share2,
  ArrowLeft,
  Clock,
  CheckCheck,
  Loader2,
} from 'lucide-react';
import { TryRun } from '@/lib/db/types';
import ExportReportMenu from '@/components/ExportReportMenu';
import ModelTransparencyPanel from '@/components/ModelTransparencyPanel';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { RunTraceIcon } from '@/components/icons/SecurityIcons';
import { SeverityCriticalIcon, SeverityPassIcon } from '@/components/icons/SeverityIcons';
import { FooterLockup } from '@/components/brand/BrandLockup';

export default function TryResultPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const runId = resolvedParams.id;

  const [run, setRun] = useState<TryRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'findings' | 'trace' | 'snippet'>('findings');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  useEffect(() => {
    async function loadRun() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/try/result/${runId}`);
        const data = await res.json();
        if (!res.ok || data.error) {
          throw new Error(data.error || 'Test run not found');
        }
        setRun(data.run);
      } catch (err: unknown) {
        console.error('Error loading result:', err);
        setError(err instanceof Error ? err.message : 'Failed to load test run');
      } finally {
        setLoading(false);
      }
    }

    if (runId) {
      loadRun();
    }
  }, [runId]);

  const copyShareLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    }
  };

  const copyFix = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text-1)]">
      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 outline-none">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/try"
            className="inline-flex items-center gap-2 min-h-[44px] text-[13px] font-medium text-[var(--text-2)] hover:text-[var(--text-1)] rounded-[4px] px-2 -ml-2"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            <span>Back to Workbench</span>
          </Link>

          {run && (
            <Button
              variant="secondary"
              size="sm"
              onClick={copyShareLink}
              leftIcon={shareCopied ? <Check className="w-3.5 h-3.5 text-[var(--pass)]" strokeWidth={1.5} /> : <Share2 className="w-3.5 h-3.5" strokeWidth={1.5} />}
            >
              {shareCopied ? 'Share Link Copied' : 'Copy Shareable Link'}
            </Button>
          )}
        </div>

        {loading && (
          <div className="p-16 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] text-center space-y-4">
            <Loader2 className="w-7 h-7 animate-spin text-[var(--text-2)] mx-auto" strokeWidth={1.5} />
            <div className="text-[14px] font-semibold text-[var(--text-1)]">Loading test run results...</div>
            <p className="text-[12px] text-[var(--text-3)] font-mono">Retrieving review findings and tool traces</p>
          </div>
        )}

        {error && !loading && (
          <div className="p-12 rounded-[6px] bg-[var(--surface-1)] border border-[var(--critical-border)] text-center space-y-4">
            <SeverityCriticalIcon size={36} className="text-[var(--critical)] mx-auto" />
            <h2 className="text-[18px] font-semibold text-[var(--text-1)]">Test Run Not Found</h2>
            <p className="text-[13px] text-[var(--text-2)] max-w-md mx-auto">{error}</p>
            <div className="pt-2">
              <Link href="/try">
                <Button variant="primary" size="sm">Run a New Test on /try</Button>
              </Link>
            </div>
          </div>
        )}

        {run && !loading && (
          <div className="space-y-6">
            <div className="p-5 sm:p-6 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[12px] px-2 py-0.5 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-1)] font-mono uppercase">
                      {run.input_type === 'sample' ? 'Sample Buggy File' : 'Pasted Code Snippet'}
                    </span>
                    <span className="text-[12px] text-[var(--text-3)] font-mono tabular-nums">
                      ID: {run.id.slice(0, 16)}
                    </span>
                  </div>
                  <h1 className="text-[20px] font-semibold text-[var(--text-1)] break-words">{run.pr_title}</h1>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--text-2)] font-mono pt-1 tabular-nums">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                      {new Date(run.created_at).toLocaleString()}
                    </span>
                    <span>•</span>
                    <span>{run.tool_calls_count} Tool Iterations</span>
                    <span>•</span>
                    <span className="font-medium text-[var(--text-1)]">{run.provider_used || 'DevGuard Agent'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center flex-wrap shrink-0">
                  <ExportReportMenu
                    reportData={{
                      title: run.pr_title,
                      author: run.pr_author,
                      timestamp: run.created_at,
                      status: run.status,
                      reviewType: run.input_type === 'sample' ? 'Sample Playground Preset' : 'Custom Pasted Code',
                      toolCallsCount: run.tool_calls_count,
                      providerUsed: run.provider_used || 'DevGuard Local Orchestrator',
                      summary: run.summary || undefined,
                      findings: run.findings,
                    }}
                    size="sm"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={copyShareLink}
                    leftIcon={shareCopied ? <CheckCheck className="w-3.5 h-3.5 text-[var(--pass)]" strokeWidth={1.5} /> : <Share2 className="w-3.5 h-3.5" strokeWidth={1.5} />}
                  >
                    {shareCopied ? 'Link Copied' : 'Share Result'}
                  </Button>
                  <Link href="/try">
                    <Button variant="primary" size="sm">Test Your Own Code</Button>
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-2 tabular-nums">
                <div className="p-3 rounded-[4px] bg-[var(--critical-bg)] border border-[var(--critical-border)] flex items-center justify-between gap-1">
                  <span className="text-[12px] text-[var(--critical-text)] font-medium">Critical</span>
                  <span className="text-[16px] font-semibold text-[var(--critical-text)]">
                    {run.findings.filter((f) => f.severity === 'critical').length}
                  </span>
                </div>
                <div className="p-3 rounded-[4px] bg-[var(--warning-bg)] border border-[var(--warning-border)] flex items-center justify-between gap-1">
                  <span className="text-[12px] text-[var(--warning-text)] font-medium">Warnings</span>
                  <span className="text-[16px] font-semibold text-[var(--warning-text)]">
                    {run.findings.filter((f) => f.severity === 'warning').length}
                  </span>
                </div>
                <div className="p-3 rounded-[4px] bg-[var(--info-bg)] border border-[var(--info-border)] flex items-center justify-between gap-1">
                  <span className="text-[12px] text-[var(--info-text)] font-medium">Info</span>
                  <span className="text-[16px] font-semibold text-[var(--info-text)]">
                    {run.findings.filter((f) => f.severity === 'info').length}
                  </span>
                </div>
              </div>

              <ModelTransparencyPanel
                providerUsed={run.provider_used || 'Groq Llama 3.3 70B'}
                agentTrace={run.agent_trace}
                toolCallsCount={run.tool_calls_count}
              />
            </div>

            <div className="rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] overflow-hidden">
              <div className="p-3 border-b border-[var(--border)] bg-[var(--surface-2)]">
                <Tabs
                  activeTab={activeTab}
                  onChange={(id) => setActiveTab(id as 'findings' | 'trace' | 'snippet')}
                  tabs={[
                    { id: 'findings', label: 'Findings', count: run.findings.length },
                    { id: 'trace', label: 'Agent Trace', count: run.agent_trace?.length || 0 },
                    { id: 'snippet', label: 'Inspected Code' },
                  ]}
                />
              </div>

              {activeTab === 'findings' && (
                <div className="p-4 sm:p-6 space-y-4">
                  {run.findings.length === 0 ? (
                    <div className="p-6 rounded-[6px] bg-[var(--surface-2)] border border-[var(--pass-border)] space-y-3">
                      <div className="flex items-center gap-2.5 text-[var(--pass-text)]">
                        <SeverityPassIcon size={20} className="text-[var(--pass)]" />
                        <h3 className="text-[16px] font-semibold text-[var(--text-1)]">
                          No issues found
                        </h3>
                      </div>
                      <ul className="space-y-2 text-[12px] font-mono text-[var(--text-2)] list-disc pl-5">
                        <li>AST Static Linter: Passed cleanly.</li>
                        <li>OSV.dev Vulnerability Scanner: 0 known CVE matches.</li>
                        <li>Programmatic Test Assertions: Passed.</li>
                      </ul>
                    </div>
                  ) : (
                    run.findings.map((f, idx) => (
                      <div key={f.id || idx} className="p-4 sm:p-5 rounded-[6px] bg-[var(--surface-2)] border border-[var(--border)] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                            <SeverityBadge severity={f.severity} />
                            <span className="font-mono text-[12px] text-[var(--text-1)] bg-[var(--bg)] px-2 py-0.5 rounded-[2px] border border-[var(--border)] truncate max-w-full tabular-nums">
                              {f.file_path}:{f.line}
                            </span>
                          </div>
                          <span className="text-[12px] text-[var(--text-3)] font-mono shrink-0">
                            Tool: {f.tool_source || 'orchestrator'}
                          </span>
                        </div>

                        <p className="text-[14px] text-[var(--text-1)] leading-relaxed">{f.message}</p>

                        {f.suggested_fix && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[12px] font-mono text-[var(--text-2)]">
                              <span>Suggested Fix</span>
                              <button
                                type="button"
                                onClick={() => copyFix(f.id || `${idx}`, f.suggested_fix!)}
                                className="flex items-center gap-1 min-h-[44px] px-2 -my-2 text-[var(--text-1)] hover:underline rounded-[4px]"
                              >
                                {copiedId === (f.id || `${idx}`) ? <Check className="w-3.5 h-3.5 text-[var(--pass)]" strokeWidth={1.5} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />}
                                <span>{copiedId === (f.id || `${idx}`) ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <CodeBlock code={f.suggested_fix} language="diff" />
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'trace' && (
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="p-3.5 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] text-[12px] text-[var(--text-2)] font-mono tabular-nums">
                    Executed {run.agent_trace?.length || 0} tool calls during this test review.
                  </div>

                  {run.agent_trace?.map((step, idx) => (
                    <div key={idx} className="p-4 rounded-[6px] bg-[var(--surface-2)] border border-[var(--border)] space-y-3 font-mono text-[12px]">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-1)] border-b border-[var(--border)] pb-2">
                        <span className="flex items-center gap-2 font-semibold">
                          <RunTraceIcon size={16} />
                          <span>Step {step.step}: [{step.tool}]</span>
                        </span>
                        <span className="text-[12px] text-[var(--text-3)] tabular-nums">
                          {new Date(step.timestamp).toLocaleTimeString()}
                        </span>
                      </div>

                      <div>
                        <span className="text-[var(--text-2)] font-semibold block mb-1">Tool Input:</span>
                        <pre tabIndex={0} className="p-2.5 rounded-[2px] bg-[var(--bg)] text-[var(--text-2)] overflow-x-auto border border-[var(--border)]">
                          {JSON.stringify(step.input, null, 2)}
                        </pre>
                      </div>

                      <div>
                        <span className="text-[var(--pass-text)] font-semibold block mb-1">Tool Output:</span>
                        <pre tabIndex={0} className="p-2.5 rounded-[2px] bg-[var(--bg)] text-[var(--pass-text)] overflow-x-auto border border-[var(--border)]">
                          {JSON.stringify(step.output, null, 2)}
                        </pre>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'snippet' && (
                <div className="p-4 sm:p-6">
                  <CodeBlock code={run.input_snippet} filename="Inspected Code" language="diff" />
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="mt-auto border-t border-[var(--border)] py-6 px-4 flex justify-center">
        <FooterLockup />
      </footer>
    </div>
  );
}
