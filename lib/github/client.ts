import crypto from 'crypto';
import { Octokit } from '@octokit/rest';
import { createAppAuth } from '@octokit/auth-app';
import { NewFinding } from '../db/types';
import { logger } from '../observability/logger';
import { githubCircuitBreaker } from '../resilience/circuit-breaker';
import { sanitizeGitHubText } from '../security/redaction';
import {
  getActiveInlineComments,
  getStoredSummaryCommentId,
  markInlineCommentsResolved,
  upsertInlineCommentRecord,
  upsertStoredSummaryCommentId,
} from '../db/supabase';

const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET || '';

// Token cache to avoid re-authenticating with GitHub on every tool execution
interface CachedInstallationToken {
  token: string;
  expiresAt: number;
}
const installationTokenCache = new Map<number, CachedInstallationToken>();

/**
 * Invalidates cached GitHub App installation tokens (on suspend, delete, transfer, or auth revocation).
 */
export function invalidateInstallationTokenCache(installationId?: number): void {
  if (typeof installationId === 'number') {
    installationTokenCache.delete(installationId);
  } else {
    installationTokenCache.clear();
  }
}

export function getInstallationTokenCacheSizeForTesting(): number {
  return installationTokenCache.size;
}

export function setInstallationTokenCacheForTesting(installationId: number, token: string, expiresAt: number): void {
  installationTokenCache.set(installationId, { token, expiresAt });
}

const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'ico', 'webp', 'svg', 'wasm', 'pdf',
  'zip', 'tar', 'gz', 'tgz', 'woff', 'woff2', 'ttf', 'eot', 'mp4',
  'mp3', 'exe', 'bin', 'dmg', 'so', 'dylib', 'class', 'jar',
]);

export function isBinaryFile(filename: string): boolean {
  const ext = filename.split('.').pop()?.toLowerCase();
  return ext ? BINARY_EXTENSIONS.has(ext) : false;
}

const GENERATED_DIR_RE = /(^|\/)(dist|build|\.next|coverage|vendor|out)\//i;
const GENERATED_EXT_RE = /\.(min\.js|min\.css|map|snap|tsbuildinfo)$/i;
const LOCKFILE_NAME_RE = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/i;

/**
 * Identifies generated/minified/build artifacts that should be skipped from PR diff analysis.
 */
export function isGeneratedAsset(filename: string): boolean {
  return GENERATED_DIR_RE.test(filename) || GENERATED_EXT_RE.test(filename);
}

/**
 * Identifies dependency lockfiles (scanned via OSV.dev manifest parser rather than raw diff lines).
 */
export function isLockfile(filename: string): boolean {
  return LOCKFILE_NAME_RE.test(filename);
}

export const MAX_REVIEW_FILES = 50;
export const MAX_PAGINATED_FILES = 500;
export const MAX_FILE_SIZE_BYTES = 250 * 1024; // 250KB
export const DEVGUARD_COMMENT_MARKER = '<!-- devguard-review-marker -->';

export interface PullRequestDetails {
  diff: string;
  files: string[];
  filePatches?: Map<string, string>;
  fullFiles: Map<string, string>;
  lockfileContent?: string;
  lockfileFilename?: string;
  truncation: {
    analyzedFilesCount: number;
    totalFilesCount: number;
    isTruncated: boolean;
    skippedFilesCount: number;
    analyzedFilePaths?: string[];
    skippedFilePaths?: string[];
  };
}

/**
 * Computes security priority tier for a file path (lower = higher priority).
 */
