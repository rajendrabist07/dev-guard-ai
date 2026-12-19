import {
  computeFindingFingerprint,
  fetchPullRequestDetails,
  getOctokitClient,
  postGitHubReviewComment,
  PullRequestDetails,
  reportFailOpenCheckRun,
} from '@/lib/github/client';
import {
  completeReviewChunkAtomic,
  getReviewChunks,
  getReviewRunById,
  initReviewChunks,
  saveFindings,
  transitionReviewRunState,
} from '@/lib/db/supabase';
import { NewFinding } from '@/lib/db/types';
import { runAgentOrchestrator } from '@/lib/agent/orchestrator';
import { synthesizeReviewWithLLM } from '@/lib/agent/llm';
import { MODELS } from '@/lib/config/models';
import {
  applyDevGuardConfigToFindings,
  DEFAULT_DEVGUARD_CONFIG,
  DevGuardConfig,
  fetchDevGuardConfigFromBaseBranch,
} from '@/lib/config/devguard-config';
import { checkAndConsumeInstallationLLMBudget } from '@/lib/security/budget';
import { logger } from '@/lib/observability/logger';
import { enqueueReviewChunkJob, ReviewJobPayload } from '@/lib/queue/qstash';
import { getIngestedCiData } from '@/lib/ingest/store';

export const CHUNK_SIZE = 15;

export function splitIntoChunks<T>(items: T[], size: number = CHUNK_SIZE): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function buildSubsetDiff(
  chunkFiles: string[],
  filePatches: Map<string, string>,
  fallbackDiff: string
): string {
  if (filePatches.size === 0) return fallbackDiff;
  return chunkFiles
    .map((f) => `--- a/${f}\n+++ b/${f}\n${filePatches.get(f) || 'No patch available'}`)
    .join('\n\n');
}

export async function executeReviewJob(payload: ReviewJobPayload): Promise<{
  success: boolean;
  reviewRunId: string;
  findingsCount: number;
  durationMs: number;
  fanOut?: boolean;
  totalChunks?: number;
  status?: string;
}> {
  if (payload.chunkIndex !== undefined && Array.isArray(payload.chunkFiles)) {
    return executeReviewChunkJob(
      payload as ReviewJobPayload & { chunkIndex: number; chunkFiles: string[] }
    );
  }

  const startTime = Date.now();
  const {
    reviewRunId,
    installationId,
    repoFullName,
    prNumber,
    commitSha,
    prTitle,
    correlationId,
    attempt = 1,
    baseRef,
    defaultBranch,
  } = payload;

  logger.info('Starting review job execution pipeline', {
    module: 'review-pipeline',
    action: 'start-execution',
    reviewRunId,
    repoFullName,
    prNumber,
    commitSha: commitSha.substring(0, 7),
    attempt,
    correlationId,
  });

  // 1. Idempotency Check & State Machine Transition: queued -> running
  const transition = await transitionReviewRunState(reviewRunId, 'running', {
    startedAt: new Date().toISOString(),
    attempt,
    correlationId,
  });

  if (!transition.success) {
    const existing = await getReviewRunById(reviewRunId);
    if (existing?.run?.status === 'completed' || existing?.run?.status === 'completed_partial') {
      return {
        success: true,
        reviewRunId,
        findingsCount: existing.findings.length,
        durationMs: 0,
        status: existing.run.status,
      };
    }

    if (
      existing?.run?.status === 'failed' ||
      existing?.run?.status === 'timed_out' ||
      existing?.run?.status === 'cancelled'
    ) {
      return {
        success: false,
        reviewRunId,
        findingsCount: 0,
        durationMs: 0,
        status: existing.run.status,
      };
    }

    throw new Error(transition.reason || 'Failed to transition review run state to running.');
  }

  try {
    const octokit = await getOctokitClient(installationId);
    const [owner = '', repoName = ''] = repoFullName.split('/');
    if (!owner || !repoName) {
      throw new Error(`Invalid repository full name format: ${repoFullName}`);
    }

    // 2. Fetch .devguard.yml strictly from BASE/default branch (NEVER from PR head)
    const targetBaseRef = baseRef || defaultBranch || 'main';
    const { config } = await fetchDevGuardConfigFromBaseBranch(octokit, owner, repoName, targetBaseRef);

    // 3. Fetch live PR details (paginated, security-prioritized, capped by config.max_files)
    const prDetails = await fetchPullRequestDetails(
      octokit,
      owner,
      repoName,
      prNumber,
      commitSha,
      config.max_files
    );

    // 4. Large-PR Fan-out if files exceed CHUNK_SIZE
    if (prDetails.files.length > CHUNK_SIZE) {
      const chunks = splitIntoChunks(prDetails.files, CHUNK_SIZE);
      await initReviewChunks(
        reviewRunId,
        chunks,
        prDetails.truncation.analyzedFilePaths ?? [],
        prDetails.truncation.skippedFilePaths ?? []
      );

      for (let i = 0; i < chunks.length; i++) {
        await enqueueReviewChunkJob({
          ...payload,
          chunkIndex: i,
          chunkFiles: chunks[i],
        });
      }

      logger.info('Fanned out large PR into parallel QStash chunks', {
        module: 'review-pipeline',
        action: 'fan-out',
        reviewRunId,
        totalFiles: prDetails.files.length,
        totalChunks: chunks.length,
        correlationId,
      });

      return {
        success: true,
        reviewRunId,
        findingsCount: 0,
        durationMs: Date.now() - startTime,
        fanOut: true,
        totalChunks: chunks.length,
        status: 'running',
      };
    }

    // 5. Small PR Single-Pass Execution
    const result = await runAgentOrchestrator(prDetails.diff, prDetails.files, reviewRunId, undefined, {
      lockfileContent: prDetails.lockfileContent,
      lockfileFilename: prDetails.lockfileFilename,
      fullFiles: prDetails.fullFiles,
      correlationId,
    });

    const finalResult = await finalizeReviewRun({
      octokit,
      owner,
      repoName,
      repoId: transition.run?.repo_id,
      reviewRunId,
      installationId,
      repoFullName,
      prNumber,
      commitSha,
      prTitle: prTitle || 'Pull Request Review',
      prDetails,
      rawFindings: result.findings,
      toolCallsCount: result.toolCallsCount,
      agentTrace: result.trace,
      config,
      failedChunksCount: 0,
      failedFiles: [],
      precomputedSummary: result.summary,
      precomputedProvider: result.providerUsed,
      precomputedFallbackReason: result.fallbackReason,
      correlationId,
      startTime,
    });

    return finalResult;
  } catch (err: unknown) {
    const durationMs = Date.now() - startTime;
    const errorMessage = err instanceof Error ? err.message : 'Review execution failed.';

    await transitionReviewRunState(reviewRunId, 'failed', {
      finishedAt: new Date().toISOString(),
      errorCode: 'EXECUTION_FAILURE',
      errorMessage,
      correlationId,
    });

    await reportFailOpenCheckRun(installationId, repoFullName, commitSha, errorMessage);

    logger.error('Review job pipeline execution failed', err, {
      module: 'review-pipeline',
      action: 'execution-failure',
      reviewRunId,
      attempt,
      durationMs,
      correlationId,
    });

    throw err;
  }
}

