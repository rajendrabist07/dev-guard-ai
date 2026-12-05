import { NextRequest, NextResponse } from 'next/server';
import { getDashboardData } from '@/lib/db/supabase';
import { authenticateRequest, requireUser, UnauthorizedError, ForbiddenError } from '@/lib/security/auth';
import { syncGitHubInstallationsForUser } from '@/lib/github/sync';
import { DashboardSyncStatus } from '@/lib/db/types';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest) {
  try {
    await requireUser(req);
    const auth = await authenticateRequest(req);

    const forceSync = req.nextUrl?.searchParams?.get('sync') === '1';
    let accessibleRepoIds = auth.accessibleRepoIds ?? [];
    let syncStatus: DashboardSyncStatus | undefined;

    if (auth.user?.githubLogin && (accessibleRepoIds.length === 0 || forceSync)) {
      const syncRes = await syncGitHubInstallationsForUser(auth.user.githubLogin);
      syncStatus = syncRes.syncStatus;
      if (syncRes.repoIds.length > 0) {
        accessibleRepoIds = Array.from(new Set([...accessibleRepoIds, ...syncRes.repoIds]));
      }
    } else if (accessibleRepoIds.length > 0) {
      syncStatus = {
        state: 'synced',
        installationCount: auth.accessibleInstallationIds?.length ?? 1,
        repoCount: accessibleRepoIds.length,
        lastSyncedAt: new Date().toISOString(),
      };
    }

    // Supabase `repos.id` is UUID. Never forward synthetic or malformed IDs to
    // PostgREST; that turns a recoverable sync problem into a PostgreSQL cast error.
    const validRepoIds = accessibleRepoIds.filter((id) => UUID_PATTERN.test(id));
    if (validRepoIds.length !== accessibleRepoIds.length) {
      syncStatus = {
        state: 'database_error',
        installationCount: syncStatus?.installationCount ?? auth.accessibleInstallationIds?.length ?? 0,
        repoCount: validRepoIds.length,
        lastSyncedAt: new Date().toISOString(),
        hint: 'Repository sync returned an invalid database identifier. Invalid IDs were ignored; verify Supabase persistence and rerun sync.',
      };
    }

    const data = await getDashboardData(validRepoIds);
    return NextResponse.json({
      ...data,
      syncStatus,
    });
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Dashboard data could not be loaded.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
