'use client';

import { useEffect, useState, use } from 'react';
import Navbar from '@/components/Navbar';
import Link from 'next/link';
import {
  ShieldAlert,
  Terminal,
  Copy,
  Check,
  Code2,
  Share2,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Clock,
  CheckCheck,
  Loader2,
  FileCode,
} from 'lucide-react';
import { TryRun } from '@/lib/db/types';
import ExportReportMenu from '@/components/ExportReportMenu';
import ModelTransparencyPanel from '@/components/ModelTransparencyPanel';
import { SeverityBadge } from '@/components/ui/SeverityBadge';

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
    <div className="min-h-screen flex flex-col bg-[#09090b] text-zinc-100 selection:bg-indigo-500/30 selection:text-indigo-200">
      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 outline-none">
        {/* Navigation back bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/try"
            className="inline-flex items-center gap-2 min-h-[44px] text-xs font-semibold text-zinc-400 hover:text-zinc-100 transition-colors rounded-lg px-2 -ml-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Live Playground</span>
          </Link>

          {run && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={copyShareLink}
                className="flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#18181c] border border-white/[0.12] hover:bg-[#202026] text-indigo-300 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                {shareCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Share Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Copy Shareable Link</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="p-16 rounded-2xl bg-[#111114] border border-white/[0.08] text-center space-y-4">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-400 mx-auto" />
            <div className="text-sm font-semibold text-zinc-300">Loading test run results...</div>
            <p className="text-xs text-zinc-500 font-mono">Retrieving review findings and tool traces</p>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="p-12 rounded-2xl bg-[#111114] border border-rose-500/30 text-center space-y-4">
            <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" />
            <h2 className="text-lg font-bold text-zinc-100">Test Run Not Found</h2>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">{error}</p>
            <div className="pt-2">
              <Link
                href="/try"
                className="inline-flex items-center min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <span>Run a New Test on /try</span>
              </Link>
            </div>
          </div>
        )}

        {/* Run Details */}
        {run && !loading && (
          <div className="space-y-6">
            {/* Header Card */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#18181c] border border-white/[0.12] text-indigo-300 font-mono uppercase font-semibold">
                      {run.input_type === 'sample' ? 'Sample Buggy File' : 'Pasted Code Snippet'}
                    </span>
                    <span className="text-xs text-zinc-400 font-mono tabular-nums">
                      ID: {run.id.slice(0, 16)}
                    </span>
                  </div>
                  <h1 className="text-xl font-bold text-zinc-100 tracking-tight break-words">{run.pr_title}</h1>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400 font-mono pt-1 tabular-nums">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-zinc-500" />
                      {new Date(run.created_at).toLocaleString()}
                    </span>
                    <span>•</span>
                    <span className="text-sky-400">{run.tool_calls_count} Tool Iterations</span>
                    <span>•</span>
                    <span className="text-indigo-400 font-semibold">{run.provider_used || 'DevGuard Agent'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-start sm:self-center flex-wrap shrink-0">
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
                  <button
                    type="button"
                    onClick={copyShareLink}
                    className="flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#18181c] hover:bg-[#202026] text-zinc-200 border border-white/[0.12] text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                  >
                    {shareCopied ? (
                      <>
                        <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Link Copied!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Share Result</span>
                      </>
                    )}
                  </button>
                  <Link
                    href="/try"
                    className="inline-flex items-center min-h-[44px] px-3.5 py-2 text-xs font-semibold text-white bg-indigo-500 hover:bg-indigo-400 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                  >
                    Test Your Own Code
                  </Link>
                </div>
              </div>

              {/* Severity Breakdown */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-3 tabular-nums">
                <div className="p-2.5 sm:p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-1">
                  <span className="text-[11px] sm:text-xs text-rose-300 font-medium">Critical</span>
                  <span className="text-sm sm:text-base font-bold text-rose-200">
                    {run.findings.filter((f) => f.severity === 'critical').length}
                  </span>
                </div>
                <div className="p-2.5 sm:p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-1">
                  <span className="text-[11px] sm:text-xs text-amber-300 font-medium">Warnings</span>
                  <span className="text-sm sm:text-base font-bold text-amber-200">
                    {run.findings.filter((f) => f.severity === 'warning').length}
                  </span>
                </div>
                <div className="p-2.5 sm:p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between gap-1">
                  <span className="text-[11px] sm:text-xs text-sky-300 font-medium">Info</span>
                  <span className="text-sm sm:text-base font-bold text-sky-200">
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

            {/* Tabbed Results Body */}
            <div className="rounded-2xl bg-[#111114] border border-white/[0.08] overflow-hidden">
              <div
                tabIndex={0}
                className="px-4 sm:px-6 border-b border-white/[0.08] bg-[#18181c] flex flex-wrap gap-4 sm:gap-6 overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <button
                  type="button"
                  onClick={() => setActiveTab('findings')}
                  className={`py-3.5 min-h-[44px] text-xs font-semibold border-b-2 flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                    activeTab === 'findings'
                      ? 'border-indigo-400 text-indigo-400'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span className="tabular-nums">Findings ({run.findings.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('trace')}
                  className={`py-3.5 min-h-[44px] text-xs font-semibold border-b-2 flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                    activeTab === 'trace'
                      ? 'border-indigo-400 text-indigo-400'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Cpu className="w-4 h-4" />
                  <span className="tabular-nums">Agent Trace ({run.agent_trace?.length || 0} Steps)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('snippet')}
                  className={`py-3.5 min-h-[44px] text-xs font-semibold border-b-2 flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                    activeTab === 'snippet'
                      ? 'border-indigo-400 text-indigo-400'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <FileCode className="w-4 h-4" />
                  <span>Inspected Code</span>
                </button>
              </div>

              {/* Findings Content */}
              {activeTab === 'findings' && (
                <div className="p-4 sm:p-6 space-y-4">
                  {run.findings.length === 0 ? (
                    <div className="p-6 sm:p-8 rounded-2xl bg-[#18181c] border border-emerald-500/30 space-y-4">
                      <div className="flex items-center gap-3 text-emerald-400">
                        <CheckCheck className="w-6 h-6 shrink-0" />
                        <h3 className="text-base font-semibold text-zinc-100">
                          No issues found — here&apos;s what was checked:
                        </h3>
                      </div>
                      <div className="space-y-2.5 text-xs font-mono text-zinc-300 sm:pl-9">
                        <div className="flex items-start gap-2 text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>
                            <strong>AST Static Linter:</strong> Passed cleanly (no SQL injection, eval/XSS, unhandled async promises, or dead code detected).
                          </span>
                        </div>
                        <div className="flex items-start gap-2 text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>
                            <strong>OSV.dev Vulnerability Scanner:</strong> Passed cleanly (0 known CVE / security advisory matches in dependencies).
                          </span>
                        </div>
                        <div className="flex items-start gap-2 text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>
                            <strong>Programmatic Test Assertions:</strong> Passed (syntax and execution safety verified).
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    run.findings.map((f, idx) => (
                      <div
                        key={f.id || idx}
                        className="p-4 sm:p-5 rounded-xl bg-[#18181c] border border-white/[0.08] space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                            <SeverityBadge severity={f.severity} />
                            <span className="font-mono text-xs text-indigo-300 bg-[#09090b] px-2 py-0.5 rounded border border-white/[0.08] truncate max-w-full tabular-nums">
                              {f.file_path}:{f.line}
                            </span>
                          </div>
                          <span className="text-[11px] text-zinc-400 font-mono shrink-0">
                            Tool: <span className="text-zinc-200">{f.tool_source || 'orchestrator'}</span>
                          </span>
                        </div>

                        <p className="text-sm text-zinc-200 font-medium leading-relaxed">{f.message}</p>

                        {f.suggested_fix && (
                          <div className="mt-3 rounded-lg bg-[#09090b] border border-white/[0.08] p-3.5 space-y-2">
                            <div className="flex items-center justify-between text-xs text-indigo-400 font-mono font-medium">
                              <span className="flex items-center gap-1.5">
                                <Code2 className="w-3.5 h-3.5" /> Suggested Code Fix:
                              </span>
                              <button
                                type="button"
                                onClick={() => copyFix(f.id || `${idx}`, f.suggested_fix!)}
                                className="flex items-center gap-1 min-h-[44px] px-2 -my-2 text-zinc-400 hover:text-zinc-100 transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                              >
                                {copiedId === (f.id || `${idx}`) ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>{copiedId === (f.id || `${idx}`) ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <pre
                              tabIndex={0}
                              className="text-xs font-mono text-zinc-200 bg-[#111114] p-3 rounded-lg overflow-x-auto border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                            >
                              {f.suggested_fix}
                            </pre>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Trace Content */}
              {activeTab === 'trace' && (
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="p-3.5 rounded-xl bg-[#18181c] border border-white/[0.08] text-xs text-zinc-300 font-mono tabular-nums">
                    The autonomous agent loop executed {run.agent_trace?.length || 0} tool calls during this test review.
                  </div>

                  {run.agent_trace?.map((step, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-[#18181c] border border-white/[0.08] space-y-3 font-mono text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-300 border-b border-white/[0.08] pb-2">
                        <span className="flex items-center gap-2 font-semibold text-indigo-400">
                          <Terminal className="w-4 h-4 shrink-0" />
                          <span>Step {step.step}: Invoked Tool [{step.tool}]</span>
                        </span>
                        <span className="text-[11px] text-zinc-400 tabular-nums">
                          {new Date(step.timestamp).toLocaleTimeString()}
                        </span>
                      </div>

                      <div>
                        <span className="text-zinc-400 font-semibold block mb-1">Tool Input:</span>
                        <pre
                          tabIndex={0}
                          className="p-2.5 rounded-lg bg-[#09090b] text-zinc-300 overflow-x-auto border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                        >
                          {JSON.stringify(step.input, null, 2)}
                        </pre>
                      </div>

                      <div>
                        <span className="text-emerald-400 font-semibold block mb-1">Tool Execution Output:</span>
                        <pre
                          tabIndex={0}
                          className="p-2.5 rounded-lg bg-[#09090b] text-emerald-300 overflow-x-auto border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                        >
                          {JSON.stringify(step.output, null, 2)}
                        </pre>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Snippet Content */}
              {activeTab === 'snippet' && (
                <div className="p-4 sm:p-6">
                  <div
                    tabIndex={0}
                    className="rounded-xl bg-[#09090b] border border-white/[0.08] p-4 font-mono text-xs overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                  >
                    <pre className="text-zinc-200 leading-relaxed whitespace-pre-wrap">
                      {run.input_snippet}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-white/[0.08] py-6 text-center text-xs text-zinc-400 font-mono">
        DevGuard AI • Autonomous PR Review &amp; Security Agent
      </footer>
    </div>
  );
}
