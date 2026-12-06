'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import ReviewDetailModal from '@/components/ReviewDetailModal';
import { DashboardData, DashboardStats, DisplayReviewRun, Finding } from '@/lib/db/types';
import { NEXT_PUBLIC_GITHUB_APP_INSTALL_URL, getGitHubAppInstallUrl } from '@/lib/github/config';
import AnalyticsSection from '@/components/AnalyticsSection';
import BadgeGeneratorSection from '@/components/BadgeGeneratorSection';
import {
  Button,
  IconButton,
  Input,
  Select,
  Badge,
  Stepper,
  StepItem,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  StackedList,
} from '@/components/ui';
import {
  DiffHunkIcon,
  RepoIcon,
  AstTreeIcon,
  CveAdvisoryIcon,
  CheckRunIcon,
} from '@/components/icons/SecurityIcons';
import {
  SeverityWarningIcon,
  SeverityPassIcon,
} from '@/components/icons/SeverityIcons';
import {
  Search,
  ExternalLink,
  Plus,
  RefreshCw,
  ChevronRight,
  GitPullRequest,
} from 'lucide-react';
import GithubIcon from '@/components/icons/GithubIcon';

export default function DashboardPage() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const repos = useMemo(() => dashboardData?.repos ?? [], [dashboardData?.repos]);
  const reviewRuns = useMemo(() => dashboardData?.reviewRuns ?? [], [dashboardData?.reviewRuns]);
  const analytics = dashboardData?.analytics;
  const stats: DashboardStats = dashboardData?.stats ?? {
    connectedRepos: 0,
    reviewRuns: 0,
    toolsExecuted: 0,
    securityFindings: 0,
    avgReviewTimeSeconds: null,
    avgCostPerReviewUsd: 0,
    baselineCostWithoutRoutingUsd: 0,
    adaptiveRoutingCostSavingsPercentage: 0,
    p50LatencySeconds: 0,
    p95LatencySeconds: 0,
    osvCacheHitRatePercentage: 0,
  };

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [selectedRun, setSelectedRun] = useState<DisplayReviewRun | null>(null);
  const [selectedFindings, setSelectedFindings] = useState<Finding[]>([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'failed' | 'running' | 'queued'>('all');
  const [repoFilter, setRepoFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const loadData = async (sync = false) => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(sync ? '/api/dashboard?sync=1' : '/api/dashboard', { cache: 'no-store' });
      const data = (await res.json()) as DashboardData | { error: string };
      if (!res.ok) {
        throw new Error('error' in data ? data.error : 'Dashboard data could not be loaded.');
      }
      setDashboardData(data as DashboardData);
    } catch (err) {
      console.error('Error loading dashboard data:', err);
      setLoadError(err instanceof Error ? err.message : 'Dashboard data could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    setSyncNotice(null);
    setLoadError(null);
    try {
      const res = await fetch('/api/github/sync', { method: 'POST', cache: 'no-store' });
      const data = (await res.json()) as {
        syncedRepos?: number;
        syncStatus?: { hint?: string };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'GitHub App synchronization failed.');
      }
      setSyncNotice(data.syncStatus?.hint || `Synchronized ${data.syncedRepos ?? 0} repositories.`);
      await loadData(false);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'GitHub App synchronization failed.');
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenRunDetail = async (run: DisplayReviewRun, e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    try {
      const res = await fetch(`/api/reviews/${run.id}`, { cache: 'no-store' });
      const data = (await res.json()) as { run?: DisplayReviewRun; findings?: Finding[]; error?: string };
      setSelectedRun(run);
      setSelectedFindings(data.findings ?? []);
    } catch {
      setSelectedRun(run);
      setSelectedFindings([]);
    }
  };

  const filteredRuns = useMemo(() => {
    return reviewRuns.filter((run) => {
      const matchesSearch =
        (run.pr_title ?? `PR #${run.pr_number}`).toLowerCase().includes(searchTerm.toLowerCase()) ||
        (run.pr_author ?? 'unknown').toLowerCase().includes(searchTerm.toLowerCase()) ||
        run.commit_sha.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = statusFilter === 'all' || run.status === statusFilter;
      const matchesRepo = repoFilter === 'all' || run.repo_id === repoFilter;

      return matchesSearch && matchesStatus && matchesRepo;
    });
  }, [reviewRuns, searchTerm, statusFilter, repoFilter]);

  const totalPages = Math.ceil(filteredRuns.length / pageSize) || 1;
  const paginatedRuns = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRuns.slice(start, start + pageSize);
  }, [filteredRuns, currentPage, pageSize]);

  const installationCount = dashboardData?.syncStatus?.installationCount ?? 0;
  const hasInstalled = repos.length > 0;
  const hasInstallation = hasInstalled || installationCount > 0;
  const hasRuns = reviewRuns.length > 0;
  const hasCompletedRun = reviewRuns.some((r) => r.status === 'completed');

  const onboardingSteps: StepItem[] = [
    {
      id: 'step-1',
      label: 'Install GitHub App',
      description: hasInstallation
        ? `${installationCount || repos.length} installation detected`
        : 'Grant permissions on your GitHub repositories',
      status: hasInstallation ? 'completed' : 'in_progress',
    },
    {
      id: 'step-2',
      label: 'Select Repositories',
      description: hasInstalled
        ? `${repos.length} repositories monitored`
        : hasInstallation
          ? 'Sync or grant repository access'
          : 'Choose which repos to monitor',
      status: hasInstalled ? 'completed' : hasInstallation ? 'in_progress' : 'pending',
    },
    {
      id: 'step-3',
      label: 'Open a Pull Request',
      description: hasRuns ? `${reviewRuns.length} PRs received` : 'Create a PR on GitHub to trigger review',
      status: hasRuns ? 'completed' : hasInstalled ? 'in_progress' : 'pending',
    },
    {
      id: 'step-4',
      label: 'Verify Review Findings',
      description: hasCompletedRun ? 'Automated checks and fixes posted' : 'Inspect AST & CVE findings inline',
      status: hasCompletedRun ? 'completed' : hasRuns ? 'in_progress' : 'pending',
    },
  ];

  const installUrl = dashboardData?.installUrl || NEXT_PUBLIC_GITHUB_APP_INSTALL_URL || getGitHubAppInstallUrl();
  const syncStatus = dashboardData?.syncStatus;

  const renderRunStatusBadge = (status: string) => {
    if (status === 'completed') return <Badge variant="success">completed</Badge>;
    if (status === 'running') return <Badge variant="info">running</Badge>;
    if (status === 'failed' || status === 'timed_out') return <Badge variant="danger">{status}</Badge>;
    return <Badge variant="warning">{status}</Badge>;
  };

  return (
    <AppShell maxWidth="1440">
      <div className="space-y-8">
        {/* Top Header Banner */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-[var(--surface-1)] border border-[var(--border)] p-5 rounded-[6px]">
          <div className="space-y-1 min-w-0">
            <h1 className="text-[20px] sm:text-[24px] font-semibold text-[var(--text-1)]">
              Security Dashboard
            </h1>
            <p className="text-[14px] text-[var(--text-2)]">
              Pull request reviews verified by AST rules, OSV.dev dependency scans, and test invariants.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleManualSync}
              disabled={syncing || loading}
              isLoading={syncing}
              leftIcon={<RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} strokeWidth={1.5} />}
            >
              Sync GitHub Repos
            </Button>

            <IconButton
              label="Refresh Dashboard Data"
              variant="outline"
              onClick={() => loadData(true)}
              disabled={loading || syncing}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            </IconButton>

            <Link href="/try" className="inline-flex">
              <Button variant="primary" size="sm" leftIcon={<DiffHunkIcon size={16} />}>
                Open /try
              </Button>
            </Link>
          </div>
        </div>

        {/* Onboarding Checklist */}
        {(!hasInstalled || !hasRuns) && (
          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
              <div className="min-w-0">
                <h2 className="text-[16px] font-semibold text-[var(--text-1)]">
                  Setup and onboarding
                </h2>
                <p className="text-[13px] text-[var(--text-2)] mt-0.5">
                  Complete these 4 steps to activate automated reviews on pull requests.
                </p>
              </div>
              <a
                href={installUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center min-h-[44px] px-3 rounded-[4px] border border-[var(--border-strong)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[13px] font-medium text-[var(--text-1)] shrink-0 self-start sm:self-auto"
              >
                <span>Install GitHub App</span>
                <ExternalLink className="w-3.5 h-3.5 ml-1.5" strokeWidth={1.5} />
              </a>
            </div>

            <Stepper steps={onboardingSteps} orientation="horizontal" />
          </div>
        )}

        {/* Overview Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-medium">
              <span>Connected Repos</span>
              <RepoIcon size={16} className="text-[var(--text-3)]" />
            </div>
            {loading ? (
              <div className="h-8 w-16 bg-[var(--surface-2)] animate-pulse rounded-[4px] my-1" />
            ) : (
              <div className="text-[24px] font-semibold text-[var(--text-1)] tabular-nums">{stats.connectedRepos}</div>
            )}
            <div className="text-[12px] font-mono flex items-center gap-1.5">
              {stats.connectedRepos > 0 ? (
                <>
                  <SeverityPassIcon size={14} className="text-[var(--pass)]" />
                  <span className="text-[var(--pass-text)]">Installed &amp; monitored</span>
                </>
              ) : (
                <span className="text-[var(--text-3)]">No repositories yet</span>
              )}
            </div>
          </div>

          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-medium">
              <span>PR Review Runs</span>
              <CheckRunIcon size={16} className="text-[var(--text-3)]" />
            </div>
            {loading ? (
              <div className="h-8 w-16 bg-[var(--surface-2)] animate-pulse rounded-[4px] my-1" />
            ) : (
              <div className="text-[24px] font-semibold text-[var(--text-1)] tabular-nums">{stats.reviewRuns}</div>
            )}
            <div className="text-[12px] text-[var(--text-3)] font-mono">Total PRs processed</div>
          </div>

          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-medium">
              <span>Tools Executed</span>
              <AstTreeIcon size={16} className="text-[var(--text-3)]" />
            </div>
            {loading ? (
              <div className="h-8 w-16 bg-[var(--surface-2)] animate-pulse rounded-[4px] my-1" />
            ) : (
              <div className="text-[24px] font-semibold text-[var(--text-1)] tabular-nums">{stats.toolsExecuted}</div>
            )}
            <div className="text-[12px] text-[var(--text-3)] font-mono">AST rules &amp; CVE scans</div>
          </div>

          <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-medium">
              <span>Security Findings</span>
              <CveAdvisoryIcon size={16} className="text-[var(--critical)]" />
            </div>
            {loading ? (
              <div className="h-8 w-16 bg-[var(--surface-2)] animate-pulse rounded-[4px] my-1" />
            ) : (
              <div className="text-[24px] font-semibold text-[var(--text-1)] tabular-nums">{stats.securityFindings}</div>
            )}
            <div className="text-[12px] text-[var(--critical-text)] font-mono">Verified advisories</div>
          </div>
        </div>

        {/* Cost & Latency & Cache Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-1.5">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-medium gap-2">
              <span>Avg Cost / Review</span>
              {stats.adaptiveRoutingCostSavingsPercentage !== null && stats.adaptiveRoutingCostSavingsPercentage > 0 && (
                <span className="text-[var(--pass-text)] font-mono text-[12px] font-medium tabular-nums">
                  {stats.adaptiveRoutingCostSavingsPercentage}% savings
                </span>
              )}
            </div>
            {stats.avgCostPerReviewUsd !== null && stats.avgCostPerReviewUsd !== undefined ? (
              <div className="text-[20px] font-semibold text-[var(--text-1)] font-mono tabular-nums flex items-baseline gap-2">
                <span>${stats.avgCostPerReviewUsd.toFixed(6)}</span>
                {stats.baselineCostWithoutRoutingUsd !== null && (
                  <span className="text-[12px] text-[var(--text-3)] line-through font-normal">
                    ${stats.baselineCostWithoutRoutingUsd.toFixed(6)}
                  </span>
                )}
              </div>
            ) : (
              <div className="text-[14px] font-medium text-[var(--text-3)] font-mono py-0.5">
                No data yet
              </div>
            )}
            <div className="text-[12px] text-[var(--text-3)]">
              {stats.avgCostPerReviewUsd !== null
                ? 'Adaptive complexity routing'
                : 'Awaiting PR reviews to record actual token cost.'}
            </div>
          </div>

          <div className="p-4 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-1.5">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-medium">
              <span>Pipeline Latency (p50 / p95)</span>
            </div>
            {stats.p50LatencySeconds !== null && stats.p95LatencySeconds !== null ? (
              <div className="text-[20px] font-semibold text-[var(--text-1)] font-mono tabular-nums">
                {stats.p50LatencySeconds}s <span className="text-[var(--text-3)] text-[14px] font-normal">/</span> {stats.p95LatencySeconds}s
              </div>
            ) : (
              <div className="text-[14px] font-medium text-[var(--text-3)] font-mono py-0.5">
                No data yet
              </div>
            )}
            <div className="text-[12px] text-[var(--text-3)]">
              {stats.p50LatencySeconds !== null
                ? 'End-to-end diagnostic runtime'
                : 'Awaiting completed reviews to compute latency percentiles.'}
            </div>
          </div>

          <div className="p-4 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-1.5">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-2)] font-medium">
              <span>OSV.dev Cache Hit Rate</span>
              <span className="text-[var(--info-text)] font-mono text-[12px]">Upstash Redis</span>
            </div>
            <div className="text-[20px] font-semibold text-[var(--text-1)] font-mono tabular-nums">
              {stats.osvCacheHitRatePercentage ?? 0}%
            </div>
            <div className="text-[12px] text-[var(--text-3)]">24-hour TTL manifest deduplication</div>
          </div>
        </div>

        {syncNotice && (
          <div className="rounded-[4px] border border-[var(--pass-border)] bg-[var(--pass-bg)] px-4 py-3 text-[13px] text-[var(--pass-text)]">
            {syncNotice}
          </div>
        )}

        {loadError && (
          <div role="alert" className="rounded-[4px] border border-[var(--critical-border)] bg-[var(--critical-bg)] px-4 py-3 text-[13px] text-[var(--critical-text)]">
            {loadError}
          </div>
        )}

        <AnalyticsSection analytics={analytics} loading={loading} />

        {/* Monitored Repositories */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-[18px] font-semibold text-[var(--text-1)]">Monitored repositories</h2>
            <a
              href={installUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[13px] font-medium inline-flex items-center gap-1.5 text-[var(--text-1)] underline underline-offset-4 min-h-[44px] sm:min-h-0 py-1"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Install GitHub App on New Repo</span>
            </a>
          </div>

          {loading ? (
            <div className="rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] p-8 text-center text-[13px] text-[var(--text-2)]">
              Fetching connected repositories...
            </div>
          ) : repos.length === 0 ? (
            <div className="rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] p-6 sm:p-8 text-center text-[13px] text-[var(--text-2)] space-y-4">
              <GithubIcon className="w-8 h-8 text-[var(--text-3)] mx-auto" />
              <div className="space-y-1.5">
                <div className="font-semibold text-[var(--text-1)]">No repositories connected yet</div>
                <p className="text-[13px] text-[var(--text-2)] max-w-lg mx-auto leading-relaxed">
                  Install the GitHub App on your account or repositories, then click{' '}
                  <strong className="text-[var(--text-1)]">Sync GitHub Repos</strong> to pull active installations.
                </p>
              </div>

              {syncStatus && (
                <div
                  className={`max-w-xl mx-auto rounded-[4px] border px-4 py-3 text-left text-[12px] space-y-2 ${
                    syncStatus.state === 'database_error'
                      ? 'border-[var(--critical-border)] bg-[var(--critical-bg)] text-[var(--critical-text)]'
                      : syncStatus.state === 'missing_app_credentials' || syncStatus.state === 'github_api_error'
                      ? 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-text)]'
                      : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-2)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                    <span className="inline-flex items-center gap-2">
                      <SeverityWarningIcon size={14} className={syncStatus.state === 'database_error' ? 'text-[var(--critical)]' : 'text-[var(--warning)]'} />
                      <span>Sync Diagnostics: {syncStatus.state.replace(/_/g, ' ')}</span>
                    </span>
                    {syncStatus.errorCode && (
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] border border-current/25">
                        {syncStatus.errorCode}
                      </span>
                    )}
                  </div>
                  {syncStatus.hint && <p className="leading-relaxed">{syncStatus.hint}</p>}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono opacity-85 pt-1 border-t border-current/15 tabular-nums">
                    <span>Installations: {syncStatus.installationCount}</span>
                    <span>Repos: {syncStatus.repoCount}</span>
                    <span>Checked: {new Date(syncStatus.lastSyncedAt).toLocaleTimeString()}</span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Button variant="secondary" size="sm" onClick={handleManualSync} isLoading={syncing}>
                  <RefreshCw className={`w-4 h-4 mr-2 ${syncing ? 'animate-spin' : ''}`} strokeWidth={1.5} />
                  <span>Sync GitHub Repos</span>
                </Button>
                <a href={installUrl} target="_blank" rel="noopener noreferrer" className="inline-flex">
                  <Button variant="outline" size="sm">
                    <span>Configure GitHub App</span>
                    <ExternalLink className="w-3.5 h-3.5 ml-2" strokeWidth={1.5} />
                  </Button>
                </a>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {repos.map((repo) => (
                <div
                  key={repo.id}
                  className="p-4 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] hover:border-[var(--border-strong)] transition-[border-color] duration-[120ms] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-[4px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)] shrink-0">
                      <GithubIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-[14px] text-[var(--text-1)] flex items-center gap-2 min-w-0">
                        <span className="truncate">{repo.full_name}</span>
                        <a
                          href={`https://github.com/${repo.full_name}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--text-3)] hover:text-[var(--text-1)] shrink-0"
                          title="View on GitHub"
                          aria-label={`View ${repo.full_name} on GitHub`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </a>
                      </div>
                      <div className="text-[12px] text-[var(--text-3)] mt-0.5 font-mono truncate">
                        Webhook Deliveries: {repo.is_active ? 'Healthy & Active' : 'Inactive'}
                      </div>
                    </div>
                  </div>
                  <Badge variant={repo.is_active ? 'success' : 'neutral'}>
                    {repo.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <BadgeGeneratorSection repos={repos} />

        {/* Review Runs History */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-[18px] font-semibold text-[var(--text-1)]">Recent PR review runs</h2>
              <p className="text-[13px] text-[var(--text-2)]">Select a run to inspect the tool trace and findings.</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[var(--text-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} aria-hidden="true" />
                <Input
                  type="text"
                  placeholder="Search PR or author..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="pl-9"
                  aria-label="Search pull requests"
                />
              </div>

              {repos.length > 0 && (
                <Select
                  value={repoFilter}
                  onChange={(e) => {
                    setRepoFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Filter runs by repository"
                >
                  <option value="all">All Repositories</option>
                  {repos.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.full_name}
                    </option>
                  ))}
                </Select>
              )}

              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | 'completed' | 'failed' | 'running' | 'queued');
                  setCurrentPage(1);
                }}
                aria-label="Filter runs by status"
              >
                <option value="all">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
                <option value="running">Running</option>
                <option value="queued">Queued</option>
              </Select>
            </div>
          </div>

          {loading ? (
            <div className="rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] py-12 text-center text-[13px] font-mono text-[var(--text-2)]">
              Loading review runs...
            </div>
          ) : paginatedRuns.length === 0 ? (
            <div className="rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] py-12 px-4 text-center text-[13px] text-[var(--text-2)] space-y-2">
              <GitPullRequest className="w-7 h-7 text-[var(--text-3)] mx-auto" strokeWidth={1.5} />
              <div className="font-semibold text-[var(--text-1)]">No review runs match your criteria</div>
              <p className="text-[13px] text-[var(--text-2)] max-w-sm mx-auto">
                {reviewRuns.length === 0
                  ? 'Create a pull request on your repository or open /try to test the review loop.'
                  : 'Try clearing your search query or status filter.'}
              </p>
            </div>
          ) : (
            <>
              <div className="hidden sm:block">
                <Table aria-label="Recent pull request review runs">
                  <TableHeader>
                    <TableRow>
                      <TableHead>PR</TableHead>
                      <TableHead>Author</TableHead>
                      <TableHead>Commit</TableHead>
                      <TableHead>Tools</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedRuns.map((run) => (
                      <TableRow key={run.id}>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => handleOpenRunDetail(run)}
                            className="text-left font-medium text-[var(--text-1)] hover:underline underline-offset-4"
                          >
                            <span className="font-mono text-[12px] text-[var(--text-3)] mr-2">#{run.pr_number}</span>
                            <span>{run.pr_title ?? `PR #${run.pr_number}`}</span>
                          </button>
                        </TableCell>
                        <TableCell className="font-mono text-[12px] text-[var(--text-2)]">{run.pr_author ?? 'unknown'}</TableCell>
                        <TableCell className="font-mono text-[12px] text-[var(--text-2)]">{run.commit_sha.substring(0, 7)}</TableCell>
                        <TableCell className="font-mono text-[12px]">{run.tool_calls_count}</TableCell>
                        <TableCell>{renderRunStatusBadge(run.status)}</TableCell>
                        <TableCell className="text-right">
                          <Link
                            href={`/dashboard/runs/${run.id}`}
                            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-[4px] text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-2)]"
                            aria-label={`Open dedicated page for PR #${run.pr_number}`}
                          >
                            <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="sm:hidden">
                <StackedList
                  items={paginatedRuns.map((run) => ({
                    id: run.id,
                    primary: [
                      { label: 'PR', value: `#${run.pr_number} ${run.pr_title ?? ''}` },
                      { label: 'Status', value: renderRunStatusBadge(run.status) },
                      { label: 'Tools', value: `${run.tool_calls_count} tools` },
                    ],
                    secondary: [
                      { label: 'Author', value: run.pr_author ?? 'unknown' },
                      { label: 'Commit', value: run.commit_sha.substring(0, 7) },
                    ],
                    actions: (
                      <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => handleOpenRunDetail(run)}>
                          Quick preview
                        </Button>
                        <Link href={`/dashboard/runs/${run.id}`}>
                          <Button variant="secondary" size="sm">
                            Open page
                          </Button>
                        </Link>
                      </div>
                    ),
                  }))}
                />
              </div>

              {totalPages > 1 && (
                <div className="px-4 py-3 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--text-2)] tabular-nums">
                  <span>
                    Showing {(currentPage - 1) * pageSize + 1} -{' '}
                    {Math.min(currentPage * pageSize, filteredRuns.length)} of {filteredRuns.length} runs
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                    >
                      Previous
                    </Button>
                    <span className="font-mono text-[var(--text-1)] px-2">
                      {currentPage} / {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {selectedRun && (
        <ReviewDetailModal
          run={selectedRun}
          findings={selectedFindings}
          onClose={() => setSelectedRun(null)}
        />
      )}
    </AppShell>
  );
}