export async function executeReviewChunkJob(
  payload: ReviewJobPayload & { chunkIndex: number; chunkFiles: string[] }
): Promise<{
  success: boolean;
  reviewRunId: string;
  findingsCount: number;
  durationMs: number;
  status?: string;
}> {
  const startTime = Date.now();
  const {
    reviewRunId,
    installationId,
    repoFullName,
    prNumber,
    commitSha,
    prTitle,
    correlationId,
    chunkIndex,
    chunkFiles,
    baseRef,
    defaultBranch,
  } = payload;

  // Check if run was cancelled before starting chunk
  const existing = await getReviewRunById(reviewRunId);
  if (existing?.run?.status === 'cancelled' || existing?.run?.status === 'timed_out') {
    return {
      success: false,
      reviewRunId,
      findingsCount: 0,
      durationMs: 0,
      status: existing.run.status,
    };
  }

  const [owner = '', repoName = ''] = repoFullName.split('/');
  const octokit = await getOctokitClient(installationId);
  let chunkFindings: NewFinding[] = [];
  let chunkStatus: 'completed' | 'failed' = 'completed';
  let chunkError: string | undefined;
  let prDetails: PullRequestDetails | null = null;
  let config: DevGuardConfig = DEFAULT_DEVGUARD_CONFIG;

  try {
    const targetBaseRef = baseRef || defaultBranch || 'main';
    const configRes = await fetchDevGuardConfigFromBaseBranch(octokit, owner, repoName, targetBaseRef);
    config = configRes.config;

    prDetails = await fetchPullRequestDetails(
      octokit,
      owner,
      repoName,
      prNumber,
      commitSha,
      config.max_files
    );

    const chunkDiff = buildSubsetDiff(chunkFiles, prDetails.filePatches ?? new Map(), prDetails.diff);
    const chunkFullFiles = new Map<string, string>();
    for (const f of chunkFiles) {
      const content = prDetails.fullFiles.get(f);
      if (content !== undefined) chunkFullFiles.set(f, content);
    }

    const result = await runAgentOrchestrator(chunkDiff, chunkFiles, reviewRunId, undefined, {
      lockfileContent: prDetails.lockfileContent,
      lockfileFilename: prDetails.lockfileFilename,
      fullFiles: chunkFullFiles,
      correlationId,
    });
    chunkFindings = result.findings;
  } catch (err: unknown) {
    chunkStatus = 'failed';
    chunkError = err instanceof Error ? err.message : 'Chunk execution failed';
    logger.error('Chunk execution failed', err, {
      module: 'review-pipeline',
      reviewRunId,
      chunkIndex,
      correlationId,
    });
  }

  const atomic = await completeReviewChunkAtomic(
    reviewRunId,
    chunkIndex,
    chunkStatus,
    chunkFindings,
    chunkError
  );

  if (!atomic.shouldReduce) {
    return {
      success: chunkStatus === 'completed',
      reviewRunId,
      findingsCount: chunkFindings.length,
      durationMs: Date.now() - startTime,
      status: 'running',
    };
  }

  // Last chunk finished — reduce all chunk results into one final review
  const allChunks = await getReviewChunks(reviewRunId);
  const aggregatedFindings: NewFinding[] = [];
  const failedFiles: string[] = [];

  for (const ch of allChunks) {
    if (ch.status === 'completed') {
      aggregatedFindings.push(...(ch.findings || []));
    } else if (ch.status === 'failed') {
      failedFiles.push(...(ch.files || []));
    }
  }

  if (!prDetails) {
    prDetails = await fetchPullRequestDetails(
      octokit,
      owner,
      repoName,
      prNumber,
      commitSha,
      config.max_files
    );
  }

  return await finalizeReviewRun({
    octokit,
    owner,
    repoName,
    repoId: existing?.run?.repo_id,
    reviewRunId,
    installationId,
    repoFullName,
    prNumber,
    commitSha,
    prTitle: prTitle || 'Pull Request Review',
    prDetails,
    rawFindings: aggregatedFindings,
    toolCallsCount: allChunks.length,
    agentTrace: [],
    config,
    failedChunksCount: atomic.failedChunks,
    failedFiles,
    correlationId,
    startTime,
  });
}

