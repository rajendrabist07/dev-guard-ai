export type GitHubErrorCode =
  | 'GH_JWT_INVALID'
  | 'GH_INSTALLATION_NOT_FOUND'
  | 'GH_INSTALLATION_SUSPENDED'
  | 'GH_TOKEN_EXPIRED'
  | 'GH_PERMISSION_MISSING'
  | 'GH_RATE_LIMITED_PRIMARY'
  | 'GH_RATE_LIMITED_SECONDARY'
  | 'GH_VALIDATION_FAILED'
  | 'GH_REPO_NOT_FOUND_OR_REMOVED'
  | 'GH_UPSTREAM_5XX'
  | 'GH_NETWORK_TIMEOUT'
  | 'GH_PAYLOAD_TOO_LARGE';

export const REQUIRED_APP_PERMISSIONS: Record<string, 'read' | 'write'> = {
  metadata: 'read',
  contents: 'read',
  pull_requests: 'write',
  issues: 'write',
  checks: 'write',
};

export function findMissingPermissions(
  granted: Record<string, string | undefined> | null | undefined
): string[] {
  const missing: string[] = [];
  for (const [perm, needed] of Object.entries(REQUIRED_APP_PERMISSIONS)) {
    const level = granted?.[perm];
    if (!level) {
      missing.push(`${perm}:${needed}`);
    } else if (needed === 'write' && level !== 'write' && level !== 'admin') {
      missing.push(`${perm}:write (currently ${level})`);
    }
  }
  return missing;
}

export class GitHubAppError extends Error {
  readonly code: GitHubErrorCode;
  readonly httpStatus: number;
  readonly retryable: boolean;
  readonly userMessage: string;
  readonly remediation: string;
  readonly docsAnchor: string;
  readonly context: Record<string, unknown>;

  constructor(params: {
    code: GitHubErrorCode;
    httpStatus: number;
    retryable: boolean;
    userMessage: string;
    remediation: string;
    docsAnchor?: string;
    context?: Record<string, unknown>;
    cause?: unknown;
  }) {
    super(params.userMessage, { cause: params.cause });
    this.name = 'GitHubAppError';
    this.code = params.code;
    this.httpStatus = params.httpStatus;
    this.retryable = params.retryable;
    this.userMessage = params.userMessage;
    this.remediation = params.remediation;
    this.docsAnchor = params.docsAnchor || '#github-app-troubleshooting';
    this.context = params.context || {};
  }
}

export function classifyGitHubError(
  err: unknown,
  context: Record<string, unknown> = {}
): GitHubAppError {
  if (err instanceof GitHubAppError) return err;

  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: number }).status)
      : 500;
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : String(err);
  const lower = msg.toLowerCase();

  if (status === 401 || lower.includes('bad credentials') || lower.includes('jwt')) {
    return new GitHubAppError({
      code: lower.includes('jwt') ? 'GH_JWT_INVALID' : 'GH_TOKEN_EXPIRED',
      httpStatus: 401,
      retryable: true,
      userMessage: 'GitHub App authentication token expired or was rejected.',
      remediation: 'Verify GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY, then retry.',
      context,
      cause: err,
    });
  }

  if (status === 403 && lower.includes('suspend')) {
    return new GitHubAppError({
      code: 'GH_INSTALLATION_SUSPENDED',
      httpStatus: 403,
      retryable: false,
      userMessage: 'GitHub App installation is suspended.',
      remediation: 'Unsuspend the DevGuard GitHub App in GitHub organization or account settings.',
      context,
      cause: err,
    });
  }

  if (status === 403 && (lower.includes('secondary rate limit') || lower.includes('abuse'))) {
    return new GitHubAppError({
      code: 'GH_RATE_LIMITED_SECONDARY',
      httpStatus: 403,
      retryable: true,
      userMessage: 'GitHub secondary rate limit triggered.',
      remediation: 'Wait for Retry-After before retrying.',
      context,
      cause: err,
    });
  }

  if (status === 429 || (status === 403 && lower.includes('rate limit'))) {
    return new GitHubAppError({
      code: 'GH_RATE_LIMITED_PRIMARY',
      httpStatus: 429,
      retryable: true,
      userMessage: 'GitHub API primary rate limit exceeded.',
      remediation: 'Wait until x-ratelimit-reset before resuming background jobs.',
      context,
      cause: err,
    });
  }

  if (status === 403) {
    return new GitHubAppError({
      code: 'GH_PERMISSION_MISSING',
      httpStatus: 403,
      retryable: false,
      userMessage: 'GitHub App lacks required repository permissions.',
      remediation: 'Approve updated permissions (contents:read, pull_requests:write, checks:write) in GitHub App settings.',
      context,
      cause: err,
    });
  }

  if (status === 404) {
    return new GitHubAppError({
      code: lower.includes('installation') ? 'GH_INSTALLATION_NOT_FOUND' : 'GH_REPO_NOT_FOUND_OR_REMOVED',
      httpStatus: 404,
      retryable: false,
      userMessage: 'GitHub installation or repository was not found or access was revoked.',
      remediation: 'Re-sync repositories or verify the DevGuard GitHub App is installed on the target repository.',
      context,
      cause: err,
    });
  }

  if (status === 422) {
    return new GitHubAppError({
      code: 'GH_VALIDATION_FAILED',
      httpStatus: 422,
      retryable: false,
      userMessage: 'GitHub rejected the Check Run or PR comment payload (422 Unprocessable Entity).',
      remediation: 'Ensure inline comment lines map to valid diff hunks; fall back to summary comment.',
      context,
      cause: err,
    });
  }

  if (status === 413) {
    return new GitHubAppError({
      code: 'GH_PAYLOAD_TOO_LARGE',
      httpStatus: 413,
      retryable: false,
      userMessage: 'Payload exceeded GitHub or DevGuard size limit.',
      remediation: 'Split or truncate payload before retrying.',
      context,
      cause: err,
    });
  }

  if (lower.includes('abort') || lower.includes('timeout')) {
    return new GitHubAppError({
      code: 'GH_NETWORK_TIMEOUT',
      httpStatus: 504,
      retryable: true,
      userMessage: 'GitHub API request timed out.',
      remediation: 'Retry with exponential backoff.',
      context,
      cause: err,
    });
  }

  return new GitHubAppError({
    code: 'GH_UPSTREAM_5XX',
    httpStatus: status >= 500 ? status : 502,
    retryable: true,
    userMessage: 'GitHub upstream API returned a transient error.',
    remediation: 'Retry automatically with exponential backoff and jitter.',
    context,
    cause: err,
  });
}
