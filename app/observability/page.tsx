'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { AppShell } from '@/components/AppShell';
import {
  Activity,
  RefreshCw,
  Server,
  Zap,
  Flame,
  Bug,
  ExternalLink,
  Search,
  Database,
  Radio,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { RunTraceIcon } from '@/components/icons/SecurityIcons';
import {
  ObservabilityHealthState,
  getHealthStatusDisplay,
} from '@/lib/observability/health';

interface ObservabilityData {
  systemStatus: ObservabilityHealthState;
  statusReason?: string;
  timestamp: string;
  sentryConfigured: boolean;
  services?: {
    database: { configured: boolean; status: string; latencyMs?: number; error?: string };
    redis: { configured: boolean; status: string; latencyMs?: number };
  };
  metrics: {
    totalRunsProcessed: number;
    activeWebhooks: number;
    interactiveTryRuns: number;
    modelFallbacksTriggered: number;
    failedRunsCount: number;
    errorRatePercentage?: number;
    osvCacheHitRate: number;
    totalCacheLookups: number;
    totalCacheHits: number;
  };
  fallbackEvents: Array<{
    id: string;
    pr: string;
    provider: string;
    reason: string;
    timestamp: string;
  }>;
  recentLogs: Array<{
    id: string;
    timestamp: string;
    level: 'debug' | 'info' | 'warn' | 'error';
    message: string;
    error?: string;
    context?: Record<string, unknown>;
  }>;
  errorCount: number;
  warnCount: number;
}

export default function ObservabilityPage() {
  const [data, setData] = useState<ObservabilityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [logSearch, setLogSearch] = useState('');
  const [logLevelFilter, setLogLevelFilter] = useState<'all' | 'error' | 'warn' | 'info'>('all');

  const fetchTelemetry = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/observability');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setData(json);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to connect to observability telemetry endpoint');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 15000);
    return () => clearInterval(interval);
  }, []);

  const filteredLogs = useMemo(() => {
    if (!data?.recentLogs) return [];
    return data.recentLogs.filter((log) => {
      const matchesLevel = logLevelFilter === 'all' || log.level === logLevelFilter;
      const matchesSearch =
        !logSearch ||
        log.message.toLowerCase().includes(logSearch.toLowerCase()) ||
        (log.error && log.error.toLowerCase().includes(logSearch.toLowerCase())) ||
        (log.context && JSON.stringify(log.context).toLowerCase().includes(logSearch.toLowerCase()));
      return matchesLevel && matchesSearch;
    });
  }, [data?.recentLogs, logLevelFilter, logSearch]);

  const healthDisplay = getHealthStatusDisplay(data?.systemStatus || 'no_data');

  return (
    <AppShell maxWidth="1600">
      <div className="space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-[var(--surface-1)] border border-[var(--border)] p-5 rounded-[6px]">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Activity className="w-4 h-4 text-[var(--text-2)] shrink-0" strokeWidth={1.5} />
              <h1 className="text-[20px] sm:text-[24px] font-semibold text-[var(--text-1)]">System Observability</h1>
              <Badge variant="success">LIVE</Badge>
            </div>
            <p className="text-[14px] text-[var(--text-2)]">
              Runtime state, database ping, queue health, model fallbacks, and ring buffer logs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchTelemetry}
              disabled={loading}
              aria-label="Refresh telemetry data"
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />}
            >
              Refresh
            </Button>
            <a href="https://sentry.io" target="_blank" rel="noopener noreferrer" className="inline-flex">
              <Button variant="secondary" size="sm" rightIcon={<ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />}>
                Sentry Console
              </Button>
            </a>
          </div>
        </div>

        {error && (
          <div role="alert" className="p-4 rounded-[4px] bg-[var(--critical-bg)] border border-[var(--critical-border)] text-[var(--critical-text)] text-[13px]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-medium">
              <span>System Health</span>
              <Server className="w-4 h-4 text-[var(--pass)]" strokeWidth={1.5} />
            </div>
            <div className="text-[22px] font-semibold flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-[2px] ${healthDisplay.dotClass}`} />
              <span className={healthDisplay.colorClass}>{healthDisplay.label}</span>
            </div>
            <div className="text-[12px] text-[var(--text-3)] font-mono tabular-nums">
              {data?.metrics?.totalRunsProcessed ?? 0} total reviews processed
            </div>
            {data?.statusReason && (
              <div className="text-[12px] text-[var(--text-3)] font-mono truncate">{data.statusReason}</div>
            )}
          </div>

          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-medium">
              <span>Model Fallbacks</span>
              <Zap className="w-4 h-4 text-[var(--warning)]" strokeWidth={1.5} />
            </div>
            <div className="text-[24px] font-semibold text-[var(--warning-text)] font-mono tabular-nums">
              {data?.metrics.modelFallbacksTriggered ?? 0}
            </div>
            <div className="text-[12px] text-[var(--text-3)] font-mono">Groq -&gt; Gemini Circuit Breaker</div>
          </div>

          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-medium">
              <span>OSV Cache Hit Rate</span>
              <Flame className="w-4 h-4 text-[var(--info)]" strokeWidth={1.5} />
            </div>
            <div className="text-[24px] font-semibold text-[var(--info-text)] font-mono tabular-nums">
              {data?.metrics.osvCacheHitRate ?? 0}%
            </div>
            <div className="text-[12px] text-[var(--text-3)] font-mono tabular-nums">
              {data?.metrics.totalCacheHits ?? 0} / {data?.metrics.totalCacheLookups ?? 0} cached
            </div>
          </div>

          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-medium">
              <span>Error Tracking</span>
              <Bug className="w-4 h-4 text-[var(--text-2)]" strokeWidth={1.5} />
            </div>
            <div className="text-[18px] font-semibold text-[var(--text-1)]">
              {data?.sentryConfigured ? 'Sentry Active' : 'Local Ring Buffer'}
            </div>
            <div className="text-[12px] text-[var(--text-3)] font-mono tabular-nums">
              {data?.errorCount ?? 0} errors logged in buffer
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--pass)] shrink-0">
                <Database className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-[14px] text-[var(--text-1)]">Postgres (Supabase)</div>
                <div className="text-[12px] text-[var(--text-3)] font-mono truncate">
                  Status: {data?.services?.database.status || 'Checking...'}
                </div>
              </div>
            </div>
            <span className="text-[12px] font-mono font-semibold text-[var(--pass-text)] tabular-nums shrink-0">
              {data?.services?.database.latencyMs !== undefined ? `${data.services.database.latencyMs}ms` : 'Healthy'}
            </span>
          </div>

          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--info)] shrink-0">
                <Radio className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-[14px] text-[var(--text-1)]">Redis (Upstash / Memory)</div>
                <div className="text-[12px] text-[var(--text-3)] font-mono truncate">
                  Status: {data?.services?.redis.status || 'Checking...'}
                </div>
              </div>
            </div>
            <span className="text-[12px] font-mono font-semibold text-[var(--info-text)] tabular-nums shrink-0">
              {data?.services?.redis.latencyMs !== undefined ? `${data.services.redis.latencyMs}ms` : 'Healthy'}
            </span>
          </div>
        </div>

        <div className="bg-[var(--surface-1)] border border-[var(--border)] rounded-[6px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[var(--warning)]" strokeWidth={1.5} />
              <h2 className="text-[16px] font-semibold text-[var(--text-1)]">Multi-Tier Model Fallback Log</h2>
            </div>
            <span className="text-[12px] text-[var(--text-3)] font-mono">Auto Rate-Limit Recovery</span>
          </div>

          {!data?.fallbackEvents || data.fallbackEvents.length === 0 ? (
            <div className="py-8 px-4 text-center text-[12px] text-[var(--text-2)] font-mono bg-[var(--surface-2)] rounded-[4px] border border-[var(--border)]">
              {(data?.metrics?.totalRunsProcessed ?? 0) === 0
                ? 'No reviews processed yet. Model fallback events will be recorded here when primary provider encounters rate limits or errors.'
                : `0 model fallbacks triggered across ${data?.metrics?.totalRunsProcessed} review runs.`}
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)] font-mono text-[12px]">
              {data.fallbackEvents.map((fb, idx) => (
                <div key={idx} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <span className="text-[var(--text-1)] font-semibold">{fb.pr}</span>
                    <p className="text-[var(--text-2)]">{fb.reason}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge variant="warning">{fb.provider}</Badge>
                    <div className="text-[12px] text-[var(--text-3)] mt-0.5 tabular-nums">{new Date(fb.timestamp).toLocaleTimeString()}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[var(--surface-1)] border border-[var(--border)] rounded-[6px] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <RunTraceIcon size={16} className="text-[var(--text-2)]" />
              <h2 className="text-[16px] font-semibold text-[var(--text-1)]">Searchable Ring Buffer Logs</h2>
              <span className="text-[12px] text-[var(--text-3)] font-mono">Redacted credentials</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-52">
                <Search className="w-3.5 h-3.5 text-[var(--text-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                <Input
                  type="text"
                  placeholder="Filter logs..."
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  className="pl-8"
                  aria-label="Filter logs by keyword"
                />
              </div>

              <Select
                value={logLevelFilter}
                onChange={(e) => setLogLevelFilter(e.target.value as 'all' | 'error' | 'warn' | 'info')}
                aria-label="Filter logs by severity level"
              >
                <option value="all">All Levels</option>
                <option value="error">Errors Only</option>
                <option value="warn">Warnings</option>
                <option value="info">Info</option>
              </Select>
            </div>
          </div>

          {!filteredLogs || filteredLogs.length === 0 ? (
            <div className="py-8 text-center text-[12px] text-[var(--text-2)] font-mono bg-[var(--surface-2)] rounded-[4px] border border-[var(--border)]">
              No matching logs in buffer.
            </div>
          ) : (
            <div className="space-y-2 font-mono text-[12px] max-h-96 overflow-y-auto pr-1">
              {filteredLogs.map((log) => {
                const badgeVariant = log.level === 'error' ? 'danger' : log.level === 'warn' ? 'warning' : 'info';

                return (
                  <div key={log.id} className="p-3 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge variant={badgeVariant}>{log.level.toUpperCase()}</Badge>
                        <span className="text-[var(--text-1)] font-medium break-words">{log.message}</span>
                      </div>
                      <span className="text-[var(--text-3)] tabular-nums shrink-0">{new Date(log.timestamp).toLocaleTimeString()}</span>
                    </div>

                    {log.error && (
                      <div className="text-[var(--critical-text)] pl-2 border-l-2 border-[var(--critical)] mt-1 break-words">
                        {log.error}
                      </div>
                    )}

                    {log.context && Object.keys(log.context).length > 0 && (
                      <pre tabIndex={0} className="text-[12px] text-[var(--text-2)] bg-[var(--bg)] border border-[var(--border)] p-2 rounded-[2px] overflow-x-auto mt-1">
                        {JSON.stringify(log.context)}
                      </pre>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
