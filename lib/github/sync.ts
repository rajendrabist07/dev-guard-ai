import { Octokit } from '@octokit/rest';
import { createAppAuth } from '@octokit/auth-app';
import { getOctokitClient } from './client';
import { upsertInstallation, upsertRepoForInstallation } from '@/lib/db/supabase';
import { logger } from '@/lib/observability/logger';

function getAppCredentials(): { appId: string; privateKey: string } | null {
  const appId = process.env.GITHUB_APP_ID || '';
  const privateKey = (process.env.GITHUB_APP_PRIVATE_KEY || process.env.GITHUB_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (!appId || !privateKey) return null;
  return { appId, privateKey };
}

/**
 * Fetches all repositories accessible to a specific GitHub App installation ID
 * and upserts them into Supabase.
 */
export async function syncInstallationReposById(
  installationId: number,
  accountLogin: string
): Promise<{ repoIds: string[]; count: number }> {
  const octokit = await getOctokitClient(installationId);
  const repoIds: string[] = [];
  let page = 1;

  while (page <= 10) {
    const { data } = await octokit.rest.apps.listReposAccessibleToInstallation({
      per_page: 100,
      page,
    });
    const repos = data?.repositories || [];
    for (const r of repos) {
      if (!r.full_name) continue;
      const stored = await upsertRepoForInstallation({
        githubInstallationId: String(installationId),
        accountLogin: r.owner?.login || accountLogin,
        fullName: r.full_name,
        githubRepoId: r.id,
        defaultBranch: r.default_branch || 'main',
        isActive: !r.archived,
      });
      repoIds.push(stored.id);
    }
    if (repos.length < 100) break;
    page += 1;
  }

  return { repoIds, count: repoIds.length };
}

/**
 * Reconciles GitHub App installations and accessible repositories for a verified
 * GitHub login directly from the GitHub App API.
 */
export async function syncGitHubInstallationsForUser(githubLogin: string): Promise<{
  syncedInstallations: number;
  syncedRepos: number;
  repoIds: string[];
  skipped?: boolean;
}> {
  const creds = getAppCredentials();
  if (!creds || !githubLogin) {
    return { syncedInstallations: 0, syncedRepos: 0, repoIds: [], skipped: true };
  }

  try {
    const auth = createAppAuth({
      appId: creds.appId,
      privateKey: creds.privateKey,
    });
    const appAuth = await auth({ type: 'app' });
    const appOctokit = new Octokit({ auth: appAuth.token });

    const targetLogin = githubLogin.toLowerCase();
    let syncedInstallations = 0;
    const allRepoIds: string[] = [];
    let page = 1;

    while (page <= 10) {
      const { data: installations } = await appOctokit.rest.apps.listInstallations({
        per_page: 100,
        page,
      });
      if (!installations || installations.length === 0) break;

      for (const inst of installations) {
        const acctLogin = inst.account && 'login' in inst.account ? inst.account.login : undefined;
        if (!acctLogin || acctLogin.toLowerCase() !== targetLogin) continue;

        await upsertInstallation({
          githubInstallationId: String(inst.id),
          accountLogin: acctLogin,
          status: inst.suspended_at ? 'suspended' : 'active',
        });
        syncedInstallations += 1;

        const { repoIds } = await syncInstallationReposById(inst.id, acctLogin);
        allRepoIds.push(...repoIds);
      }

      if (installations.length < 100) break;
      page += 1;
    }

    logger.info('Completed GitHub App installation sync for user', {
      module: 'github-sync',
      githubLogin: targetLogin,
      syncedInstallations,
      syncedRepos: allRepoIds.length,
    });

    return {
      syncedInstallations,
      syncedRepos: allRepoIds.length,
      repoIds: allRepoIds,
    };
  } catch (err) {
    logger.warn('Failed to reconcile GitHub App installations from GitHub API', {
      module: 'github-sync',
      githubLogin,
      error: err instanceof Error ? err.message : String(err),
    });
    return { syncedInstallations: 0, syncedRepos: 0, repoIds: [] };
  }
}