async function finalizeReviewRun(params: {
  octokit: Awaited<ReturnType<typeof getOctokitClient>>;
  owner: string;
  repoName: string;
  repoId?: string;
  reviewRunId: string;
  installationId: number;
  repoFullName: string;
  prNumber: number;
  commitSha: string;
  prTitle: string;
  prDetails: PullRequestDetails;
  rawFindings: NewFinding[];
  toolCallsCount: number;
  agentTrace: Array<{ step: number; tool: string; input: Record<string, unknown>; output: Record<string, unknown>; timestamp: string }>;
  config: DevGuardConfig;
  failedChunksCount: number;
  failedFiles: string[];
  precomputedSummary?: string;
  precomputedProvider?: string;
  precomputedFallbackReason?: string;
  correlationId: string;
  startTime: number;
}) {
  const {
    octokit,
    owner,
    repoName,
    repoId,
    reviewRunId,
    installationId,
    repoFullName,
    prNumber,
    commitSha,
    prTitle,
    prDetails,
    rawFindings,
    toolCallsCount,
    agentTrace,
    config,
    failedChunksCount,
    failedFiles,
    precomputedSummary,
    precomputedProvider,
    precomputedFallbackReason,
    correlationId,
    startTime,
  } = params;

  // 1. Ingest and merge external CI findings if present
  const ciData = await getIngestedCiData(repoFullName, commitSha);
  let testNotice = 'tests: not executed — install devguard-action to enable';
  const mergedFindings: NewFinding[] = [...rawFindings];

  if (ciData) {
    if (ciData.tests) {
      testNotice = ciData.tests.passed
        ? `tests: executed (${ciData.tests.command} passed in ${ciData.tests.durationMs}ms)`
        : `tests: executed (${ciData.tests.command} failed with exit code ${ciData.tests.exitCode})`;
    }

    for (const f of ciData.findings) {
      const existingIdx = mergedFindings.findIndex(
        (m) => m.file_path === f.file && Math.abs(m.line - f.line) <= 1
      );

      if (existingIdx !== -1) {
        const existing = mergedFindings[existingIdx];
        const sources = new Set(existing.corroboration_sources || [existing.tool_source || 'runLinter']);
        sources.add(f.source);
        mergedFindings[existingIdx] = {
          ...existing,
          confidence: 'high',
          corroboration_sources: Array.from(sources),
        };
      } else {
        mergedFindings.push({
          review_run_id: reviewRunId,
          file_path: f.file,
          line: f.line,
          message: f.message,
          severity: f.severity,
          suggested_fix: f.suggestedFix || null,
          tool_source: f.source,
          corroboration_sources: [f.source],
          confidence: 'high',
        });
      }
    }
  }

  // 2. Compute fingerprints & apply .devguard.yml (never suppressing criticals)
  const fingerprinted = mergedFindings.map((f) => {
    const fileContent = prDetails.fullFiles.get(f.file_path);
    const lineText = fileContent ? fileContent.split('\n')[Math.max(0, f.line - 1)] : undefined;
    return {
      ...f,
      fingerprint: f.fingerprint || computeFindingFingerprint(f, lineText),
    };
  });

  const { activeFindings, suppressedCount } = applyDevGuardConfigToFindings(fingerprinted, config);

  // 3. Check daily per-installation LLM budget & synthesize summary
  let summaryText = precomputedSummary || '';
  let providerUsed = precomputedProvider || MODELS.DETERMINISTIC.providerLabel;
  let fallbackReason = precomputedFallbackReason;

  if (!config.llm_enabled) {
    fallbackReason = 'LLM synthesis disabled by .devguard.yml; using deterministic engine';
    providerUsed = MODELS.DETERMINISTIC.providerLabel;
  } else {
    const budget = await checkAndConsumeInstallationLLMBudget(installationId);
    if (!budget.allowed) {
      fallbackReason = `Daily per-installation LLM budget exceeded (${budget.used}/${budget.limit}); degraded to deterministic engine`;
      providerUsed = MODELS.DETERMINISTIC.providerLabel;
      summaryText = '';
    } else if (!summaryText) {
      const synth = await synthesizeReviewWithLLM({
        prTitle,
        diffSummary: `Analyzed ${prDetails.files.length} file(s); ${activeFindings.length} finding(s) detected.`,
        untrustedDiff: prDetails.diff.slice(0, 12000),
        toolOutputs: [
          {
            tool: 'deterministic_pipeline',
            summary: `${activeFindings.length} finding(s) across ${prDetails.files.length} file(s)`,
            findingsCount: activeFindings.length,
          },
        ],
        availableFindings: activeFindings.map((f, idx) => ({
          id: f.fingerprint || `finding-${idx}`,
          severity: f.severity,
          message: f.message,
          filePath: f.file_path,
          line: f.line,
          toolSource: f.tool_source || undefined,
        })),
      });
      summaryText = synth.summary;
      providerUsed = synth.provider;
      fallbackReason = synth.fallbackReason;
    }
  }

  if (!summaryText) {
    const crit = activeFindings.filter((f) => f.severity === 'critical').length;
    const warn = activeFindings.filter((f) => f.severity === 'warning').length;
    summaryText = `### Deterministic Security Review Summary\n- Analyzed ${prDetails.files.length} file(s)\n- Found ${activeFindings.length} issue(s) (${crit} critical, ${warn} warning).`;
  }

  const isPartial = failedChunksCount > 0 || prDetails.truncation.isTruncated;

  // 4. Post Check Run + Upsert single summary PR comment + Deduplicated inline comments
  await postGitHubReviewComment(
    octokit,
    owner,
    repoName,
    prNumber,
    commitSha,
    activeFindings,
    summaryText,
    prDetails.diff,
    prDetails.truncation,
    testNotice,
    {
      repoId,
      suppressedCount,
      isPartial,
      failedFiles,
      fullFiles: prDetails.fullFiles,
    }
  );

  // 5. Persist Findings & Transition State
  await saveFindings(activeFindings);

  const finalStatus = isPartial ? 'completed_partial' : 'completed';
  await transitionReviewRunState(reviewRunId, finalStatus, {
    finishedAt: new Date().toISOString(),
    toolCallsCount,
    agentTrace,
    providerUsed,
    fallbackReason: fallbackReason ?? null,
    analyzedFiles: prDetails.truncation.analyzedFilePaths ?? [],
    skippedFiles: [...(prDetails.truncation.skippedFilePaths ?? []), ...failedFiles],
    suppressedCount,
    correlationId,
  });

  const durationMs = Date.now() - startTime;
  logger.info('Review job pipeline completed', {
    module: 'review-pipeline',
    action: 'execution-completed',
    reviewRunId,
    status: finalStatus,
    findingsCount: activeFindings.length,
    suppressedCount,
    durationMs,
    correlationId,
  });

  return {
    success: true,
    reviewRunId,
    findingsCount: activeFindings.length,
    durationMs,
    status: finalStatus,
  };
}
