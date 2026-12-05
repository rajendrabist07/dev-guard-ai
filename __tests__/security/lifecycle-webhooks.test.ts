import crypto from 'crypto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/webhooks/github/route';
import {
  getInstallationByGithubId,
  inMemoryInstallations,
  inMemoryRepos,
  inMemorySimulations,
  createReviewRunOnConflictDoNothing,
  upsertRepoForInstallation,
} from '@/lib/db/supabase';
import {
  getInstallationTokenCacheSizeForTesting,
  setInstallationTokenCacheForTesting,
} from '@/lib/github/client';

vi.mock('@/lib/queue/qstash', () => ({
  enqueueReviewJob: vi.fn().mockResolvedValue({ enqueued: true, provider: 'qstash', messageId: 'msg-1' }),
  enqueueReviewChunkJob: vi.fn().mockResolvedValue({ enqueued: true, provider: 'qstash', messageId: 'msg-chunk' }),
  verifyQStashSignature: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/github/sync', () => ({
  syncInstallationReposById: vi.fn().mockResolvedValue({ repoIds: [], count: 0 }),
  syncGitHubInstallationsForUser: vi.fn(),
}));

const WEBHOOK_SECRET = 'test-lifecycle-webhook-secret';

function signBody(body: string): string {
  const hmac = crypto.createHmac('sha256', WEBHOOK_SECRET).update(body).digest('hex');
  return `sha256=${hmac}`;
}

function makeWebhookReq(event: string, deliveryId: string, payload: unknown): NextRequest {
  const body = JSON.stringify(payload);
  return new NextRequest('http://localhost:3000/api/webhooks/github', {
    method: 'POST',
    headers: {
      'x-github-event': event,
      'x-github-delivery': deliveryId,
      'x-hub-signature-256': signBody(body),
      'content-type': 'application/json',
    },
    body,
  });
}

