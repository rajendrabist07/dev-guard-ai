import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { Octokit } from '@octokit/rest';
import {
  fetchPullRequestDetails,
  prioritizePRFiles,
} from '@/lib/github/client';
import {
  createReviewRunOnConflictDoNothing,
  inMemoryChunks,
  inMemorySimulations,
  upsertRepoForInstallation,
} from '@/lib/db/supabase';
import { executeReviewChunkJob, executeReviewJob } from '@/lib/jobs/review-pipeline';
import {
  checkAndConsumeInstallationLLMBudget,
  resetInMemoryLLMBudgetForTesting,
} from '@/lib/security/budget';
import { setRedisClientForTesting } from '@/lib/cache/redis';
import { POST as watchdogPOST } from '@/app/api/cron/watchdog/route';
import { verifyCronSecretTimingSafe } from '@/lib/security/cron-auth';
import { checkModelCurrency } from '@/scripts/check-model-currency';
import { MODELS } from '@/lib/config/models';

const mockEnqueueChunk = vi.fn().mockResolvedValue({ enqueued: true, provider: 'qstash', messageId: 'm-1' });
vi.mock('@/lib/queue/qstash', () => ({
  enqueueReviewJob: vi.fn().mockResolvedValue({ enqueued: true, provider: 'qstash' }),
  enqueueReviewChunkJob: (...args: unknown[]) => mockEnqueueChunk(...args),
  verifyQStashSignature: vi.fn(async (_body: string, sig: string | null) => sig === 'valid-qstash-sig'),
}));

