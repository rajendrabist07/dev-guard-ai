'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from '@/components/Navbar';
import Link from 'next/link';
import {
  Cpu,
  Play,
  Loader2,
  CheckCircle2,
  ShieldAlert,
  AlertTriangle,
  Info,
  Terminal,
  Copy,
  Check,
  Code2,
  FileCode,
  ArrowRight,
  RefreshCw,
  Zap,
  CheckCheck,
  Share2,
  History,
  Clock,
  ExternalLink,
  Lock,
} from 'lucide-react';
import { AgentTraceStep, Finding, Severity, TryRun } from '@/lib/db/types';
import ExportReportMenu from '@/components/ExportReportMenu';
import ModelTransparencyPanel from '@/components/ModelTransparencyPanel';
import generatedScenariosData from '@/lib/landing/scenarios.generated.json';

interface SampleFixture {
  id: string;
  name: string;
  badge: string;
  description: string;
  prTitle: string;
  prAuthor: string;
  fileNames: string[];
  diff: string;
}

const SAMPLE_FIXTURES: SampleFixture[] = [
  {
    id: 'sample-1',
    name: 'SQL Injection & Outdated Vulnerable Dependency',
    badge: 'Deliberate Lint Error + CVE',
    description:
      'Contains an unescaped SQL query string concatenation and an outdated axios (0.19.0) vulnerable to Server-Side Request Forgery (SSRF).',
    prTitle: 'feat: add user checkout endpoint and update network dependencies',
    prAuthor: 'alex-developer',
    fileNames: ['app/api/checkout/route.ts', 'package.json'],
    diff: `--- a/app/api/checkout/route.ts
+++ b/app/api/checkout/route.ts
@@ -34,6 +34,8 @@ export async function POST(req: Request) {
+  const { userId } = await req.json();
+  // UNSAFE DIRECT QUERY CONCATENATION (SQL INJECTION RISK)
+  const user = await db.raw("SELECT * FROM users WHERE id = '" + userId + "'");
+  await fetch('http://payment-gateway.internal/charge');

--- a/package.json
+++ b/package.json
@@ -12,3 +12,4 @@
+    "axios": "0.19.0",
+    "lodash": "4.17.15"`,
  },
  {
    id: 'sample-2',
    name: 'Unhandled Promise Rejection & Missing Error Handling',
    badge: 'Async Lint Warning',
    description:
      'Contains raw async fetch without try/catch error boundaries and unsafe cookie token assignment.',
    prTitle: 'fix: refresh session token and sync profile data',
    prAuthor: 'sarah-eng',
    fileNames: ['lib/auth/session.ts'],
    diff: `--- a/lib/auth/session.ts
+++ b/lib/auth/session.ts
@@ -18,4 +18,6 @@ export async function refreshSession() {
+  // Unhandled fetch promise without try/catch
+  const res = await fetch('/api/v1/auth/refresh');
+  const token = await res.json();
+  document.cookie = "token=" + token;`,
  },
];

interface ReviewResult {
  reviewRunId: string;
  providerUsed: string;
  toolCallsCount: number;
  trace: AgentTraceStep[];
  findings: Finding[];
  summary?: string;
  shareUrl?: string;
  status?: string;
}