export function getSecurityPathPriority(filename: string): number {
  const lower = filename.toLowerCase();
  if (/(^|\/)(auth|login|oauth|session|jwt|token|secret|permission|rbac|middleware|security)([./_-]|$)/.test(lower)) {
    return 0;
  }
  if (/(^|\/)(api|routes|db|database|sql|prisma|supabase|migrations?)(\/|$)/.test(lower)) {
    return 1;
  }
  if (
    lower.endsWith('package.json') ||
    lower.endsWith('package-lock.json') ||
    lower.endsWith('pnpm-lock.yaml') ||
    lower.endsWith('yarn.lock') ||
    lower.includes('.env') ||
    lower.endsWith('dockerfile')
  ) {
    return 2;
  }
  if (/\.(md|txt|rst)$/.test(lower) || /(^|\/)(docs?|__tests__|tests?|spec)(\/|$)/.test(lower)) {
    return 4;
  }
  return 3;
}

/**
 * Sorts PR files so security-sensitive paths are always analyzed first.
 */
export function prioritizePRFiles<T extends { filename: string }>(files: T[]): T[] {
  return [...files].sort((a, b) => {
    const pA = getSecurityPathPriority(a.filename);
    const pB = getSecurityPathPriority(b.filename);
    if (pA !== pB) return pA - pB;
    return a.filename.localeCompare(b.filename);
  });
}

/**
 * Computes a stable finding fingerprint from (rule + file + normalized line content).
 */
export function computeFindingFingerprint(
  finding: Pick<NewFinding, 'rule_id' | 'tool_source' | 'file_path' | 'message'>,
  lineContent?: string
): string {
  const rule = (finding.rule_id || finding.tool_source || 'rule').toLowerCase().trim();
  const file = finding.file_path.trim();
  const normalizedLine = (lineContent || finding.message || '')
    .replace(/\s+/g, ' ')
    .trim();
  return crypto
    .createHash('sha256')
    .update(`${rule}:${file}:${normalizedLine}`)
    .digest('hex')
    .slice(0, 24);
}

/**
 * Validates the HMAC-SHA256 signature transmitted in `x-hub-signature-256` header
 * using constant-time comparison (crypto.timingSafeEqual).
 * 
 * @param body - Raw request payload string (unparsed)
 * @param signature - Signature string sent in header (e.g. `sha256=...`)
 * @returns {Promise<boolean>} True if signature matches secret and payload, false otherwise
 */
export async function verifyGitHubWebhook(body: string, signature: string): Promise<boolean> {
  const secret = process.env.GITHUB_WEBHOOK_SECRET || webhookSecret;
  if (!secret || !signature) {
    logger.error('GITHUB_WEBHOOK_SECRET is not set or signature is missing; rejecting webhook request.', undefined, {
      module: 'github-client',
      action: 'verify-signature',
    });
    return false;
  }
  try {
    const hmac = crypto.createHmac('sha256', secret).update(body).digest('hex');
    const expected = `sha256=${hmac}`;

    const expectedBuf = Buffer.from(expected, 'utf8');
    const receivedBuf = Buffer.from(signature, 'utf8');

    if (expectedBuf.length !== receivedBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuf, receivedBuf);
  } catch (err) {
    logger.error('Error verifying GitHub webhook signature', err, {
      module: 'github-client',
      action: 'verify-signature',
    });
    return false;
  }
}

export function normalizeGitHubPrivateKey(raw?: string): string {
  let key = (raw ?? process.env.GITHUB_APP_PRIVATE_KEY ?? process.env.GITHUB_PRIVATE_KEY ?? '').trim();
  if (!key) return '';
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1).trim();
  }
  if (!key.includes('-----BEGIN') && /^[A-Za-z0-9+/=]+$/.test(key.replace(/\s+/g, ''))) {
    try {
      const decoded = Buffer.from(key, 'base64').toString('utf8');
      if (decoded.includes('-----BEGIN')) {
        key = decoded;
      }
    } catch {
      // Keep original key if base64 decode fails
    }
  }
  return key.replace(/\\n/g, '\n').replace(/\r\n/g, '\n');
}

function getGitHubPrivateKey(): string {
  return normalizeGitHubPrivateKey();
}

