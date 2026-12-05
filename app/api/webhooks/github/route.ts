import { NextRequest, NextResponse } from 'next/server';
import { invalidateInstallationTokenCache, verifyGitHubWebhook } from '@/lib/github/client';
import { syncInstallationReposById } from '@/lib/github/sync';
import {
  cancelInFlightRunsForPr,
  cancelInFlightRunsForRepos,
  createReviewRunOnConflictDoNothing,
  deactivateReposByInstallation,
  deactivateReposByNames,
  ensureRepoForInstallation,
  findRepoByFullName,
  getInstallationByGithubId,
  recordWebhookDelivery,
  releaseWebhookDelivery,
  renameOrTransferRepo,
  updateInstallationStatus,
  upsertInstallation,
  upsertRepoForInstallation,
} from '@/lib/db/supabase';
import { enqueueReviewJob } from '@/lib/queue/qstash';
import { logger } from '@/lib/observability/logger';
import { extractCorrelationId } from '@/lib/resilience/fetch-with-retry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_WEBHOOK_PAYLOAD_BYTES = 5 * 1024 * 1024; // 5MB payload limit

const REVIEWABLE_PR_ACTIONS = new Set(['opened', 'synchronize', 'reopened', 'ready_for_review']);

export async function POST(req: NextRequest) {
  const correlationId = extractCorrelationId(req.headers);

  try {
    const rawBody = await req.text();

    // 1. Enforce Maximum Payload Size (5MB)
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_WEBHOOK_PAYLOAD_BYTES) {
      logger.warn('Rejected GitHub webhook exceeding max payload size limit (5MB)', {
        module: 'webhook-handler',
        action: 'check-payload-size',
        size: Buffer.byteLength(rawBody, 'utf8'),
        correlationId,
      });
      return NextResponse.json({ error: 'Payload too large (max 5MB)' }, { status: 413 });
    }

    const signature = req.headers.get('x-hub-signature-256');
    const eventType = req.headers.get('x-github-event') || '';
    const deliveryId = req.headers.get('x-github-delivery');

    // 2. Reject Missing or Invalid Signature Header (401)
    if (!signature) {
      logger.warn('Rejected GitHub webhook missing x-hub-signature-256 header', {
        module: 'webhook-handler',
        action: 'verify-signature',
        eventType,
        correlationId,
      });
      return NextResponse.json({ error: 'Missing x-hub-signature-256 header' }, { status: 401 });
    }

    const isValid = await verifyGitHubWebhook(rawBody, signature);
    if (!isValid) {
      logger.warn('Rejected GitHub webhook due to invalid HMAC-SHA256 signature', {
        module: 'webhook-handler',
        action: 'verify-signature',
        eventType,
        correlationId,
      });
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    // 3. Reject Missing Delivery ID (400)
    if (!deliveryId) {
      logger.warn('Rejected GitHub webhook missing x-github-delivery header', {
        module: 'webhook-handler',
        action: 'verify-delivery',
        eventType,
        correlationId,
      });
      return NextResponse.json({ error: 'Missing x-github-delivery header' }, { status: 400 });
    }

    const payload = JSON.parse(rawBody) as Record<string, unknown>;
    const action = typeof payload.action === 'string' ? payload.action : '';

    // 4. Delivery ID Replay Prevention (idempotent across all event types)
    const isNewDelivery = await recordWebhookDelivery(deliveryId, eventType);
    if (!isNewDelivery) {
      logger.info('Duplicate webhook delivery ignored (replay prevention)', {
        module: 'webhook-handler',
        action: 'replay-dedupe',
        deliveryId,
        correlationId,
      });
      return NextResponse.json(
        { message: 'Duplicate webhook delivery ignored (replay prevention)' },
        { status: 200 }
      );
    }

    try {
      // 5. Lifecycle Event Dispatch. Release the delivery reservation on a
      // failed handler so GitHub's retry can execute instead of being discarded.
      if (eventType === 'installation') {
        return await handleInstallationEvent(payload, action, correlationId);
      }

      if (eventType === 'installation_repositories') {
        return await handleInstallationRepositoriesEvent(payload, action, correlationId);
      }

      if (eventType === 'repository') {
        return await handleRepositoryEvent(payload, action, correlationId);
      }

      if (eventType === 'github_app_authorization') {
        return await handleAuthorizationEvent(payload, action, correlationId);
      }

      if (eventType !== 'pull_request') {
        logger.info('Ignored unsupported GitHub webhook event type', {
          module: 'webhook-handler',
          action: 'unsupported-event',
          eventType,
          correlationId,
        });
        return NextResponse.json({ message: `Event ${eventType} ignored` }, { status: 202 });
      }

      return await handlePullRequestEvent(payload, action, correlationId);
    } catch (handlerError) {
      await releaseWebhookDelivery(deliveryId);
      throw handlerError;
    }
  } catch (err: unknown) {
    logger.error('Unhandled exception in GitHub webhook handler', err, {
      module: 'webhook-handler',
      action: 'process-request',
      correlationId,
    });
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handleInstallationEvent(
  payload: Record<string, unknown>,
  action: string,
  correlationId: string
) {
  const inst = payload.installation as { id?: number; account?: { login?: string } } | undefined;
  const installationId = inst?.id;
  if (!installationId) {
    return NextResponse.json({ message: 'Missing installation id' }, { status: 400 });
  }
  const accountLogin = inst?.account?.login || 'unknown';
  const instKey = String(installationId);

  if (action === 'created') {
    await upsertInstallation({ githubInstallationId: instKey, accountLogin, status: 'active' });
    const repos = Array.isArray(payload.repositories)
      ? (payload.repositories as Array<{ id?: number; full_name?: string }>)
      : [];
    if (repos.length > 0) {
      for (const r of repos) {
        if (r.full_name) {
          await upsertRepoForInstallation({
            githubInstallationId: instKey,
            accountLogin,
            fullName: r.full_name,
            githubRepoId: r.id,
            isActive: true,
          });
        }
      }
    } else {
      // When "All repositories" is selected or repositories list is omitted, fetch via App API
      await syncInstallationReposById(installationId, accountLogin);
    }
    return NextResponse.json({ status: 'ok', event: 'installation.created', installationId }, { status: 200 });
  }

  if (action === 'deleted') {
    invalidateInstallationTokenCache(installationId);
    await updateInstallationStatus(instKey, 'deleted');
    const deactivatedIds = await deactivateReposByInstallation(instKey);
    await cancelInFlightRunsForRepos(deactivatedIds, 'GitHub App installation deleted.');
    return NextResponse.json({ status: 'ok', event: 'installation.deleted', installationId }, { status: 200 });
  }

  if (action === 'suspend') {
    invalidateInstallationTokenCache(installationId);
    await updateInstallationStatus(instKey, 'suspended');
    logger.info('Installation suspended; token cache invalidated', {
      module: 'webhook-handler',
      installationId,
      correlationId,
    });
    return NextResponse.json({ status: 'ok', event: 'installation.suspend', installationId }, { status: 200 });
  }

  if (action === 'unsuspend') {
    invalidateInstallationTokenCache(installationId);
    await updateInstallationStatus(instKey, 'active');
    return NextResponse.json({ status: 'ok', event: 'installation.unsuspend', installationId }, { status: 200 });
  }

  return NextResponse.json({ message: `Installation action ${action} ignored` }, { status: 202 });
}

async function handleInstallationRepositoriesEvent(
  payload: Record<string, unknown>,
  action: string,
  correlationId: string
) {
  const inst = payload.installation as { id?: number; account?: { login?: string } } | undefined;
  const installationId = inst?.id;
  if (!installationId) {
    return NextResponse.json({ message: 'Missing installation id' }, { status: 400 });
  }
  const accountLogin = inst?.account?.login || 'unknown';
  const instKey = String(installationId);

  if (action === 'added') {
    const added = Array.isArray(payload.repositories_added)
      ? (payload.repositories_added as Array<{ id?: number; full_name?: string }>)
      : [];
    for (const r of added) {
      if (r.full_name) {
        await upsertRepoForInstallation({
          githubInstallationId: instKey,
          accountLogin,
          fullName: r.full_name,
          githubRepoId: r.id,
          isActive: true,
        });
      }
    }
    return NextResponse.json({ status: 'ok', event: 'installation_repositories.added', count: added.length }, { status: 200 });
  }

  if (action === 'removed') {
    const removed = Array.isArray(payload.repositories_removed)
      ? (payload.repositories_removed as Array<{ id?: number; full_name?: string }>)
      : [];
    const names = removed.map((r) => r.full_name).filter((n): n is string => Boolean(n));
    const deactivatedIds = await deactivateReposByNames(instKey, names);
    await cancelInFlightRunsForRepos(deactivatedIds, 'Repository removed from GitHub App installation.');
    logger.info('Repositories removed from installation', {
      module: 'webhook-handler',
      installationId,
      removedCount: names.length,
      correlationId,
    });
    return NextResponse.json({ status: 'ok', event: 'installation_repositories.removed', count: names.length }, { status: 200 });
  }

  return NextResponse.json({ message: `installation_repositories action ${action} ignored` }, { status: 202 });
}

async function handleRepositoryEvent(
  payload: Record<string, unknown>,
  action: string,
  correlationId: string
) {
  const repo = payload.repository as { id?: number; full_name?: string; owner?: { login?: string } } | undefined;
  const inst = payload.installation as { id?: number; account?: { login?: string } } | undefined;
  const changes = payload.changes as {
    repository?: { name?: { from?: string } };
    owner?: { from?: { user?: { login?: string }; organization?: { login?: string } } };
  } | undefined;

  if (!repo?.full_name) {
    return NextResponse.json({ message: 'Missing repository full_name' }, { status: 400 });
  }

  const [newOwner] = repo.full_name.split('/');

  if (action === 'renamed') {
    const oldName = changes?.repository?.name?.from;
    const oldFullName = oldName ? `${newOwner}/${oldName}` : repo.full_name;
    await renameOrTransferRepo({
      oldFullName,
      newFullName: repo.full_name,
      githubRepoId: repo.id,
    });
    return NextResponse.json({ status: 'ok', event: 'repository.renamed', fullName: repo.full_name }, { status: 200 });
  }

  if (action === 'transferred') {
    if (inst?.id) invalidateInstallationTokenCache(inst.id);
    const oldOwner =
      changes?.owner?.from?.user?.login ||
      changes?.owner?.from?.organization?.login ||
      newOwner;
    const repoName = repo.full_name.split('/')[1] || '';
    const oldFullName = `${oldOwner}/${repoName}`;
    await renameOrTransferRepo({
      oldFullName,
      newFullName: repo.full_name,
      githubRepoId: repo.id,
      newGithubInstallationId: inst?.id ? String(inst.id) : undefined,
      newAccountLogin: inst?.account?.login || newOwner,
    });
    logger.info('Repository transferred', {
      module: 'webhook-handler',
      oldFullName,
      newFullName: repo.full_name,
      correlationId,
    });
    return NextResponse.json({ status: 'ok', event: 'repository.transferred', fullName: repo.full_name }, { status: 200 });
  }

  return NextResponse.json({ message: `Repository action ${action} ignored` }, { status: 202 });
}

async function handleAuthorizationEvent(
  payload: Record<string, unknown>,
  action: string,
  correlationId: string
) {
  if (action === 'revoked') {
    // Clear cached installation tokens to ensure no stale credentials remain in memory
    invalidateInstallationTokenCache();
    const sender = payload.sender as { login?: string } | undefined;
    logger.warn('GitHub App authorization revoked; cleared token cache', {
      module: 'webhook-handler',
      sender: sender?.login || 'unknown',
      correlationId,
    });
    return NextResponse.json({ status: 'ok', event: 'github_app_authorization.revoked' }, { status: 200 });
  }
  return NextResponse.json({ message: `Authorization action ${action} ignored` }, { status: 202 });
}

async function handlePullRequestEvent(
  payload: Record<string, unknown>,
  action: string,
  correlationId: string
) {
  const pr = payload.pull_request as {
    number: number;
    title?: string;
    head: { sha: string };
    base?: { ref?: string };
    user?: { login?: string };
  } | undefined;
  const repo = payload.repository as {
    id?: number;
    full_name: string;
    default_branch?: string;
    owner?: { login?: string };
  } | undefined;
  const installationId = (payload.installation as { id?: number } | undefined)?.id;

  if (!pr || !repo) {
    return NextResponse.json({ message: 'Malformed pull_request event ignored' }, { status: 200 });
  }

  // Handle PR closed: cancel all in-flight runs for this PR
  if (action === 'closed') {
    const storedRepo = await findRepoByFullName(repo.full_name);
    const cancelledIds = storedRepo
      ? await cancelInFlightRunsForPr(storedRepo.id, pr.number, 'Pull request closed before review completed.')
      : [];
    return NextResponse.json(
      { status: 'ok', event: 'pull_request.closed', cancelledRuns: cancelledIds.length },
      { status: 200 }
    );
  }

  if (!action || !REVIEWABLE_PR_ACTIONS.has(action)) {
    logger.info('Ignored unsupported pull_request action', {
      module: 'webhook-handler',
      action: 'unsupported-action',
      actionName: action,
      correlationId,
    });
    return NextResponse.json({ message: `Pull request action ${action || 'none'} ignored` }, { status: 202 });
  }

  if (!installationId) {
    return NextResponse.json({ message: 'Missing GitHub installation id' }, { status: 200 });
  }

  // Reject/skip if installation is suspended or deleted
  const existingInst = await getInstallationByGithubId(String(installationId));
  if (existingInst?.status === 'suspended' || existingInst?.status === 'deleted') {
    logger.info('Skipping PR review because installation is not active', {
      module: 'webhook-handler',
      installationId,
      status: existingInst.status,
      correlationId,
    });
    return NextResponse.json(
      { message: `Installation is ${existingInst.status}; review skipped` },
      { status: 202 }
    );
  }

  const storedRepo = await ensureRepoForInstallation({
    githubInstallationId: String(installationId),
    accountLogin: repo.owner?.login ?? repo.full_name.split('/')[0],
    fullName: repo.full_name,
    githubRepoId: repo.id,
    defaultBranch: repo.default_branch || 'main',
    isActive: true,
  });

  // On synchronize, cancel any older in-flight runs for this PR (different commit SHA)
  if (action === 'synchronize') {
    await cancelInFlightRunsForPr(
      storedRepo.id,
      pr.number,
      `Superseded by newer commit ${pr.head.sha.substring(0, 7)}.`,
      pr.head.sha
    );
  }

  const { created, reviewRun } = await createReviewRunOnConflictDoNothing({
    repo_id: storedRepo.id,
    pr_number: pr.number,
    pr_title: pr.title || '',
    pr_author: pr.user?.login || 'unknown',
    commit_sha: pr.head.sha,
    status: 'queued',
    correlation_id: correlationId,
  });

  if (!created) {
    logger.info('Duplicate webhook event detected — skipping review execution (idempotent)', {
      module: 'webhook-handler',
      action: 'idempotency-dedupe',
      repoFullName: repo.full_name,
      prNumber: pr.number,
      commitSha: pr.head.sha.substring(0, 7),
      existingRunId: reviewRun.id,
      correlationId,
    });
    return NextResponse.json(
      {
        message: 'Duplicate event ignored (idempotent)',
        reviewRunId: reviewRun.id,
        status: 'duplicate',
      },
      { status: 200 }
    );
  }

  await enqueueReviewJob({
    reviewRunId: reviewRun.id,
    installationId,
    repoFullName: repo.full_name,
    prNumber: pr.number,
    commitSha: pr.head.sha,
    prTitle: pr.title || '',
    prAuthor: pr.user?.login || 'unknown',
    correlationId,
    attempt: 1,
    baseRef: pr.base?.ref || repo.default_branch || 'main',
    defaultBranch: repo.default_branch || 'main',
  });

  return NextResponse.json(
    {
      status: 'accepted',
      message: 'Webhook received and review job enqueued.',
      reviewRunId: reviewRun.id,
    },
    { status: 202 }
  );
}
