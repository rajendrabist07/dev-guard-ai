import { Octokit } from '@octokit/rest';
import { createAppAuth } from '@octokit/auth-app';
import { getOctokitClient, normalizeGitHubPrivateKey } from './client';
import {
  DatabasePersistenceError,
  getSupabaseAdmin,
  upsertInstallation,
  upsertRepoForInstallation,
} from '@/lib/db/supabase';
import { DashboardSyncStatus } from '@/lib/db/types';
import { logger } from '@/lib/observability/logger';

function getAppCredentials(): { appId: string; privateKey: string } | null {
  const appId = (process.env.GITHUB_APP_ID || '').trim();
  const privateKey = normalizeGitHubPrivateKey();
  if (!appId || !privateKey) return null;
  return { appId, privateKey };
}

/**
 * Fetches all repositories accessible to a specific GitHub App installation ID
 * and upserts them into Supabase.
 */
export async function syncInstallationReposById(
  installationId: number,
  accountLogin: string,
  installationUuid?: string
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
        installationUuid,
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
 * GitHub login directly from the GitHub App API, returning structured non-secret diagnostics.
 */
export async function syncGitHubInstallationsForUser(githubLogin: string): Promise<{
  syncedInstallations: number;
  syncedRepos: number;
  repoIds: string[];
  skipped?: boolean;
  syncStatus: DashboardSyncStatus;
}> {
  const nowIso = new Date().toISOString();
  const creds = getAppCredentials();

  if (!creds || !githubLogin) {
    return {
      syncedInstallations: 0,
      syncedRepos: 0,
      repoIds: [],
      skipped: true,
      syncStatus: {
        state: 'missing_app_credentials',
        installationCount: 0,
        repoCount: 0,
        lastSyncedAt: nowIso,
        hint: !creds
          ? 'GITHUB_APP_ID or GITHUB_APP_PRIVATE_KEY is not configured on the server.'
          : 'Sign in with GitHub to match your account installations.',
      },
    };
  }

  // A process-local cache cannot make repository sync durable. Keep that
  // fallback available to unit tests, but never report it as a production sync.
  if (!getSupabaseAdmin() && process.env.NODE_ENV !== 'test') {
    return {
      syncedInstallations: 0,
      syncedRepos: 0,
      repoIds: [],
      syncStatus: {
        state: 'database_error',
        installationCount: 0,
        repoCount: 0,
        lastSyncedAt: nowIso,
        hint: 'Repository sync requires a configured Supabase service-role key. No repositories were persisted.',
      },
    };
  }

  let matchedInstallations = 0;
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

        matchedInstallations += 1;
        const storedInst = await upsertInstallation({
          githubInstallationId: String(inst.id),
          accountLogin: acctLogin,
          status: inst.suspended_at ? 'suspended' : 'active',
        });
        syncedInstallations += 1;

        const { repoIds } = await syncInstallationReposById(inst.id, acctLogin, storedInst.id);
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

    if (syncedInstallations === 0) {
      return {
        syncedInstallations: 0,
        syncedRepos: 0,
        repoIds: [],
        syncStatus: {
          state: 'no_installation_found',
          installationCount: 0,
          repoCount: 0,
          lastSyncedAt: nowIso,
          hint: `No GitHub App installation found for @${targetLogin}. Install devguard-agent on your personal account or organization.`,
        },
      };
    }

    return {
      syncedInstallations,
      syncedRepos: allRepoIds.length,
      repoIds: allRepoIds,
      syncStatus: {
        state: 'synced',
        installationCount: syncedInstallations,
        repoCount: allRepoIds.length,
        lastSyncedAt: nowIso,
      },
    };
  } catch (err) {
    logger.warn('Failed to reconcile GitHub App installations from GitHub API', {
      module: 'github-sync',
      githubLogin,
      error: err instanceof Error ? err.message : String(err),
      databaseCode: err instanceof DatabasePersistenceError ? err.databaseCode : undefined,
      databaseOperation: err instanceof DatabasePersistenceError ? err.operation : undefined,
    });
    const isDatabaseError = err instanceof DatabasePersistenceError;
    const dbDetail =
      isDatabaseError && err.databaseMessage
        ? ` (${err.databaseCode ? `${err.databaseCode}: ` : ''}${err.databaseMessage})`
        : '';
    return {
      syncedInstallations: 0,
      syncedRepos: 0,
      repoIds: [],
      syncStatus: {
        state: isDatabaseError ? 'database_error' : 'github_api_error',
        installationCount: isDatabaseError ? matchedInstallations : 0,
        repoCount: 0,
        lastSyncedAt: nowIso,
        errorCode: isDatabaseError ? err.databaseCode : undefined,
        hint: isDatabaseError
          ? `GitHub access was confirmed, but Supabase did not persist the ${err.operation}${dbDetail}. Run migration 0006_consolidate_sync_and_rls.sql and verify SUPABASE_SERVICE_ROLE_KEY.`
          : 'Could not reach GitHub App API. Verify GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY formatting on the server.',
      },
    };
  }
}