/**
 * Instantiates an authenticated Octokit client for the target GitHub App installation.
 * Caches tokens until 2 minutes prior to expiration.
 * 
 * @param installationId - Optional numeric GitHub installation ID
 * @returns {Promise<Octokit>} Authenticated Octokit REST client
 */
export async function getOctokitClient(installationId?: number): Promise<Octokit> {
  const appId = process.env.GITHUB_APP_ID;
  const privateKey = getGitHubPrivateKey();

  if (installationId && appId && privateKey) {
    const now = Date.now();
    const cached = installationTokenCache.get(installationId);
    if (cached && now < cached.expiresAt - 120_000) {
      return new Octokit({ auth: cached.token });
    }

    const auth = createAppAuth({
      appId,
      privateKey,
      installationId,
    });
    const installationAuthentication = await auth({ type: 'installation' });
    
    // Default expiration is 1 hour (3600s)
    const expiresAt = installationAuthentication.expiresAt
      ? new Date(installationAuthentication.expiresAt).getTime()
      : now + 3_600_000;

    installationTokenCache.set(installationId, {
      token: installationAuthentication.token,
      expiresAt,
    });

    return new Octokit({ auth: installationAuthentication.token });
  }

  const token = process.env.GITHUB_TOKEN || process.env.GITHUB_PERSONAL_ACCESS_TOKEN;
  return new Octokit({ auth: token });
}

/**
 * Fetches pull request files (paginated), prioritizes security-sensitive paths,
 * fetches full file contents at head SHA, and resolves repository lockfiles.
 */