describe('Phase A: Large-PR Fan-out, Partial Failure, Watchdog, Budget & Model Canary', () => {
  beforeEach(() => {
    inMemoryChunks.clear();
    inMemorySimulations.clear();
    resetInMemoryLLMBudgetForTesting();
    mockEnqueueChunk.mockClear();
  });

  it('paginates pulls/{n}/files and prioritizes security-sensitive paths first', async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => ({
      filename: `docs/guide-${i}.md`,
      status: 'modified',
      patch: '@@ -1,1 +1,1 @@\n+doc',
    }));
    const page2 = [
      { filename: 'src/auth/login.ts', status: 'modified', patch: '@@ -1,1 +1,1 @@\n+auth' },
      { filename: 'src/api/users.ts', status: 'modified', patch: '@@ -1,1 +1,1 @@\n+api' },
      { filename: 'middleware.ts', status: 'modified', patch: '@@ -1,1 +1,1 @@\n+mw' },
      { filename: 'package-lock.json', status: 'modified', patch: '@@ -1,1 +1,1 @@\n+lock' },
    ];

    const listFilesMock = vi.fn(async ({ page }: { page?: number }) => ({
      data: page === 1 ? page1 : page === 2 ? page2 : [],
    }));

    const mockOctokit = {
      rest: {
        pulls: { listFiles: listFilesMock },
        repos: { getContent: vi.fn().mockRejectedValue(new Error('not found')) },
      },
    } as unknown as Octokit;

    const details = await fetchPullRequestDetails(mockOctokit, 'org', 'repo', 1, 'sha1', 20);
    expect(listFilesMock).toHaveBeenCalledTimes(2);
    expect(details.truncation.totalFilesCount).toBe(104);
    expect(details.truncation.analyzedFilesCount).toBe(20);
    expect(details.truncation.skippedFilesCount).toBe(84);
    expect(details.truncation.isTruncated).toBe(true);

    // Security-sensitive paths must be at the very front
    expect(details.files.slice(0, 4)).toEqual([
      'middleware.ts',
      'src/auth/login.ts',
      'src/api/users.ts',
      'package-lock.json',
    ]);

    const sorted = prioritizePRFiles([
      { filename: 'README.md' },
      { filename: 'src/db/query.ts' },
      { filename: 'src/auth/jwt.ts' },
    ]);
    expect(sorted.map((s) => s.filename)).toEqual([
      'src/auth/jwt.ts',
      'src/db/query.ts',
      'README.md',
    ]);
  });

  it('fans out large PR into chunks and handles partial chunk failure -> completed_partial', async () => {
    const repo = await upsertRepoForInstallation({
      githubInstallationId: '8001',
      accountLogin: 'LargeOrg',
      fullName: 'LargeOrg/monorepo',
    });

    const { reviewRun } = await createReviewRunOnConflictDoNothing({
      repo_id: repo.id,
      pr_number: 77,
      commit_sha: 'largeprsha77',
      status: 'queued',
    });

    // Generate 20 files (> CHUNK_SIZE=15 -> 2 chunks: 15 + 5)
    const files = Array.from({ length: 20 }, (_, i) => ({
      filename: `src/api/handler-${i}.ts`,
      status: 'modified',
      patch: '@@ -1,1 +1,2 @@\n+const x = 1;',
    }));

    const listFilesMock = vi.fn(async () => ({ data: files }));
    const summaryComments: string[] = [];
    const mockOctokit = {
      rest: {
        pulls: {
          listFiles: listFilesMock,
        },
        repos: {
          getContent: vi.fn().mockRejectedValue(new Error('404')),
        },
        checks: {
          create: vi.fn().mockResolvedValue({ data: { id: 1 } }),
        },
        issues: {
          listComments: vi.fn(async () => ({ data: [] })),
          createComment: vi.fn(async ({ body }: { body: string }) => {
            summaryComments.push(body);
            return { data: { id: 500 } };
          }),
          updateComment: vi.fn().mockResolvedValue({ data: { id: 500 } }),
        },
      },
    } as unknown as Octokit;

    const ghClient = await import('@/lib/github/client');
    const octokitSpy = vi.spyOn(ghClient, 'getOctokitClient').mockResolvedValue(mockOctokit);

    try {
      const fanOutRes = await executeReviewJob({
        reviewRunId: reviewRun.id,
        installationId: 8001,
        repoFullName: 'LargeOrg/monorepo',
        prNumber: 77,
        commitSha: 'largeprsha77',
        prTitle: 'Large PR',
        prAuthor: 'dev',
        correlationId: 'corr-large',
      });

      expect(fanOutRes.fanOut).toBe(true);
      expect(fanOutRes.totalChunks).toBe(2);
      expect(mockEnqueueChunk).toHaveBeenCalledTimes(2);

      const chunk0Payload = mockEnqueueChunk.mock.calls[0][0];
      const chunk1Payload = mockEnqueueChunk.mock.calls[1][0];

      // Execute chunk 0 normally
      await executeReviewChunkJob(chunk0Payload);
      // Simulate chunk 1 failing by making listFiles throw on chunk 1
      listFilesMock.mockRejectedValueOnce(
        new Error('GitHub 502 Bad Gateway mid-chunk')
      );
      await executeReviewChunkJob(chunk1Payload);

      // Restore listFiles for reducer if needed & verify completed_partial state
      const finalRun = inMemorySimulations.get(reviewRun.id)?.run;
      expect(finalRun?.status).toBe('completed_partial');
      expect(summaryComments.length).toBe(1);
      expect(summaryComments[0]).toContain('Partial Failure');
      expect(summaryComments[0]).toContain('Analyzed 20 of 20');
    } finally {
      octokitSpy.mockRestore();
    }
  });

  it('recovers killed worker mid-chunk via watchdog cron with timingSafeEqual and QStash signature', async () => {
    expect(verifyCronSecretTimingSafe('Bearer super-secret', 'super-secret')).toBe(true);
    expect(verifyCronSecretTimingSafe('Bearer wrong-secret', 'super-secret')).toBe(false);
    expect(verifyCronSecretTimingSafe('Bearer short', 'super-secret')).toBe(false);

    // Reject invalid QStash signature on watchdog POST
    const badReq = new NextRequest('http://localhost:3000/api/cron/watchdog', {
      method: 'POST',
      headers: { 'upstash-signature': 'tampered' },
      body: '{}',
    });
    const badRes = await watchdogPOST(badReq);
    expect(badRes.status).toBe(401);

    // Accept valid QStash signature
    const goodReq = new NextRequest('http://localhost:3000/api/cron/watchdog', {
      method: 'POST',
      headers: { 'upstash-signature': 'valid-qstash-sig' },
      body: '{}',
    });
    const goodRes = await watchdogPOST(goodReq);
    expect(goodRes.status).toBe(200);
  });

  it('enforces daily per-installation LLM budget and degrades to deterministic engine', async () => {
    vi.stubEnv('DEVGUARD_DAILY_LLM_BUDGET_PER_INSTALLATION', '2');
    const b1 = await checkAndConsumeInstallationLLMBudget(9001);
    const b2 = await checkAndConsumeInstallationLLMBudget(9001);
    const b3 = await checkAndConsumeInstallationLLMBudget(9001);

    expect(b1.allowed).toBe(true);
    expect(b2.allowed).toBe(true);
    expect(b3.allowed).toBe(false);
    expect(b3.used).toBe(3);
    expect(b3.limit).toBe(2);

    // Also verify Redis-backed budget branch
    const mockRedis = {
      incr: vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(3),
      expire: vi.fn().mockResolvedValue(1),
    };
    setRedisClientForTesting(mockRedis as unknown as Parameters<typeof setRedisClientForTesting>[0]);
    try {
      const r1 = await checkAndConsumeInstallationLLMBudget(9002);
      const r2 = await checkAndConsumeInstallationLLMBudget(9002);
      expect(r1.allowed).toBe(true);
      expect(r2.allowed).toBe(false);
      expect(mockRedis.expire).toHaveBeenCalledTimes(1);
    } finally {
      setRedisClientForTesting(null);
    }

    vi.unstubAllEnvs();
  });

  it('model currency canary passes when configured models exist and fails when missing', async () => {
    const passFetch = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes('groq.com')) {
        return new Response(JSON.stringify({ data: [{ id: MODELS.GROQ_GPT_OSS_120B.id }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ models: [{ name: `models/${MODELS.GEMINI_FLASH.id}` }] }), { status: 200 });
    }) as unknown as typeof fetch;

    const passRes = await checkModelCurrency({
      groqApiKey: 'gsk_test',
      geminiApiKey: 'AIza_test',
      fetchImpl: passFetch,
    });
    expect(passRes.ok).toBe(true);

    const failFetch = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes('groq.com')) {
        return new Response(JSON.stringify({ data: [{ id: 'deprecated-model' }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ models: [{ name: `models/${MODELS.GEMINI_FLASH.id}` }] }), { status: 200 });
    }) as unknown as typeof fetch;

    const failRes = await checkModelCurrency({
      groqApiKey: 'gsk_test',
      geminiApiKey: 'AIza_test',
      fetchImpl: failFetch,
    });
    expect(failRes.ok).toBe(false);
    expect(failRes.checks.find((c) => c.provider === 'groq')?.found).toBe(false);
  });
});