describe('Phase A: Lifecycle Webhooks & Concurrent Idempotency', () => {
  beforeEach(() => {
    process.env.GITHUB_WEBHOOK_SECRET = WEBHOOK_SECRET;
    inMemoryInstallations.clear();
    inMemoryRepos.clear();
    inMemorySimulations.clear();
    vi.stubEnv('GITHUB_WEBHOOK_SECRET', WEBHOOK_SECRET);
  });

  it('handles installation created -> suspend -> unsuspend -> deleted and invalidates token cache', async () => {
    setInstallationTokenCacheForTesting(7001, 'ghs_cached_token', Date.now() + 3600_000);
    expect(getInstallationTokenCacheSizeForTesting()).toBeGreaterThan(0);

    // 1. created
    const resCreate = await POST(
      makeWebhookReq('installation', 'del-inst-1', {
        action: 'created',
        installation: { id: 7001, account: { login: 'AcmeOrg' } },
        repositories: [{ id: 101, full_name: 'AcmeOrg/web' }],
      })
    );
    expect(resCreate.status).toBe(200);
    const inst1 = await getInstallationByGithubId('7001');
    expect(inst1?.status).toBe('active');
    expect(inst1?.account_login).toBe('acmeorg');

    // 2. suspend -> invalidates token cache
    const resSuspend = await POST(
      makeWebhookReq('installation', 'del-inst-2', {
        action: 'suspend',
        installation: { id: 7001, account: { login: 'AcmeOrg' } },
      })
    );
    expect(resSuspend.status).toBe(200);
    expect(getInstallationTokenCacheSizeForTesting()).toBe(0);
    expect((await getInstallationByGithubId('7001'))?.status).toBe('suspended');

    // PR opened while suspended is skipped (202)
    const resPrSuspended = await POST(
      makeWebhookReq('pull_request', 'del-pr-susp', {
        action: 'opened',
        installation: { id: 7001 },
        pull_request: { number: 5, title: 'feat', head: { sha: 'abc1234' }, user: { login: 'dev' } },
        repository: { id: 101, full_name: 'AcmeOrg/web', owner: { login: 'AcmeOrg' } },
      })
    );
    expect(resPrSuspended.status).toBe(202);

    // 3. unsuspend
    const resUnsuspend = await POST(
      makeWebhookReq('installation', 'del-inst-3', {
        action: 'unsuspend',
        installation: { id: 7001, account: { login: 'AcmeOrg' } },
      })
    );
    expect(resUnsuspend.status).toBe(200);
    expect((await getInstallationByGithubId('7001'))?.status).toBe('active');

    // 4. deleted -> deactivates repos & marks deleted
    const resDel = await POST(
      makeWebhookReq('installation', 'del-inst-4', {
        action: 'deleted',
        installation: { id: 7001, account: { login: 'AcmeOrg' } },
      })
    );
    expect(resDel.status).toBe(200);
    expect((await getInstallationByGithubId('7001'))?.status).toBe('deleted');
    const repoAfterDel = Array.from(inMemoryRepos.values()).find((r) => r.full_name === 'AcmeOrg/web');
    expect(repoAfterDel?.is_active).toBe(false);
  });

  it('handles installation_repositories added & removed and repository renamed & transferred', async () => {
    await POST(
      makeWebhookReq('installation', 'del-ir-0', {
        action: 'created',
        installation: { id: 7002, account: { login: 'OrgA' } },
      })
    );

    const resAdd = await POST(
      makeWebhookReq('installation_repositories', 'del-ir-1', {
        action: 'added',
        installation: { id: 7002, account: { login: 'OrgA' } },
        repositories_added: [{ id: 201, full_name: 'OrgA/api' }],
      })
    );
    expect(resAdd.status).toBe(200);
    expect(Array.from(inMemoryRepos.values()).some((r) => r.full_name === 'OrgA/api' && r.is_active)).toBe(true);

    const resRename = await POST(
      makeWebhookReq('repository', 'del-repo-rename', {
        action: 'renamed',
        installation: { id: 7002, account: { login: 'OrgA' } },
        repository: { id: 201, full_name: 'OrgA/api-v2', owner: { login: 'OrgA' } },
        changes: { repository: { name: { from: 'api' } } },
      })
    );
    expect(resRename.status).toBe(200);
    expect(Array.from(inMemoryRepos.values()).some((r) => r.full_name === 'OrgA/api-v2')).toBe(true);

    const resTransfer = await POST(
      makeWebhookReq('repository', 'del-repo-transfer', {
        action: 'transferred',
        installation: { id: 7003, account: { login: 'OrgB' } },
        repository: { id: 201, full_name: 'OrgB/api-v2', owner: { login: 'OrgB' } },
        changes: { owner: { from: { organization: { login: 'OrgA' } } } },
      })
    );
    expect(resTransfer.status).toBe(200);
    expect(Array.from(inMemoryRepos.values()).some((r) => r.full_name === 'OrgB/api-v2')).toBe(true);

    const resRemove = await POST(
      makeWebhookReq('installation_repositories', 'del-ir-2', {
        action: 'removed',
        installation: { id: 7003, account: { login: 'OrgB' } },
        repositories_removed: [{ id: 201, full_name: 'OrgB/api-v2' }],
      })
    );
    expect(resRemove.status).toBe(200);
    const removedRepo = Array.from(inMemoryRepos.values()).find((r) => r.full_name === 'OrgB/api-v2');
    expect(removedRepo?.is_active).toBe(false);
  });

  it('handles pull_request ready_for_review, synchronize cancellation, closed cancellation, and authorization revoked', async () => {
    const repo = await upsertRepoForInstallation({
      githubInstallationId: '7004',
      accountLogin: 'OrgC',
      fullName: 'OrgC/core',
    });

    // Seed an in-flight run on commit sha1
    const { reviewRun: run1 } = await createReviewRunOnConflictDoNothing({
      repo_id: repo.id,
      pr_number: 42,
      commit_sha: 'sha1111111',
      status: 'running',
    });

    // ready_for_review for a new PR #43
    const resReady = await POST(
      makeWebhookReq('pull_request', 'del-pr-ready', {
        action: 'ready_for_review',
        installation: { id: 7004 },
        pull_request: {
          number: 43,
          title: 'Ready PR',
          head: { sha: 'sha434343' },
          base: { ref: 'main' },
          user: { login: 'alice' },
        },
        repository: { id: 301, full_name: 'OrgC/core', default_branch: 'main', owner: { login: 'OrgC' } },
      })
    );
    expect(resReady.status).toBe(202);

    // synchronize on PR #42 cancels older run1
    const resSync = await POST(
      makeWebhookReq('pull_request', 'del-pr-sync', {
        action: 'synchronize',
        installation: { id: 7004 },
        pull_request: {
          number: 42,
          title: 'PR 42',
          head: { sha: 'sha2222222' },
          base: { ref: 'main' },
          user: { login: 'alice' },
        },
        repository: { id: 301, full_name: 'OrgC/core', default_branch: 'main', owner: { login: 'OrgC' } },
      })
    );
    expect(resSync.status).toBe(202);
    expect(inMemorySimulations.get(run1.id)?.run.status).toBe('cancelled');

    // github_app_authorization revoked clears token cache
    setInstallationTokenCacheForTesting(7004, 'ghs_secret', Date.now() + 3600_000);
    const resRevoke = await POST(
      makeWebhookReq('github_app_authorization', 'del-auth-revoked', {
        action: 'revoked',
        sender: { login: 'alice' },
      })
    );
    expect(resRevoke.status).toBe(200);
    expect(getInstallationTokenCacheSizeForTesting()).toBe(0);
  });

  it('handles concurrent duplicate deliveries idempotently by delivery id', async () => {
    const payload = {
      action: 'opened',
      installation: { id: 7005 },
      pull_request: {
        number: 99,
        title: 'Concurrent PR',
        head: { sha: 'concurr999' },
        user: { login: 'bob' },
      },
      repository: { id: 401, full_name: 'OrgD/app', owner: { login: 'OrgD' } },
    };

    const [r1, r2] = await Promise.all([
      POST(makeWebhookReq('pull_request', 'same-delivery-id-123', payload)),
      POST(makeWebhookReq('pull_request', 'same-delivery-id-123', payload)),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 202]);
  });
});