export async function fetchPullRequestDetails(
  octokit: Octokit,
  owner: string,
  repo: string,
  pullNumber: number,
  commitSha?: string,
  maxFiles: number = MAX_REVIEW_FILES
): Promise<PullRequestDetails> {
  return await githubCircuitBreaker.execute(async () => {
    try {
      type PullFileItem = Awaited<ReturnType<typeof octokit.rest.pulls.listFiles>>['data'][number];
      const allFiles: PullFileItem[] = [];
      let page = 1;
      const perPage = 100;

      while (allFiles.length < MAX_PAGINATED_FILES) {
        const { data: pageFiles } = await octokit.rest.pulls.listFiles({
          owner,
          repo,
          pull_number: pullNumber,
          per_page: perPage,
          page,
        });
        if (!pageFiles || pageFiles.length === 0) break;
        allFiles.push(...pageFiles);
        if (pageFiles.length < perPage) break;
        page += 1;
      }

      const totalFilesCount = allFiles.length;
      // Filter out deleted files, binary files, and generated/minified assets, then prioritize security-sensitive paths
      const nonBinaryNonDeletedFiles = prioritizePRFiles(
        allFiles.filter((f) => f.status !== 'removed' && !isBinaryFile(f.filename) && !isGeneratedAsset(f.filename))
      );

      const effectiveCap = Math.max(1, Math.min(maxFiles, MAX_PAGINATED_FILES));
      const analyzedFiles = nonBinaryNonDeletedFiles.slice(0, effectiveCap);
      const skippedFiles = nonBinaryNonDeletedFiles.slice(effectiveCap);
      const analyzedFilePaths = analyzedFiles.map((f) => f.filename);
      const skippedFilePaths = skippedFiles.map((f) => f.filename);
      const isTruncated = skippedFilePaths.length > 0;
      const skippedFilesCount = skippedFilePaths.length;

      const filePatches = new Map<string, string>();
      for (const f of allFiles) {
        filePatches.set(f.filename, f.patch || 'No patch available');
      }

      const fileNames = analyzedFilePaths;
      const diffContent = analyzedFiles
        .filter((f) => !isLockfile(f.filename))
        .map((f) => `--- a/${f.filename}\n+++ b/${f.filename}\n${f.patch || 'No patch available'}`)
        .join('\n\n');

      const fullFiles = new Map<string, string>();
      const refSha = commitSha;

      if (refSha) {
        await Promise.all(
          analyzedFiles.map(async (f) => {
            try {
              const res = await octokit.rest.repos.getContent({
                owner,
                repo,
                path: f.filename,
                ref: refSha,
              });
              if ('content' in res.data && typeof res.data.content === 'string') {
                const decoded = Buffer.from(res.data.content, 'base64').toString('utf8');
                if (Buffer.byteLength(decoded, 'utf8') <= MAX_FILE_SIZE_BYTES) {
                  fullFiles.set(f.filename, decoded);
                }
              }
            } catch {
              // Gracefully continue on individual file lookup error
            }
          })
        );
      }

      // Check for lockfiles to resolve exact dependency versions
      let lockfileContent: string | undefined;
      let lockfileFilename: string | undefined;

      const hasPackageManifest = allFiles.some(
        (f) =>
          f.filename.endsWith('package.json') ||
          f.filename.endsWith('package-lock.json') ||
          f.filename.endsWith('pnpm-lock.yaml') ||
          f.filename.endsWith('yarn.lock')
      );

      if (hasPackageManifest && refSha) {
        const candidateLockfiles = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'];
        for (const lockfileName of candidateLockfiles) {
          try {
            const res = await octokit.rest.repos.getContent({
              owner,
              repo,
              path: lockfileName,
              ref: refSha,
            });
            if ('content' in res.data && typeof res.data.content === 'string') {
              lockfileContent = Buffer.from(res.data.content, 'base64').toString('utf8');
              lockfileFilename = lockfileName;
              break;
            }
          } catch {
            // Try next candidate
          }
        }
      }

      return {
        diff: diffContent,
        files: fileNames,
        filePatches,
        fullFiles,
        lockfileContent,
        lockfileFilename,
        truncation: {
          analyzedFilesCount: analyzedFiles.length,
          totalFilesCount,
          isTruncated,
          skippedFilesCount,
          analyzedFilePaths,
          skippedFilePaths,
        },
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown GitHub API error';
      throw new Error(`Could not fetch PR details for ${owner}/${repo}#${pullNumber}: ${message}`);
    }
  });
}

/**
 * Fetches pull request files and synthesizes a unified git patch diff.
 */
export async function fetchPullRequestDiff(
  octokit: Octokit,
  owner: string,
  repo: string,
  pullNumber: number,
  commitSha?: string
): Promise<{ diff: string; files: string[]; truncation?: PullRequestDetails['truncation'] }> {
  const details = await fetchPullRequestDetails(octokit, owner, repo, pullNumber, commitSha);
  return {
    diff: details.diff,
    files: details.files,
    truncation: details.truncation,
  };
}

/**
 * Parses git patch hunks (@@ -l,s +l,s @@) to map exact line numbers present in the PR diff per file.
 * Lines inside @@ +start,count @@ hunks are valid targets for GitHub inline comments.
 */
export function parseDiffModifiedLines(diffText: string): Map<string, Set<number>> {
  const fileLinesMap = new Map<string, Set<number>>();
  if (!diffText) return fileLinesMap;

  const fileDiffs = diffText.split(/^--- a\//m);

  for (const fileDiff of fileDiffs) {
    if (!fileDiff.trim()) continue;

    // Extract filename from +++ b/filename
    const headerMatch = fileDiff.match(/^\+\+\+ b\/(.+)$/m);
    if (!headerMatch) continue;
    const fileName = headerMatch[1].trim();

    const validLines = new Set<number>();
    // Match hunk headers: @@ -oldStart,oldCount +newStart,newCount @@
    const hunkRegex = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm;
    let match: RegExpExecArray | null;

    while ((match = hunkRegex.exec(fileDiff)) !== null) {
      const startLine = parseInt(match[2], 10);
      const lineCount = match[3] !== undefined ? parseInt(match[3], 10) : 1;

      for (let i = 0; i < lineCount; i++) {
        validLines.add(startLine + i);
      }
    }

    fileLinesMap.set(fileName, validLines);
  }

  return fileLinesMap;
}

export interface ReviewReportOptions {
  repoId?: string;
  suppressedCount?: number;
  isPartial?: boolean;
  failedFiles?: string[];
  fullFiles?: Map<string, string>;
}

/**
 * Creates a GitHub Check Run for the head SHA with annotations and conclusion
 * (`action_required` on critical findings).
 */
export async function postGitHubCheckRun(
  octokit: Octokit,
  owner: string,
  repo: string,
  commitSha: string,
  findings: NewFinding[],
  summaryText: string,
  options?: { isPartial?: boolean; suppressedCount?: number }
): Promise<boolean> {
  if (!octokit.rest?.checks?.create) {
    return false;
  }

  const criticalCount = findings.filter((f) => f.severity === 'critical').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const conclusion: 'action_required' | 'neutral' | 'success' =
    criticalCount > 0 ? 'action_required' : options?.isPartial || warningCount > 0 ? 'neutral' : 'success';

  const annotations = findings.slice(0, 50).map((f) => ({
    path: f.file_path,
    start_line: f.line > 0 ? f.line : 1,
    end_line: f.line > 0 ? f.line : 1,
    annotation_level: (f.severity === 'critical'
      ? 'failure'
      : f.severity === 'warning'
      ? 'warning'
      : 'notice') as 'failure' | 'warning' | 'notice',
    title: sanitizeGitHubText(`[${f.severity.toUpperCase()}] ${f.rule_id || f.tool_source || 'DevGuard'}`),
    message: sanitizeGitHubText(f.message),
  }));

  try {
    await octokit.rest.checks.create({
      owner,
      repo,
      name: 'DevGuard AI Security Review',
      head_sha: commitSha,
      status: 'completed',
      conclusion,
      output: {
        title:
          criticalCount > 0
            ? `${criticalCount} critical security finding(s) require action`
            : options?.isPartial
            ? `Partial review completed (${findings.length} finding(s))`
            : `Review completed (${findings.length} finding(s))`,
        summary: sanitizeGitHubText(summaryText).slice(0, 65000),
        annotations,
      },
    });
    return true;
  } catch (err) {
    logger.warn('Failed to create GitHub Check Run', {
      module: 'github-client',
      owner,
      repo,
      commitSha: commitSha.slice(0, 7),
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

/**
 * Formats and posts an empirical review report to GitHub:
 * - Creates a GitHub Check Run per head SHA (`action_required` on criticals)
 * - Keeps ONE summary PR comment updated via PATCH (found by marker or stored DB id)
 * - Deduplicates inline comments by fingerprint and marks resolved findings fixed
 * - Redacts all secrets and escapes unsafe HTML
 */
export async function postGitHubReviewComment(
  octokit: Octokit,
  owner: string,
  repo: string,
  pullNumber: number,
  commitSha: string,
  findings: NewFinding[],
  summaryText: string,
  rawDiff?: string,
  truncation?: PullRequestDetails['truncation'],
  testExecutionNotice?: string,
  options?: ReviewReportOptions
): Promise<boolean> {
  return await githubCircuitBreaker.execute(async () => {
    try {
      const modifiedLinesMap = rawDiff ? parseDiffModifiedLines(rawDiff) : null;

      // Ensure every finding has a deterministic fingerprint
      const fingerprintedFindings = findings.map((f) => {
        const fileContent = options?.fullFiles?.get(f.file_path);
        const lineText = fileContent ? fileContent.split('\n')[Math.max(0, f.line - 1)] : undefined;
        const fp = f.fingerprint || computeFindingFingerprint(f, lineText);
        return { ...f, fingerprint: fp };
      });

      // Separate inline-eligible findings (within modified hunks) vs out-of-diff / low confidence
      const inlineFindings: Array<NewFinding & { fingerprint: string }> = [];
      const outOfDiffFindings: NewFinding[] = [];
      const lowConfidenceFindings: NewFinding[] = [];

      for (const finding of fingerprintedFindings) {
        if (finding.confidence === 'low') {
          lowConfidenceFindings.push(finding);
          continue;
        }

        if (modifiedLinesMap) {
          const fileHunkLines = modifiedLinesMap.get(finding.file_path);
          const isLineInDiff = fileHunkLines ? fileHunkLines.has(finding.line) : true;

          if (isLineInDiff) {
            inlineFindings.push(finding);
          } else {
            outOfDiffFindings.push(finding);
          }
        } else {
          inlineFindings.push(finding);
        }
      }

      let additionalNotesSection = '';

      if (truncation) {
        const analyzedPaths = truncation.analyzedFilePaths ?? [];
        const skippedPaths = truncation.skippedFilePaths ?? [];
        const analyzedList = analyzedPaths.slice(0, 15).map((p) => `\`${p}\``).join(', ');
        const skippedList = skippedPaths.slice(0, 15).map((p) => `\`${p}\``).join(', ');
        additionalNotesSection += `\n\n>  **Review Scope Notice**: Analyzed ${truncation.analyzedFilesCount} of ${truncation.totalFilesCount} changed files${analyzedList ? ` (${analyzedList}${analyzedPaths.length > 15 ? ', …' : ''})` : ''}.`;
        if (truncation.isTruncated) {
          additionalNotesSection += ` **Skipped (${truncation.skippedFilesCount} skipped due to review cap)**: ${skippedList || 'exceeded file cap'}.`;
        }
      }

      if (options?.failedFiles && options.failedFiles.length > 0) {
        additionalNotesSection += `\n\n> **Partial Failure**: ${options.failedFiles.length} file(s) failed analysis: ${options.failedFiles.slice(0, 10).map((f) => `\`${f}\``).join(', ')}.`;
      }

      if (options?.suppressedCount && options.suppressedCount > 0) {
        additionalNotesSection += `\n\n>  **Config**: ${options.suppressedCount} findings suppressed by config (\`.devguard.yml\` from base branch).`;
      }

      if (testExecutionNotice) {
        additionalNotesSection += `\n\n>  **Test Suite Status**: ${sanitizeGitHubText(testExecutionNotice)}`;
      } else {
        additionalNotesSection += `\n\n> **Test Suite Status**: tests: not executed — install \`devguard-action\` to enable.`;
      }

      if (outOfDiffFindings.length > 0) {
        additionalNotesSection += `\n\n###  Findings in Surrounding Code (Outside Modified Diff)\n*The following findings were detected in modified files but fall outside the changed diff lines:*\n\n` +
          outOfDiffFindings
            .map(
              (f) => `- **${f.file_path}:${f.line}** [${f.severity.toUpperCase()}]: ${sanitizeGitHubText(f.message)}`
            )
            .join('\n');
      }

      if (lowConfidenceFindings.length > 0) {
        additionalNotesSection += `\n\n###  Worth a Second Look (Heuristic / Low-Confidence Flags)\n*The following items were flagged by a single static heuristic without multi-tool corroboration. Human reviewer judgment recommended:*\n\n` +
          lowConfidenceFindings
            .map(
              (f) => `- **${f.file_path}:${f.line}** (${f.tool_source}): ${sanitizeGitHubText(f.message)}`
            )
            .join('\n');
      }

      const safeSummary = sanitizeGitHubText(summaryText);
      const summaryBody = `${DEVGUARD_COMMENT_MARKER}
## ️ DevGuard AI Security & Quality Review

${safeSummary}${additionalNotesSection}

---
*Autonomous Review by DevGuard AI (Commit \`${commitSha.slice(0, 7)}\`).*`;

      // 1. Post GitHub Check Run per head SHA
      await postGitHubCheckRun(octokit, owner, repo, commitSha, fingerprintedFindings, safeSummary, {
        isPartial: options?.isPartial || Boolean(truncation?.isTruncated),
        suppressedCount: options?.suppressedCount,
      });

      // 2. Upsert ONE summary PR issue comment via PATCH (if issues API available)
      if (octokit.rest?.issues?.createComment && octokit.rest?.issues?.updateComment) {
        let existingCommentId = options?.repoId
          ? await getStoredSummaryCommentId(options.repoId, pullNumber)
          : null;

        if (!existingCommentId && octokit.rest.issues.listComments) {
          const { data: existingComments } = await octokit.rest.issues.listComments({
            owner,
            repo,
            issue_number: pullNumber,
            per_page: 100,
          });
          const markerComment = existingComments.find((c) =>
            c.body?.includes(DEVGUARD_COMMENT_MARKER)
          );
          if (markerComment) {
            existingCommentId = markerComment.id;
          }
        }

        if (existingCommentId) {
          await octokit.rest.issues.updateComment({
            owner,
            repo,
            comment_id: existingCommentId,
            body: summaryBody,
          });
          if (options?.repoId) {
            await upsertStoredSummaryCommentId(options.repoId, pullNumber, existingCommentId);
          }
        } else {
          const { data: createdComment } = await octokit.rest.issues.createComment({
            owner,
            repo,
            issue_number: pullNumber,
            body: summaryBody,
          });
          if (options?.repoId && createdComment?.id) {
            await upsertStoredSummaryCommentId(options.repoId, pullNumber, createdComment.id);
          }
        }

        // 3. Deduplicate inline comments by fingerprint & resolve fixed ones
        const repoKey = options?.repoId || `${owner}/${repo}`;
        const activeInline = await getActiveInlineComments(repoKey, pullNumber);
        const activeFingerprints = new Set(activeInline.map((c) => c.fingerprint));
        const currentFingerprints = new Set(fingerprintedFindings.map((f) => f.fingerprint));

        const resolvedRecords = activeInline.filter((c) => !currentFingerprints.has(c.fingerprint));
        if (resolvedRecords.length > 0 && octokit.rest?.pulls?.updateReviewComment) {
          for (const rec of resolvedRecords) {
            try {
              await octokit.rest.pulls.updateReviewComment({
                owner,
                repo,
                comment_id: rec.github_comment_id,
                body: ` **Resolved** in commit \`${commitSha.slice(0, 7)}\` (no longer detected at \`${rec.file_path}:${rec.line}\`).`,
              });
            } catch {
              // Comment may have been manually deleted
            }
          }
          await markInlineCommentsResolved(
            repoKey,
            pullNumber,
            resolvedRecords.map((r) => r.fingerprint)
          );
        }

        const newInlineFindings = inlineFindings
          .filter((f) => !activeFingerprints.has(f.fingerprint))
          .slice(0, 10);

        for (const finding of newInlineFindings) {
          const confidenceBadge = finding.confidence === 'high' ? 'HIGH CONFIDENCE' : 'MEDIUM CONFIDENCE';
          const corroborationText =
            finding.corroboration_sources && finding.corroboration_sources.length > 1
              ? `(Corroborated by: ${finding.corroboration_sources.join(', ')})`
              : `(${finding.tool_source ?? 'agent'})`;
          const inlineBody = `**[DevGuard AI - ${finding.severity.toUpperCase()}]** \`${confidenceBadge}\` ${corroborationText}

${sanitizeGitHubText(finding.message)}

${finding.suggested_fix ? `\`\`\`suggestion\n${sanitizeGitHubText(finding.suggested_fix)}\n\`\`\`` : ''}`;

          if (octokit.rest?.pulls?.createReviewComment) {
            const { data: createdInline } = await octokit.rest.pulls.createReviewComment({
              owner,
              repo,
              pull_number: pullNumber,
              commit_id: commitSha,
              path: finding.file_path,
              line: finding.line > 0 ? finding.line : 1,
              body: inlineBody,
            });
            if (createdInline?.id) {
              await upsertInlineCommentRecord({
                repoId: repoKey,
                prNumber: pullNumber,
                fingerprint: finding.fingerprint,
                githubCommentId: createdInline.id,
                filePath: finding.file_path,
                line: finding.line > 0 ? finding.line : 1,
              });
            }
          }
        }

        return true;
      }

      // Legacy fallback when issues API is not mocked (e.g. older unit tests)
      const comments = inlineFindings.map((finding) => {
        const confidenceBadge = finding.confidence === 'high' ? ' HIGH CONFIDENCE' : '️ MEDIUM CONFIDENCE';
        const corroborationText =
          finding.corroboration_sources && finding.corroboration_sources.length > 1
            ? `(Corroborated by: ${finding.corroboration_sources.join(', ')})`
            : `(${finding.tool_source ?? 'agent'})`;

        return {
          path: finding.file_path,
          line: finding.line > 0 ? finding.line : 1,
          body: `**[DevGuard AI - ${finding.severity.toUpperCase()}]** \`${confidenceBadge}\` ${corroborationText}

${sanitizeGitHubText(finding.message)}

${finding.suggested_fix ? `\`\`\`suggestion\n${sanitizeGitHubText(finding.suggested_fix)}\n\`\`\`` : ''}`,
        };
      });

      const hasHighConfidenceCritical = fingerprintedFindings.some(
        (f) => f.severity === 'critical' && f.confidence !== 'low'
      );

      await octokit.rest.pulls.createReview({
        owner,
        repo,
        pull_number: pullNumber,
        commit_id: commitSha,
        event: hasHighConfidenceCritical ? 'REQUEST_CHANGES' : 'COMMENT',
        body: summaryBody,
        comments: comments.slice(0, 10),
      });

      return true;
    } catch (error: unknown) {
      const err = error as { status?: number; response?: { headers?: Record<string, string> }; message?: string };
      const isSecondaryRateLimit =
        err?.status === 403 &&
        (err?.message?.includes('secondary rate limit') || err?.response?.headers?.['retry-after']);

      logger.error('Error posting GitHub review comment', error, {
        module: 'github-client',
        action: 'post-review-comment',
        owner,
        repo,
        pullNumber,
        isSecondaryRateLimit: Boolean(isSecondaryRateLimit),
        retryAfter: err?.response?.headers?.['retry-after'],
      });
      return false;
    }
  });
}

/**
 * Fail-open Check Run updater: ensures an upstream outage or dead-letter failure
 * completes the `devguard/security` check with conclusion `neutral` so PR merges are not stuck.
 */
export async function reportFailOpenCheckRun(
  installationId: number | undefined,
  repoFullName: string | undefined,
  commitSha: string | undefined,
  reason: string,
  octokitOverride?: Octokit
): Promise<boolean> {
  if (!repoFullName || !commitSha) return false;
  const [owner = '', repo = ''] = repoFullName.split('/');
  if (!owner || !repo) return false;

  try {
    const octokit = octokitOverride || (await getOctokitClient(installationId));
    if (!octokit.rest?.checks?.create) return false;

    await octokit.rest.checks.create({
      owner,
      repo,
      name: 'devguard/security',
      head_sha: commitSha,
      status: 'completed',
      conclusion: 'neutral',
      output: {
        title: 'DevGuard Security Review (Fail-Open)',
        summary: `Automated review could not complete (${sanitizeGitHubText(reason).slice(0, 300)}). Marked neutral so the pull request is not blocked.`,
      },
    });
    return true;
  } catch (err) {
    logger.warn('Failed to publish fail-open check run', {
      module: 'github-client',
      action: 'fail-open-check',
      repoFullName,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}
