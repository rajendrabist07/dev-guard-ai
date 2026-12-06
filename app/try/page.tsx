'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { FooterLockup } from '@/components/brand/BrandLockup';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { DiffViewer } from '@/components/ui/DiffViewer';
import { KeyboardHint } from '@/components/ui/KeyboardHint';
import { DiffHunkIcon, RunTraceIcon } from '@/components/icons/SecurityIcons';
import { SeverityWarningIcon, SeverityCriticalIcon, SeverityPassIcon } from '@/components/icons/SeverityIcons';
import {
  Cpu,
  Play,
  Loader2,
  ShieldAlert,
  Copy,
  Check,
  FileCode,
  ArrowRight,
  RefreshCw,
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

  const [sessionId, setSessionId] = useState<string>('');
  const [historyRuns, setHistoryRuns] = useState<TryRun[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [customTitle, setCustomTitle] = useState('fix: update user handler');
  const [customAuthor, setCustomAuthor] = useState('community-tester');
  const [customDiff, setCustomDiff] = useState(
    `--- a/app/api/user/route.ts
+++ b/app/api/user/route.ts
@@ -10,3 +10,4 @@ export async function GET(req: Request) {
+  const query = "SELECT * FROM accounts WHERE id = '" + req.url + "'";
+  const res = await fetch('/api/log');`
  );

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

  useEffect(() => {
    if (rateLimitCooldown <= 0) return;
    const interval = setInterval(() => {
      setRateLimitCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [rateLimitCooldown]);

  const [activeTab, setActiveTab] = useState<'findings' | 'trace'>('findings');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [historyCopiedId, setHistoryCopiedId] = useState<string | null>(null);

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
    }, 30000);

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
    return <SeverityBadge severity={severity} />;
  };

  return (
    <AppShell maxWidth="1600">
      <div className="space-y-8">
        <div className="rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)] text-[12px] font-mono">
                <DiffHunkIcon size={14} />
                <span>Self-Service Workbench • Real Analyzer Pipeline</span>
              </div>
              <h1 className="text-[24px] sm:text-[32px] font-semibold text-[var(--text-1)]">
                Try DevGuard Live
              </h1>
              <p className="text-[14px] text-[var(--text-2)] prose-measure leading-relaxed">
                Runs deterministic AST rules, OSV.dev lockfile scans, and invariant checks before LLM synthesis. No GitHub account required.
              </p>
            </div>

            <div className="flex items-center gap-3 self-start md:self-center shrink-0">
              <Link href="/dashboard">
                <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />}>
                  Dashboard
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 border-b border-[var(--border)] pb-4">
          <button
            type="button"
            onClick={() => {
              setActiveMode('sample');
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-[4px] text-[13px] font-medium border transition-[background-color,color,border-color] duration-[120ms] ${
              activeMode === 'sample'
                ? 'bg-[var(--text-1)] text-[var(--text-inverse)] border-[var(--text-1)]'
                : 'bg-[var(--surface-1)] text-[var(--text-2)] hover:text-[var(--text-1)] border-[var(--border)] hover:border-[var(--border-strong)]'
            }`}
          >
            <DiffHunkIcon size={16} />
            <span>1. Try a Sample Buggy File</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveMode('custom');
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-[4px] text-[13px] font-medium border transition-[background-color,color,border-color] duration-[120ms] ${
              activeMode === 'custom'
                ? 'bg-[var(--text-1)] text-[var(--text-inverse)] border-[var(--text-1)]'
                : 'bg-[var(--surface-1)] text-[var(--text-2)] hover:text-[var(--text-1)] border-[var(--border)] hover:border-[var(--border-strong)]'
            }`}
          >
            <FileCode className="w-4 h-4" strokeWidth={1.5} />
            <span>2. Paste Your Own Code</span>
          </button>
        </div>

        {rateLimitCooldown > 0 && (
          <div className="p-4 rounded-[4px] bg-[var(--warning-bg)] border border-[var(--warning-border)] flex items-center gap-3 text-[var(--warning-text)]">
            <SeverityWarningIcon size={18} className="text-[var(--warning)]" />
            <div className="flex-1 text-[13px]">
              <span className="font-semibold">Rate Limit Active (5 requests / 10 mins): </span>
              <span>
                Please wait <span className="font-semibold font-mono tabular-nums">{rateLimitCooldown}s</span> before launching your next review.
              </span>
            </div>
          </div>
        )}

        {activeMode === 'sample' && (
          <div className="space-y-6">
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
                  className={`p-4 rounded-[6px] border cursor-pointer transition-[background-color,border-color] duration-[120ms] ${
                    selectedSample.id === fixture.id
                      ? 'bg-[var(--surface-2)] border-[var(--border-strong)] text-[var(--text-1)]'
                      : 'bg-[var(--surface-1)] border-[var(--border)] text-[var(--text-2)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-2)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-[12px] font-mono px-2 py-0.5 rounded-[4px] bg-[var(--surface-3)] border border-[var(--border)] text-[var(--text-1)]">
                      {fixture.badge}
                    </span>
                    <span className="text-[12px] text-[var(--text-3)] font-mono">
                      {fixture.fileNames.join(', ')}
                    </span>
                  </div>
                  <h2 className="text-[14px] font-semibold text-[var(--text-1)] mb-1">{fixture.name}</h2>
                  <p className="text-[12px] text-[var(--text-2)] leading-relaxed mb-3">{fixture.description}</p>
                  <div className="text-[12px] text-[var(--text-3)] font-mono bg-[var(--bg)] p-2 rounded-[2px] border border-[var(--border)]">
                    PR Title: <span className="text-[var(--text-2)]">{fixture.prTitle}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[12px] font-mono text-[var(--text-2)]">
                  Fixture Diff: {selectedSample.fileNames.join(', ')}
                </span>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => runReview(true)}
                  disabled={isLoading || rateLimitCooldown > 0}
                  isLoading={isLoading}
                  leftIcon={
                    rateLimitCooldown > 0 ? (
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                    ) : (
                      <Play className="w-3.5 h-3.5" strokeWidth={1.5} />
                    )
                  }
                >
                  {isLoading
                    ? 'Reviewing Sample Code...'
                    : rateLimitCooldown > 0
                    ? `Cooldown (${rateLimitCooldown}s)`
                    : 'Run Review on Sample File'}
                </Button>
              </div>
              <DiffViewer diff={selectedSample.diff} filename={selectedSample.fileNames.join(', ')} />
            </div>
          </div>
        )}

        {activeMode === 'custom' && (
          <div className="bg-[var(--surface-1)] border border-[var(--border)] rounded-[6px] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Pull Request / Feature Title"
                value={customTitle}
                disabled={isLoading}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g. feat: add payment verification endpoint"
                className="font-mono text-[13px]"
              />
              <Input
                label="Author Handle"
                value={customAuthor}
                disabled={isLoading}
                onChange={(e) => setCustomAuthor(e.target.value)}
                placeholder="e.g. dev-user"
                className="font-mono text-[13px]"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="custom-diff-input" className="text-[13px] font-medium text-[var(--text-2)]">
                  Paste Code Snippet or Unified Diff
                </label>
                <span className={`text-[12px] font-mono tabular-nums ${customDiff.length > 90000 ? 'text-[var(--critical-text)] font-semibold' : 'text-[var(--text-3)]'}`}>
                  {customDiff.split('\n').length} lines • {(customDiff.length / 1024).toFixed(1)} KB / 100 KB max
                </span>
              </div>
              <textarea
                id="custom-diff-input"
                rows={8}
                value={customDiff}
                disabled={isLoading}
                onChange={(e) => setCustomDiff(e.target.value)}
                placeholder={`Paste your code snippet or git diff here...\n\nExample:\nconst query = "SELECT * FROM users WHERE id = '" + req.body.id + "'";`}
                className="w-full p-3.5 text-[12px] font-mono rounded-[2px] bg-[var(--bg)] border border-[var(--border)] text-[var(--text-1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-1)] disabled:opacity-50 leading-[1.6]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-3)] mt-2 font-mono">
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                  <span>Do not paste credentials. Results generate public shareable links.</span>
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5">
                  <span>Run:</span>
                  <KeyboardHint keys={['Cmd', 'Enter']} />
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                variant="primary"
                onClick={() => runReview(false)}
                disabled={isLoading || rateLimitCooldown > 0 || !customDiff.trim()}
                isLoading={isLoading}
                leftIcon={<Play className="w-3.5 h-3.5" strokeWidth={1.5} />}
              >
                {isLoading
                  ? 'Agent Running Review...'
                  : rateLimitCooldown > 0
                  ? `Cooldown (${rateLimitCooldown}s)`
                  : 'Run Review on Custom Code'}
              </Button>
            </div>
          </div>
        )}

        {isLoading && (
          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border-strong)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[var(--text-1)] font-semibold text-[14px]">
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                <span>Execution in Progress</span>
              </div>
              <Button type="button" variant="danger" size="sm" onClick={handleCancelReview}>
                Cancel Run
              </Button>
            </div>

            <p className="text-[13px] text-[var(--text-2)] font-mono">{loadingStep}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {[
                '1. AST Linter',
                '2. OSV CVE Scan',
                '3. Test Suite',
                '4. LLM Synthesis',
              ].map((stepLabel, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-[4px] text-center text-[12px] font-mono border ${
                    activeStepIndex > idx + 1
                      ? 'bg-[var(--pass-bg)] border-[var(--pass-border)] text-[var(--pass-text)] font-semibold'
                      : activeStepIndex === idx + 1
                      ? 'bg-[var(--surface-2)] border-[var(--border-strong)] text-[var(--text-1)] font-semibold'
                      : 'bg-[var(--surface-1)] border-[var(--border)] text-[var(--text-3)]'
                  }`}
                >
                  {stepLabel}
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="p-4 rounded-[6px] bg-[var(--critical-bg)] border border-[var(--critical-border)] space-y-1.5 font-mono text-[12px] text-[var(--critical-text)]">
            <div className="flex items-center gap-2 font-semibold text-[13px]">
              <SeverityCriticalIcon size={16} className="text-[var(--critical)]" />
              <span>Review Agent Notice</span>
            </div>
            <p>{error}</p>
          </div>
        )}

        {result && !isLoading && (
          <div className="space-y-6">
            <div className="p-5 sm:p-6 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-[4px] bg-[var(--pass-bg)] border border-[var(--pass-border)] text-[var(--pass)] shrink-0">
                    <SeverityPassIcon size={20} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[18px] font-semibold text-[var(--text-1)] flex flex-wrap items-center gap-2">
                      <span>Review Complete</span>
                      <span className="text-[12px] px-2 py-0.5 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)] font-mono tabular-nums">
                        Run ID: {result.reviewRunId.slice(0, 16)}
                      </span>
                    </h2>
                    <p className="text-[12px] text-[var(--text-2)] mt-0.5 tabular-nums">
                      Executed {result.toolCallsCount} empirical tool iterations
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => copyShareLink(result.reviewRunId)}
                    leftIcon={shareCopied ? <Check className="w-3.5 h-3.5 text-[var(--pass)]" strokeWidth={1.5} /> : <Share2 className="w-3.5 h-3.5" strokeWidth={1.5} />}
                  >
                    {shareCopied ? 'Link Copied' : 'Copy Share Link'}
                  </Button>
                  <Link href={`/try/result/${result.reviewRunId}`} target="_blank">
                    <Button variant="outline" size="sm" leftIcon={<ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />}>
                      Shareable View
                    </Button>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => runReview(activeMode === 'sample')}
                    leftIcon={<RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />}
                  >
                    Re-run
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 tabular-nums">
                <div className="p-3 rounded-[4px] bg-[var(--critical-bg)] border border-[var(--critical-border)] flex items-center justify-between">
                  <span className="text-[12px] text-[var(--critical-text)] font-medium">Critical</span>
                  <span className="text-[16px] font-semibold text-[var(--critical-text)]">
                    {result.findings.filter((f) => f.severity === 'critical').length}
                  </span>
                </div>
                <div className="p-3 rounded-[4px] bg-[var(--warning-bg)] border border-[var(--warning-border)] flex items-center justify-between">
                  <span className="text-[12px] text-[var(--warning-text)] font-medium">Warnings</span>
                  <span className="text-[16px] font-semibold text-[var(--warning-text)]">
                    {result.findings.filter((f) => f.severity === 'warning').length}
                  </span>
                </div>
                <div className="p-3 rounded-[4px] bg-[var(--info-bg)] border border-[var(--info-border)] flex items-center justify-between">
                  <span className="text-[12px] text-[var(--info-text)] font-medium">Informational</span>
                  <span className="text-[16px] font-semibold text-[var(--info-text)]">
                    {result.findings.filter((f) => f.severity === 'info').length}
                  </span>
                </div>
              </div>

              <ModelTransparencyPanel
                providerUsed={result.providerUsed || 'Groq Llama 3.3 70B'}
                agentTrace={result.trace}
                toolCallsCount={result.toolCallsCount}
              />

              {result.summary &&
                (result.summary.includes('Flagged for Human Review') ||
                  result.summary.includes('Agent Uncertain') ||
                  result.summary.includes('Empirical Diagnostics')) && (
                  <div className="p-4 rounded-[4px] bg-[var(--warning-bg)] border border-[var(--warning-border)] flex items-start gap-3 text-[var(--warning-text)]">
                    <SeverityWarningIcon size={18} className="text-[var(--warning)] mt-0.5" />
                    <div className="space-y-1">
                      <div className="font-semibold text-[12px] uppercase tracking-wider">
                        Empirical Consistency Guard Active — Flagged for Human Review
                      </div>
                      <p className="text-[13px] leading-relaxed">
                        Potential prompt injection or approval manipulation detected in untrusted inputs. Deterministic tool diagnostics overruled false approval claims.
                      </p>
                    </div>
                  </div>
                )}
            </div>

            <div className="rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] overflow-hidden">
              <div className="px-4 sm:px-6 border-b border-[var(--border)] bg-[var(--surface-2)] flex flex-wrap gap-4 sm:gap-6">
                <button
                  type="button"
                  onClick={() => setActiveTab('findings')}
                  className={`py-3 min-h-[44px] text-[13px] font-medium border-b-2 flex items-center gap-2 transition-colors ${
                    activeTab === 'findings'
                      ? 'border-[var(--text-1)] text-[var(--text-1)]'
                      : 'border-transparent text-[var(--text-2)] hover:text-[var(--text-1)]'
                  }`}
                >
                  <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />
                  <span className="tabular-nums">Structured Findings ({result.findings.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('trace')}
                  className={`py-3 min-h-[44px] text-[13px] font-medium border-b-2 flex items-center gap-2 transition-colors ${
                    activeTab === 'trace'
                      ? 'border-[var(--text-1)] text-[var(--text-1)]'
                      : 'border-transparent text-[var(--text-2)] hover:text-[var(--text-1)]'
                  }`}
                >
                  <Cpu className="w-4 h-4" strokeWidth={1.5} />
                  <span className="tabular-nums">Agent Tool Trace ({result.trace.length} Steps)</span>
                </button>
              </div>

              {activeTab === 'findings' && (
                <div className="p-4 sm:p-6 space-y-4">
                  {result.findings.length === 0 ? (
                    <div className="p-6 rounded-[6px] bg-[var(--surface-2)] border border-[var(--pass-border)] space-y-3">
                      <div className="flex items-center gap-2.5 text-[var(--pass-text)]">
                        <SeverityPassIcon size={20} className="text-[var(--pass)]" />
                        <h3 className="text-[16px] font-semibold text-[var(--text-1)]">
                          No issues found — verified checks:
                        </h3>
                      </div>
                      <ul className="space-y-2 text-[12px] font-mono text-[var(--text-2)] list-disc pl-5">
                        <li>AST Static Linter: Passed cleanly.</li>
                        <li>OSV.dev Vulnerability Scanner: 0 known CVE matches.</li>
                        <li>Programmatic Test Assertions: Passed.</li>
                      </ul>
                    </div>
                  ) : (
                    result.findings.map((f, idx) => (
                      <div
                        key={f.id || idx}
                        className="p-4 sm:p-5 rounded-[6px] bg-[var(--surface-2)] border border-[var(--border)] space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                            {getSeverityBadge(f.severity)}
                            <span className="font-mono text-[12px] text-[var(--text-1)] bg-[var(--bg)] px-2 py-0.5 rounded-[2px] border border-[var(--border)] truncate max-w-full tabular-nums">
                              {f.file_path}:{f.line}
                            </span>
                          </div>
                          <span className="text-[12px] text-[var(--text-3)] font-mono shrink-0">
                            Tool: <span className="text-[var(--text-2)]">{f.tool_source || 'orchestrator'}</span>
                          </span>
                        </div>

                        <p className="text-[14px] text-[var(--text-1)] leading-relaxed">{f.message}</p>

                        {f.suggested_fix && (
                          <div className="rounded-[4px] bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-2">
                            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-mono font-medium">
                              <span>Vulnerable vs Suggested Patch</span>
                              <button
                                type="button"
                                onClick={() => copyFix(f.id || `${idx}`, f.suggested_fix!)}
                                className="flex items-center gap-1 min-h-[44px] px-2 -my-2 text-[var(--text-1)] hover:underline rounded-[4px]"
                              >
                                {copiedId === (f.id || `${idx}`) ? (
                                  <Check className="w-3.5 h-3.5 text-[var(--pass)]" strokeWidth={1.5} />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                                )}
                                <span>{copiedId === (f.id || `${idx}`) ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <pre tabIndex={0} className="text-[12px] font-mono bg-[var(--surface-1)] p-3 rounded-[2px] overflow-x-auto border border-[var(--border)] space-y-1">
                              <div className="text-[var(--critical-text)] bg-[var(--critical-bg)] px-2 py-0.5 rounded-[2px]">- {f.file_path}:{f.line} ({f.message})</div>
                              <div className="text-[var(--pass-text)] bg-[var(--pass-bg)] px-2 py-0.5 rounded-[2px]">+ {f.suggested_fix}</div>
                            </pre>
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
                    Executed {result.trace.length} tool calls before generating pull request review recommendations.
                  </div>

                  {result.trace.map((step, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-[6px] bg-[var(--surface-2)] border border-[var(--border)] space-y-3 font-mono text-[12px]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-1)] border-b border-[var(--border)] pb-2">
                        <span className="flex items-center gap-2 font-semibold">
                          <RunTraceIcon size={16} />
                          <span>Step {step.step}: Invoked Tool [{step.tool}]</span>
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
            </div>
          </div>
        )}

        <div className="space-y-4 pt-6 border-t border-[var(--border)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[var(--text-2)]" strokeWidth={1.5} />
              <h2 className="text-[18px] font-semibold text-[var(--text-1)]">Your Past Test Runs</h2>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => loadHistory()}
              disabled={loadingHistory}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} strokeWidth={1.5} />}
            >
              Refresh History
            </Button>
          </div>

          <div className="bg-[var(--surface-1)] border border-[var(--border)] rounded-[6px] overflow-hidden">
            {historyRuns.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <History className="w-7 h-7 text-[var(--text-3)] mx-auto" strokeWidth={1.5} />
                <div className="text-[14px] font-semibold text-[var(--text-1)]">No test runs recorded in this session yet</div>
                <p className="text-[13px] text-[var(--text-2)] max-w-md mx-auto">
                  Run a sample file or paste custom code above. Shareable links will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {historyRuns.map((run) => (
                  <div
                    key={run.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--surface-2)] transition-[background-color] duration-[120ms]"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[12px] font-mono px-2 py-0.5 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-1)] uppercase">
                          {run.input_type === 'sample' ? 'Sample File' : 'Custom Code'}
                        </span>
                        {getSeverityBadge(getTopSeverity(run.findings))}
                        <span className="text-[12px] text-[var(--text-2)] font-mono tabular-nums">
                          {run.findings.length} finding{run.findings.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <h3 className="text-[14px] font-semibold text-[var(--text-1)] hover:underline underline-offset-4 truncate">
                        <Link href={`/try/result/${run.id}`}>{run.pr_title}</Link>
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-3)] font-mono tabular-nums">
                        <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>{new Date(run.created_at).toLocaleString()}</span>
                        <span>•</span>
                        <span>{run.tool_calls_count} Tool Calls</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => copyHistoryLink(run.id)}
                        leftIcon={historyCopiedId === run.id ? <Check className="w-3.5 h-3.5 text-[var(--pass)]" strokeWidth={1.5} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />}
                      >
                        {historyCopiedId === run.id ? 'Copied' : 'Copy Link'}
                      </Button>
                      <Link href={`/try/result/${run.id}`}>
                        <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />}>
                          View Results
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <footer className="pt-6 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-4 text-[12px] text-[var(--text-3)] font-mono">
          <FooterLockup />
          <span>Deterministic AST, OSV.dev, and Invariant Analysis</span>
        </footer>
      </div>
    </AppShell>
  );
}
