import { NextRequest, NextResponse } from 'next/server';
import { getDashboardData } from '@/lib/db/supabase';
import { authenticateRequest, requireUser, UnauthorizedError, ForbiddenError } from '@/lib/security/auth';
import { syncGitHubInstallationsForUser } from '@/lib/github/sync';

export async function GET(req: NextRequest) {
  try {
    // Single authorization layer: require user session
    await requireUser(req);
    const auth = await authenticateRequest(req);

    const forceSync = req.nextUrl?.searchParams?.get('sync') === '1';
    let accessibleRepoIds = auth.accessibleRepoIds ?? [];

    // Reconcile existing GitHub App installations when DB has 0 repos or explicit refresh requested
    if (auth.user?.githubLogin && (accessibleRepoIds.length === 0 || forceSync)) {
      const syncRes = await syncGitHubInstallationsForUser(auth.user.githubLogin);
      if (syncRes.repoIds.length > 0) {
        accessibleRepoIds = Array.from(new Set([...accessibleRepoIds, ...syncRes.repoIds]));
      }
    }

    // Authorized user gets access only to their verified repositories
    const data = await getDashboardData(accessibleRepoIds);
    return NextResponse.json(data);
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
