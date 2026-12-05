import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, requireUser, UnauthorizedError, ForbiddenError } from '@/lib/security/auth';
import { syncGitHubInstallationsForUser } from '@/lib/github/sync';

export async function POST(req: NextRequest) {
  try {
    await requireUser(req);
    const auth = await authenticateRequest(req);

    if (!auth.user?.githubLogin) {
      return NextResponse.json(
        {
          error: 'Verified GitHub login is required to synchronize installations.',
        },
        { status: 400 }
      );
    }

    const result = await syncGitHubInstallationsForUser(auth.user.githubLogin);
    if (result.syncStatus.state === 'database_error') {
      return NextResponse.json(
        { error: result.syncStatus.hint, ...result },
        { status: 503 }
      );
    }
    return NextResponse.json({
      status: result.syncStatus.state === 'synced' ? 'ok' : 'degraded',
      ...result,
    });
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'GitHub sync failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