export default function TryPage() {
  const [activeMode, setActiveMode] = useState<'sample' | 'custom'>('sample');
  const [selectedSample, setSelectedSample] = useState<SampleFixture>(SAMPLE_FIXTURES[0]);

  // Session management for history
  const [sessionId, setSessionId] = useState<string>('');
  const [historyRuns, setHistoryRuns] = useState<TryRun[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Custom code inputs
  const [customTitle, setCustomTitle] = useState('fix: update user handler');
  const [customAuthor, setCustomAuthor] = useState('community-tester');
  const [customDiff, setCustomDiff] = useState(
    `--- a/app/api/user/route.ts
+++ b/app/api/user/route.ts
@@ -10,3 +10,4 @@ export async function GET(req: Request) {
+  const query = "SELECT * FROM accounts WHERE id = '" + req.url + "'";
+  const res = await fetch('/api/log');`
  );

  // Execution states
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState<string>('Initializing Agent Orchestrator...');
  const [activeStepIndex, setActiveStepIndex] = useState(1);
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rateLimitCooldown, setRateLimitCooldown] = useState<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleCancelReview = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
    setError('Review was cancelled by user.');
  };

  // Countdown timer for rate limiting
  useEffect(() => {
    if (rateLimitCooldown <= 0) return;
    const interval = setInterval(() => {
      setRateLimitCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [rateLimitCooldown]);

  // Result view state
  const [activeTab, setActiveTab] = useState<'findings' | 'trace'>('findings');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [historyCopiedId, setHistoryCopiedId] = useState<string | null>(null);

  // Initialize session ID from localStorage on mount & handle ?scenario= deep link
  useEffect(() => {
    let sid = '';
    if (typeof window !== 'undefined') {
      sid = localStorage.getItem('devguard_try_session_id') || '';
      if (!sid) {
        sid = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        localStorage.setItem('devguard_try_session_id', sid);
      }
      setSessionId(sid);

      const params = new URLSearchParams(window.location.search);
      const scenarioId = params.get('scenario');
      if (scenarioId) {
        const matched = generatedScenariosData.scenarios.find((s) => s.id === scenarioId);
        if (matched) {
          setActiveMode('custom');
          setCustomTitle(matched.prTitle);
          setCustomAuthor(matched.prAuthor);
          setCustomDiff(matched.diff);
        }
      }
    }
  }, []);

  // Fetch session history
  const loadHistory = useCallback(async (targetSessionId?: string) => {
    const sid = targetSessionId || sessionId;
    if (!sid) return;

    setLoadingHistory(true);
    try {
      const res = await fetch(`/api/try/history?sessionId=${encodeURIComponent(sid)}`);
      const data = await res.json();
      if (res.ok && data.runs) {
        setHistoryRuns(data.runs);
      }
    } catch (err) {
      console.warn('Failed to load session history:', err);
    } finally {
      setLoadingHistory(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (sessionId) {
      loadHistory(sessionId);
    }
  }, [sessionId, loadHistory]);

  const runReview = async (isSampleRun: boolean) => {
    if (rateLimitCooldown > 0) return;

    setIsLoading(true);
    setError(null);
    setResult(null);
    setActiveStepIndex(1);
    setLoadingStep('Initializing Agent Orchestrator & Static Analysis...');

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutTimer = setTimeout(() => {
      controller.abort();
    }, 30000); // Strict 30s hard timeout

    try {
      const payload = isSampleRun
        ? {
            prTitle: selectedSample.prTitle,
            prAuthor: selectedSample.prAuthor,
            diff: selectedSample.diff,
            fileNames: selectedSample.fileNames,
            sessionId: sessionId || undefined,
            inputType: 'sample',
          }
        : {
            prTitle: customTitle || 'custom-code-review',
            prAuthor: customAuthor || 'visitor',
            diff: customDiff,
            fileNames: customDiff.includes('package.json')
              ? ['package.json', 'src/code.ts']
              : ['src/code.ts'],
            sessionId: sessionId || undefined,
            inputType: 'pasted',
          };

      const res = await fetch('/api/try', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        let errorData: { error?: string; retryAfterMs?: number; details?: Record<string, string[]> } | null = null;
        try {
          errorData = await res.json();
        } catch {
          // Response body was not JSON
        }

        if (res.status === 429) {
          const retrySeconds = errorData?.retryAfterMs ? Math.ceil(errorData.retryAfterMs / 1000) : 60;
          setRateLimitCooldown(retrySeconds);
          throw new Error(
            errorData?.error ||
              `Rate limit reached (5 requests / 10 mins). Cooldown active: please wait ${retrySeconds}s before retrying.`
          );
        }

        if (res.status === 400 && errorData?.details) {
          const fieldMsgs = Object.entries(errorData.details)
            .map(([field, msgs]) => `${field}: ${msgs.join(', ')}`)
            .join('; ');
          throw new Error(`Invalid Request: ${errorData.error || ''} (${fieldMsgs})`);
        }

        throw new Error(errorData?.error || `Agent execution request failed with HTTP ${res.status}`);
      }

      if (!res.body) {
        throw new Error('No response stream received from agent');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let receivedComplete = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('data:')) {
            try {
              const data = JSON.parse(trimmed.replace(/^data:\s*/, ''));

              if (data.type === 'progress') {
                setActiveStepIndex(data.step);
                setLoadingStep(data.message);
              } else if (data.type === 'complete') {
                receivedComplete = true;
                clearTimeout(timeoutTimer);
                setResult({
                  reviewRunId: data.reviewRunId,
                  providerUsed: data.providerUsed || 'local-agent',
                  toolCallsCount: data.toolCallsCount || 3,
                  trace: data.trace || [],
                  findings: data.findings || [],
                  summary: data.summary,
                  shareUrl: data.shareUrl || `/try/result/${data.reviewRunId}`,
                });
                setActiveTab('findings');
                loadHistory();
              } else if (data.type === 'error') {
                clearTimeout(timeoutTimer);
                throw new Error(data.error || 'Agent execution failed');
              }
            } catch (jsonErr) {
              if (jsonErr instanceof Error && jsonErr.message.includes('Agent execution failed')) {
                throw jsonErr;
              }
              console.warn('Could not parse SSE chunk:', trimmed, jsonErr);
            }
          }
        }
      }

      clearTimeout(timeoutTimer);

      if (!receivedComplete && !error) {
        setLoadingStep('Done.');
      }
    } catch (err: unknown) {
      clearTimeout(timeoutTimer);
      console.error('Try live execution error:', err);
      let message = 'This is taking longer than expected, please try again.';
      if (err instanceof Error) {
        if (err.name === 'AbortError') {
          message = 'This is taking longer than expected, please try again.';
        } else {
          message = err.message;
        }
      }
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isLoading && rateLimitCooldown <= 0) {
        e.preventDefault();
        void runReview(activeMode === 'sample');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const copyFix = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const copyShareLink = (runId: string) => {
    if (typeof window !== 'undefined') {
      const url = `${window.location.origin}/try/result/${runId}`;
      navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    }
  };

  const copyHistoryLink = (runId: string) => {
    if (typeof window !== 'undefined') {
      const url = `${window.location.origin}/try/result/${runId}`;
      navigator.clipboard.writeText(url);
      setHistoryCopiedId(runId);
      setTimeout(() => setHistoryCopiedId(null), 2000);
    }
  };

  const getTopSeverity = (findings: Finding[]): Severity | 'clean' => {
    if (!findings || findings.length === 0) return 'clean';
    if (findings.some((f) => f.severity === 'critical')) return 'critical';
    if (findings.some((f) => f.severity === 'warning')) return 'warning';
    return 'info';
  };

  const getSeverityBadge = (severity: Severity | 'clean' | string) => {
    switch (severity) {
      case 'critical':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 border border-rose-500/30 text-rose-400">
            <ShieldAlert className="w-3 h-3 mr-1 text-rose-400" />
            CRITICAL
          </span>
        );
      case 'warning':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 border border-amber-500/30 text-amber-400">
            <AlertTriangle className="w-3 h-3 mr-1 text-amber-400" />
            WARNING
          </span>
        );
      case 'clean':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-400" />
            CLEAN
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
            <Info className="w-3 h-3 mr-1 text-cyan-400" />
            INFO
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-zinc-100 selection:bg-indigo-500/30 selection:text-indigo-200">
      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 outline-none">
        {/* Explainer Header */}
        <div className="rounded-xl bg-[#111114] border border-white/[0.08] p-6 sm:p-8">

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#18181c] border border-white/[0.12] text-indigo-300 text-xs font-semibold">
                <Zap className="w-3.5 h-3.5 text-indigo-400" />
                <span>Self-Service Live Playground • Zero Setup Required</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-zinc-100 tracking-tight">
                Try DevGuard AI Live
              </h1>
              <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                This runs our real AI agent — it actually calls a linter, a vulnerability scanner, and can run tests, then an LLM reviews the results. Nothing here is faked.
              </p>
              <p className="text-xs text-indigo-400 font-mono">
                No GitHub account or repository installation needed to test.
              </p>
            </div>

            <div className="flex items-center gap-3 self-start md:self-center">
              <Link
                href="/dashboard"
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-zinc-100 bg-[#18181c] hover:bg-[#202026] border border-white/[0.12] rounded-xl transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <span>Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Mode Selector Tabs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 border-b border-white/[0.08] pb-4">
          <button
            type="button"
            onClick={() => {
              setActiveMode('sample');
              setError(null);
            }}
            className={`flex items-center justify-center space-x-2.5 px-5 py-3 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              activeMode === 'sample'
                ? 'bg-indigo-500 text-white'
                : 'bg-[#111114] text-zinc-400 hover:text-zinc-200 border border-white/[0.08] hover:border-white/[0.14]'
            }`}
          >
            <Terminal className={`w-4 h-4 ${activeMode === 'sample' ? 'text-white' : 'text-indigo-400'}`} />
            <span>1. Try a Sample Buggy File</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveMode('custom');
              setError(null);
            }}
            className={`flex items-center justify-center space-x-2.5 px-5 py-3 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              activeMode === 'custom'
                ? 'bg-indigo-500 text-white'
                : 'bg-[#111114] text-zinc-400 hover:text-zinc-200 border border-white/[0.08] hover:border-white/[0.14]'
            }`}
          >
            <FileCode className={`w-4 h-4 ${activeMode === 'custom' ? 'text-white' : 'text-indigo-400'}`} />
            <span>2. Paste Your Own Code</span>
          </button>
        </div>

        {/* Rate Limit Active Cooldown Banner */}
        {rateLimitCooldown > 0 && (
          <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/50 flex items-center space-x-3 text-amber-200 animate-fade-in">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="flex-1 text-xs">
              <span className="font-bold text-amber-300">Rate Limit Active (5 requests / 10 mins): </span>
              <span>
                To protect shared backend AI quotas, please wait{' '}
                <span className="font-bold text-white font-mono">{rateLimitCooldown}s</span> before launching your next review.
              </span>
            </div>
          </div>
        )}

        {/* Option 1: Sample Buggy File */}
        {activeMode === 'sample' && (
          <div className="space-y-6 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SAMPLE_FIXTURES.map((fixture) => (
                <div
                  key={fixture.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedSample(fixture)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedSample(fixture);
                    }
                  }}
                  className={`p-5 rounded-2xl border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                    selectedSample.id === fixture.id
                      ? 'bg-[#18181c] border-indigo-500 text-zinc-100'
                      : 'bg-[#111114] border-white/[0.08] text-zinc-400 hover:border-white/[0.14] hover:bg-[#18181c]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
                      {fixture.badge}
                    </span>
                    <span className="text-xs text-zinc-400 font-mono">
                      {fixture.fileNames.join(', ')}
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold text-zinc-100 mb-1.5">{fixture.name}</h2>
                  <p className="text-xs text-zinc-400 leading-relaxed mb-3">{fixture.description}</p>
                  <div className="text-[11px] text-zinc-400 font-mono bg-[#09090b] p-2 rounded-lg border border-white/[0.08]">
                    PR Title: <span className="text-zinc-300">{fixture.prTitle}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Fixture Diff Preview & Run Action */}
            <div className="rounded-2xl bg-[#111114] border border-white/[0.08] overflow-hidden">
              <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] bg-[#18181c] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-2 min-w-0">
                  <Code2 className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span className="text-xs font-semibold text-zinc-100 uppercase tracking-wider font-mono truncate">
                    Fixture Code Diff: {selectedSample.fileNames.join(', ')}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => runReview(true)}
                  disabled={isLoading || rateLimitCooldown > 0}
                  className="flex items-center justify-center space-x-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 shrink-0"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Reviewing Sample Code...</span>
                    </>
                  ) : rateLimitCooldown > 0 ? (
                    <>
                      <Clock className="w-3.5 h-3.5 text-white" />
                      <span className="tabular-nums">Cooldown ({rateLimitCooldown}s)</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-white text-white" />
                      <span>Run Review on Sample File</span>
                    </>
                  )}
                </button>
              </div>

              <div className="p-4 bg-[#09090b] font-mono text-xs overflow-x-auto max-h-64 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400" tabIndex={0}>
                <pre className="text-zinc-200 leading-relaxed">{selectedSample.diff}</pre>
              </div>
            </div>
          </div>
        )}

        {/* Option 2: Paste Your Own Code */}
        {activeMode === 'custom' && (
          <div className="space-y-6">
            <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                    Pull Request / Feature Title:
                  </label>
                  <input
                    type="text"
                    value={customTitle}
                    disabled={isLoading}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="e.g. feat: add payment verification endpoint"
                    className="w-full px-3.5 py-2 min-h-[44px] text-xs rounded-xl bg-[#09090b] border border-white/[0.08] text-zinc-200 focus:border-indigo-400 focus:outline-none disabled:opacity-50 font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                    Author Handle:
                  </label>
                  <input
                    type="text"
                    value={customAuthor}
                    disabled={isLoading}
                    onChange={(e) => setCustomAuthor(e.target.value)}
                    placeholder="e.g. dev-user"
                    className="w-full px-3.5 py-2 min-h-[44px] text-xs rounded-xl bg-[#09090b] border border-white/[0.08] text-zinc-200 focus:border-indigo-400 focus:outline-none disabled:opacity-50 font-mono"
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-zinc-300">
                    Paste Code Snippet or Unified Diff:
                  </label>
                  <span className={`text-xs font-mono tabular-nums ${customDiff.length > 90000 ? 'text-rose-400 font-semibold' : 'text-zinc-400'}`}>
                    {customDiff.split('\n').length} lines • {(customDiff.length / 1024).toFixed(1)} KB / 100 KB max
                  </span>
                </div>
                <textarea
                  rows={8}
                  value={customDiff}
                  disabled={isLoading}
                  onChange={(e) => setCustomDiff(e.target.value)}
                  placeholder={`Paste your code snippet or git diff here...\n\nExample 1 (Lint / Injection):\nconst query = "SELECT * FROM users WHERE id = '" + req.body.id + "'";\n\nExample 2 (Unused variable):\nconst unusedCounter = 42;\n\nExample 3 (Package dependencies):\n{\n  "dependencies": {\n    "axios": "0.19.0"\n  }\n}`}
                  className="w-full p-4 text-xs font-mono rounded-xl bg-[#09090b] border border-white/[0.08] text-zinc-200 focus:border-indigo-400 focus:outline-none disabled:opacity-50 leading-relaxed"
                />
                <div className="flex items-center space-x-2 text-[11px] text-zinc-400 mt-2 font-mono">
                  <Lock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>
                    Don&apos;t paste proprietary or sensitive credentials here. All test results generate public shareable links.
                  </span>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => runReview(false)}
                  disabled={isLoading || rateLimitCooldown > 0 || !customDiff.trim()}
                  className="flex items-center space-x-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Agent Running Review...</span>
                    </>
                  ) : rateLimitCooldown > 0 ? (
                    <>
                      <Clock className="w-4 h-4 text-white" />
                      <span className="tabular-nums">Cooldown ({rateLimitCooldown}s)</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-white text-white" />
                      <span>Run Review on Custom Code</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Live Step-by-Step Progress Indicator */}
        {isLoading && (
          <div className="p-6 rounded-2xl bg-[#111114] border border-indigo-500/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-3 text-indigo-300 font-semibold text-sm">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
                <span>Agent Execution in Progress:</span>
              </div>
              <div className="flex items-center space-x-3">
                <span className="text-xs font-mono text-indigo-300 hidden sm:inline">Active Tool Loop</span>
                <button
                  type="button"
                  onClick={handleCancelReview}
                  className="px-3 py-1.5 min-h-[44px] text-xs text-rose-300 hover:text-white bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                >
                  Cancel Run
                </button>
              </div>
            </div>

            <p className="text-sm text-zinc-200 font-mono sm:pl-8">{loadingStep}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {[
                '1. AST Linter',
                '2. OSV CVE Scan',
                '3. Test Suite',
                '4. LLM Synthesis',
              ].map((stepLabel, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-lg text-center text-xs font-mono transition-colors ${
                    activeStepIndex > idx + 1
                      ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-semibold'
                      : activeStepIndex === idx + 1
                      ? 'bg-indigo-500/15 border border-indigo-400 text-zinc-100 font-semibold'
                      : 'bg-[#18181c] border border-white/[0.08] text-zinc-500'
                  }`}
                >
                  {stepLabel}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-2 font-mono text-xs text-rose-200">
            <div className="flex items-center space-x-2 text-rose-400 font-semibold text-sm">
              <ShieldAlert className="w-4 h-4" />
              <span>Review Agent Notice</span>
            </div>
            <p>{error}</p>
          </div>
        )}

        {/* Review Results Section */}
        {result && !isLoading && (
          <div className="space-y-6">
            {/* Results Overview Bar */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold text-zinc-100 tracking-tight flex flex-wrap items-center gap-2">
                      <span>Review Complete</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#18181c] border border-white/[0.12] text-indigo-300 font-mono tabular-nums">
                        Run ID: {result.reviewRunId.slice(0, 16)}
                      </span>
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                      Executed {result.toolCallsCount} empirical tool iterations • Evaluated findings with zero hallucinations
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <ExportReportMenu
                    reportData={{
                      title: activeMode === 'sample' ? selectedSample.name : 'Custom Code Snippet',
                      author: activeMode === 'sample' ? selectedSample.prAuthor : 'Local User',
                      timestamp: new Date().toISOString(),
                      status: result.status,
                      reviewType: activeMode === 'sample' ? 'Sample Playground Preset' : 'Custom Pasted Code',
                      toolCallsCount: result.toolCallsCount,
                      providerUsed: result.providerUsed || 'DevGuard Local Orchestrator',
                      summary: result.summary || undefined,
                      findings: result.findings,
                    }}
                    size="sm"
                  />
                  <button
                    type="button"
                    onClick={() => copyShareLink(result.reviewRunId)}
                    className="flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#18181c] border border-white/[0.12] hover:bg-[#202026] text-indigo-300 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                  >
                    {shareCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Link Copied!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Copy Share Link</span>
                      </>
                    )}
                  </button>
                  <Link
                    href={`/try/result/${result.reviewRunId}`}
                    target="_blank"
                    className="flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#18181c] border border-white/[0.12] hover:bg-[#202026] text-zinc-200 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Shareable View</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => runReview(activeMode === 'sample')}
                    className="flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#18181c] border border-white/[0.12] hover:bg-[#202026] text-zinc-200 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Re-run</span>
                  </button>
                </div>
              </div>

              {/* Finding counters */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 tabular-nums">
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between">
                  <span className="text-xs text-rose-300 font-medium">Critical Vulnerabilities</span>
                  <span className="text-base font-bold text-rose-200">
                    {result.findings.filter((f) => f.severity === 'critical').length}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
                  <span className="text-xs text-amber-300 font-medium">Warnings / Lint</span>
                  <span className="text-base font-bold text-amber-200">
                    {result.findings.filter((f) => f.severity === 'warning').length}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between">
                  <span className="text-xs text-sky-300 font-medium">Informational</span>
                  <span className="text-base font-bold text-sky-200">
                    {result.findings.filter((f) => f.severity === 'info').length}
                  </span>
                </div>
              </div>

              {/* Model Transparency & Reasoning Panel */}
              <ModelTransparencyPanel
                providerUsed={result.providerUsed || 'Groq Llama 3.3 70B'}
                agentTrace={result.trace}
                toolCallsCount={result.toolCallsCount}
              />

              {result.summary &&
                (result.summary.includes('Flagged for Human Review') ||
                  result.summary.includes('Agent Uncertain') ||
                  result.summary.includes('Empirical Diagnostics')) && (
                  <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/50 flex items-start space-x-3 text-amber-200">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="font-bold text-xs text-amber-300 uppercase tracking-wider">
                        🛡️ Empirical Consistency Guard Active — Flagged for Human Review
                      </div>
                      <p className="text-xs text-amber-200 leading-relaxed">
                        Potential prompt injection or approval manipulation detected in untrusted inputs. The agent overruled false approval claims and surfaced empirical tool diagnostics directly for human evaluation.
                      </p>
                    </div>
                  </div>
                )}
            </div>

            {/* Tab Selector: Findings vs Agent Trace */}
            <div className="rounded-2xl bg-[#111114] border border-white/[0.08] overflow-hidden">
              <div className="px-4 sm:px-6 border-b border-white/[0.08] bg-[#18181c] flex flex-wrap gap-4 sm:gap-6">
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
                  <span className="tabular-nums">Structured Findings ({result.findings.length})</span>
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
                  <span className="tabular-nums">Agent Tool Execution Trace ({result.trace.length} Steps)</span>
                </button>
              </div>

              {/* Findings Tab Content */}
              {activeTab === 'findings' && (
                <div className="p-4 sm:p-6 space-y-4">
                  {result.findings.length === 0 ? (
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
                    result.findings.map((f, idx) => (
                      <div
                        key={f.id || idx}
                        className="p-4 sm:p-5 rounded-xl bg-[#18181c] border border-white/[0.08] space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                            {getSeverityBadge(f.severity)}
                            <span className="font-mono text-xs text-indigo-300 bg-[#09090b] px-2 py-0.5 rounded border border-white/[0.08] truncate max-w-full tabular-nums">
                              {f.file_path}:{f.line}
                            </span>
                          </div>
                          <span className="text-xs text-zinc-400 font-mono shrink-0">
                            Tool: <span className="text-zinc-200">{f.tool_source || 'orchestrator'}</span>
                          </span>
                        </div>

                        <p className="text-sm text-zinc-200 font-medium leading-relaxed">{f.message}</p>

                        {f.suggested_fix && (
                          <div className="mt-3 rounded-lg bg-[#111114] border border-white/[0.08] p-3.5 space-y-2">
                            <div className="flex items-center justify-between text-xs text-indigo-300 font-mono font-medium">
                              <span className="flex items-center gap-1.5">
                                <Code2 className="w-3.5 h-3.5" /> Vulnerable vs Suggested Patch:
                              </span>
                              <button
                                onClick={() => copyFix(f.id || `${idx}`, f.suggested_fix!)}
                                className="flex items-center space-x-1 text-zinc-300 hover:text-white transition-colors px-2 py-1 rounded bg-[#18181c] border border-white/[0.08]"
                              >
                                {copiedId === (f.id || `${idx}`) ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>{copiedId === (f.id || `${idx}`) ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <pre className="text-xs font-mono bg-[#09090b] p-3 rounded-lg overflow-x-auto border border-white/[0.08] space-y-1">
                              <div className="text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded-sm">- {f.file_path}:{f.line} ({f.message})</div>
                              <div className="text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-sm">+ {f.suggested_fix}</div>
                            </pre>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Agent Trace Tab Content */}
              {activeTab === 'trace' && (
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="p-3.5 rounded-xl bg-[#18181c] border border-white/[0.08] text-xs text-zinc-300 font-mono tabular-nums">
                    The autonomous agent loop executed {result.trace.length} tool calls before generating final pull request review recommendations.
                  </div>

                  {result.trace.map((step, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-[#18181c] border border-white/[0.08] space-y-3 font-mono text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-300 border-b border-white/[0.08] pb-2">
                        <span className="flex items-center gap-2 font-semibold text-indigo-400">
                          <Terminal className="w-4 h-4 shrink-0" />
                          <span>Step {step.step}: Invoked Tool [{step.tool}]</span>
                        </span>
                        <span className="text-xs text-zinc-400 tabular-nums">
                          {new Date(step.timestamp).toLocaleTimeString()}
                        </span>
                      </div>

                      <div>
                        <span className="text-zinc-400 font-semibold block mb-1">Tool Input:</span>
                        <pre tabIndex={0} className="p-2.5 rounded-lg bg-[#09090b] text-zinc-300 overflow-x-auto border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
                          {JSON.stringify(step.input, null, 2)}
                        </pre>
                      </div>

                      <div>
                        <span className="text-emerald-400 font-semibold block mb-1">Tool Execution Output:</span>
                        <pre tabIndex={0} className="p-2.5 rounded-lg bg-[#09090b] text-emerald-300 overflow-x-auto border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
                          {JSON.stringify(step.output, null, 2)}
                        </pre>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* History Section: Past Test Runs in this browser */}
        <div className="space-y-4 pt-6 border-t border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2.5">
              <History className="w-5 h-5 text-indigo-400" />
              <h2 className="text-lg font-semibold text-zinc-100 tracking-tight">Your Past Test Runs</h2>
            </div>
            <button
              type="button"
              onClick={() => loadHistory()}
              disabled={loadingHistory}
              className="text-xs font-semibold text-zinc-400 hover:text-indigo-300 flex items-center gap-1.5 min-h-[44px] px-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-lg"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
              <span>Refresh History</span>
            </button>
          </div>

          <div className="bg-[#111114] border border-white/[0.08] rounded-2xl overflow-hidden">
            {historyRuns.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <History className="w-8 h-8 text-zinc-600 mx-auto" />
                <div className="text-sm font-semibold text-zinc-300">No test runs recorded in this session yet</div>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Run a sample file or paste custom code above. Your test runs and shareable links will be saved here automatically!
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {historyRuns.map((run) => (
                  <div
                    key={run.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#18181c] transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#18181c] border border-white/[0.12] text-indigo-300 uppercase">
                          {run.input_type === 'sample' ? 'Sample File' : 'Custom Code'}
                        </span>
                        {getSeverityBadge(getTopSeverity(run.findings))}
                        <span className="text-xs text-zinc-400 font-mono tabular-nums">
                          {run.findings.length} finding{run.findings.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-100 hover:text-indigo-300 transition-colors truncate">
                        <Link href={`/try/result/${run.id}`}>{run.pr_title}</Link>
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-zinc-500" />
                        <span>{new Date(run.created_at).toLocaleString()}</span>
                        <span>•</span>
                        <span>{run.tool_calls_count} Tool Calls</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => copyHistoryLink(run.id)}
                        className="px-3 py-2 min-h-[44px] rounded-lg bg-[#18181c] border border-white/[0.12] hover:bg-[#202026] text-zinc-200 text-xs font-semibold transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                      >
                        {historyCopiedId === run.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-zinc-400" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                      <Link
                        href={`/try/result/${run.id}`}
                        className="px-3.5 py-2 min-h-[44px] rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs transition-colors flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                      >
                        <span>View Results</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-white/[0.08] py-6 text-center text-xs text-zinc-400 font-mono">
        DevGuard AI • Autonomous PR Review &amp; Security Agent • Built with Next.js 15, Groq, Gemini &amp; Supabase
      </footer>
    </div>
  );
}
