import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as dashboardGET } from '@/app/api/dashboard/route';
import { POST as githubSyncPOST } from '@/app/api/github/sync/route';
import * as authModule from '@/lib/security/auth';
import * as syncModule from '@/lib/github/sync';
import * as supabaseModule from '@/lib/db/supabase';

describe('Dashboard GitHub App Installation Synchronization', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('automatically reconciles GitHub App installations when user has 0 repos in DB', async () => {
    vi.spyOn(authModule, 'requireUser').mockResolvedValue({
      id: 'u-1',
      githubId: '100',
      githubLogin: 'rajendrabist07',
    });
    vi.spyOn(authModule, 'authenticateRequest').mockResolvedValue({
      isAuthenticated: true,
      type: 'session',
      user: { id: 'u-1', githubId: '100', githubLogin: 'rajendrabist07' },
      accessibleRepoIds: [],
      accessibleInstallationIds: [],
    });

    const syncSpy = vi.spyOn(syncModule, 'syncGitHubInstallationsForUser').mockResolvedValue({
      syncedInstallations: 1,
      syncedRepos: 2,
      repoIds: ['repo-1', 'repo-2'],
      syncStatus: {
        state: 'synced',
        lastSyncedAt: new Date().toISOString(),
        installationCount: 1,
        repoCount: 2,
        hint: 'Synchronized 2 repositories across 1 installation.',
      },
    });

    const getDashboardSpy = vi.spyOn(supabaseModule, 'getDashboardData').mockResolvedValue({
      repos: [
        {
          id: 'repo-1',
          installation_id: 'inst-1',
          full_name: 'rajendrabist07/dev-guard-ai',
          is_active: true,
          created_at: new Date().toISOString(),
        },
        {
          id: 'repo-2',
          installation_id: 'inst-1',
          full_name: 'rajendrabist07/other-app',
          is_active: true,
          created_at: new Date().toISOString(),
        },
      ],
      reviewRuns: [],
      findingsCountByRunId: {},
      stats: {
        connectedRepos: 2,
        reviewRuns: 0,
        toolsExecuted: 0,
        securityFindings: 0,
        avgReviewTimeSeconds: null,
        avgCostPerReviewUsd: null,
        baselineCostWithoutRoutingUsd: null,
        adaptiveRoutingCostSavingsPercentage: null,
        p50LatencySeconds: null,
        p95LatencySeconds: null,
        osvCacheHitRatePercentage: 0,
      },
      analytics: {
        timeline: [],
        toolSources: [],
        avgReviewTimeSeconds: null,
        hasEnoughData: false,
        totalFindingsAnalyzed: 0,
        avgCostUsd: null,
        p50Latency: null,
        p95Latency: null,
        cacheHitRate: 0,
      },
      installUrl: 'https://github.com/apps/devguard-agent/installations/new',
      config: { hasSupabase: true, hasGitHubAppInstallUrl: true },
    });

    const req = new NextRequest('http://localhost:3000/api/dashboard');
    const res = await dashboardGET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(syncSpy).toHaveBeenCalledWith('rajendrabist07');
    expect(getDashboardSpy).toHaveBeenCalledWith(['repo-1', 'repo-2']);
    expect(json.stats.connectedRepos).toBe(2);
    expect(json.repos).toHaveLength(2);
    expect(json.syncStatus?.state).toBe('synced');
  });

  it('POST /api/github/sync enforces auth and triggers installation sync for authenticated user', async () => {
    vi.spyOn(authModule, 'requireUser').mockRejectedValueOnce(new authModule.UnauthorizedError());
    const unauthRes = await githubSyncPOST(new NextRequest('http://localhost:3000/api/github/sync', { method: 'POST' }));
    expect(unauthRes.status).toBe(401);

    vi.spyOn(authModule, 'requireUser').mockResolvedValueOnce({
      id: 'u-1',
      githubId: '100',
      githubLogin: 'rajendrabist07',
    });
    vi.spyOn(authModule, 'authenticateRequest').mockResolvedValueOnce({
      isAuthenticated: true,
      type: 'session',
      user: { id: 'u-1', githubId: '100', githubLogin: 'rajendrabist07' },
      accessibleRepoIds: ['repo-1'],
      accessibleInstallationIds: ['55501'],
    });
    vi.spyOn(syncModule, 'syncGitHubInstallationsForUser').mockResolvedValueOnce({
      syncedInstallations: 1,
      syncedRepos: 1,
      repoIds: ['repo-1'],
      syncStatus: {
        state: 'synced',
        lastSyncedAt: new Date().toISOString(),
        installationCount: 1,
        repoCount: 1,
        hint: 'Synchronized 1 repository across 1 installation.',
      },
    });

    const okRes = await githubSyncPOST(new NextRequest('http://localhost:3000/api/github/sync', { method: 'POST' }));
    const okJson = await okRes.json();
    expect(okRes.status).toBe(200);
    expect(okJson.syncedRepos).toBe(1);
    expect(okJson.syncStatus.state).toBe('synced');
  });
});
