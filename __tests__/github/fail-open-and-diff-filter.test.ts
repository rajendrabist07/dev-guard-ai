import { describe, it, expect, vi } from 'vitest';
import { isGeneratedAsset, isLockfile, reportFailOpenCheckRun } from '@/lib/github/client';
import type { Octokit } from '@octokit/rest';

describe('Phase 2 Hardening: Generated Asset Filtering & Fail-Open Check Run', () => {
  it('identifies generated/minified/build artifacts and lockfiles cleanly', () => {
    expect(isGeneratedAsset('dist/bundle.js')).toBe(true);
    expect(isGeneratedAsset('.next/static/chunks/app.js')).toBe(true);
    expect(isGeneratedAsset('public/app.min.js')).toBe(true);
    expect(isGeneratedAsset('src/index.js.map')).toBe(true);
    expect(isGeneratedAsset('coverage/lcov.info')).toBe(true);
    expect(isGeneratedAsset('src/api/auth.ts')).toBe(false);

    expect(isLockfile('package-lock.json')).toBe(true);
    expect(isLockfile('apps/web/pnpm-lock.yaml')).toBe(true);
    expect(isLockfile('yarn.lock')).toBe(true);
    expect(isLockfile('package.json')).toBe(false);
  });

  it('publishes a neutral fail-open check run and never throws on GitHub outage', async () => {
    const createCheck = vi.fn().mockResolvedValue({ data: { id: 1 } });
    const mockOctokit = { rest: { checks: { create: createCheck } } } as unknown as Octokit;

    const ok = await reportFailOpenCheckRun(
      undefined,
      'org/repo',
      'abc1234',
      'Groq upstream 503',
      mockOctokit
    );
    expect(ok).toBe(true);
    expect(createCheck).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: 'org',
        repo: 'repo',
        name: 'devguard/security',
        head_sha: 'abc1234',
        status: 'completed',
        conclusion: 'neutral',
      })
    );

    const failingOctokit = {
      rest: { checks: { create: vi.fn().mockRejectedValue(new Error('GitHub 502')) } },
    } as unknown as Octokit;
    const failedGracefully = await reportFailOpenCheckRun(
      undefined,
      'org/repo',
      'abc1234',
      'outage',
      failingOctokit
    );
    expect(failedGracefully).toBe(false);
  });
});
