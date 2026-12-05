'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import ReviewDetailModal from '@/components/ReviewDetailModal';
import { DashboardData, DashboardStats, DisplayReviewRun, Finding } from '@/lib/db/types';
import { NEXT_PUBLIC_GITHUB_APP_INSTALL_URL, getGitHubAppInstallUrl } from '@/lib/github/config';
import AnalyticsSection from '@/components/AnalyticsSection';
import BadgeGeneratorSection from '@/components/BadgeGeneratorSection';
import { Button } from '@/components/ui/Button';
import { Stepper, StepItem } from '@/components/ui/Stepper';
import {
  ShieldAlert,
  GitPullRequest,
  CheckCircle2,
  Cpu,
  Search,
  ExternalLink,
  Plus,
  RefreshCw,
  ChevronRight,
  Clock,
  Terminal,
  AlertTriangle,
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

  // Selected run for modal preview
  const [selectedRun, setSelectedRun] = useState<DisplayReviewRun | null>(null);
  const [selectedFindings, setSelectedFindings] = useState<Finding[]>([]);

  // Search & Filter & Pagination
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

  // Filtered runs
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

  // Pagination calculation
  const totalPages = Math.ceil(filteredRuns.length / pageSize) || 1;
  const paginatedRuns = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRuns.slice(start, start + pageSize);
  }, [filteredRuns, currentPage, pageSize]);

  // Onboarding steps: keep active step strictly truthful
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

  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-zinc-100 selection:bg-indigo-500/30 selection:text-indigo-200">
      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 outline-none">
        {/* Top Header Banner */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-[#111114] border border-white/[0.08] p-6 rounded-2xl">
          <div className="space-y-1 min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-100 tracking-tight">
              DevGuard AI Security Dashboard
            </h1>
            <p className="text-sm text-zinc-400">
              Autonomous PR security reviews verified by AST rules, OSV.dev dependency scans, and test invariants.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="secondary"
              onClick={handleManualSync}
              disabled={syncing || loading}
              isLoading={syncing}
              className="text-xs sm:text-sm"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
              <span>Sync GitHub Repos</span>
            </Button>

            <Button
              variant="outline"
              onClick={() => loadData(true)}
              disabled={loading || syncing}
              className="p-2.5 min-h-[44px] min-w-[44px]"
              aria-label="Refresh Dashboard Data"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>

            <Link href="/try" className="inline-flex">
              <Button variant="primary" className="font-semibold">
                <Terminal className="w-4 h-4 mr-2" />
                <span>Try Agent Live</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* First-Run Onboarding Checklist (when 0 repos or 0 runs) */}
        {(!hasInstalled || !hasRuns) && (
          <div className="p-6 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-zinc-100">
                  Quick Setup &amp; Onboarding
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Follow these 4 steps to activate autonomous security reviews on your pull requests.
                </p>
              </div>
              <a
                href={installUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center min-h-[44px] px-3 rounded-xl border border-white/[0.12] bg-[#18181c] hover:bg-[#202026] text-xs font-semibold text-indigo-300 hover:text-indigo-200 transition-colors shrink-0 self-start sm:self-auto"
              >
                <span>Install GitHub App</span>
                <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
              </a>
            </div>

            <Stepper steps={onboardingSteps} orientation="horizontal" />
          </div>
        )}

        {/* Overview Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
              <span>Connected Repos</span>
              <GithubIcon className="w-4 h-4 text-zinc-400" />
            </div>
            {loading ? (
              <div className="h-8 w-16 bg-[#18181c] animate-pulse rounded-lg my-1" />
            ) : (
              <div className="text-2xl font-bold text-zinc-100 tabular-nums">{stats.connectedRepos}</div>
            )}
            <div className="text-xs font-mono flex items-center gap-1.5">
              {stats.connectedRepos > 0 ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-emerald-400">Installed &amp; Monitored</span>
                </>
              ) : (
                <span className="text-zinc-500">No repositories yet</span>
              )}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
              <span>PR Review Runs</span>
              <GitPullRequest className="w-4 h-4 text-indigo-400" />
            </div>
            {loading ? (
              <div className="h-8 w-16 bg-[#18181c] animate-pulse rounded-lg my-1" />
            ) : (
              <div className="text-2xl font-bold text-zinc-100 tabular-nums">{stats.reviewRuns}</div>
            )}
            <div className="text-xs text-zinc-400 font-mono">Total PRs processed</div>
          </div>

          <div className="p-5 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
              <span>Tools Executed</span>
              <Cpu className="w-4 h-4 text-sky-400" />
            </div>
            {loading ? (
              <div className="h-8 w-16 bg-[#18181c] animate-pulse rounded-lg my-1" />
            ) : (
              <div className="text-2xl font-bold text-zinc-100 tabular-nums">{stats.toolsExecuted}</div>
            )}
            <div className="text-xs text-zinc-400 font-mono">AST rules &amp; CVE scans</div>
          </div>

          <div className="p-5 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
              <span>Security Findings</span>
              <ShieldAlert className="w-4 h-4 text-rose-400" />
            </div>
            {loading ? (
              <div className="h-8 w-16 bg-[#18181c] animate-pulse rounded-lg my-1" />
            ) : (
              <div className="text-2xl font-bold text-zinc-100 tabular-nums">{stats.securityFindings}</div>
            )}
            <div className="text-xs text-rose-400 font-mono">Verified advisories</div>
          </div>
        </div>

        {/* Cost & Latency & Cache Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-400 font-medium gap-2">
              <span>Avg Cost / Review</span>
              {stats.adaptiveRoutingCostSavingsPercentage !== null && stats.adaptiveRoutingCostSavingsPercentage > 0 && (
                <span className="text-emerald-400 font-mono text-xs font-semibold tabular-nums">
                  {stats.adaptiveRoutingCostSavingsPercentage}% savings
                </span>
              )}
            </div>
            {stats.avgCostPerReviewUsd !== null && stats.avgCostPerReviewUsd !== undefined ? (
              <div className="text-xl font-bold text-zinc-100 font-mono tabular-nums flex items-baseline gap-2">
                <span>${stats.avgCostPerReviewUsd.toFixed(6)}</span>
                {stats.baselineCostWithoutRoutingUsd !== null && (
                  <span className="text-xs text-zinc-500 line-through font-normal">
                    ${stats.baselineCostWithoutRoutingUsd.toFixed(6)}
                  </span>
                )}
              </div>
            ) : (
              <div className="text-sm font-medium text-zinc-400 font-mono py-0.5">
                No data yet
              </div>
            )}
            <div className="text-xs text-zinc-400">
              {stats.avgCostPerReviewUsd !== null
                ? 'Adaptive complexity routing (Llama 70B -> Flash -> Fast)'
                : 'Awaiting PR reviews to record actual token cost.'}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
              <span>Pipeline Latency (p50 / p95)</span>
              <Clock className="w-3.5 h-3.5 text-amber-400" />
            </div>
            {stats.p50LatencySeconds !== null && stats.p95LatencySeconds !== null ? (
              <div className="text-xl font-bold text-zinc-100 font-mono tabular-nums">
                {stats.p50LatencySeconds}s <span className="text-zinc-500 text-sm font-normal">/</span> {stats.p95LatencySeconds}s
              </div>
            ) : (
              <div className="text-sm font-medium text-zinc-400 font-mono py-0.5">
                No data yet
              </div>
            )}
            <div className="text-xs text-zinc-400">
              {stats.p50LatencySeconds !== null
                ? 'End-to-end diagnostic runtime'
                : 'Awaiting completed reviews to compute latency percentiles.'}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
              <span>OSV.dev Cache Hit Rate</span>
              <span className="text-sky-400 font-mono text-xs">Upstash Redis</span>
            </div>
            <div className="text-xl font-bold text-zinc-100 font-mono tabular-nums">
              {stats.osvCacheHitRatePercentage ?? 0}%
            </div>
            <div className="text-xs text-zinc-400">24-hour TTL manifest deduplication</div>
          </div>
        </div>

        {syncNotice && (
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-200">
            {syncNotice}
          </div>
        )}

        {loadError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {loadError}
          </div>
        )}

        {/* Visual Intelligence: Findings Analytics & Trends */}
        <AnalyticsSection analytics={analytics} loading={loading} />

        {/* Monitored Repositories Section */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-zinc-100 tracking-tight">Monitored Repositories</h2>
            <a
              href={installUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold inline-flex items-center gap-1.5 text-indigo-400 hover:text-indigo-300 transition-colors min-h-[44px] sm:min-h-0 py-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Install GitHub App on New Repo</span>
            </a>
          </div>

          {loading ? (
            <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-8 text-center text-sm text-zinc-400 space-y-3">
              <div className="w-7 h-7 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin mx-auto" />
              <div>Fetching connected repositories...</div>
            </div>
          ) : repos.length === 0 ? (
            <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-6 sm:p-8 text-center text-sm text-zinc-400 space-y-4">
              <GithubIcon className="w-10 h-10 text-zinc-600 mx-auto" />
              <div className="space-y-1.5">
                <div className="font-semibold text-zinc-200">No repositories connected yet</div>
                <p className="text-xs text-zinc-400 max-w-lg mx-auto leading-relaxed">
                  Install the GitHub App on your account or repositories, then click{' '}
                  <strong className="text-zinc-200">Sync GitHub Repos</strong> to pull active installations.
                </p>
              </div>

              {syncStatus && (
                <div
                  className={`max-w-xl mx-auto rounded-xl border px-4 py-3 text-left text-xs space-y-1 ${
                    syncStatus.state === 'missing_app_credentials' ||
                    syncStatus.state === 'github_api_error' ||
                    syncStatus.state === 'database_error'
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                      : 'border-white/[0.08] bg-[#18181c] text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Sync Diagnostics ({syncStatus.state.replace(/_/g, ' ')})</span>
                  </div>
                  {syncStatus.hint && <p className="text-zinc-300 leading-relaxed">{syncStatus.hint}</p>}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Button variant="secondary" onClick={handleManualSync} isLoading={syncing}>
                  <RefreshCw className={`w-4 h-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
                  <span>Sync GitHub Repos</span>
                </Button>
                <a href={installUrl} target="_blank" rel="noopener noreferrer" className="inline-flex">
                  <Button variant="outline">
                    <span>Configure GitHub App</span>
                    <ExternalLink className="w-3.5 h-3.5 ml-2" />
                  </Button>
                </a>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {repos.map((repo) => (
                <div
                  key={repo.id}
                  className="p-5 rounded-2xl bg-[#111114] border border-white/[0.08] hover:border-white/[0.14] transition-colors flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2.5 rounded-xl bg-[#18181c] border border-white/[0.08] text-zinc-300 shrink-0">
                      <GithubIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-zinc-100 flex items-center gap-2 min-w-0">
                        <span className="truncate">{repo.full_name}</span>
                        <a
                          href={`https://github.com/${repo.full_name}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-zinc-400 hover:text-zinc-100 shrink-0"
                          title="View on GitHub"
                          aria-label={`View ${repo.full_name} on GitHub`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                      <div className="text-xs text-zinc-400 mt-0.5 font-mono truncate">
                        Webhook Deliveries: {repo.is_active ? 'Healthy & Active' : 'Inactive'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        repo.is_active
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-[#18181c] border-white/[0.12] text-zinc-400'
                      }`}
                    >
                      {repo.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Public README Badge Generator Section */}
        <BadgeGeneratorSection repos={repos} />

        {/* Review Runs History Table with Filters & Pagination */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-zinc-100 tracking-tight">Recent PR Review Runs</h2>
              <p className="text-xs text-zinc-400">Click any run to view the step-by-step tool trace &amp; code findings</p>
            </div>

            {/* Filter and Search Bar */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Search PR or author..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-9 pr-4 py-2 min-h-[44px] text-xs rounded-xl bg-[#111114] border border-white/[0.08] text-zinc-200 placeholder:text-zinc-500 focus:border-indigo-400 focus:outline-none"
                  aria-label="Search pull requests"
                />
              </div>

              {/* Repo Filter */}
              {repos.length > 0 && (
                <select
                  value={repoFilter}
                  onChange={(e) => {
                    setRepoFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-2 min-h-[44px] text-xs rounded-xl bg-[#111114] border border-white/[0.08] text-zinc-300 focus:border-indigo-400 focus:outline-none"
                  aria-label="Filter runs by repository"
                >
                  <option value="all">All Repositories</option>
                  {repos.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.full_name}
                    </option>
                  ))}
                </select>
              )}

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | 'completed' | 'failed' | 'running' | 'queued');
                  setCurrentPage(1);
                }}
                className="px-3 py-2 min-h-[44px] text-xs rounded-xl bg-[#111114] border border-white/[0.08] text-zinc-300 focus:border-indigo-400 focus:outline-none"
                aria-label="Filter runs by status"
              >
                <option value="all">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
                <option value="running">Running</option>
                <option value="queued">Queued</option>
              </select>
            </div>
          </div>

          <div className="bg-[#111114] border border-white/[0.08] rounded-2xl overflow-hidden">
            {loading ? (
              <div className="text-center py-12 text-zinc-400 text-xs font-mono space-y-3">
                <div className="w-6 h-6 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin mx-auto" />
                <div>Loading review runs...</div>
              </div>
            ) : paginatedRuns.length === 0 ? (
              <div className="text-center py-12 px-4 text-zinc-400 text-xs space-y-3">
                <GitPullRequest className="w-8 h-8 text-zinc-600 mx-auto" />
                <div className="font-semibold text-zinc-200">No review runs match your criteria</div>
                <p className="text-zinc-400 max-w-sm mx-auto">
                  {reviewRuns.length === 0
                    ? 'Create a pull request on your repository or click Try Agent Live to test the review loop.'
                    : 'Try clearing your search query or status filter.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {paginatedRuns.map((run) => (
                  <div
                    key={run.id}
                    className="p-4 sm:px-6 flex items-center justify-between hover:bg-[#18181c] transition-colors group gap-3"
                  >
                    <div
                      onClick={() => handleOpenRunDetail(run)}
                      className="flex items-center gap-4 cursor-pointer flex-1 min-w-0"
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') handleOpenRunDetail(run);
                      }}
                      aria-label={`View details for PR #${run.pr_number}`}
                    >
                      <div className="p-2.5 rounded-xl bg-[#18181c] border border-white/[0.08] text-indigo-400 shrink-0">
                        <GitPullRequest className="w-5 h-5" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-xs text-indigo-400 font-semibold tabular-nums shrink-0">
                            #{run.pr_number}
                          </span>
                          <span className="font-semibold text-sm text-zinc-100 group-hover:text-indigo-300 transition-colors truncate">
                            {run.pr_title ?? `PR #${run.pr_number}`}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400 mt-1 font-mono tabular-nums">
                          <span>Author: {run.pr_author ?? 'unknown'}</span>
                          <span>•</span>
                          <span>Commit: {run.commit_sha.substring(0, 7)}</span>
                          <span>•</span>
                          <span className="text-sky-400">{run.tool_calls_count} Tools</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {run.status === 'completed' && (
                        <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          completed
                        </span>
                      )}
                      {run.status === 'running' && (
                        <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-500/10 border border-sky-500/30 text-sky-400">
                          <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                          running
                        </span>
                      )}
                      {run.status === 'failed' && (
                        <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/10 border border-rose-500/30 text-rose-400">
                          <ShieldAlert className="w-3 h-3 mr-1" />
                          failed
                        </span>
                      )}
                      {(run.status === 'queued' || run.status === 'pending') && (
                        <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 border border-amber-500/30 text-amber-400">
                          <Clock className="w-3 h-3 mr-1" />
                          queued
                        </span>
                      )}

                      <Link
                        href={`/dashboard/runs/${run.id}`}
                        className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-[#202026] transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                        title="Open Dedicated Run Detail Page"
                        aria-label={`Open dedicated page for PR #${run.pr_number}`}
                      >
                        <ChevronRight className="w-5 h-5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="px-4 sm:px-6 py-4 bg-[#18181c] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400 tabular-nums">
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
                  <span className="font-mono text-zinc-300 px-2">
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
          </div>
        </div>
      </main>

      {/* Quick Preview Detail Modal */}
      {selectedRun && (
        <ReviewDetailModal
          run={selectedRun}
          findings={selectedFindings}
          onClose={() => setSelectedRun(null)}
        />
      )}
    </div>
  );
}
