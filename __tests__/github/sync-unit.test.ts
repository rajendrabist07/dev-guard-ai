import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Octokit } from '@octokit/rest';
import { syncGitHubInstallationsForUser, syncInstallationReposById } from '@/lib/github/sync';
import * as ghClient from '@/lib/github/client';
import * as db from '@/lib/db/supabase';
import { DatabasePersistenceError, inMemoryInstallations, inMemoryRepos } from '@/lib/db/supabase';

vi.mock('@octokit/auth-app', () => ({
  createAppAuth: vi.fn(() => vi.fn().mockResolvedValue({ token: 'app-jwt-token' })),
}));

vi.mock('@octokit/rest', () => {
  return {
    Octokit: vi.fn().mockImplementation(function () {
      return {
        rest: {
          apps: {
            listInstallations: vi.fn().mockResolvedValue({
              data: [
                {
                  id: 55501,
                  account: { login: 'RajendraBist07' },
                  suspended_at: null,
                },
                {
                  id: 55502,
                  account: { login: 'other-user' },
                  suspended_at: null,
                },
              ],
            }),
          },
        },
      };
    }),
  };
});

describe('lib/github/sync.ts unit tests', () => {
  beforeEach(() => {
    inMemoryInstallations.clear();
    inMemoryRepos.clear();
    vi.restoreAllMocks();
  });

  it('normalizes GitHub App private keys from quoted, escaped, and base64 formats', () => {
    const pem = '-----BEGIN RSA PRIVATE KEY-----\nLINE1\nLINE2\n-----END RSA PRIVATE KEY-----';
    expect(ghClient.normalizeGitHubPrivateKey(`"${pem.replace(/\n/g, '\\n')}"`)).toBe(pem);
    expect(ghClient.normalizeGitHubPrivateKey(Buffer.from(pem, 'utf8').toString('base64'))).toBe(pem);
    expect(ghClient.normalizeGitHubPrivateKey('')).toBe('');
  });

  it('skips sync gracefully when GITHUB_APP_ID or private key is missing', async () => {
    vi.stubEnv('GITHUB_APP_ID', '');
    vi.stubEnv('GITHUB_APP_PRIVATE_KEY', '');
    const res = await syncGitHubInstallationsForUser('rajendrabist07');
    expect(res.skipped).toBe(true);
    expect(res.syncedRepos).toBe(0);
    expect(res.syncStatus.state).toBe('missing_app_credentials');
    vi.unstubAllEnvs();
  });

  it('returns no_installation_found when user has no matching GitHub App installations', async () => {
    vi.stubEnv('GITHUB_APP_ID', '4524221');
    vi.stubEnv('GITHUB_APP_PRIVATE_KEY', '-----BEGIN RSA PRIVATE KEY-----\\nTEST\\n-----END RSA PRIVATE KEY-----');
    const res = await syncGitHubInstallationsForUser('someone-else-not-installed');
    expect(res.syncedInstallations).toBe(0);
    expect(res.syncedRepos).toBe(0);
    expect(res.syncStatus.state).toBe('no_installation_found');
    vi.unstubAllEnvs();
  });

  it('syncs matching user installations and accessible repositories from GitHub App API', async () => {
    vi.stubEnv('GITHUB_APP_ID', '4524221');
    vi.stubEnv('GITHUB_APP_PRIVATE_KEY', '-----BEGIN RSA PRIVATE KEY-----\\nTEST\\n-----END RSA PRIVATE KEY-----');

    const mockInstOctokit = {
      rest: {
        apps: {
          listReposAccessibleToInstallation: vi.fn().mockResolvedValue({
            data: {
              repositories: [
                {
                  id: 1001,
                  full_name: 'rajendrabist07/dev-guard-ai',
                  default_branch: 'main',
                  archived: false,
                  owner: { login: 'rajendrabist07' },
                },
                {
                  id: 1002,
                  full_name: 'rajendrabist07/portfolio',
                  default_branch: 'main',
                  archived: false,
                  owner: { login: 'rajendrabist07' },
                },
              ],
            },
          }),
        },
      },
    } as unknown as Octokit;

    vi.spyOn(ghClient, 'getOctokitClient').mockResolvedValue(mockInstOctokit);

    const res = await syncGitHubInstallationsForUser('rajendrabist07');
    expect(res.syncedInstallations).toBe(1);
    expect(res.syncedRepos).toBe(2);
    expect(res.repoIds).toHaveLength(2);
    expect(res.syncStatus.state).toBe('synced');
    expect(inMemoryInstallations.get('55501')?.account_login).toBe('rajendrabist07');
    expect(inMemoryInstallations.has('55502')).toBe(false);

    const direct = await syncInstallationReposById(55501, 'rajendrabist07');
    expect(direct.count).toBe(2);

    vi.unstubAllEnvs();
  });

  it('reports database_error and returns no synthetic IDs when persistence fails', async () => {
    vi.stubEnv('GITHUB_APP_ID', '4524221');
    vi.stubEnv('GITHUB_APP_PRIVATE_KEY', '-----BEGIN RSA PRIVATE KEY-----\\nTEST\\n-----END RSA PRIVATE KEY-----');
    vi.spyOn(db, 'getSupabaseAdmin').mockReturnValue({} as any);
    vi.spyOn(db, 'upsertInstallation').mockRejectedValue(
      new DatabasePersistenceError('GitHub installation', { code: '42501', message: 'permission denied' })
    );

    const res = await syncGitHubInstallationsForUser('rajendrabist07');

    expect(res.syncStatus.state).toBe('database_error');
    expect(res.syncedInstallations).toBe(0);
    expect(res.syncedRepos).toBe(0);
    expect(res.repoIds).toEqual([]);
    expect(res.syncStatus.installationCount).toBe(1);
    expect(res.syncStatus.hint).toContain('Supabase did not persist');
    vi.unstubAllEnvs();
  });
});
